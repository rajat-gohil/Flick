"""
Phase 2 Semantic Embedding Service using Google Gemini (`gemini-embedding-001`).

Generates, stores, normalizes, and compares compact semantic vectors (`256`-dim
unit vectors stored directly on Django models for SQLite/PostgreSQL portability)
with zero runtime Gemini API dependency during user requests.
"""

from __future__ import annotations

import hashlib
import logging
import math
import time
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple

import requests
from django.conf import settings
from django.core.cache import cache
from django.utils import timezone

logger = logging.getLogger(__name__)

DEFAULT_EMBEDDING_MODEL = "gemini-embedding-001"
DEFAULT_EMBEDDING_DIMENSIONS = 256
EMBEDDING_TASK_TYPE = "SEMANTIC_SIMILARITY"
DISLIKE_CENTROID_ALPHA = 0.50
MOOD_VECTOR_CACHE_KEY = "flick:semantic_mood_vectors:v1"
MOOD_VECTOR_CACHE_TTL = 300
MAX_EMBEDDING_TEXT_CHARS = 3000

GEMINI_BATCH_URL_TEMPLATE = (
    "https://generativelanguage.googleapis.com/v1beta/models/{model}:batchEmbedContents"
)

# Canonical cinema vibe prompts for Solo Quick-Pick moods & Room tone alignment
MOOD_EMBEDDING_PROMPTS: Dict[str, str] = {
    "laughing_light": (
        "Comedy, funny, hilarious, witty banter, heartwarming, lighthearted, feel-good "
        "entertainment, slapstick, quirky charming adventure, uplifting laughs, joyful fun."
    ),
    "thrilled_pumped": (
        "High-stakes action, adrenaline rush, relentless chase, heist, spy espionage, "
        "explosive suspense, survival thriller, intense hero mission, gripping excitement."
    ),
    "mind_blown": (
        "Mind-bending psychological mystery, nonlinear narrative twists, time loops, "
        "parallel realities, unreliable narrator, cerebral sci-fi puzzle, simulation, shocking revelation."
    ),
    "unsettled_haunted": (
        "Dark unsettling horror, eerie atmosphere, haunted supernatural dread, psychological terror, "
        "occult curse, sinister mystery, creepy nightmare, tense haunting."
    ),
    "funny": "Funny comedy film with clever humor, sharp jokes, charm, and entertaining warmth.",
    "happy": "Joyful uplifting feel-good story filled with optimism, warmth, comedy, and heart.",
    "uplifted": "Inspiring uplifting cinema about hope, triumph, music, perseverance, and warmth.",
    "feel-good": "Warm comforting feel-good movie with lovable characters, humor, and happy resonance.",
    "exciting": "Fast-paced thrilling adventure with chases, stunts, high stakes, and nonstop momentum.",
    "thrilled": "Edge-of-your-seat thriller packed with danger, adrenaline, pursuit, and high tension.",
    "tense": "Claustrophobic suspenseful tension, paranoia, high-pressure stakes, and nerve-wracking drama.",
    "dark": "Dark bleak brooding neo-noir, grim moral shadows, haunting dread, and gritty realism.",
    "scary": "Frightening horror with supernatural terror, jump scares, monsters, ghosts, and dread.",
    "bleak": "Stark tragic unforgiving drama exploring harsh survival, war, trauma, and despair.",
    "melancholic": "Poignant bittersweet melancholic drama about memory, quiet longing, and gentle grief.",
    "sad": "Deeply moving heartbreaking drama about loss, sacrifice, love, and human sorrow.",
    "moving": "Emotionally resonant character drama with deep empathy, poignant relationships, and catharsis.",
    "emotional": "Heartfelt intense emotional drama centered on family, love, grief, and human connection.",
    "warm": "Gentle affectionate human story full of kindness, romance, nostalgia, and comfort.",
    "nostalgic": "Evocative nostalgic coming-of-age period piece celebrating memory, youth, and bygone eras.",
    "amazed": "Awe-inspiring epic sci-fi and fantasy worldbuilding full of wonder, space, and spectacle.",
    "mind-bending": (
        "Surreal brain-twisting puzzle narrative playing with time, dreams, identity, and perception."
    ),
    "intense": "Visceral high-intensity drama or thriller with gripping performances and heavy emotional stakes.",
}


