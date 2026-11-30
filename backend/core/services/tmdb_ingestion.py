"""
TMDB Catalog Slice Ingestion Service.

Reuses the existing `_ingest_tmdb_results` -> `CatalogueJob` -> `enrichment_handlers`
-> `SemanticEmbeddingService` pipeline; adds only:
- Diverse slice generation (popular/recent, underrated, regional, genre/decade)
- Seeded deeper-page sampling (capped at TMDB page 500)
- Pre-enrichment deduplication against local `Movie.tmdb_id`
- Cooldown-locked `CatalogueJob` enqueueing for non-blocking background triggers
"""

from __future__ import annotations

import hashlib
import logging
import random
import time
import uuid
from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Sequence, Set

from django.conf import settings
from django.core.cache import cache

from core.constants.catalog_ingestion import (
    INGESTION_PAGES_PER_SLICE,
    INGESTION_TRIGGER_COOLDOWN_SECONDS,
    REGIONAL_DISCOVERY_LANGUAGES,
    TMDB_MAX_DISCOVER_PAGE,
    UNDERRATED_MAX_VOTE_COUNT,
    UNDERRATED_MIN_VOTE_AVERAGE,
    UNDERRATED_MIN_VOTE_COUNT,
    is_catalog_ingestion_enabled,
)
from core.models import CatalogueJob, Movie
from core.services.catalogue_queue import CatalogueQueueService
from core.services.tmdb import _ingest_tmdb_results, discover_movies

logger = logging.getLogger(__name__)

# Genre TMDB IDs rotated for genre/decade diversity
ROTATION_GENRE_IDS: tuple[int, ...] = (28, 35, 18, 27, 10749, 878, 53, 16, 9648)
ROTATION_ERAS: tuple[str, ...] = ("recent", "2010s", "2000s", "90s", "classic")


@dataclass(frozen=True)
class DiscoverySlice:
    name: str
    language: Optional[str] = None
    genre_id: Optional[int] = None
    era: Optional[str] = None
    sort_by: str = "popularity.desc"
    min_rating: Optional[float] = None
    vote_count_gte: Optional[int] = None
    vote_count_lte: Optional[int] = None
    max_page: int = 30
    pages_to_fetch: int = INGESTION_PAGES_PER_SLICE


