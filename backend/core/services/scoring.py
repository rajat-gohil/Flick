import math
from dataclasses import dataclass, field
from datetime import date, datetime
from typing import Any, Dict, List, Optional, Sequence, Tuple, Union


# -------------------------------------------------------------------
# Configurable Provisional Defaults
# -------------------------------------------------------------------

@dataclass(frozen=True)
class ScoringConfig:
    """
    Central scoring parameters and provisional defaults.
    All parameters are configurable for empirical calibration.
    """
    # Component maximums (sum = 115.0)
    MAX_TONE: float = 30.0
    MAX_NARRATIVE: float = 20.0
    MAX_THEME: float = 25.0
    MAX_PACE: float = 15.0
    MAX_QUALITY: float = 10.0
    MAX_LEARNED_POSITIVE: float = 15.0
    MAX_LEARNED_NEGATIVE: float = -15.0
    MAX_FATIGUE: float = 15.0

    # Normalization divisor (exact positive maximum)
    NORMALIZATION_DIVISOR: float = 115.0

    # Neutral 50% baselines
    NEUTRAL_TONE: float = 15.0
    NEUTRAL_NARRATIVE: float = 10.0
    NEUTRAL_THEME: float = 12.5
    NEUTRAL_PACE: float = 7.5

    # Confidence cutoff threshold
    CONFIDENCE_CUTOFF: float = 0.35

    # Bayesian quality bonus parameters
    BAYESIAN_MIN_VOTES_GENERAL: int = 500
    BAYESIAN_MIN_VOTES_CLASSIC: int = 100
    BAYESIAN_CATALOG_MEAN_NORMALIZED: float = 0.68  # 6.8 / 10.0
    CLASSIC_CUTOFF_YEAR: int = 1990

    # 14-day fatigue half-life parameters
    FATIGUE_IMPRESSION_WEIGHT: float = 5.0
    FATIGUE_HALF_LIFE_DAYS: float = 14.0

    # 60-day learned feedback half-life parameters
    FEEDBACK_HALF_LIFE_DAYS: float = 60.0

    # Q4 Viewing Rhythm Target Vectors: (Pacing, Gravity)
    Q4_TARGETS: Dict[str, Tuple[float, float]] = field(
        default_factory=lambda: {
            "light": (0.60, 0.20),
            "balanced": (0.50, 0.50),
            "heavy": (0.40, 0.85),
        }
    )

    # Standard interaction signal weights
    SIGNAL_WEIGHTS: Dict[str, float] = field(
        default_factory=lambda: {
            "superlike": 3.0,
            "match": 2.5,
            "watchlist_add": 2.0,
            "swipe_like": 1.0,
            "modal_open": 0.3,
            "undo": 0.0,
            "swipe_dislike": -1.2,
        }
    )


_GENRE_TONE_PRIORS: Dict[str, Dict[str, float]] = {
    "Action": {"thrilled": 0.85, "exciting": 0.85, "escapist": 0.70, "tense": 0.50},
    "Adventure": {"amazed": 0.75, "escapist": 0.85, "exciting": 0.75, "uplifted": 0.55},
    "Animation": {"uplifted": 0.75, "happy": 0.75, "feel-good": 0.75, "warm": 0.70, "escapist": 0.65},
    "Comedy": {"fun": 0.90, "happy": 0.85, "feel-good": 0.80, "lighthearted": 0.85, "uplifted": 0.75},
    "Crime": {"dark": 0.75, "tense": 0.80, "suspenseful": 0.75, "bleak": 0.45},
    "Documentary": {"moved": 0.60, "poignant": 0.60, "emotional": 0.50},
    "Drama": {"moved": 0.80, "poignant": 0.75, "emotional": 0.75, "warm": 0.35},
    "Family": {"uplifted": 0.85, "happy": 0.85, "feel-good": 0.90, "lighthearted": 0.85, "warm": 0.85},
    "Fantasy": {"amazed": 0.85, "escapist": 0.85, "uplifted": 0.50},
    "History": {"moved": 0.70, "poignant": 0.65, "bleak": 0.40},
    "Horror": {"scary": 0.85, "dark": 0.85, "tense": 0.70, "suspenseful": 0.65, "bleak": 0.50},
    "Music": {"uplifted": 0.80, "feel-good": 0.75, "moved": 0.65, "warm": 0.65},
    "Mystery": {"tense": 0.80, "suspenseful": 0.80, "mind-bending": 0.75, "atmospheric": 0.75, "dark": 0.55},
    "Romance": {"warm": 0.80, "moved": 0.75, "poignant": 0.70, "feel-good": 0.70, "uplifted": 0.60},
    "Science Fiction": {"amazed": 0.85, "mind-bending": 0.70, "escapist": 0.70, "exciting": 0.55},
    "Thriller": {"tense": 0.90, "suspenseful": 0.90, "dark": 0.65, "thrilled": 0.65},
    "War": {"bleak": 0.80, "dark": 0.75, "moved": 0.70, "tense": 0.65, "emotional": 0.70},
    "Western": {"tense": 0.60, "escapist": 0.55, "dark": 0.45},
}

_GENRE_RHYTHM_PRIORS: Dict[str, Tuple[float, float]] = {
    "Action": (0.80, 0.48),
    "Adventure": (0.72, 0.38),
    "Animation": (0.62, 0.30),
    "Comedy": (0.64, 0.22),
    "Crime": (0.52, 0.76),
    "Documentary": (0.36, 0.65),
    "Drama": (0.40, 0.75),
    "Family": (0.58, 0.18),
    "Fantasy": (0.60, 0.40),
    "History": (0.36, 0.78),
    "Horror": (0.52, 0.82),
    "Music": (0.58, 0.38),
    "Mystery": (0.44, 0.68),
    "Romance": (0.48, 0.42),
    "Science Fiction": (0.62, 0.56),
    "Thriller": (0.72, 0.68),
    "War": (0.42, 0.90),
    "Western": (0.46, 0.62),
}

