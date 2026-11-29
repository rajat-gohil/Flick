"""
Typo-tolerant bounded search service for Flick's local catalogue fallbacks
(CompleteCatalogueView and DiscoverView._local_fallback).

Design goals:
- Consistent input normalization (case, whitespace, punctuation, apostrophe variants).
- Tiered relevance ranking without duplicates:
  0: Exact normalized title match
  1: Title substring match (raw substring, normalized substring, or multi-word all-token title match)
  2: Conservative fuzzy title match (PostgreSQL pg_trgm when available, bounded anchor retrieval on SQLite)
  3: Overview or cast/director credits match
- Never loads the entire Movie table into Python; operates on filtered subqueries and bounded candidate sets.
"""

import difflib
import re
import unicodedata
from typing import Dict, Iterable, List, Optional, Sequence, Tuple

from django.db import connection
from django.db.models import Case, IntegerField, Q, QuerySet, TextField, Value, When
from django.db.models.functions import Cast

from core.models import Movie

MAX_FUZZY_CANDIDATES = 250
STOPWORDS = frozenset({"the", "a", "an", "and", "of", "in", "on", "to", "for", "at", "by", "or"})
_APOSTROPHE_RE = re.compile(r"[\u2018\u2019\u02bc\u2032\u00b4'`]+")
_PUNCT_TO_SPACE_RE = re.compile(r"[^\w\s]+", re.UNICODE)
_WHITESPACE_RE = re.compile(r"\s+")


def collapse_whitespace(text: Optional[str]) -> str:
    """Trim leading/trailing whitespace and collapse repeated internal spaces."""
    if not isinstance(text, str):
        return ""
    return _WHITESPACE_RE.sub(" ", text.strip())


def _strip_latin_combining_marks(text: str) -> str:
    """
    Strip combining diacritical marks (e.g. Amelie from Amélie) while keeping
    non-Latin scripts (Devanagari/Indic, CJK, Cyrillic) intact.
    """
    out = []
    for ch in unicodedata.normalize("NFKD", text):
        if unicodedata.category(ch) == "Mn" and 0x0300 <= ord(ch) <= 0x036F:
            continue
        out.append(ch)
    return "".join(out)


def normalize_search_text(text: Optional[str]) -> str:
    """
    Normalize movie titles and search queries consistently:
    - Case-insensitive (lowercased)
    - Common apostrophe variants removed cleanly ("Schindler’s" -> "schindlers")
    - Punctuation replaced with spaces ("Spider-Man: Home" -> "spider man home")
    - Latin diacritics folded ("Amélie" -> "amelie")
    - Leading/trailing & repeated whitespace collapsed
    """
    if not isinstance(text, str) or not text.strip():
        return ""
    folded = _strip_latin_combining_marks(text).lower()
    no_apostrophes = _APOSTROPHE_RE.sub("", folded)
    spaced = _PUNCT_TO_SPACE_RE.sub(" ", no_apostrophes).replace("_", " ")
    return _WHITESPACE_RE.sub(" ", spaced).strip()


def damerau_levenshtein_distance(a: str, b: str, max_dist: Optional[int] = None) -> int:
    """
    Optimal string alignment distance supporting adjacent transpositions as cost 1
    (so e.g. 'incpetion' <-> 'inception' has distance 1).
    """
    if a == b:
        return 0
    la, lb = len(a), len(b)
    if max_dist is not None and abs(la - lb) > max_dist:
        return max_dist + 1
    if la == 0:
        return lb
    if lb == 0:
        return la

    prev2: List[int] = list(range(lb + 1))
    prev1: List[int] = list(range(lb + 1))
    curr: List[int] = [0] * (lb + 1)

    for i in range(1, la + 1):
        curr[0] = i
        ai = a[i - 1]
        row_min = curr[0]
        for j in range(1, lb + 1):
            cost = 0 if ai == b[j - 1] else 1
            best = min(
                prev1[j] + 1,      # deletion
                curr[j - 1] + 1,   # insertion
                prev1[j - 1] + cost,  # substitution
            )
            if i > 1 and j > 1 and ai == b[j - 2] and a[i - 2] == b[j - 1]:
                transposition = prev2[j - 2] + 1
                if transposition < best:
                    best = transposition
            curr[j] = best
            if best < row_min:
                row_min = best

        if max_dist is not None and i > 1 and row_min > max_dist + 1:
            return max_dist + 1

        prev2, prev1, curr = prev1, curr, [0] * (lb + 1)

    return prev1[lb]