class EmbeddingConfigurationError(ValueError):
    """Raised when GEMINI_API_KEY or embedding configuration is missing/invalid."""


class EmbeddingAPIError(RuntimeError):
    """Raised when the Gemini embeddings endpoint returns an unrecoverable error."""


def is_valid_vector(vec: Any, expected_dim: Optional[int] = None) -> bool:
    """Return True if `vec` is a finite numeric vector matching optional `expected_dim`."""
    if not isinstance(vec, (list, tuple)) or len(vec) < 2:
        return False
    if expected_dim is not None and len(vec) != expected_dim:
        return False
    for val in vec:
        if isinstance(val, bool) or not isinstance(val, (int, float)):
            return False
        if not math.isfinite(float(val)):
            return False
    return True


def l2_normalize(vec: Optional[Sequence[Any]]) -> Optional[List[float]]:
    """
    L2-normalize a numeric vector cleanly.
    Required for Gemini MRL truncated dimensions (< 3072) before dot-product cosine use.
    """
    if not is_valid_vector(vec):
        return None
    vals = [float(x) for x in vec]  # type: ignore[arg-type]
    norm_sq = sum(x * x for x in vals)
    if norm_sq <= 1e-24 or not math.isfinite(norm_sq):
        return None
    norm = math.sqrt(norm_sq)
    return [round(x / norm, 7) for x in vals]


def cosine_similarity(
    vec_a: Optional[Sequence[Any]],
    vec_b: Optional[Sequence[Any]],
) -> Optional[float]:
    """
    Compute cosine similarity in [-1.0, 1.0] safely across equal-dimension vectors.
    Returns None if either vector is missing, mismatched, or degenerate.
    """
    if not is_valid_vector(vec_a) or not is_valid_vector(vec_b):
        return None
    if len(vec_a) != len(vec_b):  # type: ignore[arg-type]
        return None

    dot = 0.0
    norm_a_sq = 0.0
    norm_b_sq = 0.0
    for a_raw, b_raw in zip(vec_a, vec_b):  # type: ignore[arg-type]
        a = float(a_raw)
        b = float(b_raw)
        dot += a * b
        norm_a_sq += a * a
        norm_b_sq += b * b

    if norm_a_sq <= 1e-24 or norm_b_sq <= 1e-24:
        return None

    sim = dot / math.sqrt(norm_a_sq * norm_b_sq)
    if not math.isfinite(sim):
        return None
    return max(-1.0, min(1.0, sim))


def compute_weighted_centroid(
    net_movie_weights: Sequence[Tuple[Sequence[Any], float]],
    *,
    dislike_alpha: float = DISLIKE_CENTROID_ALPHA,
) -> Optional[List[float]]:
    """
    Build an L2-normalized semantic taste vector from per-movie net decayed weights.
    Positive weights pull toward liked film neighborhoods; negative weights push away
    with attenuation factor `dislike_alpha` (so dislikes don't drown positive affinity).
    """
    acc: Optional[List[float]] = None
    dim: Optional[int] = None

    for vec, raw_w in net_movie_weights:
        if not is_valid_vector(vec):
            continue
        try:
            w = float(raw_w)
        except (TypeError, ValueError):
            continue
        if abs(w) <= 1e-9 or not math.isfinite(w):
            continue

        scaled_w = w if w > 0 else (w * dislike_alpha)
        if dim is None:
            dim = len(vec)
            acc = [0.0] * dim
        elif len(vec) != dim:
            continue

        assert acc is not None
        for idx, val in enumerate(vec):
            acc[idx] += float(val) * scaled_w

    if acc is None:
        return None
    return l2_normalize(acc)