_CUE_TONE_BOOSTS: Tuple[Tuple[Tuple[str, ...], Dict[str, float]], ...] = (
    (("psychological", "mind games", "paranoia", "twist", "time travel", "dream"), {"mind-bending": 0.80, "tense": 0.85}),
    (("gore", "slasher", "chainsaw", "torture", "demonic", "haunted", "ghost"), {"scary": 0.92, "dark": 0.85, "bleak": 0.65}),
    (("comedy", "hilarious", "parody", "satire", "lighthearted", "feel-good"), {"fun": 0.85, "happy": 0.82, "feel-good": 0.82, "uplifted": 0.72}),
    (("heist", "chase", "assassin", "survival", "explosive", "martial arts"), {"thrilled": 0.85, "exciting": 0.85, "tense": 0.72}),
    (("grief", "tragedy", "coming of age", "redemption", "poignant", "loss"), {"moved": 0.80, "poignant": 0.82, "emotional": 0.78}),
)
_FAST_PACED_CUES = ("fast-paced", "relentless", "chase", "heist", "slasher", "action")
_SLOW_PACED_CUES = ("slow burn", "meditative", "contemplative", "arthouse")
_HEAVY_GRAVITY_CUES = ("gore", "brutal", "gruesome", "torture", "tragedy", "bleak")
_LIGHT_GRAVITY_CUES = ("lighthearted", "gentle", "whimsical", "feel-good", "fun")


# -------------------------------------------------------------------
# Data Structures
# -------------------------------------------------------------------