def _score_fuzzy_title(norm_query: str, compact_query: str, raw_title: str) -> Optional[float]:
    """
    Return conservative similarity score in [0.0, 1.0] if `raw_title` is a genuine
    typo match for `norm_query`, or None if unrelated / too noisy.
    """
    q_len = len(compact_query)
    if q_len < 4:
        # Short queries (< 4 chars) are too ambiguous for typo fuzziness
        return None

    norm_title = normalize_search_text(raw_title)
    if not norm_title:
        return None
    compact_title = norm_title.replace(" ", "")

    # 1. Full normalized / compact title comparison
    full_scores: List[float] = []
    for q_str, t_str in ((norm_query, norm_title), (compact_query, compact_title)):
        if not q_str or not t_str:
            continue
        ql, tl = len(q_str), len(t_str)
        # Skip wildly different lengths unless word-window check handles subtitle
        if abs(ql - tl) <= max(3, int(ql * 0.45)):
            max_edits = 1 if q_len <= 6 else 2
            dl = damerau_levenshtein_distance(q_str, t_str, max_dist=max_edits)
            ratio = difflib.SequenceMatcher(None, q_str, t_str).ratio()
            if q_len == 4:
                if dl <= 1 and ratio >= 0.75:
                    full_scores.append(ratio)
            elif q_len <= 6:
                if (dl <= 1 and ratio >= 0.65) or ratio >= 0.80:
                    full_scores.append(max(ratio, 1.0 - dl / max(ql, tl, 1)))
            else:
                if (dl <= 2 and ratio >= 0.68) or ratio >= 0.76:
                    full_scores.append(max(ratio, 1.0 - dl / max(ql, tl, 1)))

    # 2. Token / contiguous window matching (handles e.g. 'incpetion' vs 'Inception: Bonus'
    # or 'shwashank' vs 'The Shawshank Redemption', while guarding multi-word queries)
    q_tokens = [t for t in norm_query.split() if t]
    t_tokens = [t for t in norm_title.split() if t]
    significant_q = [t for t in q_tokens if t not in STOPWORDS] or q_tokens

    token_score: Optional[float] = None
    if t_tokens:
        if len(significant_q) == 1:
            qt = significant_q[0]
            qtl = len(qt)
            if qtl >= 5:
                max_edits = 1 if qtl <= 6 else 2
                best_tok = 0.0
                for tt in t_tokens:
                    if len(tt) < 4 or abs(len(tt) - qtl) > max(2, int(qtl * 0.4)):
                        continue
                    dl = damerau_levenshtein_distance(qt, tt, max_dist=max_edits)
                    ratio = difflib.SequenceMatcher(None, qt, tt).ratio()
                    if (dl <= max_edits and ratio >= 0.68) or ratio >= 0.78:
                        best_tok = max(best_tok, ratio)
                if best_tok > 0.0:
                    token_score = best_tok
        else:
            # Multi-word query: every significant query token must align with a title token
            matched_token_scores: List[float] = []
            all_aligned = True
            has_short_fuzzy = False
            for qt in significant_q:
                best_for_qt = 0.0
                for tt in t_tokens:
                    if qt == tt:
                        best_for_qt = 1.0
                        break
                    if len(qt) >= 3 and len(tt) >= 3 and (qt in tt or tt in qt):
                        best_for_qt = max(best_for_qt, 0.88)
                        continue
                    if len(qt) == 3 and 3 <= len(tt) <= 4:
                        dl = damerau_levenshtein_distance(qt, tt, max_dist=1)
                        ratio = difflib.SequenceMatcher(None, qt, tt).ratio()
                        if dl <= 1 and ratio >= 0.75:
                            best_for_qt = max(best_for_qt, max(ratio, 0.78))
                            has_short_fuzzy = True
                        continue
                    if len(qt) >= 4 and len(tt) >= 4 and abs(len(tt) - len(qt)) <= 2:
                        max_edits = 1 if len(qt) <= 6 else 2
                        dl = damerau_levenshtein_distance(qt, tt, max_dist=max_edits)
                        ratio = difflib.SequenceMatcher(None, qt, tt).ratio()
                        if (dl <= max_edits and ratio >= 0.66) or ratio >= 0.76:
                            best_for_qt = max(best_for_qt, ratio)
                if best_for_qt < 0.66:
                    all_aligned = False
                    break
                matched_token_scores.append(best_for_qt)

            if all_aligned and matched_token_scores:
                avg_score = sum(matched_token_scores) / len(matched_token_scores)
                min_avg = 0.78 if has_short_fuzzy else 0.75
                if avg_score >= min_avg:
                    token_score = avg_score

            # Contiguous word-window comparison catches multi-word phonetic spellings
            # in longer titles (e.g. "jacky chan" -> "Jackie Chan Story")
            if token_score is None and len(compact_query) >= 6 and len(t_tokens) > len(q_tokens) >= 2:
                win_len = len(q_tokens)
                for idx in range(len(t_tokens) - win_len + 1):
                    win_compact = "".join(t_tokens[idx : idx + win_len])
                    if abs(len(compact_query) - len(win_compact)) <= max(2, int(len(compact_query) * 0.3)):
                        dl = damerau_levenshtein_distance(compact_query, win_compact, max_dist=2)
                        ratio = difflib.SequenceMatcher(None, compact_query, win_compact).ratio()
                        if dl <= 2 and ratio >= 0.78:
                            token_score = max(token_score or 0.0, ratio)

    best = max(full_scores + ([token_score] if token_score is not None else []), default=None)
    return best