def build_movie_embedding_text(movie: Any) -> str:
    """
    Assemble deterministic cinema-rich text for movie semantic embedding without PII.
    """
    from core.services.recommendation_engine import TMDB_GENRE_MAP
    from core.services.taste_engine import TasteEngineService

    title = str(getattr(movie, "title", "") or "").strip()
    parts: List[str] = []
    rel = getattr(movie, "release_date", None)
    year_str = str(rel.year) if hasattr(rel, "year") else (str(rel)[:4] if rel else "")
    if title:
        parts.append(f"Title: {title}" + (f" ({year_str})" if year_str else ""))

    lang = str(getattr(movie, "original_language", "") or "").strip()
    if lang:
        parts.append(f"Original Language: {lang}")

    genres: List[str] = []
    try:
        prefetched = getattr(movie, "_prefetched_objects_cache", None)
        if isinstance(prefetched, dict) and "genres" in prefetched:
            genres = [str(g.name).strip() for g in prefetched["genres"] if getattr(g, "name", None)]
        else:
            genres = [str(g.name).strip() for g in movie.genres.all() if getattr(g, "name", None)]
    except Exception:
        genres = []
    if not genres and getattr(movie, "tmdb_genre_ids", None):
        genres = [TMDB_GENRE_MAP[gid] for gid in movie.tmdb_genre_ids if gid in TMDB_GENRE_MAP]
    if genres:
        parts.append(f"Genres: {', '.join(dict.fromkeys(genres))}")

    tags: List[str] = []
    try:
        prefetched = getattr(movie, "_prefetched_objects_cache", None)
        if isinstance(prefetched, dict) and "tags" in prefetched:
            tags = [str(t.name).strip() for t in prefetched["tags"] if getattr(t, "name", None)]
        else:
            tags = [str(t.name).strip() for t in movie.tags.all() if getattr(t, "name", None)]
    except Exception:
        tags = []
    if tags:
        parts.append(f"Moods & Tags: {', '.join(dict.fromkeys(tags[:12]))}")

    keywords: List[str] = []
    try:
        prefetched = getattr(movie, "_prefetched_objects_cache", None)
        if isinstance(prefetched, dict) and "keywords" in prefetched:
            keywords = [str(k.name).strip() for k in prefetched["keywords"] if getattr(k, "name", None)]
        else:
            keywords = [str(k.name).strip() for k in movie.keywords.all() if getattr(k, "name", None)]
    except Exception:
        keywords = []
    if keywords:
        parts.append(f"Themes & Keywords: {', '.join(dict.fromkeys(keywords[:18]))}")

    directors, cast = TasteEngineService.extract_credits(getattr(movie, "credits_summary", None))
    if directors:
        parts.append(f"Directed by: {', '.join(directors[:3])}")
    if cast:
        parts.append(f"Starring: {', '.join(cast[:6])}")

    overview = str(getattr(movie, "overview", "") or "").strip()
    if overview:
        parts.append(f"Synopsis: {overview}")

    combined = "\n".join(parts).strip()
    return combined[:MAX_EMBEDDING_TEXT_CHARS]


def compute_source_hash(
    text: str,
    *,
    model: str = DEFAULT_EMBEDDING_MODEL,
    dimensions: int = DEFAULT_EMBEDDING_DIMENSIONS,
    task_type: str = EMBEDDING_TASK_TYPE,
) -> str:
    payload = f"{model}:{dimensions}:{task_type}:{text}"
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def _configured_api_key(override: Optional[str] = None) -> str:
    key = (override if override is not None else getattr(settings, "GEMINI_API_KEY", "")) or ""
    key = key.strip()
    if not key or key == "your-gemini-api-key-here":
        return ""
    return key


