"""
Solo Quick-Pick Retrieval & Ranking Service.

Provides constraint-first filtering and conservative mood/intensity/taste ranking
for GET /api/solo-quick-pick/ without calling external TMDB endpoints on request.
"""

from __future__ import annotations

import collections
import logging
import math
import random
import re
from dataclasses import dataclass
from datetime import date
from typing import Any, Dict, Iterable, List, Optional, Sequence, Set, Tuple

from django.db.models import Q, QuerySet

from core.models import (
    InteractionLog,
    Movie,
    Swipe,
    UserTasteProfile,
)
from core.services.archive_shelves import TMDB_GENRE_MAP, ArchiveShelvesService
from core.services.scoring import (
    IndividualRelevanceScorer,
    MovieIntelligenceData,
    UserPreferenceData,
)

logger = logging.getLogger(__name__)

ANIMATION_TMDB_ID = 16

GENRE_ALIASES: Dict[str, str] = {
    "sci-fi": "Science Fiction",
    "scifi": "Science Fiction",
}

FORMAT_OPTIONS = frozenset({"any", "animation", "live_action"})
MODE_OPTIONS = frozenset({"auto", "taste", "surprise"})
GENRE_MATCH_OPTIONS = frozenset({"all", "any"})

# Canonical Era Definitions matching CompleteCatalogueView / DiscoverView
VALID_ERAS = frozenset(
    {"classic", "before_1990", "pre_1990", "90s", "1990s", "2000s", "2010s", "recent", "2020s"}
)

MOOD_ALIASES: Dict[str, str] = {
    "laughing_light": "laughing_light",
    "amused": "laughing_light",
    "uplifted": "laughing_light",
    "light_fun": "laughing_light",
    "thrilled_pumped": "thrilled_pumped",
    "thrilled": "thrilled_pumped",
    "unsettled_haunted": "unsettled_haunted",
    "unsettled": "unsettled_haunted",
    "mind_blown": "mind_blown",
    "mindblown": "mind_blown",
}

INTENSITY_ALIASES: Dict[str, str] = {
    "light": "light",
    "keep_it_light": "light",
    "heavy": "heavy",
    "full_commitment": "heavy",
}


@dataclass(frozen=True)
class MoodSpec:
    scorer_moods: Tuple[str, ...]
    boost_genres: Dict[str, float]
    penalize_genres: Dict[str, float]
    compatible_genres: frozenset[str]
    incompatible_genres: frozenset[str]
    positive_cues: Tuple[str, ...]
    negative_cues: Tuple[str, ...]
    label: str


MOOD_SPECS: Dict[str, MoodSpec] = {
    "laughing_light": MoodSpec(
        scorer_moods=("happy", "feel-good"),
        boost_genres={
            "Comedy": 3.5,
            "Family": 2.2,
            "Romance": 2.0,
            "Adventure": 1.2,
            "Music": 1.2,
        },
        penalize_genres={
            "Horror": 5.0,
            "War": 3.5,
            "Crime": 1.8,
        },
        compatible_genres=frozenset({"Comedy", "Family", "Romance", "Adventure", "Music"}),
        incompatible_genres=frozenset({"Horror"}),
        positive_cues=(
            "comedy",
            "funny",
            "hilarious",
            "laugh",
            "humor",
            "humour",
            "heartwarming",
            "charming",
            "friendship",
            "whimsical",
            "quirky",
            "misadventure",
            "lighthearted",
            "feel-good",
        ),
        negative_cues=(
            "serial killer",
            "torture",
            "gruesome",
            "massacre",
            "genocide",
            "brutal",
            "demonic",
        ),
        label="Laughing & Light",
    ),
    "thrilled_pumped": MoodSpec(
        scorer_moods=("exciting", "escapist"),
        boost_genres={
            "Action": 3.5,
            "Thriller": 2.8,
            "Adventure": 2.5,
            "Crime": 1.8,
            "Science Fiction": 1.5,
            "War": 1.0,
        },
        penalize_genres={
            "Documentary": 2.5,
            "Romance": 1.2,
        },
        compatible_genres=frozenset({"Action", "Thriller", "Adventure", "Crime", "Science Fiction", "War"}),
        incompatible_genres=frozenset(),
        positive_cues=(
            "chase",
            "mission",
            "heist",
            "battle",
            "assassin",
            "undercover",
            "escape",
            "adrenaline",
            "spy",
            "survival",
            "race against time",
            "explosive",
            "revenge",
        ),
        negative_cues=(),
        label="Thrilled & Pumped",
    ),
    "unsettled_haunted": MoodSpec(
        scorer_moods=("intense",),
        boost_genres={
            "Horror": 4.0,
            "Thriller": 2.8,
            "Mystery": 2.5,
            "Crime": 1.2,
        },
        penalize_genres={
            "Family": 4.5,
            "Comedy": 2.5,
            "Romance": 2.0,
            "Music": 2.0,
        },
        compatible_genres=frozenset({"Horror", "Thriller", "Mystery"}),
        incompatible_genres=frozenset({"Family"}),
        positive_cues=(
            "haunt",
            "haunted",
            "ghost",
            "curse",
            "cursed",
            "possessed",
            "supernatural",
            "stalker",
            "eerie",
            "sinister",
            "paranormal",
            "nightmare",
            "occult",
            "terror",
            "dark secret",
            "serial killer",
            "murder",
        ),
        negative_cues=("slapstick", "magical princess", "musical comedy"),
        label="Unsettled & Haunted",
    ),
    "mind_blown": MoodSpec(
        scorer_moods=("intense", "mind-bending"),
        boost_genres={
            "Science Fiction": 3.5,
            "Mystery": 3.0,
            "Thriller": 2.2,
            "Fantasy": 1.3,
        },
        penalize_genres={
            "Family": 2.5,
            "Romance": 1.5,
        },
        compatible_genres=frozenset({"Science Fiction", "Mystery", "Thriller"}),
        incompatible_genres=frozenset(),
        positive_cues=(
            "memory",
            "reality",
            "parallel",
            "timeline",
            "time travel",
            "time loop",
            "dream",
            "simulation",
            "conspiracy",
            "illusion",
            "dimension",
            "consciousness",
            "multiverse",
            "paradox",
            "labyrinth",
            "mind-bending",
            "enigma",
        ),
        negative_cues=(),
        label="Mind-Blown",
    ),
}

INTENSITY_SPECS: Dict[str, Dict[str, Any]] = {
    "light": {
        "experience": "light",
        "boost_genres": {"Comedy": 2.2, "Family": 1.8, "Romance": 1.5, "Adventure": 1.0, "Music": 1.0},
        "penalize_genres": {"Horror": 3.8, "War": 3.5, "Crime": 2.0},
        "positive_cues": ("lighthearted", "gentle", "warm", "playful", "heartwarming", "fun", "charming"),
        "negative_cues": ("brutal", "torture", "bloody", "genocide", "tragedy", "serial killer", "horrific"),
        "preferred_max_runtime": 115,
        "heavy_min_runtime": 150,
    },
    "heavy": {
        "experience": "heavy",
        "boost_genres": {"Drama": 2.2, "Thriller": 2.0, "Horror": 1.8, "Crime": 2.0, "War": 2.2, "History": 1.5, "Mystery": 1.5},
        "penalize_genres": {"Family": 3.5},
        "positive_cues": ("intense", "survival", "war", "tragedy", "vengeance", "brutal", "psychological", "obsession", "conspiracy", "grief"),
        "negative_cues": ("slapstick", "lighthearted"),
        "preferred_min_runtime": 115,
    },
}