def _build_anchor_queries(norm_query: str, compact_query: str) -> List[str]:
    """
    Build selective substring anchors to retrieve bounded fuzzy candidates via SQL LIKE
    without scanning the whole table in Python.
    """
    anchors: List[str] = []
    seen = set()

    def add_anchor(s: str) -> None:
        if s and s not in seen:
            seen.add(s)
            anchors.append(s)

    tokens = [t for t in norm_query.split() if len(t) >= 3 and t not in STOPWORDS]
    if not tokens:
        tokens = [t for t in norm_query.split() if len(t) >= 2]

    for tok in tokens[:4]:
        if len(tok) <= 3:
            add_anchor(tok)
        elif len(tok) == 4:
            add_anchor(tok[:2])
            add_anchor(tok[-2:])
        else:
            # Sliding 3-char chunks catch single insertions, deletions, and transpositions
            for i in range(0, min(len(tok) - 2, 7)):
                add_anchor(tok[i : i + 3])
                if len(anchors) >= 14:
                    break
        if len(anchors) >= 14:
            break

    if not anchors and len(compact_query) >= 2:
        add_anchor(compact_query[:3])
        if len(compact_query) <= 3 and compact_query[0].isalnum():
            add_anchor(compact_query[0])

    return anchors[:14]


def _has_pg_trgm() -> bool:
    """Safely inspect whether PostgreSQL pg_trgm is active without poisoning transactions."""
    if connection.vendor != "postgresql":
        return False
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm'")
            return cursor.fetchone() is not None
    except Exception:
        return False


def _fetch_bounded_title_candidates(
    filtered_qs: QuerySet,
    raw_clean: str,
    norm_query: str,
    compact_query: str,
    exclude_ids: Sequence[int],
) -> List[Tuple[int, str]]:
    """
    Retrieve at most MAX_FUZZY_CANDIDATES (id, title) rows using DB-level
    filtering (pg_trgm on PostgreSQL when enabled, or bounded SQL anchor LIKE predicates).
    """
    base = filtered_qs.exclude(id__in=exclude_ids) if exclude_ids else filtered_qs

    if _has_pg_trgm():
        try:
            from django.contrib.postgres.search import TrigramSimilarity

            pg_rows = list(
                base.annotate(trgm_sim=TrigramSimilarity("title", raw_clean))
                .filter(trgm_sim__gte=0.18)
                .order_by("-trgm_sim", "-rating", "-vote_count", "-id")
                .values_list("id", "title")[:MAX_FUZZY_CANDIDATES]
            )
            if pg_rows:
                return pg_rows
        except Exception:
            pass

    # Portable SQL anchor pre-filter (works on SQLite and Postgres without pg_trgm)
    anchors = _build_anchor_queries(norm_query, compact_query)
    if not anchors:
        return []

    anchor_q = Q()
    for anc in anchors:
        anchor_q |= Q(title__icontains=anc)

    return list(
        base.filter(anchor_q)
        .order_by("-rating", "-vote_count", "-id")
        .values_list("id", "title")[:MAX_FUZZY_CANDIDATES]
    )