def build_discovery_slices(
    seed: Optional[int] = None,
    pages_per_slice: int = INGESTION_PAGES_PER_SLICE,
) -> List[DiscoverySlice]:
    """Build a balanced set of TMDB discovery slices for one ingestion run."""
    rng = random.Random(seed if seed is not None else int(time.time() // 3600))
    regional_lang = rng.choice(REGIONAL_DISCOVERY_LANGUAGES)
    rot_genre = rng.choice(ROTATION_GENRE_IDS)
    rot_era = rng.choice(ROTATION_ERAS)

    return [
        DiscoverySlice(
            name="popular_recent",
            era="recent",
            sort_by="popularity.desc",
            max_page=25,
            pages_to_fetch=pages_per_slice,
        ),
        DiscoverySlice(
            name="underrated_gems",
            sort_by="vote_average.desc",
            min_rating=UNDERRATED_MIN_VOTE_AVERAGE,
            vote_count_gte=UNDERRATED_MIN_VOTE_COUNT,
            vote_count_lte=UNDERRATED_MAX_VOTE_COUNT,
            max_page=80,
            pages_to_fetch=pages_per_slice,
        ),
        DiscoverySlice(
            name=f"regional_{regional_lang}",
            language=regional_lang,
            sort_by="popularity.desc",
            max_page=20,
            pages_to_fetch=pages_per_slice,
        ),
        DiscoverySlice(
            name=f"genre_{rot_genre}_{rot_era}",
            genre_id=rot_genre,
            era=rot_era,
            sort_by="popularity.desc",
            max_page=40,
            pages_to_fetch=pages_per_slice,
        ),
    ]


def _sample_pages(slice_spec: DiscoverySlice, rng: random.Random) -> List[int]:
    upper = max(1, min(slice_spec.max_page, TMDB_MAX_DISCOVER_PAGE))
    k = min(slice_spec.pages_to_fetch, upper)
    # Sample deeper pages (up to `upper`) deterministically from `rng`
    return sorted(rng.sample(range(1, upper + 1), k=k))


def _discover_with_backoff(slice_spec: DiscoverySlice, page: int, max_attempts: int = 3) -> List[Dict[str, Any]]:
    if not getattr(settings, "TMDB_API_KEY", None):
        return []

    delay = 0.5
    for attempt in range(1, max_attempts + 1):
        try:
            res, _ = discover_movies(
                page=page,
                language=slice_spec.language,
                genre_id=slice_spec.genre_id,
                era=slice_spec.era,
                sort_by=slice_spec.sort_by,
                min_rating=slice_spec.min_rating,
                vote_count_gte=slice_spec.vote_count_gte,
                vote_count_lte=slice_spec.vote_count_lte,
            )
            if isinstance(res, dict) and isinstance(res.get("results"), list):
                return res["results"]
            return []
        except Exception as exc:
            if attempt >= max_attempts:
                logger.warning(
                    "[CatalogIngestion] TMDB discover failed after %s attempts (slice=%s, page=%s): %s",
                    max_attempts,
                    slice_spec.name,
                    page,
                    exc,
                )
                return []
            time.sleep(delay)
            delay *= 2.0
    return []


def ingest_slice(
    slice_spec: DiscoverySlice,
    *,
    seed: Optional[int] = None,
    existing_tmdb_ids: Optional[Set[int]] = None,
) -> Dict[str, int]:
    """
    Fetch `slice_spec` pages from TMDB, deduplicate against local `Movie.tmdb_id`
    BEFORE ingestion/enrichment, and pass only new items to `_ingest_tmdb_results`.
    """
    rng = random.Random(seed if seed is not None else int(time.time() // 3600))
    pages = _sample_pages(slice_spec, rng)

    known_ids: Set[int] = (
        existing_tmdb_ids
        if existing_tmdb_ids is not None
        else set(Movie.objects.values_list("tmdb_id", flat=True))
    )

    new_items: List[Dict[str, Any]] = []
    fetched_count = 0
    deduped_count = 0

    for page in pages:
        results = _discover_with_backoff(slice_spec, page=page)
        if not results:
            continue
        for item in results:
            fetched_count += 1
            raw_id = item.get("id")
            if not isinstance(raw_id, int) or raw_id <= 0:
                continue
            if raw_id in known_ids:
                deduped_count += 1
                continue
            known_ids.add(raw_id)
            new_items.append(item)

    enqueued_count = _ingest_tmdb_results(new_items) if new_items else 0
    return {
        "fetched": fetched_count,
        "deduped": deduped_count,
        "new_ingested": enqueued_count,
    }


def run_ingestion_batch(
    *,
    seed: Optional[int] = None,
    pages_per_slice: int = INGESTION_PAGES_PER_SLICE,
    slices: Optional[Sequence[DiscoverySlice]] = None,
) -> Dict[str, Any]:
    """Run one full multi-slice ingestion batch safely."""
    target_slices = list(slices) if slices is not None else build_discovery_slices(
        seed=seed,
        pages_per_slice=pages_per_slice,
    )
    known_ids: Set[int] = set(Movie.objects.values_list("tmdb_id", flat=True))

    totals = {"slices": len(target_slices), "fetched": 0, "deduped": 0, "new_ingested": 0}
    for idx, sl in enumerate(target_slices):
        slice_seed = (seed + idx) if seed is not None else None
        try:
            stats = ingest_slice(sl, seed=slice_seed, existing_tmdb_ids=known_ids)
            totals["fetched"] += stats["fetched"]
            totals["deduped"] += stats["deduped"]
            totals["new_ingested"] += stats["new_ingested"]
        except Exception as exc:
            logger.warning("[CatalogIngestion] Slice %s failed safely: %s", sl.name, exc)
    return totals


def trigger_background_ingestion(
    *,
    reason: str,
    language: Optional[str] = None,
    genre_id: Optional[int] = None,
    era: Optional[str] = None,
    cooldown_seconds: int = INGESTION_TRIGGER_COOLDOWN_SECONDS,
) -> bool:
    """
    Enqueue a `catalog_slice_ingestion` job on `CatalogueQueueService` with a
    per-slice cache cooldown so repeated user actions never stampede TMDB.
    Never blocks the caller on TMDB or Gemini calls.
    """
    if not is_catalog_ingestion_enabled():
        return False

    slice_signature = f"{reason}:{language or 'any'}:{genre_id or 'any'}:{era or 'any'}"
    digest = hashlib.md5(slice_signature.encode("utf-8")).hexdigest()
    lock_key = f"flick:catalog_ingest_cooldown:{digest}"

    try:
        if not cache.add(lock_key, "1", timeout=max(1, int(cooldown_seconds))):
            return False
    except Exception:
        # Proceed to queue deduplication if cache backend is unavailable
        pass

    try:
        CatalogueQueueService.enqueue(
            job_type="catalog_slice_ingestion",
            entity_type="catalog_slice",
            entity_id=digest[:16],
            external_id=slice_signature[:120],
            priority=75,
            payload={
                "reason": reason,
                "language": language,
                "genre_id": genre_id,
                "era": era,
            },
        )
        return True
    except Exception as exc:
        logger.debug("[CatalogIngestion] Failed to enqueue background slice job: %s", exc)
        return False


def handle_catalog_slice_ingestion(
    job: CatalogueJob,
    worker_id: str,
    lease_token: uuid.UUID,
    generation: int,
) -> Dict[str, Any]:
    """Worker handler for `catalog_slice_ingestion` CatalogueJob."""
    payload = job.payload if isinstance(job.payload, dict) else {}
    language = payload.get("language")
    genre_id = payload.get("genre_id")
    era = payload.get("era")
    reason = payload.get("reason", "background")

    if language or genre_id or era:
        slices = [
            DiscoverySlice(
                name=f"triggered_{reason}",
                language=language,
                genre_id=genre_id,
                era=era,
                sort_by="popularity.desc",
                max_page=20,
                pages_to_fetch=INGESTION_PAGES_PER_SLICE,
            )
        ]
    else:
        slices = build_discovery_slices()

    stats = run_ingestion_batch(slices=slices)
    return {"status": "completed", "reason": reason, **stats}
