"""
Personalized Recommendation Engine for Flick Catalogue Intelligence.

Workstream 1:
- PersonalizedRecommendationEngine:
  - get_recommendations(
      user: User,
      limit: int = 20,
      offset: int = 0,
      exclude_movie_ids: Optional[Set[int]] = None,
      min_quality: float = 0.0,
      apply_diversity: bool = True,
      shelf_context: Optional[str] = None
    ) -> Dict[str, Any]
  - Identity & Account Isolation:
    - Resolves canonical identity: actor_ids = IdentityLinkingService.get_all_actor_ids_for_user(user).
    - Strict account isolation: No interactions or exposures from other accounts leak into scoring.
  - Candidate Pool:
    - Movie.objects.filter(display_ready=True, recommendable=True, provenance__in=['tmdb_catalogue', 'manual_curated']).
  - Content-based Scoring:
    - Combines learned_weights['genres'], learned_weights['tags'], learned_weights['keywords'].
    - Negative penalties for disliked attributes.
    - Bayesian quality bonus based on rating, vote_count, and release_date.
    - True 14-day half-life fatigue penalty from MovieExposure for user_id__in=actor_ids.
  - Confidence & Honest Cold-Start:
    - HIGH (>=10 interactions), MEDIUM (3-9 interactions), LOW (1-2 interactions), COLD_START (0 interactions).
    - For COLD_START, Bayesian quality ranking with confidence='COLD_START' and explanation:
      'Editorial Selection: Highly rated in the Flick collection'.
  - Diversity & Novelty:
    - Max 3 movies per primary genre in top 15 when apply_diversity=True.
  - Grounded Explanations:
    - {'reason': str, 'matched_signals': list, 'confidence': str}.
  - Return contract:
    - {'movies': [list of annotated movies], 'confidence': str, 'total_candidates': int, 'user_id': user.id}.
"""

from __future__ import annotations

import collections
import datetime
import logging
import math
from typing import Any, Dict, List, Optional, Sequence, Set, Tuple, Union

from types import SimpleNamespace
from django.contrib.auth import get_user_model
from django.db import models
from django.utils import timezone

from core.models import (
    InteractionLog,
    Match,
    Movie,
    Swipe,
    UserMovieExposure,
    UserTasteProfile,
    WatchlistItem,
)

logger = logging.getLogger(__name__)

# Standard TMDB genre ID to canonical name mapping
TMDB_GENRE_MAP: Dict[int, str] = {
    28: "Action",
    12: "Adventure",
    16: "Animation",
    35: "Comedy",
    80: "Crime",
    99: "Documentary",
    18: "Drama",
    10751: "Family",
    14: "Fantasy",
    36: "History",
    27: "Horror",
    10402: "Music",
    9648: "Mystery",
    10749: "Romance",
    878: "Science Fiction",
    10770: "TV Movie",
    53: "Thriller",
    10752: "War",
    37: "Western",
}

# Canonical Era Definitions
ERA_BOUNDARIES = {
    "before_1990": (0, 1989),
    "pre_1990": (0, 1989),
    "classic": (0, 1989),
    "1970s": (1970, 1979),
    "1980s": (1980, 1989),
    "90s": (1990, 1999),
    "1990s": (1990, 1999),
    "2000s": (2000, 2009),
    "2010s": (2010, 2019),
    "recent": (2020, 2099),
    "2020s": (2020, 2099),
}


def _pluralize_genre(name: str) -> str:
    """Returns a natural plural or collective phrase for a genre name."""
    n = name.strip()
    low = n.lower()
    if low in ("thriller", "drama", "western", "romance"):
        return f"{n}s" if not n.endswith("s") else n
    if low == "comedy":
        return "Comedies"
    if low == "mystery":
        return "Mysteries"
    if low == "documentary":
        return "Documentaries"
    if low in ("action", "crime", "horror", "fantasy", "war", "animation", "music", "history"):
        return f"{n} films"
    if low in ("science fiction", "sci-fi"):
        return "Sci-Fi films"
    if n.endswith("s"):
        return n
    return f"{n}s"


# Monkeypatch Movie to safely support dictionary access if needed by callers/tests
if not hasattr(Movie, "__getitem__"):
    def _movie_getitem(self: Movie, key: str) -> Any:
        if hasattr(self, key):
            return getattr(self, key)
        raise KeyError(key)
    Movie.__getitem__ = _movie_getitem  # type: ignore

if not hasattr(Movie, "get"):
    def _movie_get(self: Movie, key: str, default: Any = None) -> Any:
        return getattr(self, key, default)
    Movie.get = _movie_get  # type: ignore

if not hasattr(Movie, "__contains__"):
    def _movie_contains(self: Movie, key: str) -> bool:
        return hasattr(self, key)
    Movie.__contains__ = _movie_contains  # type: ignore