def _extract_credit_names(credits_summary: object) -> List[str]:
    """Extract cast and director names stored inside Movie.credits_summary."""
    if not isinstance(credits_summary, dict):
        return []
    names: List[str] = []
    for key in ("cast", "directors"):
        entries = credits_summary.get(key)
        if not isinstance(entries, list):
            continue
        for entry in entries:
            if isinstance(entry, dict):
                name = entry.get("name")
                if isinstance(name, str) and name.strip():
                    names.append(name.strip())
            elif isinstance(entry, str) and entry.strip():
                names.append(entry.strip())
    return names


def _matches_credit_name(
    raw_clean: str,
    norm_query: str,
    compact_query: str,
    person_name: str,
) -> bool:
    """Match an actor or director name conservatively against the normalized query."""
    norm_name = normalize_search_text(person_name)
    compact_name = norm_name.replace(" ", "")
    if not norm_name:
        return False
    if len(compact_query) < 4:
        return norm_query in [tok for tok in norm_name.split() if tok]
    if (
        raw_clean.lower() in person_name.lower()
        or norm_query in norm_name
        or compact_query in compact_name
    ):
        return True
    return _score_fuzzy_title(norm_query, compact_query, person_name) is not None


def _fetch_credit_match_ids(
    filtered_qs: QuerySet,
    raw_clean: str,
    norm_query: str,
    compact_query: str,
    exclude_ids: Sequence[int],
) -> List[int]:
    """
    Retrieve bounded Tier-3 candidate IDs matching cast or director names in credits_summary.
    Uses a DB text-cast prefilter and verifies extracted person names to avoid matching JSON keys.
    """
    if len(compact_query) < 3:
        return []

    base = filtered_qs.exclude(id__in=exclude_ids) if exclude_ids else filtered_qs
    anchors = _build_anchor_queries(norm_query, compact_query)
    long_anchors = [anc for anc in anchors if len(anc) >= 3]
    prefilter_terms = long_anchors or anchors
    if not prefilter_terms and len(raw_clean) >= 3:
        prefilter_terms = [raw_clean]
    if not prefilter_terms:
        return []

    credit_q = Q(_credits_text__icontains=raw_clean) if len(raw_clean) >= 3 else Q(pk__in=[])
    for anc in prefilter_terms:
        credit_q |= Q(_credits_text__icontains=anc)

    rows = list(
        base.exclude(credits_summary={})
        .annotate(_credits_text=Cast("credits_summary", TextField()))
        .filter(credit_q)
        .order_by("-rating", "-vote_count", "-id")
        .values_list("id", "credits_summary")[:MAX_FUZZY_CANDIDATES]
    )

    matched_ids: List[int] = []
    for mid, credits in rows:
        for person_name in _extract_credit_names(credits):
            if _matches_credit_name(raw_clean, norm_query, compact_query, person_name):
                matched_ids.append(mid)
                break
    return matched_ids