def _contains_cues(text_lower: str, cues: Sequence[str]) -> int:
    """Count distinct matched cues inside lowercased text/keywords/tags."""
    if not text_lower or not cues:
        return 0
    hits = 0
    for cue in cues:
        pattern = rf"\b{re.escape(cue.lower())}\b"
        if re.search(pattern, text_lower):
            hits += 1
    return hits


@dataclass(frozen=True)
class SoloQuickPickFilters:
    limit: int = 10
    max_runtime: Optional[int] = None
    genres: Tuple[str, ...] = ()
    genre_match: str = "all"
    mood: Optional[str] = None
    intensity: Optional[str] = None
    language: Optional[str] = None
    era: Optional[str] = None
    format_type: str = "any"
    exclude_ids: frozenset[int] = frozenset()
    mode: str = "auto"

    def active_filter_summary(self) -> Dict[str, Any]:
        return {
            "mood": self.mood,
            "intensity": self.intensity,
            "language": self.language,
            "era": self.era,
            "max_runtime": self.max_runtime,
            "media_format": self.format_type,
            "genres": list(self.genres),
            "genre_match": self.genre_match,
        }


class SoloQuickPickService:
    """Bounded local catalogue retrieval + mood/intensity/taste ranking for Solo Quick-Pick."""

    _scorer = IndividualRelevanceScorer()

    @staticmethod
    def parse_limit(raw_limit: Any) -> int:
        try:
            parsed = int(raw_limit)
        except (ValueError, TypeError):
            return 10
        return max(10, min(parsed, 12))

    @staticmethod
    def parse_max_runtime(raw_runtime: Any) -> Optional[int]:
        if raw_runtime is None or raw_runtime == "":
            return None
        try:
            parsed = int(raw_runtime)
        except (ValueError, TypeError):
            return None
        return parsed if 30 <= parsed <= 360 else None

    @staticmethod
    def parse_exclude_ids(raw_exclude: Any) -> frozenset[int]:
        if not raw_exclude or not isinstance(raw_exclude, str):
            return frozenset()
        seen: List[int] = []
        seen_set: Set[int] = set()
        for part in raw_exclude.split(","):
            token = part.strip()
            if not token:
                continue
            try:
                val = int(token)
            except (ValueError, TypeError):
                continue
            if val > 0 and val not in seen_set:
                seen_set.add(val)
                seen.append(val)
            if len(seen_set) >= 100:
                break
        return frozenset(seen)

    @staticmethod
    def parse_genres(raw_genres: Any) -> Tuple[str, ...]:
        if not raw_genres or not isinstance(raw_genres, str):
            return ()
        out: List[str] = []
        seen: Set[str] = set()
        for part in raw_genres.split(","):
            g = part.strip()
            if not g:
                continue
            canonical = GENRE_ALIASES.get(g.lower(), g)
            key = canonical.lower()
            if key not in seen:
                seen.add(key)
                out.append(canonical)
        return tuple(out)

    @staticmethod
    def parse_mood(raw_mood: Any) -> Optional[str]:
        if not raw_mood or not isinstance(raw_mood, str):
            return None
        key = raw_mood.strip().lower().replace("-", "_")
        return MOOD_ALIASES.get(key)

    @staticmethod
    def parse_intensity(raw_intensity: Any) -> Optional[str]:
        if not raw_intensity or not isinstance(raw_intensity, str):
            return None
        key = raw_intensity.strip().lower().replace("-", "_")
        return INTENSITY_ALIASES.get(key)

    @staticmethod
    def parse_language(raw_language: Any) -> Optional[str]:
        if not raw_language or not isinstance(raw_language, str):
            return None
        val = raw_language.strip().lower()
        if not val or val in ("all", "any"):
            return None
        return val[:12]

    @staticmethod
    def parse_era(raw_era: Any) -> Optional[str]:
        if not raw_era or not isinstance(raw_era, str):
            return None
        val = raw_era.strip().lower()
        if val in VALID_ERAS:
            return val
        return None

    @staticmethod
    def parse_format(raw_format: Any) -> str:
        if not raw_format or not isinstance(raw_format, str):
            return "any"
        val = raw_format.strip().lower().replace("-", "_")
        return val if val in FORMAT_OPTIONS else "any"

    @staticmethod
    def parse_mode(raw_mode: Any) -> str:
        if not raw_mode or not isinstance(raw_mode, str):
            return "auto"
        val = raw_mode.strip().lower()
        return val if val in MODE_OPTIONS else "auto"

    @staticmethod
    def parse_genre_match(raw_genre_match: Any) -> str:
        if not raw_genre_match or not isinstance(raw_genre_match, str):
            return "all"
        val = raw_genre_match.strip().lower()
        return val if val in GENRE_MATCH_OPTIONS else "all"

    @classmethod
    def parse_filters(cls, query_params: Any) -> SoloQuickPickFilters:
        return SoloQuickPickFilters(
            limit=cls.parse_limit(query_params.get("limit", "10")),
            max_runtime=cls.parse_max_runtime(query_params.get("max_runtime")),
            genres=cls.parse_genres(query_params.get("genres")),
            genre_match=cls.parse_genre_match(query_params.get("genre_match")),
            mood=cls.parse_mood(query_params.get("mood")),
            intensity=cls.parse_intensity(query_params.get("intensity")),
            language=cls.parse_language(query_params.get("language")),
            era=cls.parse_era(query_params.get("era")),
            format_type=cls.parse_format(query_params.get("media_format") or query_params.get("format")),
            exclude_ids=cls.parse_exclude_ids(query_params.get("exclude_ids")),
            mode=cls.parse_mode(query_params.get("mode")),
        )

    @staticmethod
    def _single_genre_q(genre_name: str) -> Q:
        tmdb_name_to_id = {name.lower(): gid for gid, name in TMDB_GENRE_MAP.items()}
        canonical = GENRE_ALIASES.get(genre_name.lower(), genre_name)
        sub_q = Q(genres__name__iexact=genre_name) | Q(genres__name__iexact=canonical)
        canon_tmdb_id = tmdb_name_to_id.get(canonical.lower())
        if canon_tmdb_id is not None:
            sub_q |= Q(genres__tmdb_id=canon_tmdb_id)
        return sub_q

    @classmethod
    def apply_genre_intersection(
        cls,
        qs: QuerySet,
        genres: Tuple[str, ...],
        genre_match: str = "all",
    ) -> QuerySet:
        """Apply strict AND semantics (genre_match='all') or OR union (genre_match='any')."""
        if not genres:
            return qs
        if genre_match == "any" and len(genres) > 1:
            combined_q = Q()
            for g in genres:
                combined_q |= cls._single_genre_q(g)
            return qs.filter(combined_q).distinct()
        for g in genres:
            qs = qs.filter(cls._single_genre_q(g))
        return qs.distinct()

    @staticmethod
    def apply_format_filter(qs: QuerySet, format_type: str) -> QuerySet:
        anim_q = Q(genres__tmdb_id=ANIMATION_TMDB_ID) | Q(genres__name__iexact="Animation")
        if format_type == "animation":
            return qs.filter(anim_q).distinct()
        if format_type == "live_action":
            return qs.exclude(anim_q)
        return qs

    @staticmethod
    def apply_language_filter(qs: QuerySet, language: Optional[str]) -> QuerySet:
        if not language:
            return qs
        langs = [part.strip().lower() for part in language.split(",") if part.strip()]
        if not langs:
            return qs
        if len(langs) == 1:
            return qs.filter(original_language__iexact=langs[0])
        return qs.filter(original_language__in=langs)

    @staticmethod
    def apply_era_filter(qs: QuerySet, era: Optional[str]) -> QuerySet:
        if not era:
            return qs
        if era in ("classic", "before_1990", "pre_1990"):
            return qs.filter(release_date__lte=date(1989, 12, 31))
        if era in ("90s", "1990s"):
            return qs.filter(release_date__range=(date(1990, 1, 1), date(1999, 12, 31)))
        if era == "2000s":
            return qs.filter(release_date__range=(date(2000, 1, 1), date(2009, 12, 31)))
        if era == "2010s":
            return qs.filter(release_date__range=(date(2010, 1, 1), date(2019, 12, 31)))
        if era in ("recent", "2020s"):
            return qs.filter(release_date__gte=date(2020, 1, 1))
        return qs

    @staticmethod
    def _passes_runtime(movie: Movie, max_runtime: Optional[int]) -> bool:
        if max_runtime is None:
            return True
        rt = movie.runtime
        return (
            isinstance(rt, (int, float))
            and not isinstance(rt, bool)
            and math.isfinite(rt)
            and 0 < rt <= max_runtime
        )

    @staticmethod
    def _has_valid_runtime(movie: Movie) -> bool:
        rt = movie.runtime
        return (
            isinstance(rt, (int, float))
            and not isinstance(rt, bool)
            and math.isfinite(rt)
            and rt > 0
        )

    @staticmethod
    def _movie_genre_names(movie: Movie) -> Set[str]:
        names: Set[str] = set()
        try:
            for g in movie.genres.all():
                if getattr(g, "name", None):
                    names.add(str(g.name).strip())
        except Exception:
            pass
        if not names and getattr(movie, "tmdb_genre_ids", None):
            for gid in movie.tmdb_genre_ids:
                if gid in TMDB_GENRE_MAP:
                    names.add(TMDB_GENRE_MAP[gid])
        return names

    @classmethod
    def _movie_matches_non_runtime_filters(
        cls,
        movie: Movie,
        filters: SoloQuickPickFilters,
    ) -> bool:
        """Verify in-memory (used for personalized engine results before merging)."""
        if movie.id in filters.exclude_ids:
            return False

        genre_names = cls._movie_genre_names(movie)
        genre_lower = {g.lower() for g in genre_names}

        if filters.format_type == "animation" and "animation" not in genre_lower:
            return False
        if filters.format_type == "live_action" and "animation" in genre_lower:
            return False

        if filters.genres:
            if filters.genre_match == "any" and len(filters.genres) > 1:
                if not any(req_g.lower() in genre_lower for req_g in filters.genres):
                    return False
            else:
                for req_g in filters.genres:
                    if req_g.lower() not in genre_lower:
                        return False

        if filters.language:
            allowed_langs = {p.strip().lower() for p in filters.language.split(",") if p.strip()}
            movie_lang = (getattr(movie, "original_language", None) or "").strip().lower()
            if allowed_langs and movie_lang not in allowed_langs:
                return False

        if filters.era:
            rel = getattr(movie, "release_date", None)
            if not rel:
                return False
            year = rel.year if hasattr(rel, "year") else int(str(rel)[:4])
            if filters.era in ("classic", "before_1990", "pre_1990") and year >= 1990:
                return False
            if filters.era in ("90s", "1990s") and not (1990 <= year <= 1999):
                return False
            if filters.era == "2000s" and not (2000 <= year <= 2009):
                return False
            if filters.era == "2010s" and not (2010 <= year <= 2019):
                return False
            if filters.era in ("recent", "2020s") and year < 2020:
                return False

        return True

    @classmethod
    def _mood_compatible_and_score(
        cls,
        movie: Movie,
        mood: Optional[str],
        intensity: Optional[str],
        scorer: IndividualRelevanceScorer,
        mood_vector: Optional[Sequence[float]] = None,
        explicit_genres: Sequence[str] = (),
    ) -> Tuple[bool, float]:
        """
        Evaluate whether `movie` fits the requested mood/intensity conservatively
        and compute an additive preference score using genres, overview, keywords/tags,
        IndividualRelevanceScorer, and precomputed semantic mood alignment.
        """
        from core.services.embeddings import cosine_similarity

        genre_names = cls._movie_genre_names(movie)
        overview_lower = (getattr(movie, "overview", None) or "").lower()
        kw_names = []
        tag_names = []
        try:
            kw_names = [k.name.strip().lower() for k in movie.keywords.all() if getattr(k, "name", None)]
        except Exception:
            pass
        try:
            tag_names = [t.name.strip().lower() for t in movie.tags.all() if getattr(t, "name", None)]
        except Exception:
            pass
        text_corpus = " ".join([overview_lower, *kw_names, *tag_names]).strip()

        score = 0.0
        compatible = True

        if mood and mood in MOOD_SPECS:
            spec = MOOD_SPECS[mood]
            genre_score = sum(spec.boost_genres.get(g, 0.0) for g in genre_names)
            genre_penalty = sum(spec.penalize_genres.get(g, 0.0) for g in genre_names)
            pos_hits = _contains_cues(text_corpus, spec.positive_cues)
            neg_hits = _contains_cues(text_corpus, spec.negative_cues)

            # Use IndividualRelevanceScorer's tonality scoring where tags/keywords exist
            m_data = MovieIntelligenceData.from_movie(movie)
            s_tone, _ = scorer.calculate_tonality_score(
                list(spec.scorer_moods),
                m_data.tonality_distribution,
                m_data.confidence_tone,
                movie_keywords=m_data.keywords,
                movie_tags=m_data.tags,
            )
            tone_delta = max(0.0, (s_tone - scorer.config.NEUTRAL_TONE) / 5.0)

            mood_sim: Optional[float] = None
            if mood_vector and getattr(movie, "semantic_embedding", None):
                mood_sim = cosine_similarity(mood_vector, movie.semantic_embedding)

            sem_boost = 0.0
            has_semantic_match = False
            if mood_sim is not None:
                if mood_sim >= 0.15:
                    sem_boost = min(6.0, (mood_sim - 0.15) * 9.0)
                elif mood_sim < 0.0:
                    sem_boost = max(-2.5, mood_sim * 4.0)
                has_semantic_match = mood_sim >= 0.35

            explicit_lower = {g.lower() for g in explicit_genres}
            has_pos_genre = bool(genre_names.intersection(spec.compatible_genres))
            unrequested_incompat = {
                g for g in spec.incompatible_genres if g.lower() not in explicit_lower
            }
            has_hard_conflict = bool(genre_names.intersection(unrequested_incompat)) and not has_pos_genre

            # When the user explicitly chose genres, honor those genres and let mood act as a
            # soft ranking signal (only rejecting unrequested incompatible genres).
            if explicit_lower:
                compatible = not has_hard_conflict
            else:
                # A movie must show positive mood alignment (via genres, overview/keywords, scorer tags,
                # or semantic mood embedding) and must not carry an overriding incompatible genre.
                compatible = (not has_hard_conflict) and (
                    has_pos_genre or pos_hits >= 1 or tone_delta > 0.25 or has_semantic_match
                )
            score += (
                genre_score
                - genre_penalty
                + min(2.4, pos_hits * 1.2)
                - (neg_hits * 2.0)
                + tone_delta
                + sem_boost
            )

        if intensity and intensity in INTENSITY_SPECS:
            ispec = INTENSITY_SPECS[intensity]
            genre_boost = sum(ispec["boost_genres"].get(g, 0.0) for g in genre_names)
            genre_pen = sum(ispec["penalize_genres"].get(g, 0.0) for g in genre_names)
            pos_hits = _contains_cues(text_corpus, ispec["positive_cues"])
            neg_hits = _contains_cues(text_corpus, ispec["negative_cues"])

            m_data = MovieIntelligenceData.from_movie(movie)
            s_pace, _ = scorer.calculate_pacing_score(
                ispec["experience"],
                m_data.pacing_score,
                m_data.emotional_gravity,
                m_data.confidence_pacing,
                m_data.confidence_gravity,
                movie_keywords=m_data.keywords,
                movie_tags=m_data.tags,
                runtime=m_data.runtime,
            )
            pace_delta = (s_pace - scorer.config.NEUTRAL_PACE) / 4.0

            rt = movie.runtime
            rt_adj = 0.0
            if isinstance(rt, (int, float)) and not isinstance(rt, bool) and rt > 0:
                if intensity == "light":
                    if rt <= ispec["preferred_max_runtime"]:
                        rt_adj += 0.6
                    elif rt >= ispec["heavy_min_runtime"]:
                        rt_adj -= 1.0
                elif intensity == "heavy" and rt >= ispec["preferred_min_runtime"]:
                    rt_adj += 0.6

            # When intensity is specified without mood, reject overtly incompatible genres (e.g. Horror under Keep it light)
            if not mood:
                if intensity == "light" and genre_names.intersection({"Horror", "War"}):
                    compatible = False
                elif intensity == "heavy" and "Family" in genre_names and not genre_names.intersection({"Drama", "Thriller", "War", "Crime"}):
                    compatible = False

            score += genre_boost - genre_pen + min(1.8, pos_hits * 0.9) - (neg_hits * 1.5) + pace_delta + rt_adj

        return compatible, score

    @classmethod
    def _build_filtered_queryset(
        cls,
        filters: SoloQuickPickFilters,
        *,
        include_format: bool = True,
        include_genres: bool = True,
        include_language: bool = True,
        include_era: bool = True,
        extra_exclude_ids: Optional[Set[int]] = None,
    ) -> QuerySet:
        combined_excludes: Set[int] = set(filters.exclude_ids or ())
        if extra_exclude_ids:
            combined_excludes |= set(extra_exclude_ids)
        qs = ArchiveShelvesService._get_candidate_pool(
            exclude_movie_ids=combined_excludes or None
        )
        if include_format:
            qs = cls.apply_format_filter(qs, filters.format_type)
        if include_genres and filters.genres:
            qs = cls.apply_genre_intersection(qs, filters.genres, genre_match=filters.genre_match)
        if include_language and filters.language:
            qs = cls.apply_language_filter(qs, filters.language)
        if include_era and filters.era:
            qs = cls.apply_era_filter(qs, filters.era)
        return qs

    @classmethod
    def _count_eligible(
        cls,
        filters: SoloQuickPickFilters,
        *,
        include_mood: bool = True,
        include_intensity: bool = True,
        include_format: bool = True,
        include_genres: bool = True,
        include_language: bool = True,
        include_era: bool = True,
        include_runtime: bool = True,
        extra_exclude_ids: Optional[Set[int]] = None,
    ) -> int:
        qs = cls._build_filtered_queryset(
            filters,
            include_format=include_format,
            include_genres=include_genres,
            include_language=include_language,
            include_era=include_era,
            extra_exclude_ids=extra_exclude_ids,
        ).prefetch_related("genres", "keywords", "tags")

        mood_val = filters.mood if include_mood else None
        int_val = filters.intensity if include_intensity else None
        max_rt = filters.max_runtime if include_runtime else None

        mood_vec = None
        if mood_val:
            from core.services.embeddings import SemanticEmbeddingService
            mood_vec = SemanticEmbeddingService.get_mood_vector(mood_val)

        count = 0
        for m in qs:
            if max_rt is not None and not cls._passes_runtime(m, max_rt):
                continue
            if mood_val or int_val:
                ok, _ = cls._mood_compatible_and_score(
                    m,
                    mood_val,
                    int_val,
                    cls._scorer,
                    mood_vector=mood_vec,
                    explicit_genres=filters.genres if include_genres else (),
                )
                if not ok:
                    continue
            count += 1
        return count

    @classmethod
    def _build_relaxation_options(
        cls,
        filters: SoloQuickPickFilters,
        returned_count: int,
        pre_runtime_count: int,
        *,
        extra_exclude_ids: Optional[Set[int]] = None,
    ) -> List[Dict[str, Any]]:
        options: List[Dict[str, Any]] = []

        if filters.max_runtime is not None and pre_runtime_count > returned_count:
            options.append(
                {
                    "filter": "max_runtime",
                    "label": f"Remove ≤ {filters.max_runtime}m runtime cap",
                    "estimated_count": pre_runtime_count,
                }
            )

        relax_specs = [
            ("genres", bool(filters.genres), "Clear selected genres", {"include_genres": False}),
            ("era", bool(filters.era), "Allow any release era", {"include_era": False}),
            ("language", bool(filters.language), "Allow all languages", {"include_language": False}),
            ("media_format", filters.format_type != "any", "Include both Animation & Live Action", {"include_format": False}),
            ("mood", bool(filters.mood), "Remove mood filter", {"include_mood": False}),
            ("intensity", bool(filters.intensity), "Remove intensity preference", {"include_intensity": False}),
        ]

        for filter_key, is_active, label, kwargs in relax_specs:
            if not is_active:
                continue
            est = cls._count_eligible(
                filters,
                extra_exclude_ids=extra_exclude_ids,
                **kwargs,
            )
            if est > returned_count:
                options.append(
                    {
                        "filter": filter_key,
                        "label": label,
                        "estimated_count": est,
                    }
                )

        options.sort(key=lambda o: (0 if o["filter"] == "max_runtime" else 1, -o["estimated_count"]))
        return options

    @classmethod
    def _apply_diversity_selection(
        cls,
        scored_rows: List[Tuple[Movie, float, float]],
        limit: int,
        *,
        preserve_order: bool = False,
        surprise_shuffle: bool = False,
        preferred_genre_weights: Optional[Dict[str, float]] = None,
    ) -> List[Movie]:
        """
        Select up to `limit` movies using Soft Maximal Marginal Relevance (MMR)
        across overlapping genres, directors, and decades while preserving the
        primary-genre cap (max 3 per primary genre when diverse genres are available).
        """
        if not scored_rows or limit <= 0:
            return []

        if preserve_order:
            return [m for m, _, _ in scored_rows[:limit]]

        from core.services.taste_engine import TasteEngineService

        ordered = list(scored_rows)
        rng = random.SystemRandom() if surprise_shuffle else None
        if surprise_shuffle and len(ordered) > limit:
            # Sample variety from top quality tier so Repeat Surprise decks rotate
            pool_cap = min(len(ordered), max(limit * 4, 40))
            top_slice = ordered[:pool_cap]
            rng.shuffle(top_slice)
            top_slice.sort(
                key=lambda row: row[1] + rng.uniform(-1.25, 1.25),
                reverse=True,
            )
            ordered = top_slice + ordered[pool_cap:]

        # Precompute metadata per candidate for fast O(limit * window) MMR selection
        meta_list: List[Dict[str, Any]] = []
        for movie, primary_s, secondary_s in ordered:
            g_names: List[str] = []
            try:
                g_names = [str(g.name).strip() for g in movie.genres.all() if getattr(g, "name", None)]
            except Exception:
                pass
            if not g_names and getattr(movie, "tmdb_genre_ids", None):
                g_names = [TMDB_GENRE_MAP[gid] for gid in movie.tmdb_genre_ids if gid in TMDB_GENRE_MAP]

            if g_names:
                if preferred_genre_weights:
                    best_g = max(
                        g_names,
                        key=lambda gn: (preferred_genre_weights.get(gn, 0.0), -g_names.index(gn)),
                    )
                    p_genre = best_g if preferred_genre_weights.get(best_g, 0.0) > 0 else g_names[0]
                else:
                    p_genre = g_names[0]
            else:
                p_genre = "Other"

            directors, _ = TasteEngineService.extract_credits(getattr(movie, "credits_summary", None))
            rel = getattr(movie, "release_date", None)
            decade = (rel.year // 10) * 10 if rel and hasattr(rel, "year") else None

            meta_list.append({
                "movie": movie,
                "score": float(primary_s),
                "secondary": float(secondary_s),
                "primary_genre": p_genre,
                "genres": set(g_names),
                "directors": set(directors),
                "decade": decade,
            })

        chosen_meta: List[Dict[str, Any]] = []
        overflow: List[Movie] = []
        primary_counts: collections.defaultdict[str, int] = collections.defaultdict(int)
        director_counts: collections.defaultdict[str, int] = collections.defaultdict(int)
        decade_counts: collections.defaultdict[Optional[int], int] = collections.defaultdict(int)
        max_per_genre = 3

        remaining = meta_list
        while remaining and len(chosen_meta) < limit:
            best_idx: Optional[int] = None
            best_mmr = -float("inf")
            window = min(len(remaining), 80)

            for idx in range(window):
                cand = remaining[idx]
                p_genre = cand["primary_genre"]
                if primary_counts[p_genre] >= max_per_genre:
                    continue

                if not chosen_meta:
                    best_idx = idx
                    best_mmr = cand["score"]
                    break

                max_jacc = 0.0
                if cand["genres"]:
                    for prev in chosen_meta[-6:]:
                        u_len = len(cand["genres"] | prev["genres"])
                        if u_len > 0:
                            j = len(cand["genres"] & prev["genres"]) / u_len
                            if j > max_jacc:
                                max_jacc = j

                dir_rep = sum(1 for d in cand["directors"] if director_counts[d] > 0)
                dec = cand["decade"]
                dec_rep = max(0, decade_counts[dec] - 2) if dec is not None else 0

                penalty = (0.55 * max_jacc) + (0.30 * primary_counts[p_genre]) + (1.10 * dir_rep) + (0.25 * dec_rep)
                mmr = cand["score"] - penalty
                if mmr > best_mmr:
                    best_mmr = mmr
                    best_idx = idx

            if best_idx is None:
                # Reached genre cap across scan window; move capped candidates to overflow
                next_remaining: List[Dict[str, Any]] = []
                for cand in remaining:
                    if len(chosen_meta) < limit and primary_counts[cand["primary_genre"]] < max_per_genre:
                        chosen_meta.append(cand)
                        primary_counts[cand["primary_genre"]] += 1
                        for d in cand["directors"]:
                            director_counts[d] += 1
                        decade_counts[cand["decade"]] += 1
                    else:
                        next_remaining.append(cand)
                overflow.extend(c["movie"] for c in next_remaining)
                break

            picked = remaining.pop(best_idx)
            chosen_meta.append(picked)
            primary_counts[picked["primary_genre"]] += 1
            for d in picked["directors"]:
                director_counts[d] += 1
            decade_counts[picked["decade"]] += 1

        chosen = [c["movie"] for c in chosen_meta]
        if len(chosen) < limit and overflow:
            chosen.extend(overflow[: limit - len(chosen)])

        return chosen[:limit]

    @staticmethod
    def _compute_recency_popularity_score(
        movie: Movie,
        preferred_languages: Sequence[str] = (),
        *,
        bayesian: Optional[float] = None,
    ) -> float:
        """Compute recency + popularity + vote-quality score (with onboarding language boost)."""
        from core.services.recommendation_engine import PersonalizedRecommendationEngine

        if bayesian is None:
            bayesian = PersonalizedRecommendationEngine.compute_bayesian_quality(
                vote_average=movie.rating,
                vote_count=movie.vote_count,
                release_date=movie.release_date,
            )
        pop_score = math.log1p(max(0, int(movie.vote_count or 0))) * 0.25
        recency_bonus = 0.0
        rel = getattr(movie, "release_date", None)
        if rel and hasattr(rel, "year"):
            age_years = max(0, date.today().year - rel.year)
            recency_bonus = max(0.0, 2.5 - (age_years * 0.2))

        lang_bonus = 0.0
        if preferred_languages:
            m_lang = (getattr(movie, "original_language", None) or "").strip().lower()
            pref_set = {str(l).strip().lower() for l in preferred_languages if l}
            if m_lang and m_lang in pref_set:
                lang_bonus = 2.0

        return (bayesian * 0.65) + pop_score + recency_bonus + lang_bonus

    @staticmethod
    def _load_onboarding_languages(user: Optional[Any]) -> List[str]:
        if not user or not getattr(user, "is_authenticated", False):
            return []
        try:
            prof = UserTasteProfile.objects.filter(user_id=user.id).only("preferred_languages").first()
            if prof and isinstance(prof.preferred_languages, list):
                return [str(x).strip().lower() for x in prof.preferred_languages if x]
        except Exception:
            pass
        return []

    @classmethod
    def _inject_exploration_slots(
        cls,
        chosen: List[Movie],
        scored_pool: List[Tuple[Movie, float, float]],
        limit: int,
        share: float,
    ) -> List[Movie]:
        """Replace up to `round(limit * share)` tail slots with diverse/underrated candidates."""
        if not chosen or limit <= 2 or share <= 0.0:
            return chosen
        explore_count = max(1, int(round(limit * share)))
        if explore_count >= len(chosen):
            return chosen

        chosen_ids = {m.id for m in chosen}
        seen_genres: Set[str] = set()
        for m in chosen[: limit - explore_count]:
            seen_genres |= cls._movie_genre_names(m)

        explorers: List[Movie] = []
        # Prefer candidates outside the user's top-picked genres or underrated gems
        for m, _, _ in reversed(scored_pool):
            if m.id in chosen_ids:
                continue
            m_genres = cls._movie_genre_names(m)
            if not m_genres.issubset(seen_genres) or (int(m.vote_count or 0) <= 3000 and float(m.rating or 0.0) >= 7.0):
                explorers.append(m)
                chosen_ids.add(m.id)
                if len(explorers) >= explore_count:
                    break

        if not explorers:
            for m, _, _ in scored_pool[limit:]:
                if m.id not in chosen_ids:
                    explorers.append(m)
                    chosen_ids.add(m.id)
                    if len(explorers) >= explore_count:
                        break

        if not explorers:
            return chosen
        keep_n = max(1, limit - len(explorers))
        return (chosen[:keep_n] + explorers)[:limit]

    @classmethod
    def get_deck(
        cls,
        user: Optional[Any],
        filters: SoloQuickPickFilters,
    ) -> Dict[str, Any]:
        from core.constants.catalog_ingestion import (
            SOLO_EXPLORATION_SHARE,
            SOLO_UNSEEN_POOL_THRESHOLD,
            TASTE_BLEND_WEIGHTS,
            is_catalog_ingestion_enabled,
        )
        from core.services.embeddings import SemanticEmbeddingService
        from core.services.recommendation_engine import PersonalizedRecommendationEngine

        ingestion_enabled = is_catalog_ingestion_enabled()
        onboarding_langs = cls._load_onboarding_languages(user) if ingestion_enabled else []

        selected_movies: List[Movie] = []
        selected_ids: Set[int] = set(filters.exclude_ids)
        user_excluded_ids: Set[int] = set()
        taste_ctx: Optional[Dict[str, Any]] = None
        confidence = "COLD_START"
        is_personalized = False
        expl_by_id: Dict[int, Dict[str, Any]] = {}
        personalized_scores: Dict[int, float] = {}
        step1_scored_rows: List[Tuple[Movie, float, float]] = []
        used_real_engine_scores = False
        mood_vec = SemanticEmbeddingService.get_mood_vector(filters.mood) if filters.mood else None
        has_constraint_filter = any([
            filters.genres,
            filters.language,
            filters.era,
            filters.max_runtime is not None,
            filters.format_type != "any",
            filters.mood,
            filters.intensity,
        ])

        # 1. Personalized candidates for authenticated returning users (unless explicit Surprise mode)
        if user and filters.mode != "surprise":
            try:
                rec_res = PersonalizedRecommendationEngine.get_recommendations(
                    user=user,
                    limit=max(filters.limit * 5, 50),
                    offset=0,
                    exclude_movie_ids=selected_ids,
                    min_quality=0.0,
                    apply_diversity=not has_constraint_filter,
                    shelf_context="solo_quick_pick",
                )
                confidence = rec_res.get("confidence", "COLD_START")
                if confidence != "COLD_START":
                    raw_movies = rec_res.get("movies", [])
                    rec_ids: List[int] = []
                    score_present_count = 0
                    for idx, m in enumerate(raw_movies):
                        mid = m.id if hasattr(m, "id") else (m.get("id") if isinstance(m, dict) else None)
                        m_expl = getattr(m, "explanation", None) if not isinstance(m, dict) else m.get("explanation")
                        m_score = getattr(m, "score", None) if not isinstance(m, dict) else m.get("score")
                        if mid and mid not in selected_ids:
                            rec_ids.append(mid)
                            if m_score is not None:
                                score_present_count += 1
                            personalized_scores[mid] = float(m_score) if m_score is not None else max(0.0, 20.0 - idx * 0.25)
                            if isinstance(m_expl, dict) and str(m_expl.get("reason", "")).strip():
                                expl_by_id[mid] = m_expl
                    used_real_engine_scores = bool(rec_ids) and (score_present_count == len(rec_ids))

                    if rec_ids:
                        rec_qs = (
                            Movie.objects.filter(id__in=rec_ids)
                            .prefetch_related("genres", "keywords", "tags")
                        )
                        rec_by_id = {m.id: m for m in rec_qs}
                        personalized_scored: List[Tuple[Movie, float, float]] = []
                        for mid in rec_ids:
                            movie = rec_by_id.get(mid)
                            if not movie or mid in selected_ids:
                                continue
                            if not cls._movie_matches_non_runtime_filters(movie, filters):
                                continue
                            if not cls._passes_runtime(movie, filters.max_runtime):
                                continue
                            compat, mood_score = cls._mood_compatible_and_score(
                                movie,
                                filters.mood,
                                filters.intensity,
                                cls._scorer,
                                mood_vector=mood_vec,
                                explicit_genres=filters.genres,
                            )
                            if not compat:
                                continue
                            if filters.genre_match == "any" and len(filters.genres) > 1:
                                m_genres_lower = {g.lower() for g in cls._movie_genre_names(movie)}
                                overlap = sum(1 for g in filters.genres if g.lower() in m_genres_lower)
                                if overlap > 1:
                                    mood_score += (overlap - 1) * 4.0
                            total_s = personalized_scores.get(mid, 0.0) + (mood_score * 1.5)
                            personalized_scored.append((movie, total_s, mood_score))

                        step1_scored_rows = list(personalized_scored)
                        if filters.mood or filters.intensity:
                            personalized_scored.sort(key=lambda r: r[1], reverse=True)
                            picked_p = cls._apply_diversity_selection(
                                personalized_scored,
                                filters.limit,
                                preserve_order=len(personalized_scored) <= 3,
                            )
                        else:
                            picked_p = [movie for movie, _, _ in personalized_scored[: filters.limit]]

                        for movie in picked_p:
                            if movie.id not in selected_ids:
                                selected_movies.append(movie)
                                selected_ids.add(movie.id)
                        if selected_movies:
                            is_personalized = True
            except (ImportError, RuntimeError, ValueError, TypeError, KeyError, AttributeError) as exc:
                logger.warning("[SoloQuickPickService] RecommendationEngine fallback: %s", exc)

        # Load user taste context & automatic exclusions (disliked/watched/swiped/matched)
        # so constrained filter queries stay personalized even when unfiltered top-50 didn't contain enough hits.
        if user and getattr(user, "is_authenticated", False):
            try:
                taste_ctx = PersonalizedRecommendationEngine.load_user_taste_context(user)
                actor_ids = taste_ctx["actor_ids"]
                user_excluded_ids = PersonalizedRecommendationEngine.get_excluded_movie_ids_for_actors(
                    actor_ids,
                    include_disliked=True,
                    include_watched=True,
                    include_swiped=(filters.mode != "surprise"),
                    include_matched=True,
                )
            except Exception as exc:
                logger.debug("[SoloQuickPickService] Taste context / exclusions load skipped: %s", exc)
                taste_ctx = None

        # 2. Retrieve bounded constraint-filtered pool for personalized constrained fill, cold-start, or surprise
        filtered_qs = cls._build_filtered_queryset(
            filters,
            extra_exclude_ids=user_excluded_ids or None,
        ).prefetch_related("genres", "keywords", "tags")

        # Evaluate pre-runtime vs runtime metadata counts honestly across eligible candidates
        pre_runtime_candidates: List[Tuple[Movie, float]] = []
        for movie in filtered_qs.order_by("-rating", "-vote_count", "-id"):
            compat, pref_score = cls._mood_compatible_and_score(
                movie,
                filters.mood,
                filters.intensity,
                cls._scorer,
                mood_vector=mood_vec,
                explicit_genres=filters.genres,
            )
            if not compat:
                continue
            if filters.genre_match == "any" and len(filters.genres) > 1:
                m_genres_lower = {g.lower() for g in cls._movie_genre_names(movie)}
                overlap = sum(1 for g in filters.genres if g.lower() in m_genres_lower)
                if overlap > 1:
                    pref_score += (overlap - 1) * 4.0
            pre_runtime_candidates.append((movie, pref_score))

        # Include already-selected personalized movies in diagnostic pool totals accurately
        pre_runtime_count = len(pre_runtime_candidates)
        known_runtime_count = sum(1 for m, _ in pre_runtime_candidates if cls._has_valid_runtime(m))
        unknown_runtime_count = pre_runtime_count - known_runtime_count

        has_taste_signals = bool(
            filters.mode != "surprise"
            and taste_ctx is not None
            and not taste_ctx.get("is_cold_start", True)
            and any(
                taste_ctx.get(k)
                for k in (
                    "genre_weights",
                    "tag_weights",
                    "keyword_weights",
                    "director_weights",
                    "cast_weights",
                    "semantic_embedding",
                )
            )
        )
        should_merge_filtered_taste = (
            has_taste_signals
            and has_constraint_filter
            and (used_real_engine_scores or not step1_scored_rows)
        )

        if len(selected_movies) < filters.limit or should_merge_filtered_taste or ingestion_enabled:
            use_taste_backfill = has_taste_signals
            maturity_conf = (taste_ctx.get("confidence", "COLD_START") if taste_ctx else "COLD_START")
            taste_weight = TASTE_BLEND_WEIGHTS.get(maturity_conf, 0.0) if ingestion_enabled else 1.0
            scored_backfill: List[Tuple[Movie, float, float]] = []
            for movie, pref_score in pre_runtime_candidates:
                if (movie.id in selected_ids and not should_merge_filtered_taste and not ingestion_enabled) or movie.id in user_excluded_ids:
                    continue
                if movie.id in filters.exclude_ids:
                    continue
                if not cls._passes_runtime(movie, filters.max_runtime):
                    continue
                if use_taste_backfill and taste_ctx is not None:
                    taste_item = PersonalizedRecommendationEngine.score_movie_for_context(movie, taste_ctx)
                    if taste_item is None:
                        continue
                    taste_score = taste_item["score"] + (pref_score * 1.5)
                    secondary_score = taste_item["quality_bonus"]
                    if ingestion_enabled:
                        rec_pop = cls._compute_recency_popularity_score(
                            movie,
                            onboarding_langs,
                            bayesian=taste_item["quality_bonus"],
                        ) + (pref_score * 1.5)
                        combined_score = (taste_weight * taste_score) + ((1.0 - taste_weight) * rec_pop)
                    else:
                        combined_score = taste_score
                    expl = taste_item.get("explanation")
                    if (
                        isinstance(expl, dict)
                        and expl.get("matched_signals")
                        and str(expl.get("reason", "")).strip()
                        and movie.id not in expl_by_id
                    ):
                        expl_by_id[movie.id] = expl
                else:
                    bayesian = PersonalizedRecommendationEngine.compute_bayesian_quality(
                        vote_average=movie.rating,
                        vote_count=movie.vote_count,
                        release_date=movie.release_date,
                    )
                    if ingestion_enabled:
                        combined_score = cls._compute_recency_popularity_score(
                            movie,
                            onboarding_langs,
                            bayesian=bayesian,
                        ) + pref_score
                    else:
                        combined_score = (bayesian * 0.65) + pref_score
                    secondary_score = bayesian
                scored_backfill.append((movie, combined_score, secondary_score))

            scored_backfill.sort(
                key=lambda r: (
                    round(r[1], 4),
                    round(r[2], 4),
                    float(r[0].rating or 0.0),
                    int(r[0].vote_count or 0),
                    -int(r[0].id or 0),
                ),
                reverse=True,
            )

            if (should_merge_filtered_taste or (ingestion_enabled and has_taste_signals)) and scored_backfill:
                # Re-rank the full constraint-filtered pool consistently rather than letting
                # Step 1 unfiltered top-50 slots outrank superior filtered matches beyond #50.
                selected_movies = cls._apply_diversity_selection(
                    scored_backfill,
                    filters.limit,
                    surprise_shuffle=False,
                    preferred_genre_weights=taste_ctx.get("genre_weights") if taste_ctx else None,
                )
                if ingestion_enabled and maturity_conf == "HIGH":
                    selected_movies = cls._inject_exploration_slots(
                        selected_movies,
                        scored_backfill,
                        filters.limit,
                        SOLO_EXPLORATION_SHARE,
                    )
                selected_ids = set(filters.exclude_ids) | {m.id for m in selected_movies}
                is_personalized = True
                if taste_ctx:
                    confidence = taste_ctx.get("confidence", confidence)
            elif ingestion_enabled and scored_backfill and not has_taste_signals:
                selected_movies = cls._apply_diversity_selection(
                    scored_backfill,
                    filters.limit,
                    surprise_shuffle=(filters.mode == "surprise"),
                    preferred_genre_weights=None,
                )
                selected_ids = set(filters.exclude_ids) | {m.id for m in selected_movies}
            else:
                needed = filters.limit - len(selected_movies)
                chosen_backfill = cls._apply_diversity_selection(
                    scored_backfill,
                    needed,
                    surprise_shuffle=(filters.mode == "surprise"),
                    preferred_genre_weights=taste_ctx.get("genre_weights") if use_taste_backfill and taste_ctx else None,
                )
                if chosen_backfill and use_taste_backfill and taste_ctx is not None:
                    is_personalized = True
                    confidence = taste_ctx.get("confidence", confidence)

                for m in chosen_backfill:
                    if m.id not in selected_ids:
                        selected_movies.append(m)
                        selected_ids.add(m.id)

        # Non-blocking background ingestion trigger (queue-only, cooldown-locked, flag-gated)
        if ingestion_enabled:
            should_trigger = (
                filters.mode == "surprise"
                or pre_runtime_count < SOLO_UNSEEN_POOL_THRESHOLD
                or bool(filters.language and filters.language != "en")
                or bool(filters.genres)
            )
            if should_trigger:
                try:
                    from core.services.tmdb_ingestion import trigger_background_ingestion
                    tmdb_name_to_id = {name.lower(): gid for gid, name in TMDB_GENRE_MAP.items()}
                    trig_genre_id = (
                        tmdb_name_to_id.get(filters.genres[0].lower())
                        if filters.genres
                        else None
                    )
                    trigger_background_ingestion(
                        reason="surprise" if filters.mode == "surprise" else "solo_explore",
                        language=filters.language,
                        genre_id=trig_genre_id,
                        era=filters.era,
                    )
                except Exception:
                    pass

        # Build honest pool shortage / metadata diagnostics when < limit
        returned_count = len(selected_movies)
        within_runtime_count = (
            sum(1 for m, _ in pre_runtime_candidates if cls._passes_runtime(m, filters.max_runtime))
            if filters.max_runtime is not None
            else pre_runtime_count
        )
        missing_runtime_excluded = (
            unknown_runtime_count if filters.max_runtime is not None else 0
        )

        shortage_reason: Optional[str] = None
        shortage_message: Optional[str] = None
        relaxation_options: List[Dict[str, Any]] = []

        if returned_count < filters.limit:
            relaxation_options = cls._build_relaxation_options(
                filters,
                returned_count=returned_count,
                pre_runtime_count=pre_runtime_count,
                extra_exclude_ids=user_excluded_ids or None,
            )
            if (
                filters.max_runtime is not None
                and unknown_runtime_count > 0
                and within_runtime_count < filters.limit
                and pre_runtime_count > within_runtime_count
            ):
                shortage_reason = "missing_runtime_metadata"
                if known_runtime_count == 0:
                    shortage_message = (
                        f"Runtime data isn't recorded yet for {unknown_runtime_count} matching "
                        f"movie{'s' if unknown_runtime_count != 1 else ''}, so a strict "
                        f"≤ {filters.max_runtime}m cap could not verify any matches."
                    )
                else:
                    shortage_message = (
                        f"Only {returned_count} matching movie{'s' if returned_count != 1 else ''} "
                        f"had verified runtime ≤ {filters.max_runtime}m; {unknown_runtime_count} more "
                        f"lack runtime metadata."
                    )
            elif pre_runtime_count == 0 and not any(
                [
                    filters.genres,
                    filters.mood,
                    filters.intensity,
                    filters.language,
                    filters.era,
                    filters.max_runtime is not None,
                    filters.format_type != "any",
                ]
            ):
                shortage_reason = "empty_catalogue"
                shortage_message = "No eligible movies are currently available in the catalogue."
            else:
                shortage_reason = "narrow_filters"
                shortage_message = (
                    f"Only {returned_count} movie{'s' if returned_count != 1 else ''} "
                    f"matched all of your selected filters."
                )

        pool_info = {
            "requested_limit": filters.limit,
            "returned_count": returned_count,
            "pre_runtime_count": pre_runtime_count,
            "known_runtime_count": known_runtime_count,
            "unknown_runtime_count": unknown_runtime_count,
            "missing_runtime_excluded": missing_runtime_excluded,
            "shortage_reason": shortage_reason,
            "message": shortage_message,
            "active_filters": filters.active_filter_summary(),
            "relaxation_options": relaxation_options,
        }

        return {
            "movies": selected_movies,
            "personalized": is_personalized,
            "confidence": confidence if is_personalized else "COLD_START",
            "explanations_by_id": expl_by_id,
            "pool_info": pool_info,
        }

    @classmethod
    def get_setup_metadata(cls, user: Optional[Any]) -> Dict[str, Any]:
        """
        Return lightweight setup state for the Solo Quick-Pick screen:
        - Whether authenticated user has non-COLD_START taste history
        - Available languages & runtime metadata coverage in the eligible pool
        """
        from core.services.recommendation_engine import PersonalizedRecommendationEngine

        confidence = "COLD_START"
        has_taste_history = False

        if user and getattr(user, "is_authenticated", False):
            canonical_user = PersonalizedRecommendationEngine._resolve_user(user)
            actor_ids = PersonalizedRecommendationEngine.get_actor_ids(canonical_user)
            interaction_count = InteractionLog.objects.filter(user_id__in=actor_ids).count()
            swipe_count = Swipe.objects.filter(user_id__in=actor_ids).count()
            total_interactions = max(interaction_count, swipe_count)

            if total_interactions >= 10:
                confidence = "HIGH"
            elif total_interactions >= 3:
                confidence = "MEDIUM"
            elif total_interactions >= 1:
                confidence = "LOW"

            taste_profile = UserTasteProfile.objects.filter(user_id=canonical_user.id).first()
            has_weights = False
            if taste_profile and isinstance(taste_profile.learned_weights, dict):
                lw = taste_profile.learned_weights
                for k in ("genres", "tags", "keywords", "directors", "cast"):
                    bucket = lw.get(k)
                    if isinstance(bucket, dict):
                        for val in bucket.values():
                            try:
                                if abs(float(val)) > 1e-9:
                                    has_weights = True
                                    break
                            except (TypeError, ValueError):
                                pass
                    if has_weights:
                        break
                if not has_weights:
                    for val in lw.values():
                        if isinstance(val, (int, float)) and not isinstance(val, bool) and abs(float(val)) > 1e-9:
                            has_weights = True
                            break

            if confidence != "COLD_START" and has_weights:
                has_taste_history = True
            else:
                confidence = "COLD_START"

        pool = ArchiveShelvesService._get_candidate_pool()
        total_eligible = pool.count()
        lang_counts = collections.Counter()
        runtime_available_count = 0
        animation_count = 0

        for m in pool.prefetch_related("genres"):
            lang = (getattr(m, "original_language", None) or "").strip().lower()
            if lang:
                lang_counts[lang] += 1
            if cls._has_valid_runtime(m):
                runtime_available_count += 1
            if "Animation" in cls._movie_genre_names(m):
                animation_count += 1

        available_languages = [
            {"code": code, "count": cnt}
            for code, cnt in lang_counts.most_common(12)
        ]

        return {
            "success": True,
            "has_taste_history": has_taste_history,
            "confidence": confidence,
            "total_eligible": total_eligible,
            "runtime_available_count": runtime_available_count,
            "animation_count": animation_count,
            "available_languages": available_languages,
        }