@dataclass
class MovieIntelligenceData:
    """
    Candidate movie data container for scoring.
    Accepts explicit machine inference scores and confidence metrics,
    falling back safely to neutral baselines when metadata is missing.
    """
    movie_id: Optional[int] = None
    title: str = ""
    vote_average: float = 0.0
    vote_count: int = 0
    release_date: Optional[date] = None

    # Inferred dimension vectors (probabilities over canonical taxonomies)
    tonality_distribution: Dict[str, float] = field(default_factory=dict)
    narrative_distribution: Dict[str, float] = field(default_factory=dict)
    thematic_distribution: Dict[str, float] = field(default_factory=dict)

    # Inferred continuous scalars in [0.0, 1.0]
    pacing_score: float = 0.50
    emotional_gravity: float = 0.50
    cerebral_depth: float = 0.50

    # Dimension-specific confidence metrics in [0.0, 1.0]
    confidence_tone: float = 0.0
    confidence_narrative: float = 0.0
    confidence_theme: float = 0.0
    confidence_pacing: float = 0.0
    confidence_gravity: float = 0.0
    confidence_cerebral: float = 0.0  # Tracked for metadata, kept out of additive score

    # Fallback tags/keywords for content matching
    keywords: List[str] = field(default_factory=list)
    genres: List[str] = field(default_factory=list)
    tags: List[str] = field(default_factory=list)
    directors: List[str] = field(default_factory=list)
    cast: List[str] = field(default_factory=list)
    overview: str = ""
    runtime: Optional[int] = None
    semantic_embedding: Optional[List[float]] = None

    @staticmethod
    def _infer_heuristics(
        genre_names: List[str],
        tag_names: List[str],
        keyword_names: List[str],
        overview: str,
        runtime: Optional[int],
    ) -> Tuple[Dict[str, float], float, float, float, float, float]:
        """
        Infer deterministic heuristic tonality distribution, pacing, gravity, and
        conservative confidence scores from catalog metadata when ML vectors are absent.
        Returns neutralized defaults (confidence=0.0) when all metadata fields are empty.
        """
        has_runtime = isinstance(runtime, int) and runtime > 0
        has_overview = bool(overview and len(overview.strip()) >= 12)
        if not (genre_names or tag_names or keyword_names or has_overview or has_runtime):
            return {}, 0.50, 0.50, 0.0, 0.0, 0.0

        tonality: Dict[str, float] = {}
        pacing_sum = 0.0
        gravity_sum = 0.0
        rhythm_count = 0

        for g_name in genre_names:
            priors = _GENRE_TONE_PRIORS.get(g_name)
            if priors:
                for mood_key, weight in priors.items():
                    if weight > tonality.get(mood_key, 0.0):
                        tonality[mood_key] = weight
            rhythm = _GENRE_RHYTHM_PRIORS.get(g_name)
            if rhythm:
                pacing_sum += rhythm[0]
                gravity_sum += rhythm[1]
                rhythm_count += 1

        pacing_score = pacing_sum / rhythm_count if rhythm_count else 0.50
        gravity_score = gravity_sum / rhythm_count if rhythm_count else 0.50

        if tag_names or keyword_names or has_overview:
            parts = [t.lower().strip() for t in tag_names if t]
            parts.extend(k.lower().strip() for k in keyword_names if k)
            if has_overview:
                parts.append(overview.lower())
            corpus_text = " ".join(parts)

            for cues, boosts in _CUE_TONE_BOOSTS:
                if any(c in corpus_text for c in cues):
                    for mood_key, weight in boosts.items():
                        if weight > tonality.get(mood_key, 0.0):
                            tonality[mood_key] = weight

            if any(c in corpus_text for c in _FAST_PACED_CUES):
                pacing_score += 0.10
            if any(c in corpus_text for c in _SLOW_PACED_CUES):
                pacing_score -= 0.12
            if any(c in corpus_text for c in _HEAVY_GRAVITY_CUES):
                gravity_score += 0.12
            if any(c in corpus_text for c in _LIGHT_GRAVITY_CUES):
                gravity_score -= 0.14

        if has_runtime:
            if runtime < 95:
                pacing_score += 0.08
                gravity_score -= 0.08
            elif runtime >= 135:
                pacing_score -= 0.08
                gravity_score += 0.10

        pacing_score = min(0.95, max(0.05, pacing_score))
        gravity_score = min(0.95, max(0.05, gravity_score))

        conf_tone = 0.62 if (tonality and (genre_names or tag_names or keyword_names)) else (0.48 if tonality else 0.0)
        has_rhythm_evidence = bool(genre_names or tag_names or keyword_names or has_runtime)
        conf_pacing = 0.58 if has_rhythm_evidence else 0.0
        conf_gravity = 0.58 if has_rhythm_evidence else 0.0

        return tonality, pacing_score, gravity_score, conf_tone, conf_pacing, conf_gravity

    @staticmethod
    def _extract_m2m_names(movie: Any, attr: str) -> List[str]:
        """Extract stripped `.name` strings from M2M relations without querying unsaved instances."""
        prefetched = getattr(movie, "_prefetched_objects_cache", None)
        if isinstance(prefetched, dict) and attr in prefetched:
            return [x.name.strip() for x in prefetched[attr] if getattr(x, "name", None)]
        state = getattr(movie, "_state", None)
        if state is not None and getattr(state, "adding", False):
            return []
        manager = getattr(movie, attr, None)
        if manager is None:
            return []
        try:
            return [x.name.strip() for x in manager.all() if getattr(x, "name", None)]
        except Exception:
            return []

    @classmethod
    def from_movie(cls, movie: Any) -> "MovieIntelligenceData":
        """
        Factory helper to build MovieIntelligenceData from a Django Movie model instance.
        """
        rel_date = getattr(movie, "release_date", None)
        rating = getattr(movie, "rating", None) or 0.0
        vote_count = getattr(movie, "vote_count", None) or 0

        keyword_names = cls._extract_m2m_names(movie, "keywords")
        tag_names = cls._extract_m2m_names(movie, "tags")
        genre_names = cls._extract_m2m_names(movie, "genres")
        if not genre_names and getattr(movie, "tmdb_genre_ids", None):
            try:
                from core.services.recommendation_engine import TMDB_GENRE_MAP
                for gid in movie.tmdb_genre_ids:
                    if gid in TMDB_GENRE_MAP:
                        genre_names.append(TMDB_GENRE_MAP[gid])
            except ImportError:
                pass

        credits_summary = getattr(movie, "credits_summary", None)
        director_names: List[str] = []
        cast_names: List[str] = []
        if isinstance(credits_summary, dict) and (
            credits_summary.get("directors") or credits_summary.get("crew") or credits_summary.get("cast")
        ):
            try:
                from core.services.taste_engine import TasteEngineService
                director_names, cast_names = TasteEngineService.extract_credits(credits_summary)
            except Exception:
                pass

        overview_str = getattr(movie, "overview", "") or ""
        raw_runtime = getattr(movie, "runtime", None)
        runtime_val: Optional[int] = None
        if isinstance(raw_runtime, (int, float)) and not isinstance(raw_runtime, bool) and int(raw_runtime) > 0:
            runtime_val = int(raw_runtime)
        elif isinstance(credits_summary, dict):
            cs_rt = credits_summary.get("runtime")
            if isinstance(cs_rt, (int, float)) and not isinstance(cs_rt, bool) and int(cs_rt) > 0:
                runtime_val = int(cs_rt)

        tonality_dist, pacing_val, gravity_val, conf_tone, conf_pacing, conf_gravity = cls._infer_heuristics(
            genre_names=genre_names,
            tag_names=tag_names,
            keyword_names=keyword_names,
            overview=overview_str,
            runtime=runtime_val,
        )

        raw_sem_vec = getattr(movie, "semantic_embedding", None)
        sem_vec = [float(x) for x in raw_sem_vec] if isinstance(raw_sem_vec, list) and len(raw_sem_vec) >= 2 else None

        return cls(
            movie_id=getattr(movie, "id", None),
            title=getattr(movie, "title", ""),
            vote_average=float(rating),
            vote_count=int(vote_count),
            release_date=rel_date,
            genres=genre_names,
            tags=tag_names,
            keywords=keyword_names,
            directors=director_names,
            cast=cast_names,
            overview=overview_str,
            runtime=runtime_val,
            semantic_embedding=sem_vec,
            tonality_distribution=tonality_dist,
            pacing_score=pacing_val,
            emotional_gravity=gravity_val,
            cerebral_depth=0.50,
            confidence_tone=conf_tone,
            confidence_narrative=0.0,
            confidence_theme=0.0,
            confidence_pacing=conf_pacing,
            confidence_gravity=conf_gravity,
            confidence_cerebral=0.0,
        )


@dataclass
class UserPreferenceData:
    """
    User preference container for scoring.
    """
    moods: List[str] = field(default_factory=list)          # Q1: 1-3 moods
    narrative: List[str] = field(default_factory=list)      # Q2: 0-2 structures (optional)
    themes: List[str] = field(default_factory=list)         # Q3: 0-3 themes (optional)
    experience: str = "balanced"                            # Q4: light, balanced, heavy, any
    unswiped_impressions: List[float] = field(default_factory=list) # Elapsed days for unswiped views
    learned_feedback_events: List[Tuple[float, float]] = field(default_factory=list) # (weight, elapsed_days)
    direct_learned_score: Optional[float] = None            # Direct pre-computed feedback score
    # Normalized questionnaire fields
    theme_keywords: List[str] = field(default_factory=list)
    setting: List[str] = field(default_factory=list)
    setting_keywords: List[str] = field(default_factory=list)
    eras: List[str] = field(default_factory=list)
    min_rating: Optional[float] = None
    # Learned taste weights from UserTasteProfile
    genre_weights: Dict[str, float] = field(default_factory=dict)
    tag_weights: Dict[str, float] = field(default_factory=dict)
    keyword_weights: Dict[str, float] = field(default_factory=dict)
    director_weights: Dict[str, float] = field(default_factory=dict)
    cast_weights: Dict[str, float] = field(default_factory=dict)
    hard_exclusions: Dict[str, Any] = field(default_factory=dict)
    semantic_embedding: Optional[List[float]] = None
    semantic_mood_vector: Optional[List[float]] = None