def apply_local_catalogue_search(
    base_qs: QuerySet,
    raw_search: Optional[str],
    order_fields: Sequence[str] = ("-rating", "-vote_count", "-id"),
) -> QuerySet:
    """
    Apply normalized + typo-tolerant tiered search cleanly over `base_qs`.

    Priority tiers:
      0 = Exact normalized title match
      1 = Title substring match
      2 = Bounded fuzzy title match
      3 = Overview match
    Deduplicates by Movie.id and preserves `order_fields` within each tier.
    """
    raw_clean = collapse_whitespace(raw_search)
    if not raw_clean:
        return base_qs.order_by(*order_fields)

    norm_query = normalize_search_text(raw_clean)
    compact_query = norm_query.replace(" ", "")

    # Pure punctuation input (e.g. "!!!") yields no valid query tokens
    if not norm_query:
        return base_qs.none()

    # Collapse any M2M joins from prior filters onto distinct Movie rows cleanly
    clean_pool = Movie.objects.filter(id__in=base_qs.values("id")).prefetch_related("genres")

    # Very short 1-char query: conservative title exact/prefix match only (no overview/fuzzy flood)
    if len(compact_query) == 1:
        short_qs = clean_pool.filter(
            Q(title__iexact=raw_clean) | Q(title__istartswith=raw_clean)
        ).annotate(
            _search_tier=Case(
                When(title__iexact=raw_clean, then=Value(0)),
                default=Value(1),
                output_field=IntegerField(),
            ),
            _fuzzy_rank=Value(0, output_field=IntegerField()),
        )
        return short_qs.order_by("_search_tier", "_fuzzy_rank", *order_fields)

    # Tier 0/1 SQL candidates: literal title matches + short prefix/normalized candidates
    raw_title_ids = set(
        clean_pool.filter(title__icontains=raw_clean).values_list("id", flat=True)[:MAX_FUZZY_CANDIDATES]
    )

    # Also catch punctuation/apostrophe differences that missed literal `icontains`
    normalized_candidate_rows = _fetch_bounded_title_candidates(
        filtered_qs=clean_pool,
        raw_clean=raw_clean,
        norm_query=norm_query,
        compact_query=compact_query,
        exclude_ids=[],
    )

    exact_norm_ids: List[int] = []
    substring_norm_ids: List[int] = []
    fuzzy_scored: List[Tuple[int, float]] = []

    seen_classified = set()
    # First inspect exact/raw literal title rows if tiny enough, or query exact SQL separately
    for mid, title in list(clean_pool.filter(id__in=raw_title_ids).values_list("id", "title")) + normalized_candidate_rows:
        if mid in seen_classified:
            continue
        seen_classified.add(mid)
        norm_title = normalize_search_text(title)
        compact_title = norm_title.replace(" ", "")

        if norm_title == norm_query or (len(compact_query) >= 4 and compact_title == compact_query):
            exact_norm_ids.append(mid)
            continue

        if (
            raw_clean.lower() in (title or "").lower()
            or norm_query in norm_title
            or (len(compact_query) >= 4 and compact_query in compact_title)
        ):
            substring_norm_ids.append(mid)
            continue

        score = _score_fuzzy_title(norm_query, compact_query, title or "")
        if score is not None:
            fuzzy_scored.append((mid, score))

    # Multi-word query: require significant overview tokens to guard short/ambiguous queries
    sig_overview_tokens = [
        t for t in norm_query.split() if len(t) >= 3 and t not in STOPWORDS
    ]

    fuzzy_scored.sort(key=lambda item: -item[1])
    fuzzy_ids = [mid for mid, _ in fuzzy_scored]
    fuzzy_rank_map: Dict[int, int] = {mid: idx for idx, (mid, _) in enumerate(fuzzy_scored)}

    # Overview filter: avoid overly noisy <=2-char hits
    overview_q = Q(overview__icontains=raw_clean) if len(compact_query) >= 3 else Q(pk__in=[])
    if len(sig_overview_tokens) >= 2 and len(compact_query) >= 5:
        all_tokens_overview_q = Q()
        for tok in sig_overview_tokens:
            all_tokens_overview_q &= Q(overview__icontains=tok)
        overview_q |= all_tokens_overview_q

    combined_q = Q(title__icontains=raw_clean) | overview_q
    matched_norm_ids = exact_norm_ids + substring_norm_ids + fuzzy_ids
    matched_credit_ids = _fetch_credit_match_ids(
        clean_pool,
        raw_clean,
        norm_query,
        compact_query,
        matched_norm_ids,
    )
    all_matched_ids = matched_norm_ids + matched_credit_ids
    if all_matched_ids:
        combined_q |= Q(id__in=all_matched_ids)

    tier_whens: List[When] = []
    if exact_norm_ids:
        tier_whens.append(When(id__in=exact_norm_ids, then=Value(0)))
    tier_whens.append(When(title__iexact=raw_clean, then=Value(0)))

    if substring_norm_ids:
        tier_whens.append(When(id__in=substring_norm_ids, then=Value(1)))
    tier_whens.append(When(title__icontains=raw_clean, then=Value(1)))

    if fuzzy_ids:
        tier_whens.append(When(id__in=fuzzy_ids, then=Value(2)))

    fuzzy_rank_whens = [
        When(id=mid, then=Value(rank)) for mid, rank in fuzzy_rank_map.items()
    ]
    fuzzy_rank_expr = (
        Case(*fuzzy_rank_whens, default=Value(0), output_field=IntegerField())
        if fuzzy_rank_whens
        else Value(0, output_field=IntegerField())
    )

    result_qs = clean_pool.filter(combined_q).annotate(
        _search_tier=Case(*tier_whens, default=Value(3), output_field=IntegerField()),
        _fuzzy_rank=fuzzy_rank_expr,
    )

    return result_qs.order_by("_search_tier", "_fuzzy_rank", *order_fields)
