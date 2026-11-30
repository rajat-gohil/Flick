"""
Configuration constants and feature flag for TMDB catalog ingestion and
Solo Quick-Pick taste-maturity blended ranking.
"""

from __future__ import annotations

import os
from django.conf import settings


def is_catalog_ingestion_enabled() -> bool:
    """Feature flag gating automated TMDB slice ingestion and blended ranking."""
    setting_val = getattr(settings, "CATALOG_INGESTION_ENABLED", None)
    if setting_val is not None:
        return bool(setting_val)
    return os.getenv("CATALOG_INGESTION_ENABLED", "False").strip().lower() in ("true", "1", "yes")


# Underrated slice bounds
UNDERRATED_MIN_VOTE_AVERAGE: float = 7.0
UNDERRATED_MIN_VOTE_COUNT: int = 200
UNDERRATED_MAX_VOTE_COUNT: int = 3000

# Regional & international languages (all verified in ISO_639_1_CODES)
REGIONAL_DISCOVERY_LANGUAGES: tuple[str, ...] = (
    "te",  # Tollywood (Telugu)
    "ta",  # Kollywood (Tamil)
    "ml",  # Mollywood (Malayalam)
    "kn",  # Sandalwood (Kannada)
    "hi",  # Bollywood (Hindi)
    "ko",  # Korean
    "ja",  # Japanese
    "es",  # Spanish
    "fr",  # French
)

# TMDB discover pagination & trigger thresholds
TMDB_MAX_DISCOVER_PAGE: int = 500
INGESTION_PAGES_PER_SLICE: int = 2
SOLO_UNSEEN_POOL_THRESHOLD: int = 25
INGESTION_TRIGGER_COOLDOWN_SECONDS: int = 900  # 15-minute per-slice cooldown

# Taste-maturity blend weights (0.0 = pure recency/popularity, 1.0 = pure Taste Engine)
TASTE_BLEND_WEIGHTS: dict[str, float] = {
    "COLD_START": 0.0,
    "LOW": 0.20,
    "MEDIUM": 0.50,
    "HIGH": 0.85,
}

# Share of slots reserved for exploration even for HIGH-confidence users
SOLO_EXPLORATION_SHARE: float = 0.15