@dataclass
class ScoringResult:
    """
    Comprehensive, transparent scoring output.
    """
    relevance: float                 # Normalized score in [0.0, 1.0]
    raw_score: float                 # Raw score in [-30.0, 115.0]
    s_tone: float                    # [0.0, 30.0]
    s_narrative: float               # [0.0, 20.0]
    s_theme: float                   # [0.0, 25.0]
    s_pace: float                    # [0.0, 15.0]
    s_quality: float                 # [0.0, 10.0]
    s_learned: float                 # [-15.0, 15.0]
    p_fatigue: float                 # [0.0, 15.0]
    kappa_tone: float                # Attenuation [0.0, 1.0]
    kappa_narrative: float           # Attenuation [0.0, 1.0]
    kappa_theme: float               # Attenuation [0.0, 1.0]
    kappa_pace: float                # Attenuation [0.0, 1.0]
    details: Dict[str, Any] = field(default_factory=dict)

    @property
    def normalized_relevance(self) -> float:
        """Alias for relevance in [0.0, 1.0]."""
        return self.relevance


# -------------------------------------------------------------------
# Individual Relevance Scorer Implementation
# -------------------------------------------------------------------

class IndividualRelevanceScorer:
    """
    Deterministic 115-point scoring and normalization engine.
    Computes individual relevance Rel(M, U) in [0.0, 1.0] with dimension-specific
    confidence attenuation, Bayesian quality bonus, 14-day fatigue half-life,
    and 60-day learned feedback half-life.
    """

    def __init__(self, config: Optional[ScoringConfig] = None):
        self.config = config or ScoringConfig()

    # ---------------------------------------------------------------
    # Confidence Attenuation Helper
    # ---------------------------------------------------------------
    def compute_attenuation(self, confidence: float) -> float:
        """
        Calculates attenuation factor kappa in [0.0, 1.0].
        If confidence <= CONFIDENCE_CUTOFF (0.35), returns 0.0.
        Otherwise scales linearly from 0.0 to 1.0.
        """
        if confidence <= self.config.CONFIDENCE_CUTOFF:
            return 0.0
        denom = 1.0 - self.config.CONFIDENCE_CUTOFF
        if denom <= 0:
            return 1.0
        return min(1.0, max(0.0, (confidence - self.config.CONFIDENCE_CUTOFF) / denom))

    # ---------------------------------------------------------------
    # 1. Emotional Tonality Score (0 to 30)
    # ---------------------------------------------------------------
    def calculate_tonality_score(
        self,
        user_moods: List[str],
        movie_distribution: Dict[str, float],
        confidence: float,
        movie_keywords: Optional[List[str]] = None,
        movie_tags: Optional[List[str]] = None,
        movie_semantic_embedding: Optional[Sequence[float]] = None,
        mood_semantic_vector: Optional[Sequence[float]] = None,
    ) -> Tuple[float, float]:
        """
        Computes tone score.
        If user selected moods and movie has distribution, computes cosine match.
        Attenuates toward neutral baseline (15.0 pts) when confidence <= 0.35.
        Falls back to direct keyword/tag matching and optional semantic mood vector alignment.
        Returns: (final_score, kappa_tone)
        """
        kappa = self.compute_attenuation(confidence)
        neutral = self.config.NEUTRAL_TONE

        if not user_moods:
            return neutral, kappa

        # 1. Machine / inferred vector distribution match
        vector_score: Optional[float] = None
        if movie_distribution and kappa > 0.0:
            user_vector = {m.lower(): 1.0 for m in user_moods}
            dot_product = sum(user_vector.get(k.lower(), 0.0) * v for k, v in movie_distribution.items())
            user_norm = math.sqrt(len(user_moods))
            movie_norm = math.sqrt(sum(v * v for v in movie_distribution.values()))
            if user_norm > 0 and movie_norm > 0:
                cosine_sim = min(1.0, max(0.0, dot_product / (user_norm * movie_norm)))
                evidence_score = cosine_sim * self.config.MAX_TONE
                vector_score = min(
                    self.config.MAX_TONE,
                    max(0.0, neutral + kappa * (evidence_score - neutral)),
                )

        # 2. Explicit keyword / tag confirmation (must not be diluted below explicit evidence)
        content_score: Optional[float] = None
        candidate_terms = [k.lower().strip() for k in (movie_keywords or []) + (movie_tags or []) if k]
        target_moods = [m.lower().strip() for m in user_moods if m]
        if candidate_terms and target_moods:
            matches = sum(
                1
                for m in target_moods
                if any(m == term or m in term or term in m for term in candidate_terms)
            )
            if matches > 0:
                match_ratio = min(1.0, matches / min(2, len(target_moods)))
                evidence_score = neutral + (self.config.MAX_TONE - neutral) * match_ratio
                content_score = min(self.config.MAX_TONE, max(0.0, evidence_score))

        # 3. Precomputed semantic mood vector similarity
        sem_tone_score: Optional[float] = None
        if movie_semantic_embedding and mood_semantic_vector:
            from core.services.embeddings import cosine_similarity

            mood_sim = cosine_similarity(mood_semantic_vector, movie_semantic_embedding)
            if mood_sim is not None:
                if mood_sim >= 0.15:
                    ratio = min(1.0, (mood_sim - 0.15) / 0.45) * 0.75
                    sem_tone_score = min(self.config.MAX_TONE, neutral + (self.config.MAX_TONE - neutral) * ratio)
                elif mood_sim < 0.0:
                    sem_tone_score = max(0.0, neutral + mood_sim * 6.0)

        if vector_score is not None and content_score is not None:
            base_score = max(vector_score, content_score)
        elif vector_score is not None:
            base_score = vector_score
        elif content_score is not None:
            base_score = content_score
        else:
            base_score = neutral

        if sem_tone_score is not None:
            if sem_tone_score >= neutral:
                return max(base_score, sem_tone_score), kappa
            if abs(base_score - neutral) < 1e-6:
                return sem_tone_score, kappa
        return base_score, kappa

    # ---------------------------------------------------------------
    # 2. Narrative Structure Score (0 to 20)
    # ---------------------------------------------------------------
    def calculate_narrative_score(
        self,
        user_narrative: List[str],
        movie_distribution: Dict[str, float],
        confidence: float,
        movie_keywords: Optional[List[str]] = None,
        movie_tags: Optional[List[str]] = None,
        movie_overview: Optional[str] = None,
    ) -> Tuple[float, float]:
        """
        Computes narrative score.
        If user skipped Q2 (user_narrative is empty), returns neutral 10.0 pts.
        Otherwise computes overlap and attenuates toward neutral baseline (10.0 pts).
        Falls back to keyword/tag/overview matching when vector distribution is unpopulated.
        Returns: (final_score, kappa_narrative)
        """
        kappa = self.compute_attenuation(confidence)
        neutral = self.config.NEUTRAL_NARRATIVE

        if not user_narrative:
            # Deliberately skipped Q2 -> Neutral 50% baseline
            return neutral, kappa

        if movie_distribution and kappa > 0.0:
            user_vector = {n.lower(): 1.0 for n in user_narrative}
            dot_product = sum(user_vector.get(k.lower(), 0.0) * v for k, v in movie_distribution.items())
            user_norm = math.sqrt(len(user_narrative))
            movie_norm = math.sqrt(sum(v * v for v in movie_distribution.values()))
            if user_norm > 0 and movie_norm > 0:
                cosine_sim = min(1.0, max(0.0, dot_product / (user_norm * movie_norm)))
                evidence_score = cosine_sim * self.config.MAX_NARRATIVE
                final_score = neutral + kappa * (evidence_score - neutral)
                return min(self.config.MAX_NARRATIVE, max(0.0, final_score)), kappa

        # Content-based fallback
        candidate_terms = [k.lower().strip() for k in (movie_keywords or []) + (movie_tags or []) if k]
        overview_text = (movie_overview or "").lower()
        if not candidate_terms and not overview_text:
            return neutral, kappa

        target_narratives = [n.lower().strip() for n in user_narrative if n]
        matches = 0
        for n in target_narratives:
            if any(n == term or n in term or term in n for term in candidate_terms) or (n in overview_text):
                matches += 1

        if matches > 0:
            match_ratio = min(1.0, matches / min(2, len(target_narratives)))
            evidence_score = neutral + (self.config.MAX_NARRATIVE - neutral) * match_ratio
            return min(self.config.MAX_NARRATIVE, max(0.0, evidence_score)), kappa

        return neutral, kappa

    # ---------------------------------------------------------------
    # 3. Thematic Focus Score (0 to 25)
    # ---------------------------------------------------------------
    def calculate_thematic_score(
        self,
        user_themes: List[str],
        movie_distribution: Dict[str, float],
        confidence: float,
        theme_keywords: Optional[List[str]] = None,
        setting_keywords: Optional[List[str]] = None,
        movie_keywords: Optional[List[str]] = None,
        movie_tags: Optional[List[str]] = None,
    ) -> Tuple[float, float]:
        """
        Computes theme score.
        If user skipped Q3 (user_themes is empty), returns neutral 12.5 pts.
        Otherwise computes overlap and attenuates toward neutral baseline (12.5 pts).
        Falls back to matching questionnaire themes, theme_keywords, and setting_keywords
        against candidate movie keywords and tags.
        Returns: (final_score, kappa_theme)
        """
        kappa = self.compute_attenuation(confidence)
        neutral = self.config.NEUTRAL_THEME

        # If explicit machine vector distribution is present and confident
        if movie_distribution and kappa > 0.0 and user_themes:
            user_vector = {t.lower(): 1.0 for t in user_themes}
            dot_product = sum(user_vector.get(k.lower(), 0.0) * v for k, v in movie_distribution.items())
            user_norm = math.sqrt(len(user_themes))
            movie_norm = math.sqrt(sum(v * v for v in movie_distribution.values()))
            if user_norm > 0 and movie_norm > 0:
                cosine_sim = min(1.0, max(0.0, dot_product / (user_norm * movie_norm)))
                evidence_score = cosine_sim * self.config.MAX_THEME
                final_score = neutral + kappa * (evidence_score - neutral)
                return min(self.config.MAX_THEME, max(0.0, final_score)), kappa

        # Collect questionnaire query terms
        query_terms: Set[str] = set()
        for t in (user_themes or []):
            if t and t.lower() not in ("any", "anywhere"):
                query_terms.add(t.lower().strip())
        for tk in (theme_keywords or []):
            if tk and tk.lower() not in ("any", "anywhere"):
                query_terms.add(tk.lower().strip())
        for sk in (setting_keywords or []):
            if sk and sk.lower() not in ("any", "anywhere"):
                query_terms.add(sk.lower().strip())

        if not query_terms:
            return neutral, kappa

        candidate_terms = [k.lower().strip() for k in (movie_keywords or []) + (movie_tags or []) if k]
        if not candidate_terms:
            return neutral, kappa

        # Count term matches
        matched_terms: Set[str] = set()
        for q in query_terms:
            for term in candidate_terms:
                if q == term or q in term or term in q:
                    matched_terms.add(q)
                    break

        if matched_terms:
            match_ratio = min(1.0, len(matched_terms) / min(3, max(1, len(query_terms))))
            evidence_score = neutral + (self.config.MAX_THEME - neutral) * match_ratio
            return min(self.config.MAX_THEME, max(0.0, evidence_score)), kappa

        return neutral, kappa

    # ---------------------------------------------------------------
    # 4. Pacing & Emotional Intensity Score (0 to 15)
    # ---------------------------------------------------------------
    def calculate_pacing_score(
        self,
        user_experience: str,
        pacing_score: float,
        emotional_gravity: float,
        confidence_pacing: float,
        confidence_gravity: float,
        movie_keywords: Optional[List[str]] = None,
        movie_tags: Optional[List[str]] = None,
        runtime: Optional[int] = None,
    ) -> Tuple[float, float]:
        """
        Deterministic mapping from pacing-vector distance to 0-15 score.
        Uses both confidence_pacing and confidence_gravity.
        If user selects 'any', returns neutral 7.5 pts directly.
        Falls back to runtime/keyword matching when continuous confidence is <= 0.35.
        Returns: (final_score, kappa_pace)
        """
        neutral = self.config.NEUTRAL_PACE
        composite_confidence = min(confidence_pacing, confidence_gravity)
        kappa = self.compute_attenuation(composite_confidence)

        exp_key = (user_experience or "balanced").strip().lower()
        if exp_key == "any":
            return neutral, kappa

        # If confident continuous metrics are available
        if kappa > 0.0:
            target = self.config.Q4_TARGETS.get(exp_key, self.config.Q4_TARGETS["balanced"])
            target_p, target_g = target
            p_m = min(1.0, max(0.0, pacing_score))
            g_m = min(1.0, max(0.0, emotional_gravity))
            dist = math.sqrt((target_p - p_m) ** 2 + (target_g - g_m) ** 2)
            max_dist = math.sqrt(2.0)
            normalized_closeness = max(0.0, 1.0 - (dist / max_dist))
            evidence_score = normalized_closeness * self.config.MAX_PACE
            final_score = neutral + kappa * (evidence_score - neutral)
            return min(self.config.MAX_PACE, max(0.0, final_score)), kappa

        # Content-based fallback
        candidate_terms = {k.lower().strip() for k in (movie_keywords or []) + (movie_tags or []) if k}
        if exp_key == "light":
            if (runtime and runtime < 100) or bool(candidate_terms & {"lighthearted", "comedy", "gentle", "fun", "slow burn"}):
                return min(self.config.MAX_PACE, neutral + 4.5), kappa
            if bool(candidate_terms & {"gore", "brutal", "gruesome", "torture", "relentless"}):
                return max(0.0, neutral - 4.5), kappa
            return neutral, kappa
        elif exp_key == "heavy":
            if bool(candidate_terms & {"fast-paced", "relentless", "intense", "brutal", "action", "gore", "slasher", "survival"}):
                return min(self.config.MAX_PACE, neutral + 4.5), kappa
            if bool(candidate_terms & {"lighthearted", "gentle", "family"}):
                return max(0.0, neutral - 4.5), kappa
            return neutral, kappa

        return neutral, kappa

        exp_key = (user_experience or "balanced").strip().lower()
        if exp_key == "any":
            return neutral, kappa

        target = self.config.Q4_TARGETS.get(exp_key, self.config.Q4_TARGETS["balanced"])
        target_p, target_g = target

        # Clamp movie coordinates to [0.0, 1.0]
        p_m = min(1.0, max(0.0, pacing_score))
        g_m = min(1.0, max(0.0, emotional_gravity))

        # Euclidean distance in unit square [0, 1]^2
        dist = math.sqrt((target_p - p_m) ** 2 + (target_g - g_m) ** 2)
        max_dist = math.sqrt(2.0)  # ~1.41421356

        # Deterministic linear distance mapping: distance 0 -> 15.0; distance sqrt(2) -> 0.0
        normalized_closeness = max(0.0, 1.0 - (dist / max_dist))
        evidence_score = normalized_closeness * self.config.MAX_PACE

        final_score = neutral + kappa * (evidence_score - neutral)
        return min(self.config.MAX_PACE, max(0.0, final_score)), kappa

    # ---------------------------------------------------------------
    # 5. Bayesian Quality Bonus (0 to 10)
    # ---------------------------------------------------------------
    def calculate_quality_bonus(
        self,
        vote_average: float,
        vote_count: int,
        release_date: Optional[date] = None
    ) -> float:
        """
        Computes Bayesian quality bonus using:
        S_quality = 10.0 * [ (v / (v + m)) * (R / 10.0) + (m / (v + m)) * C ]
        """
        r_raw = min(10.0, max(0.0, float(vote_average or 0.0)))
        v = max(0, int(vote_count or 0))

        # Check if film is classic (pre-1990)
        is_classic = False
        if release_date:
            try:
                is_classic = release_date.year < self.config.CLASSIC_CUTOFF_YEAR
            except AttributeError:
                pass

        m = self.config.BAYESIAN_MIN_VOTES_CLASSIC if is_classic else self.config.BAYESIAN_MIN_VOTES_GENERAL
        c = self.config.BAYESIAN_CATALOG_MEAN_NORMALIZED

        denom = v + m
        if denom <= 0:
            return 10.0 * c

        term1 = (v / denom) * (r_raw / 10.0)
        term2 = (m / denom) * c
        bayesian_score = 10.0 * (term1 + term2)
        return min(self.config.MAX_QUALITY, max(0.0, bayesian_score))

    # ---------------------------------------------------------------
    # 6. Fatigue Penalty (0 to 15) with True 14-Day Half-Life
    # ---------------------------------------------------------------
    def calculate_fatigue_penalty(
        self,
        unswiped_impression_days: List[float]
    ) -> float:
        """
        True 14-day half-life fatigue penalty:
        decay = 2 ** (-delta_t / 14.0)
        P_fatigue = min(15.0, sum(5.0 * 2 ** (-delta_t / 14.0)))
        """
        if not unswiped_impression_days:
            return 0.0

        half_life = self.config.FATIGUE_HALF_LIFE_DAYS
        weight = self.config.FATIGUE_IMPRESSION_WEIGHT
        total_penalty = 0.0

        for delta_t in unswiped_impression_days:
            t = max(0.0, float(delta_t))
            # True half-life formulation: 2 ** (-t / half_life)
            decay = 2.0 ** (-t / half_life)
            total_penalty += weight * decay

        return min(self.config.MAX_FATIGUE, max(0.0, total_penalty))

    # ---------------------------------------------------------------
    # 7. Learned Feedback (-15 to +15) with 60-Day Half-Life
    # ---------------------------------------------------------------
    def calculate_learned_feedback(
        self,
        feedback_events: List[Tuple[float, float]],
        direct_score: Optional[float] = None,
        movie_genres: Optional[List[str]] = None,
        movie_tags: Optional[List[str]] = None,
        movie_keywords: Optional[List[str]] = None,
        movie_directors: Optional[List[str]] = None,
        movie_cast: Optional[List[str]] = None,
        genre_weights: Optional[Dict[str, float]] = None,
        tag_weights: Optional[Dict[str, float]] = None,
        keyword_weights: Optional[Dict[str, float]] = None,
        director_weights: Optional[Dict[str, float]] = None,
        cast_weights: Optional[Dict[str, float]] = None,
        hard_exclusions: Optional[Dict[str, Any]] = None,
        movie_semantic_embedding: Optional[Sequence[float]] = None,
        user_semantic_embedding: Optional[Sequence[float]] = None,
    ) -> float:
        """
        Computes learned feedback clamped to [-15.0, +15.0].
        Incorporates persistent taste profile weights (positive affinity bonuses and negative penalties)
        across genres, tags, keywords, directors, and cast matched against candidate movie attributes,
        with smooth tanh saturation so high-volume histories still rank relative fit cleanly.
        """
        taste_total = 0.0

        def _accumulate_attr(
            attrs: Optional[List[str]],
            weights_map: Optional[Dict[str, float]],
            pos_scale: float,
            pos_cap: float,
            neg_scale: float,
            neg_cap: float,
        ) -> float:
            if not (weights_map and attrs):
                return 0.0
            lower_map = {str(k).lower(): v for k, v in weights_map.items()}
            acc = 0.0
            for a in attrs:
                w = weights_map.get(a)
                if w is None:
                    w = lower_map.get(a.lower())
                if w is not None:
                    try:
                        w_val = float(w)
                        if w_val > 0:
                            acc += min(pos_cap, w_val * pos_scale)
                        elif w_val < 0:
                            acc -= min(neg_cap, abs(w_val) * neg_scale)
                    except (ValueError, TypeError):
                        pass
            return acc

        taste_total += _accumulate_attr(movie_genres, genre_weights, 2.0, 4.0, 2.5, 6.0)
        taste_total += _accumulate_attr(movie_tags, tag_weights, 1.5, 3.0, 2.0, 5.0)
        taste_total += _accumulate_attr(movie_keywords, keyword_weights, 1.2, 3.0, 2.0, 5.0)
        taste_total += _accumulate_attr(movie_directors, director_weights, 1.8, 3.5, 2.0, 5.0)
        taste_total += _accumulate_attr(movie_cast, cast_weights, 1.2, 2.5, 1.6, 4.0)

        # Also support top-level fallback keyword_weights if dictionary is flat
        if (
            not taste_total
            and keyword_weights
            and not tag_weights
            and not genre_weights
            and not director_weights
            and not cast_weights
            and (movie_keywords or movie_tags or movie_genres)
        ):
            all_terms = list(set(movie_keywords or []) | set(movie_tags or []) | set(movie_genres or []))
            taste_total += _accumulate_attr(all_terms, keyword_weights, 1.2, 3.0, 2.0, 5.0)

        if user_semantic_embedding and movie_semantic_embedding:
            from core.services.embeddings import cosine_similarity

            sem_sim = cosine_similarity(user_semantic_embedding, movie_semantic_embedding)
            if sem_sim is not None:
                taste_total += sem_sim * 6.0

        has_direct_events = direct_score is not None or bool(feedback_events)
        if taste_total != 0.0 and not has_direct_events:
            # Smooth diminishing returns across [-15, +15] when ranking by profile weights
            total = self.config.MAX_LEARNED_POSITIVE * math.tanh(taste_total / self.config.MAX_LEARNED_POSITIVE)
        else:
            total = taste_total

        if direct_score is not None:
            total += float(direct_score)

        if feedback_events:
            half_life = self.config.FEEDBACK_HALF_LIFE_DAYS
            for w, delta_t in feedback_events:
                t = max(0.0, float(delta_t))
                decay = 2.0 ** (-t / half_life)
                total += float(w) * decay

        return min(self.config.MAX_LEARNED_POSITIVE, max(self.config.MAX_LEARNED_NEGATIVE, total))

    # ---------------------------------------------------------------
    # Normalization to [0, 1]
    # ---------------------------------------------------------------
    def normalize_score(self, raw_score: float) -> float:
        """
        Normalizes raw score to [0.0, 1.0] by dividing by 115.0 and clamping.
        Rel(M, U) = clamp(R_raw / 115.0, 0.0, 1.0)
        """
        return min(1.0, max(0.0, raw_score / self.config.NORMALIZATION_DIVISOR))

    # ---------------------------------------------------------------
    # Master Score Evaluation
    # ---------------------------------------------------------------
    def score(
        self,
        movie: Union[MovieIntelligenceData, Any],
        preferences: UserPreferenceData
    ) -> ScoringResult:
        """
        Computes complete 115-point score and normalized relevance in [0.0, 1.0].
        Accepts MovieIntelligenceData or a Django Movie model instance.
        """
        if not isinstance(movie, MovieIntelligenceData):
            m_data = MovieIntelligenceData.from_movie(movie)
        else:
            m_data = movie

        # 1. Emotional Tonality
        s_tone, k_tone = self.calculate_tonality_score(
            preferences.moods,
            m_data.tonality_distribution,
            m_data.confidence_tone,
            movie_keywords=m_data.keywords,
            movie_tags=m_data.tags,
            movie_semantic_embedding=m_data.semantic_embedding,
            mood_semantic_vector=preferences.semantic_mood_vector,
        )

        # 2. Narrative Structure
        s_narr, k_narr = self.calculate_narrative_score(
            preferences.narrative,
            m_data.narrative_distribution,
            m_data.confidence_narrative,
            movie_keywords=m_data.keywords,
            movie_tags=m_data.tags,
            movie_overview=m_data.overview,
        )

        # 3. Thematic Focus
        s_theme, k_theme = self.calculate_thematic_score(
            preferences.themes,
            m_data.thematic_distribution,
            m_data.confidence_theme,
            theme_keywords=preferences.theme_keywords,
            setting_keywords=preferences.setting_keywords,
            movie_keywords=m_data.keywords,
            movie_tags=m_data.tags,
        )

        # 4. Pacing & Intensity
        s_pace, k_pace = self.calculate_pacing_score(
            preferences.experience,
            m_data.pacing_score,
            m_data.emotional_gravity,
            m_data.confidence_pacing,
            m_data.confidence_gravity,
            movie_keywords=m_data.keywords,
            movie_tags=m_data.tags,
            runtime=m_data.runtime,
        )

        # 5. Bayesian Quality
        s_quality = self.calculate_quality_bonus(
            m_data.vote_average,
            m_data.vote_count,
            m_data.release_date
        )

        # 6. Learned Feedback
        s_learned = self.calculate_learned_feedback(
            feedback_events=preferences.learned_feedback_events,
            direct_score=preferences.direct_learned_score,
            movie_genres=m_data.genres,
            movie_tags=m_data.tags,
            movie_keywords=m_data.keywords,
            movie_directors=m_data.directors,
            movie_cast=m_data.cast,
            genre_weights=preferences.genre_weights,
            tag_weights=preferences.tag_weights,
            keyword_weights=preferences.keyword_weights,
            director_weights=preferences.director_weights,
            cast_weights=preferences.cast_weights,
            hard_exclusions=preferences.hard_exclusions,
            movie_semantic_embedding=m_data.semantic_embedding,
            user_semantic_embedding=preferences.semantic_embedding,
        )

        # 7. Fatigue Penalty
        p_fatigue = self.calculate_fatigue_penalty(
            preferences.unswiped_impressions
        )

        # Linear additive raw score in [-30.0, 115.0]
        r_raw = s_tone + s_narr + s_theme + s_pace + s_quality + s_learned - p_fatigue

        # Bounded normalization in [0.0, 1.0]
        relevance = self.normalize_score(r_raw)

        # Collect transparent details breakdown
        matched_liked: List[str] = []
        matched_disliked: List[str] = []

        def _collect_attr_matches(prefix: str, attrs: List[str], weights_map: Dict[str, float]) -> None:
            if not weights_map or not attrs:
                return
            lower_map = {str(k).lower(): v for k, v in weights_map.items()}
            for a in attrs:
                w = weights_map.get(a)
                if w is None:
                    w = lower_map.get(a.lower())
                if w is not None and float(w) > 0:
                    matched_liked.append(f"{prefix}:{a}")
                elif w is not None and float(w) < 0:
                    matched_disliked.append(f"{prefix}:{a}")

        _collect_attr_matches("genre", m_data.genres, preferences.genre_weights)
        _collect_attr_matches("tag", m_data.tags, preferences.tag_weights)
        _collect_attr_matches("keyword", m_data.keywords, preferences.keyword_weights)
        _collect_attr_matches("director", m_data.directors, preferences.director_weights)
        _collect_attr_matches("cast", m_data.cast, preferences.cast_weights)

        questionnaire_contrib = round(
            (s_tone - self.config.NEUTRAL_TONE)
            + (s_narr - self.config.NEUTRAL_NARRATIVE)
            + (s_theme - self.config.NEUTRAL_THEME)
            + (s_pace - self.config.NEUTRAL_PACE),
            4
        )

        return ScoringResult(
            relevance=relevance,
            raw_score=r_raw,
            s_tone=s_tone,
            s_narrative=s_narr,
            s_theme=s_theme,
            s_pace=s_pace,
            s_quality=s_quality,
            s_learned=s_learned,
            p_fatigue=p_fatigue,
            kappa_tone=k_tone,
            kappa_narrative=k_narr,
            kappa_theme=k_theme,
            kappa_pace=k_pace,
            details={
                "movie_id": m_data.movie_id,
                "title": m_data.title,
                "confidence_cerebral": m_data.confidence_cerebral,
                "questionnaire_contribution": questionnaire_contrib,
                "taste_contribution": round(s_learned, 4),
                "quality_contribution": round(s_quality, 4),
                "fatigue_penalty": round(p_fatigue, 4),
                "matched_positive_attributes": matched_liked,
                "matched_negative_attributes": matched_disliked,
            }
        )