class GeminiEmbeddingClient:
    """
    Lightweight REST client for Google Gemini `batchEmbedContents` with retry/backoff,
    free-tier TPM chunking, and strict manual L2 normalization on truncated dimensions.
    """

    def __init__(
        self,
        *,
        api_key: Optional[str] = None,
        model: Optional[str] = None,
        dimensions: Optional[int] = None,
        timeout: Tuple[float, float] = (5.0, 30.0),
        max_retries: int = 3,
    ):
        resolved_key = _configured_api_key(api_key)
        if not resolved_key:
            raise EmbeddingConfigurationError(
                "GEMINI_API_KEY is missing or unconfigured. Set GEMINI_API_KEY to compute embeddings."
            )
        self.api_key = resolved_key
        self.model = (
            model or getattr(settings, "GEMINI_EMBEDDING_MODEL", DEFAULT_EMBEDDING_MODEL) or DEFAULT_EMBEDDING_MODEL
        ).strip()
        self.dimensions = int(
            dimensions or getattr(settings, "GEMINI_EMBEDDING_DIMENSIONS", DEFAULT_EMBEDDING_DIMENSIONS)
        )
        self.timeout = timeout
        self.max_retries = max(0, int(max_retries))

    @property
    def model_signature(self) -> str:
        return f"{self.model}:{self.dimensions}"

    def embed_batch(
        self,
        texts: Sequence[str],
        *,
        task_type: str = EMBEDDING_TASK_TYPE,
    ) -> List[List[float]]:
        if not texts:
            return []

        url = GEMINI_BATCH_URL_TEMPLATE.format(model=self.model)
        headers = {
            "Content-Type": "application/json",
            "x-goog-api-key": self.api_key,
        }
        payload = {
            "requests": [
                {
                    "model": f"models/{self.model}",
                    "content": {"parts": [{"text": str(t or " ")}]},
                    "taskType": task_type,
                    "outputDimensionality": self.dimensions,
                }
                for t in texts
            ]
        }

        last_exc: Optional[Exception] = None
        resp_json: Optional[Dict[str, Any]] = None

        for attempt in range(self.max_retries + 1):
            try:
                resp = requests.post(url, headers=headers, json=payload, timeout=self.timeout)
            except requests.RequestException as exc:
                last_exc = exc
                if attempt >= self.max_retries:
                    raise EmbeddingAPIError(f"Gemini embedding request error: {exc}") from exc
                time.sleep(min(10.0, 1.5 * (2 ** attempt)))
                continue

            if resp.status_code == 200:
                resp_json = resp.json()
                break

            retryable = resp.status_code == 429 or 500 <= resp.status_code < 600
            if retryable and attempt < self.max_retries:
                retry_after_raw = resp.headers.get("Retry-After", "").strip()
                if resp.status_code == 429:
                    delay = min(60.0, 10.0 * (2 ** attempt))
                else:
                    delay = min(15.0, 1.5 * (2 ** attempt))
                if retry_after_raw:
                    try:
                        delay = min(60.0, max(0.5, float(retry_after_raw)))
                    except ValueError:
                        pass
                logger.warning(
                    "Gemini batchEmbedContents HTTP %s (attempt %d/%d); retrying in %.1fs",
                    resp.status_code,
                    attempt + 1,
                    self.max_retries + 1,
                    delay,
                )
                time.sleep(delay)
                continue

            detail = resp.text[:250] if getattr(resp, "text", None) else ""
            raise EmbeddingAPIError(
                f"Gemini batchEmbedContents failed with HTTP {resp.status_code}: {detail}"
            )

        if not isinstance(resp_json, dict) or not isinstance(resp_json.get("embeddings"), list):
            if last_exc:
                raise EmbeddingAPIError(f"Gemini embedding failure: {last_exc}") from last_exc
            raise EmbeddingAPIError("Malformed response from Gemini batchEmbedContents (missing 'embeddings').")

        raw_embeddings = resp_json["embeddings"]
        if len(raw_embeddings) != len(texts):
            raise EmbeddingAPIError(
                f"Expected {len(texts)} embeddings from Gemini, received {len(raw_embeddings)}."
            )

        normalized: List[List[float]] = []
        for idx, item in enumerate(raw_embeddings):
            values = item.get("values") if isinstance(item, dict) else None
            if not is_valid_vector(values, expected_dim=self.dimensions):
                raise EmbeddingAPIError(
                    f"Invalid embedding vector at index {idx} (expected {self.dimensions} dims)."
                )
            unit = l2_normalize(values)
            if unit is None:
                raise EmbeddingAPIError(f"Zero-norm embedding vector at index {idx}.")
            normalized.append(unit)

        return normalized