class PersonalizedRecommendationEngine:
    """
    Centralized recommendation engine for Flick.
    Implements multi-signal scoring, Bayesian quality ranking, fatigue suppression,
    genre diversity clamping, grounded explanations, and honest cold-start fallbacks.
    """

    # Scoring constants
    BAYESIAN_MIN_VOTES_GENERAL: int = 500
    BAYESIAN_MIN_VOTES_CLASSIC: int = 100
    BAYESIAN_CATALOG_MEAN_NORMALIZED: float = 0.68  # 6.8 / 10.0
    CLASSIC_CUTOFF_YEAR: int = 1990
    FATIGUE_HALF_LIFE_DAYS: float = 14.0
    FATIGUE_UNIT_WEIGHT: float = 5.0
    MAX_FATIGUE: float = 15.0

    @classmethod
    def _resolve_user(cls, user_or_id: Any) -> Any:
        """Resolves a User instance from either a User instance or user ID."""
        if isinstance(user_or_id, (int, str)):
            User = get_user_model()
            return User.objects.get(id=int(user_or_id))
        return user_or_id

    @classmethod
    def get_actor_ids(cls, user: Any) -> List[int]:
        """
        Resolves canonical user and all linked guest actor IDs using IdentityLinkingService.
        Enforces strict account isolation.
        """
        try:
            from core.services.identity_linking import IdentityLinkingService
            return IdentityLinkingService.get_all_actor_ids_for_user(user)
        except Exception:
            user_id = user.id if hasattr(user, "id") else int(user)
            actor_ids = [user_id]
            try:
                from core.models import UserIdentityLink
                linked = list(
                    UserIdentityLink.objects.filter(canonical_user_id=user_id).values_list(
                        "linked_actor_id", flat=True
                    )
                )
                actor_ids.extend(linked)
            except Exception:
                pass
            return list(dict.fromkeys(int(aid) for aid in actor_ids))

    @classmethod
    def compute_bayesian_quality(
        cls,
        vote_average: Union[float, int, None],
        vote_count: Union[int, None],
        release_date: Optional[datetime.date] = None,
    ) -> float:
        """
        Computes Bayesian quality bonus in [0.0, 10.0]:
        S_quality = 10.0 * [ (v / (v + m)) * (R / 10.0) + (m / (v + m)) * C ]
        """
        r_raw = min(10.0, max(0.0, float(vote_average or 0.0)))
        v = max(0, int(vote_count or 0))

        is_classic = False
        if release_date:
            try:
                is_classic = release_date.year < cls.CLASSIC_CUTOFF_YEAR
            except (AttributeError, ValueError):
                pass

        m = cls.BAYESIAN_MIN_VOTES_CLASSIC if is_classic else cls.BAYESIAN_MIN_VOTES_GENERAL
        c = cls.BAYESIAN_CATALOG_MEAN_NORMALIZED

        denom = v + m
        if denom <= 0:
            return 10.0 * c

        term1 = (v / denom) * (r_raw / 10.0)
        term2 = (m / denom) * c
        bayesian_score = 10.0 * (term1 + term2)
        return min(10.0, max(0.0, bayesian_score))

    @classmethod
    def get_user_exposures(cls, actor_ids: List[int]) -> Dict[int, Any]:
        """
        Fetches UserMovieExposure records strictly isolated to user_id__in=actor_ids,
        merging counts and latest exposure timestamps across multiple linked actors.
        """
        if not actor_ids:
            return {}

        exposure_map: Dict[int, Any] = {}
        try:
            exps = UserMovieExposure.objects.filter(user_id__in=actor_ids)
        except Exception as exc:
            logger.warning("Failed to query UserMovieExposure for actors=%s: %s", actor_ids, exc)
            return exposure_map

        for exp in exps:
            m_id = getattr(exp, "movie_id", None) or getattr(getattr(exp, "movie", None), "id", None)
            if m_id is None:
                continue
            existing = exposure_map.get(m_id)
            if existing is None:
                exposure_map[m_id] = exp
                continue

            cur_count = getattr(existing, "exposed_count", 0) or 0
            add_count = getattr(exp, "exposed_count", 0) or 0
            cur_ts = getattr(existing, "last_exposed_at", None)
            new_ts = getattr(exp, "last_exposed_at", None)
            if cur_ts is not None and new_ts is not None:
                latest_ts = max(cur_ts, new_ts)
            else:
                latest_ts = cur_ts if cur_ts is not None else new_ts

            exposure_map[m_id] = SimpleNamespace(
                movie_id=m_id,
                exposed_count=cur_count + add_count,
                last_exposed_at=latest_ts,
            )

        return exposure_map

    @classmethod
    def compute_fatigue_penalty(
        cls,
        exposure: Optional[Any],
        now: Optional[datetime.datetime] = None,
    ) -> float:
        """
        Calculates 14-day half-life fatigue penalty:
        decay = 2 ** (-delta_t / 14.0)
        penalty = min(15.0, 5.0 * count * decay)
        """
        if exposure is None:
            return 0.0

        if now is None:
            now = timezone.now()

        count = getattr(exposure, "exposed_count", 1) or 1
        last_exposed = getattr(exposure, "last_exposed_at", None)

        if last_exposed:
            delta_t = max(0.0, (now - last_exposed).total_seconds() / 86400.0)
            decay = 2.0 ** (-delta_t / cls.FATIGUE_HALF_LIFE_DAYS)
            penalty = cls.FATIGUE_UNIT_WEIGHT * count * decay
        else:
            penalty = cls.FATIGUE_UNIT_WEIGHT * count

        return min(cls.MAX_FATIGUE, max(0.0, penalty))

    @classmethod
    def get_primary_genre(
        cls,
        movie: Movie,
        preferred_genre_weights: Optional[Dict[str, float]] = None,
    ) -> str:
        """
        Extracts the primary canonical genre name for diversity clamping.
        When preferred_genre_weights is provided, selects the movie's genre with the
        strongest positive taste signal so TMDB's alphabetical/first 'Drama' ordering
        doesn't mask a user's actual genre affinity (e.g. Science Fiction).
        """
        genre_names: List[str] = []
        try:
            for g in movie.genres.all():
                if g.name:
                    genre_names.append(str(g.name).strip())
        except Exception:
            pass

        if not genre_names and movie.tmdb_genre_ids:
            for gid in movie.tmdb_genre_ids:
                if gid in TMDB_GENRE_MAP:
                    genre_names.append(TMDB_GENRE_MAP[gid])

        if not genre_names:
            return "General"

        if preferred_genre_weights:
            ranked = sorted(
                genre_names,
                key=lambda g_name: (preferred_genre_weights.get(g_name, 0.0), -genre_names.index(g_name)),
                reverse=True,
            )
            if preferred_genre_weights.get(ranked[0], 0.0) > 0.0:
                return ranked[0]

        return genre_names[0]

    @classmethod
    def determine_movie_era(cls, release_date: Optional[datetime.date]) -> Optional[str]:
        """Determines the era label for a movie release date."""
        if not release_date:
            return None
        year = getattr(release_date, "year", None)
        if year is None:
            return None

        if year < 1990:
            return "classic"
        elif 1990 <= year <= 1999:
            return "1990s"
        elif 2000 <= year <= 2009:
            return "2000s"
        elif 2010 <= year <= 2019:
            return "2010s"
        else:
            return "recent"

    @classmethod
    def generate_explanation(
        cls,
        confidence: str,
        liked_genres: List[str],
        liked_tags: List[str],
        liked_keywords: List[str],
        matched_era: Optional[str],
        liked_directors: Optional[List[str]] = None,
        liked_cast: Optional[List[str]] = None,
        semantic_similarity: Optional[float] = None,
    ) -> Dict[str, Any]:
        """
        Generates a grounded explanation dictionary:
        {'reason': str, 'matched_signals': list, 'confidence': str}.
        """
        if confidence == "COLD_START":
            return {
                "reason": "Editorial Selection: Highly rated in the Flick collection",
                "matched_signals": [],
                "confidence": "COLD_START",
            }

        directors_list = list(liked_directors or [])
        cast_list = list(liked_cast or [])

        matched_signals: List[str] = []
        matched_signals.extend(liked_genres)
        matched_signals.extend(liked_tags)
        matched_signals.extend(liked_keywords)
        matched_signals.extend(directors_list)
        matched_signals.extend(cast_list)
        if matched_era:
            matched_signals.append(matched_era)
        has_semantic_match = semantic_similarity is not None and semantic_similarity >= 0.30
        if has_semantic_match:
            matched_signals.append("thematic plot similarity")

        # Build grounded reason string
        reason = ""
        top_genre = liked_genres[0] if liked_genres else None
        top_tag = liked_tags[0] if liked_tags else None
        top_keyword = liked_keywords[0] if liked_keywords else None
        top_director = directors_list[0] if directors_list else None
        top_cast = cast_list[0] if cast_list else None

        if top_genre and top_director:
            reason = f"Because you liked {_pluralize_genre(top_genre)} directed by {top_director}"
            if matched_era:
                reason += f" • Strong alignment with your preferred era ({matched_era})"
        elif top_genre and (top_tag or top_keyword):
            feature = top_tag if top_tag else top_keyword
            reason = f"Because you liked {_pluralize_genre(top_genre)} with {feature}"
            if matched_era:
                reason += f" • Strong alignment with your preferred era ({matched_era})"
        elif top_genre and top_cast:
            reason = f"Because you liked {_pluralize_genre(top_genre)} starring {top_cast}"
        elif top_director:
            reason = f"From director {top_director}, matching your recent favorites"
        elif top_genre:
            if len(liked_genres) >= 2:
                reason = f"Because you liked {_pluralize_genre(liked_genres[0])} and {_pluralize_genre(liked_genres[1])}"
            else:
                reason = f"Because you liked {_pluralize_genre(top_genre)}"
            if matched_era:
                reason += f" • Strong alignment with your preferred era ({matched_era})"
        elif top_cast:
            reason = f"Featuring {top_cast} from films you've enjoyed"
        elif matched_era:
            reason = f"Strong alignment with your preferred era ({matched_era})"
            if top_tag:
                reason += f" featuring {top_tag}"
        elif top_tag:
            reason = f"Because you liked films featuring {top_tag}"
        elif top_keyword:
            reason = f"Because you liked stories exploring {top_keyword}"
        elif has_semantic_match:
            reason = "Thematically similar to movies you've enjoyed"
        else:
            reason = "Recommended based on your taste profile"

        return {
            "reason": reason,
            "matched_signals": matched_signals,
            "confidence": confidence,
        }

    @staticmethod
    def _saturated_channel_score(
        matched_pairs: List[Tuple[str, float]],
        saturation_scale: float,
        diminishing_base: float = 0.55,
    ) -> float:
        """
        Compute bounded contribution from positive matched features with smooth
        tanh saturation per feature and geometric decay across overlapping attributes.
        Prevents high-frequency genres (e.g. Drama) or tag-heavy films from drowning
        quality, creator affinity, and fatigue.
        """
        if not matched_pairs:
            return 0.0
        ordered = sorted(matched_pairs, key=lambda pair: pair[1], reverse=True)
        total = 0.0
        for idx, (_, raw_w) in enumerate(ordered):
            saturated = math.tanh(float(raw_w) / saturation_scale) * saturation_scale
            total += saturated * (diminishing_base ** idx)
        return total

    @classmethod
    def get_excluded_movie_ids_for_actors(
        cls,
        actor_ids: Sequence[int],
        *,
        include_disliked: bool = True,
        include_watched: bool = True,
        include_swiped: bool = False,
        include_matched: bool = False,
    ) -> Set[int]:
        """
        Resolve movie IDs to automatically exclude for a set of canonical/linked actor IDs:
        - Explicitly disliked movies (latest Swipe reaction == DISLIKE)
        - Watched WatchlistItem movies
        - Optionally all Swiped or Matched movies (used by Solo Quick-Pick / interactive decks).
        """
        if not actor_ids:
            return set()
        excluded: Set[int] = set()

        if include_swiped:
            excluded.update(
                Swipe.objects.filter(user_id__in=actor_ids).values_list("movie_id", flat=True)
            )
        elif include_disliked:
            latest_by_movie: Dict[int, str] = {}
            for mid, reaction in (
                Swipe.objects.filter(user_id__in=actor_ids)
                .order_by("created_at", "id")
                .values_list("movie_id", "reaction")
            ):
                latest_by_movie[int(mid)] = reaction
            excluded.update(mid for mid, r in latest_by_movie.items() if r == Swipe.DISLIKE)

        if include_watched:
            excluded.update(
                WatchlistItem.objects.filter(user_id__in=actor_ids, watched=True)
                .values_list("movie_id", flat=True)
            )

        if include_matched:
            excluded.update(
                Match.objects.filter(
                    models.Q(session__host_id__in=actor_ids) | models.Q(session__guest_id__in=actor_ids)
                ).values_list("movie_id", flat=True)
            )

        return excluded

    @classmethod
    def load_user_taste_context(cls, user: Any) -> Dict[str, Any]:
        """Resolve canonical user identity, confidence tier, taste weights, exclusions, and exposures."""
        canonical_user = cls._resolve_user(user)
        canonical_user_id = canonical_user.id
        actor_ids = cls.get_actor_ids(canonical_user)

        interaction_count = InteractionLog.objects.filter(user_id__in=actor_ids).count()
        swipe_count = Swipe.objects.filter(user_id__in=actor_ids).count()
        total_interactions = max(interaction_count, swipe_count)

        if total_interactions >= 10:
            confidence = "HIGH"
        elif total_interactions >= 3:
            confidence = "MEDIUM"
        elif total_interactions >= 1:
            confidence = "LOW"
        else:
            confidence = "COLD_START"

        taste_profile = UserTasteProfile.objects.filter(user_id=canonical_user_id).first()
        learned_weights: Dict[str, Any] = {}
        if taste_profile and isinstance(taste_profile.learned_weights, dict):
            learned_weights = taste_profile.learned_weights

        genre_weights: Dict[str, float] = {}
        tag_weights: Dict[str, float] = {}
        keyword_weights: Dict[str, float] = {}
        director_weights: Dict[str, float] = {}
        cast_weights: Dict[str, float] = {}

        if isinstance(learned_weights.get("genres"), dict):
            genre_weights = {str(k): float(v) for k, v in learned_weights["genres"].items()}
        if isinstance(learned_weights.get("tags"), dict):
            tag_weights = {str(k): float(v) for k, v in learned_weights["tags"].items()}
        if isinstance(learned_weights.get("keywords"), dict):
            keyword_weights = {str(k): float(v) for k, v in learned_weights["keywords"].items()}
        if isinstance(learned_weights.get("directors"), dict):
            director_weights = {str(k): float(v) for k, v in learned_weights["directors"].items()}
        if isinstance(learned_weights.get("cast"), dict):
            cast_weights = {str(k): float(v) for k, v in learned_weights["cast"].items()}

        if not (genre_weights or tag_weights or keyword_weights or director_weights or cast_weights) and learned_weights:
            for k, v in learned_weights.items():
                if isinstance(v, (int, float)):
                    keyword_weights[str(k)] = float(v)

        def _has_nonzero_weights(weight_dict: Dict[str, float]) -> bool:
            for val in weight_dict.values():
                try:
                    if abs(float(val)) > 1e-9:
                        return True
                except (TypeError, ValueError):
                    pass
            return False

        from core.services.embeddings import is_valid_vector

        semantic_embedding: Optional[List[float]] = None
        if taste_profile and is_valid_vector(getattr(taste_profile, "semantic_embedding", None)):
            semantic_embedding = [float(x) for x in taste_profile.semantic_embedding]

        has_taste_data = any(
            _has_nonzero_weights(d)
            for d in (genre_weights, tag_weights, keyword_weights, director_weights, cast_weights)
        ) or (semantic_embedding is not None)
        # Empty or neutralized learned_weights must report honest COLD_START rather than false confidence
        is_cold_start = (confidence == "COLD_START") or (not has_taste_data)
        if is_cold_start:
            confidence = "COLD_START"

        preferred_eras: List[str] = []
        hard_exclusions: Dict[str, Any] = {}
        if taste_profile:
            if isinstance(taste_profile.default_eras, list):
                preferred_eras = [str(e).lower() for e in taste_profile.default_eras]
            if isinstance(taste_profile.hard_exclusions, dict):
                hard_exclusions = taste_profile.hard_exclusions

        excluded_genre_ids: Set[int] = set()
        if "excluded_genre_ids" in hard_exclusions and isinstance(hard_exclusions["excluded_genre_ids"], list):
            excluded_genre_ids = {int(gid) for gid in hard_exclusions["excluded_genre_ids"]}

        return {
            "canonical_user": canonical_user,
            "canonical_user_id": canonical_user_id,
            "actor_ids": actor_ids,
            "confidence": confidence,
            "is_cold_start": is_cold_start,
            "genre_weights": genre_weights,
            "tag_weights": tag_weights,
            "keyword_weights": keyword_weights,
            "director_weights": director_weights,
            "cast_weights": cast_weights,
            "semantic_embedding": semantic_embedding,
            "preferred_eras": preferred_eras,
            "excluded_genre_ids": excluded_genre_ids,
            "exposure_map": cls.get_user_exposures(actor_ids),
            "now": timezone.now(),
        }

    @classmethod
    def score_movie_for_context(
        cls,
        movie: Movie,
        ctx: Dict[str, Any],
        *,
        min_quality: float = 0.0,
    ) -> Optional[Dict[str, Any]]:
        """Score a single candidate movie against a preloaded user taste context."""
        from core.services.taste_engine import TasteEngineService

        excluded_genre_ids: Set[int] = ctx.get("excluded_genre_ids") or set()
        if excluded_genre_ids:
            movie_genre_ids = set()
            if movie.tmdb_genre_ids:
                movie_genre_ids.update(int(gid) for gid in movie.tmdb_genre_ids)
            try:
                for g in movie.genres.all():
                    if getattr(g, "tmdb_id", None):
                        movie_genre_ids.add(int(g.tmdb_id))
            except Exception:
                pass
            if movie_genre_ids.intersection(excluded_genre_ids):
                return None

        quality_bonus = cls.compute_bayesian_quality(
            vote_average=movie.rating,
            vote_count=movie.vote_count,
            release_date=movie.release_date,
        )

        if min_quality > 0.0:
            movie_rating = float(movie.rating or 0.0)
            if quality_bonus < min_quality and movie_rating < min_quality:
                return None

        exp = ctx["exposure_map"].get(movie.id)
        fatigue_penalty = cls.compute_fatigue_penalty(exp, now=ctx["now"])

        movie_genres: Set[str] = set()
        try:
            for g in movie.genres.all():
                if g.name:
                    movie_genres.add(str(g.name).strip())
        except Exception:
            pass
        if not movie_genres and movie.tmdb_genre_ids:
            for gid in movie.tmdb_genre_ids:
                if gid in TMDB_GENRE_MAP:
                    movie_genres.add(TMDB_GENRE_MAP[gid])

        movie_tags: Set[str] = set()
        try:
            for t in movie.tags.all():
                if t.name:
                    movie_tags.add(str(t.name).strip())
        except Exception:
            pass

        movie_keywords: Set[str] = set()
        try:
            for k in movie.keywords.all():
                if k.name:
                    movie_keywords.add(str(k.name).strip())
        except Exception:
            pass

        movie_directors, movie_cast = TasteEngineService.extract_credits(
            getattr(movie, "credits_summary", None)
        )

        genre_weights: Dict[str, float] = ctx["genre_weights"]
        primary_genre = cls.get_primary_genre(
            movie,
            preferred_genre_weights=None if ctx["is_cold_start"] else genre_weights,
        )
        movie_era = cls.determine_movie_era(movie.release_date)
        decade_bucket = (movie.release_date.year // 10) * 10 if getattr(movie, "release_date", None) else None

        if ctx["is_cold_start"]:
            popularity_tiebreak = math.log1p(max(0, int(movie.vote_count or 0))) * 0.04
            final_score = quality_bonus + popularity_tiebreak - fatigue_penalty
            explanation = cls.generate_explanation(
                confidence="COLD_START",
                liked_genres=[],
                liked_tags=[],
                liked_keywords=[],
                matched_era=None,
            )
        else:
            tag_weights: Dict[str, float] = ctx["tag_weights"]
            keyword_weights: Dict[str, float] = ctx["keyword_weights"]
            director_weights: Dict[str, float] = ctx["director_weights"]
            cast_weights: Dict[str, float] = ctx["cast_weights"]
            preferred_eras: List[str] = ctx["preferred_eras"]

            liked_genres_list: List[Tuple[str, float]] = []
            liked_tags_list: List[Tuple[str, float]] = []
            liked_keywords_list: List[Tuple[str, float]] = []
            liked_directors_list: List[Tuple[str, float]] = []
            liked_cast_list: List[Tuple[str, float]] = []
            negative_penalty = 0.0

            def _partition(names: Sequence[str], wmap: Dict[str, float], neg_mult: float) -> List[Tuple[str, float]]:
                nonlocal negative_penalty
                pos: List[Tuple[str, float]] = []
                for n in names:
                    w = wmap.get(n, 0.0)
                    if w > 0:
                        pos.append((n, w))
                    elif w < 0:
                        negative_penalty += min(8.0, abs(w)) * neg_mult
                pos.sort(key=lambda x: x[1], reverse=True)
                return pos

            liked_genres_list = _partition(list(movie_genres), genre_weights, 1.5)
            liked_tags_list = _partition(list(movie_tags), tag_weights, 1.2)
            liked_keywords_list = _partition(list(movie_keywords), keyword_weights, 1.2)
            liked_directors_list = _partition(movie_directors, director_weights, 1.4)
            liked_cast_list = _partition(movie_cast, cast_weights, 1.1)

            genre_score = cls._saturated_channel_score(liked_genres_list, saturation_scale=7.0, diminishing_base=0.60)
            tag_score = cls._saturated_channel_score(liked_tags_list, saturation_scale=5.0, diminishing_base=0.55)
            keyword_score = cls._saturated_channel_score(liked_keywords_list, saturation_scale=5.0, diminishing_base=0.50)
            director_score = cls._saturated_channel_score(liked_directors_list, saturation_scale=4.0, diminishing_base=0.65)
            cast_score = cls._saturated_channel_score(liked_cast_list, saturation_scale=4.0, diminishing_base=0.50)

            era_bonus = 0.0
            matched_era_str: Optional[str] = None
            if movie_era and preferred_eras:
                if movie_era in preferred_eras or (movie_era == "1990s" and "90s" in preferred_eras):
                    era_bonus = 2.0
                    matched_era_str = movie_era

            popularity_tiebreak = math.log1p(max(0, int(movie.vote_count or 0))) * 0.03

            from core.services.embeddings import cosine_similarity

            semantic_sim: Optional[float] = None
            semantic_score_adj = 0.0
            user_sem_vec = ctx.get("semantic_embedding")
            movie_sem_vec = getattr(movie, "semantic_embedding", None)
            if user_sem_vec and movie_sem_vec:
                semantic_sim = cosine_similarity(user_sem_vec, movie_sem_vec)
                if semantic_sim is not None:
                    if semantic_sim >= 0.0:
                        semantic_score_adj = semantic_sim * 9.0
                    else:
                        semantic_score_adj = semantic_sim * 6.0

            final_score = (
                (genre_score * 2.0)
                + (tag_score * 1.5)
                + (keyword_score * 1.2)
                + (director_score * 2.2)
                + (cast_score * 1.3)
                + (quality_bonus * 0.65)
                + popularity_tiebreak
                + era_bonus
                + semantic_score_adj
                - negative_penalty
                - fatigue_penalty
            )

            explanation = cls.generate_explanation(
                confidence=ctx["confidence"],
                liked_genres=[g for g, _ in liked_genres_list],
                liked_tags=[t for t, _ in liked_tags_list],
                liked_keywords=[k for k, _ in liked_keywords_list],
                matched_era=matched_era_str,
                liked_directors=[d for d, _ in liked_directors_list],
                liked_cast=[c for c, _ in liked_cast_list],
                semantic_similarity=semantic_sim,
            )

        return {
            "movie": movie,
            "score": final_score,
            "quality_bonus": quality_bonus,
            "fatigue_penalty": fatigue_penalty,
            "semantic_similarity": round(semantic_sim, 4) if (not ctx["is_cold_start"] and semantic_sim is not None) else None,
            "primary_genre": primary_genre,
            "movie_genres": movie_genres,
            "movie_directors": set(movie_directors),
            "decade": decade_bucket,
            "explanation": explanation,
        }

    @staticmethod
    def _select_mmr_top_k(
        scored_candidates: List[Dict[str, Any]],
        *,
        top_k: int = 15,
        max_per_genre: int = 3,
        cold_start: bool = False,
    ) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
        """
        Deterministically select top-k items using Soft Maximal Marginal Relevance (MMR)
        while strictly enforcing `max_per_genre` primary genre slots in top-k.
        overflow retains any remaining candidates sorted by base relevance score.
        """
        if not scored_candidates:
            return [], []

        selected: List[Dict[str, Any]] = []
        skipped_by_cap: List[Dict[str, Any]] = []
        remaining = list(scored_candidates)
        genre_counts: collections.defaultdict[str, int] = collections.defaultdict(int)
        director_counts: collections.defaultdict[str, int] = collections.defaultdict(int)
        decade_counts: collections.defaultdict[Optional[int], int] = collections.defaultdict(int)

        penalty_scale = 0.75 if cold_start else 2.2

        while remaining and len(selected) < top_k:
            best_idx: Optional[int] = None
            best_mmr = -float("inf")
            window = min(len(remaining), 120)

            for idx in range(window):
                cand = remaining[idx]
                p_genre = cand["primary_genre"]
                if genre_counts[p_genre] >= max_per_genre:
                    continue

                if not selected:
                    best_idx = idx
                    best_mmr = cand["score"]
                    break

                # Compute similarity penalty against recently selected deck context
                max_genre_jacc = 0.0
                cand_genres = cand.get("movie_genres") or set()
                if cand_genres:
                    for prev in selected[-6:]:
                        prev_genres = prev.get("movie_genres") or set()
                        union_len = len(cand_genres | prev_genres)
                        if union_len > 0:
                            jacc = len(cand_genres & prev_genres) / union_len
                            if jacc > max_genre_jacc:
                                max_genre_jacc = jacc

                director_repeat = sum(1 for d in (cand.get("movie_directors") or set()) if director_counts[d] > 0)
                dec = cand.get("decade")
                decade_repeat = max(0, decade_counts[dec] - 2) if dec is not None else 0

                diversity_penalty = penalty_scale * (
                    (0.80 * max_genre_jacc)
                    + (0.35 * genre_counts[p_genre])
                    + (1.35 * director_repeat)
                    + (0.35 * decade_repeat)
                )
                mmr_score = cand["score"] - diversity_penalty
                if mmr_score > best_mmr:
                    best_mmr = mmr_score
                    best_idx = idx

            if best_idx is None:
                # No eligible candidate within window below genre cap; move first blocked out if cap exhausted
                while remaining and len(selected) < top_k:
                    cand = remaining.pop(0)
                    p_genre = cand["primary_genre"]
                    if genre_counts[p_genre] < max_per_genre:
                        selected.append(cand)
                        genre_counts[p_genre] += 1
                        for d in cand.get("movie_directors") or set():
                            director_counts[d] += 1
                        decade_counts[cand.get("decade")] += 1
                    else:
                        skipped_by_cap.append(cand)
                break

            chosen = remaining.pop(best_idx)
            selected.append(chosen)
            genre_counts[chosen["primary_genre"]] += 1
            for d in chosen.get("movie_directors") or set():
                director_counts[d] += 1
            decade_counts[chosen.get("decade")] += 1

        overflow = skipped_by_cap + remaining
        overflow.sort(
            key=lambda item: (
                item["score"],
                item["quality_bonus"],
                float(item["movie"].rating or 0.0),
                int(item["movie"].vote_count or 0),
                -int(item["movie"].id or 0),
            ),
            reverse=True,
        )
        return selected, overflow

    @classmethod
    def get_recommendations(
        cls,
        user: Any,
        limit: int = 20,
        offset: int = 0,
        exclude_movie_ids: Optional[Set[int]] = None,
        min_quality: float = 0.0,
        apply_diversity: bool = True,
        shelf_context: Optional[str] = None,
        exclude_interacted: bool = False,
    ) -> Dict[str, Any]:
        """
        Generates personalized movie recommendations.

        Arguments:
            user: User instance or user ID.
            limit: Number of recommendations to return (default 20).
            offset: Offset for pagination (default 0).
            exclude_movie_ids: Set of movie IDs to exclude from candidate pool.
            min_quality: Minimum Bayesian quality threshold (0.0 to 10.0).
            apply_diversity: If True, applies Soft MMR diversity + max 3 per primary genre in top 15.
            shelf_context: Optional context string (e.g. 'solo_quick_pick', 'because_you_liked').
            exclude_interacted: When True (or shelf_context=='solo_quick_pick'), also exclude
                all prior Swipes and room Matches for linked actors.

        Returns:
            {
                'movies': [list of annotated movies],
                'confidence': str,
                'total_candidates': int,
                'user_id': user.id
            }
        """
        ctx = cls.load_user_taste_context(user)
        canonical_user_id = ctx["canonical_user_id"]
        actor_ids = ctx["actor_ids"]
        confidence = ctx["confidence"]
        is_cold_start = ctx["is_cold_start"]

        # Automatically exclude disliked & watched movies, plus swiped/matched in interactive contexts
        exclude_all_swipes_matches = exclude_interacted or (shelf_context == "solo_quick_pick")
        auto_excluded_ids = cls.get_excluded_movie_ids_for_actors(
            actor_ids,
            include_disliked=True,
            include_watched=True,
            include_swiped=exclude_all_swipes_matches,
            include_matched=exclude_all_swipes_matches,
        )
        effective_exclude_ids: Set[int] = set(exclude_movie_ids or set()) | auto_excluded_ids

        # Build candidate pool
        candidate_qs = Movie.objects.filter(
            display_ready=True,
            recommendable=True,
            provenance__in=["tmdb_catalogue", "manual_curated"],
        )

        if effective_exclude_ids:
            candidate_qs = candidate_qs.exclude(id__in=effective_exclude_ids)

        # Prefetch genres, tags, keywords for high performance
        candidate_qs = candidate_qs.prefetch_related("genres", "tags", "keywords")

        scored_candidates: List[Dict[str, Any]] = []
        for movie in candidate_qs:
            item = cls.score_movie_for_context(movie, ctx, min_quality=min_quality)
            if item is not None:
                scored_candidates.append(item)

        # Deterministic sorting:
        # Score desc, Bayesian quality desc, rating desc, vote_count desc, movie.id asc
        scored_candidates.sort(
            key=lambda item: (
                item["score"],
                item["quality_bonus"],
                float(item["movie"].rating or 0.0),
                int(item["movie"].vote_count or 0),
                -int(item["movie"].id or 0),
            ),
            reverse=True,
        )

        # Diversity & Novelty Clamping via Soft MMR + max 3 per primary genre in top 15
        if apply_diversity:
            top_15, overflow = cls._select_mmr_top_k(
                scored_candidates,
                top_k=15,
                max_per_genre=3,
                cold_start=is_cold_start,
            )
            total_candidates = len(top_15) + len(overflow)

            safe_offset = max(0, offset)
            safe_limit = max(0, limit)

            if len(top_15) >= 15:
                ranked_items = top_15 + overflow
                paginated_items = ranked_items[safe_offset : safe_offset + safe_limit]
            else:
                if safe_offset < 15:
                    paginated_items = list(top_15[safe_offset : min(15, safe_offset + safe_limit)])
                    needed_overflow = max(0, (safe_offset + safe_limit) - 15)
                    if needed_overflow > 0:
                        paginated_items.extend(overflow[:needed_overflow])
                else:
                    overflow_start = safe_offset - 15
                    paginated_items = list(overflow[overflow_start : overflow_start + safe_limit])
        else:
            ranked_items = scored_candidates
            total_candidates = len(ranked_items)
            safe_offset = max(0, offset)
            safe_limit = max(0, limit)
            paginated_items = ranked_items[safe_offset : safe_offset + safe_limit]

        # Annotate Movie objects
        annotated_movies: List[Movie] = []
        for item in paginated_items:
            m = item["movie"]
            m.explanation = item["explanation"]
            m.score = round(float(item["score"]), 4)
            m.recommendation_score = round(float(item["score"]), 4)
            annotated_movies.append(m)

        return {
            "movies": annotated_movies,
            "confidence": confidence,
            "total_candidates": total_candidates,
            "user_id": canonical_user_id,
        }