class SemanticEmbeddingService:
    """High-level orchestration for movie, mood, and user semantic vectors."""

    @classmethod
    def get_mood_vector_map(cls) -> Dict[str, List[float]]:
        """
        Return cached {mood_key: unit_vector} from SemanticMoodVector rows (zero external API calls).
        """
        from core.models import SemanticMoodVector

        cached = cache.get(MOOD_VECTOR_CACHE_KEY)
        if isinstance(cached, dict):
            return cached

        vectors: Dict[str, List[float]] = {}
        try:
            for row in SemanticMoodVector.objects.exclude(embedding__isnull=True):
                if is_valid_vector(row.embedding):
                    vectors[row.mood_key] = [float(x) for x in row.embedding]
        except Exception as exc:
            logger.debug("Unable to read SemanticMoodVector table yet: %s", exc)
            return {}

        if vectors:
            cache.set(MOOD_VECTOR_CACHE_KEY, vectors, timeout=MOOD_VECTOR_CACHE_TTL)
        return vectors

    @classmethod
    def invalidate_mood_cache(cls) -> None:
        cache.delete(MOOD_VECTOR_CACHE_KEY)

    @classmethod
    def get_mood_vector(cls, mood_key: Optional[str]) -> Optional[List[float]]:
        if not mood_key:
            return None
        key = str(mood_key).strip().lower()
        return cls.get_mood_vector_map().get(key)

    @classmethod
    def get_combined_mood_vector(cls, moods: Sequence[str]) -> Optional[List[float]]:
        """Average and normalize stored mood prompt vectors for a list of qualitative mood tokens."""
        if not moods:
            return None
        vec_map = cls.get_mood_vector_map()
        weighted = [
            (vec_map[str(m).strip().lower()], 1.0)
            for m in moods
            if str(m).strip().lower() in vec_map
        ]
        if not weighted:
            return None
        return compute_weighted_centroid(weighted)

    @classmethod
    def embed_movies(
        cls,
        movies: Iterable[Any],
        *,
        api_key: Optional[str] = None,
        force: bool = False,
        batch_size: int = 25,
        sleep_seconds: float = 0.7,
        dry_run: bool = False,
        model: Optional[str] = None,
        dimensions: Optional[int] = None,
    ) -> Dict[str, Any]:
        """
        Compute & store semantic embeddings for eligible movies whose source hash changed.
        Idempotent across retries and skips unchanged movies cleanly unless `force=True`.
        """
        from core.models import Movie

        resolved_model = (
            model or getattr(settings, "GEMINI_EMBEDDING_MODEL", DEFAULT_EMBEDDING_MODEL) or DEFAULT_EMBEDDING_MODEL
        ).strip()
        resolved_dim = int(
            dimensions or getattr(settings, "GEMINI_EMBEDDING_DIMENSIONS", DEFAULT_EMBEDDING_DIMENSIONS)
        )
        model_sig = f"{resolved_model}:{resolved_dim}"

        pending_items: List[Tuple[Movie, str, str]] = []
        scanned = 0
        skipped_unchanged = 0
        skipped_empty = 0

        for movie in movies:
            scanned += 1
            text = build_movie_embedding_text(movie)
            if not text.strip():
                skipped_empty += 1
                continue
            src_hash = compute_source_hash(
                text,
                model=resolved_model,
                dimensions=resolved_dim,
            )
            has_existing_vec = is_valid_vector(getattr(movie, "semantic_embedding", None), expected_dim=resolved_dim)
            if (
                not force
                and has_existing_vec
                and getattr(movie, "embedding_source_hash", "") == src_hash
                and getattr(movie, "embedding_model", "") == model_sig
            ):
                skipped_unchanged += 1
                continue
            pending_items.append((movie, text, src_hash))

        if dry_run or not pending_items:
            return {
                "scanned": scanned,
                "to_embed": len(pending_items),
                "embedded": 0,
                "skipped_unchanged": skipped_unchanged,
                "skipped_empty": skipped_empty,
                "dry_run": dry_run,
                "model": model_sig,
            }

        client = GeminiEmbeddingClient(
            api_key=api_key,
            model=resolved_model,
            dimensions=resolved_dim,
        )

        embedded_count = 0
        safe_batch = max(1, min(50, int(batch_size)))
        for start in range(0, len(pending_items), safe_batch):
            chunk = pending_items[start : start + safe_batch]
            vectors = client.embed_batch([item[1] for item in chunk], task_type=EMBEDDING_TASK_TYPE)
            now = timezone.now()
            to_update: List[Movie] = []
            for (movie, _, src_hash), vec in zip(chunk, vectors):
                movie.semantic_embedding = vec
                movie.embedding_source_hash = src_hash
                movie.embedding_model = model_sig
                movie.embedding_updated_at = now
                to_update.append(movie)

            Movie.objects.bulk_update(
                to_update,
                [
                    "semantic_embedding",
                    "embedding_source_hash",
                    "embedding_model",
                    "embedding_updated_at",
                ],
            )
            embedded_count += len(to_update)

            if sleep_seconds > 0 and (start + safe_batch) < len(pending_items):
                time.sleep(sleep_seconds)

        return {
            "scanned": scanned,
            "to_embed": len(pending_items),
            "embedded": embedded_count,
            "skipped_unchanged": skipped_unchanged,
            "skipped_empty": skipped_empty,
            "dry_run": False,
            "model": model_sig,
        }

    @classmethod
    def embed_mood_prompts(
        cls,
        *,
        mood_keys: Optional[Sequence[str]] = None,
        api_key: Optional[str] = None,
        force: bool = False,
        batch_size: int = 25,
        dry_run: bool = False,
        model: Optional[str] = None,
        dimensions: Optional[int] = None,
    ) -> Dict[str, Any]:
        """Compute and persist embeddings for Solo and Room mood prompt descriptions."""
        from core.models import SemanticMoodVector

        resolved_model = (
            model or getattr(settings, "GEMINI_EMBEDDING_MODEL", DEFAULT_EMBEDDING_MODEL) or DEFAULT_EMBEDDING_MODEL
        ).strip()
        resolved_dim = int(
            dimensions or getattr(settings, "GEMINI_EMBEDDING_DIMENSIONS", DEFAULT_EMBEDDING_DIMENSIONS)
        )
        model_sig = f"{resolved_model}:{resolved_dim}"

        target_keys = (
            [str(k).strip().lower() for k in mood_keys if str(k).strip().lower() in MOOD_EMBEDDING_PROMPTS]
            if mood_keys
            else list(MOOD_EMBEDDING_PROMPTS.keys())
        )
        existing_by_key = {
            row.mood_key: row
            for row in SemanticMoodVector.objects.filter(mood_key__in=target_keys)
        }

        pending: List[Tuple[str, str, str]] = []
        skipped_unchanged = 0
        for key in target_keys:
            prompt = MOOD_EMBEDDING_PROMPTS[key]
            p_hash = compute_source_hash(prompt, model=resolved_model, dimensions=resolved_dim)
            existing = existing_by_key.get(key)
            if (
                not force
                and existing is not None
                and is_valid_vector(existing.embedding, expected_dim=resolved_dim)
                and existing.prompt_hash == p_hash
                and existing.embedding_model == model_sig
            ):
                skipped_unchanged += 1
                continue
            pending.append((key, prompt, p_hash))

        if dry_run or not pending:
            return {
                "total": len(target_keys),
                "to_embed": len(pending),
                "embedded": 0,
                "skipped_unchanged": skipped_unchanged,
                "dry_run": dry_run,
                "model": model_sig,
            }

        client = GeminiEmbeddingClient(
            api_key=api_key,
            model=resolved_model,
            dimensions=resolved_dim,
        )

        embedded = 0
        safe_batch = max(1, min(50, int(batch_size)))
        for start in range(0, len(pending), safe_batch):
            chunk = pending[start : start + safe_batch]
            vectors = client.embed_batch([item[1] for item in chunk], task_type=EMBEDDING_TASK_TYPE)
            for (key, prompt, p_hash), vec in zip(chunk, vectors):
                SemanticMoodVector.objects.update_or_create(
                    mood_key=key,
                    defaults={
                        "prompt_text": prompt,
                        "prompt_hash": p_hash,
                        "embedding": vec,
                        "embedding_model": model_sig,
                    },
                )
                embedded += 1

        cls.invalidate_mood_cache()
        return {
            "total": len(target_keys),
            "to_embed": len(pending),
            "embedded": embedded,
            "skipped_unchanged": skipped_unchanged,
            "dry_run": False,
            "model": model_sig,
        }

    @classmethod
    def maybe_embed_movie_after_enrichment(cls, movie: Any) -> bool:
        """
        Non-fatal hook invoked after TMDB enrichment completes.
        Does nothing when GEMINI_API_KEY is unconfigured or movie metadata hash is current.
        """
        if not _configured_api_key():
            return False
        try:
            res = cls.embed_movies([movie], batch_size=1, sleep_seconds=0.0)
            return res.get("embedded", 0) > 0
        except Exception as exc:
            logger.warning(
                "Non-fatal post-enrichment embedding error for movie %s: %s",
                getattr(movie, "id", None),
                exc,
            )
            return False


def _invalidate_mood_cache_signal(**kwargs: Any) -> None:
    SemanticEmbeddingService.invalidate_mood_cache()


def register_embedding_signals() -> None:
    from django.db.models.signals import post_delete, post_save
    from core.models import SemanticMoodVector

    post_save.connect(_invalidate_mood_cache_signal, sender=SemanticMoodVector, weak=False)
    post_delete.connect(_invalidate_mood_cache_signal, sender=SemanticMoodVector, weak=False)
