import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion, useMotionValue } from "framer-motion";
import { apiRequest } from "../lib/api";
import { trackEvent } from "../lib/analytics";
import { formatRuntime } from "../lib/formatRuntime";
import { usePrefersReducedMotion } from "../lib/motion";
import CinemaHeader from "../components/CinemaHeader";
import BottomNav from "../components/BottomNav";
import StreamingOptions from "../components/StreamingOptions";
import { MovieSwipeCard } from "./SessionPage";
import { MovieDetailSheet, type Movie } from "./DiscoverPage";

const STORAGE_KEY = "flick_solo_quick_pick_v2";

const MOOD_OPTIONS: Array<{
  value: string;
  label: string;
  hint: string;
  icon: string;
}> = [
  {
    value: "laughing_light",
    label: "Something funny",
    hint: "Light, fun, entertaining",
    icon: "theater_comedy",
  },
  {
    value: "thrilled_pumped",
    label: "Something exciting",
    hint: "Action, suspense, thrills",
    icon: "bolt",
  },
  {
    value: "mind_blown",
    label: "Something mind-bending",
    hint: "Twists, mysteries, surprises",
    icon: "psychology",
  },
  {
    value: "unsettled_haunted",
    label: "Something dark",
    hint: "Horror, eerie, unsettling",
    icon: "dark_mode",
  },
];

const INTENSITY_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "light", label: "Keep it light" },
  { value: "heavy", label: "Full commitment" },
];

const DEFAULT_LANGUAGES: Array<{ code: string; label: string }> = [
  { code: "en", label: "English" },
  { code: "hi", label: "Hindi" },
  { code: "ml", label: "Malayalam" },
  { code: "ta", label: "Tamil" },
  { code: "te", label: "Telugu" },
  { code: "ko", label: "Korean" },
  { code: "ja", label: "Japanese" },
  { code: "fr", label: "French" },
  { code: "es", label: "Spanish" },
];

const LANGUAGE_LABELS: Record<string, string> = {
  en: "English",
  hi: "Hindi",
  ml: "Malayalam",
  ta: "Tamil",
  te: "Telugu",
  ko: "Korean",
  ja: "Japanese",
  fr: "French",
  es: "Spanish",
  de: "German",
  it: "Italian",
  kn: "Kannada",
  bn: "Bengali",
  mr: "Marathi",
  pa: "Punjabi",
};

const ERA_OPTIONS: Array<{ value: string | null; label: string }> = [
  { value: null, label: "Any era" },
  { value: "recent", label: "2020s & Recent" },
  { value: "2010s", label: "2010s" },
  { value: "2000s", label: "2000s" },
  { value: "90s", label: "1990s" },
  { value: "classic", label: "Classic (Pre-1990)" },
];

const FORMAT_OPTIONS: Array<{ value: "any" | "animation" | "live_action"; label: string }> = [
  { value: "any", label: "Any" },
  { value: "animation", label: "Animation" },
  { value: "live_action", label: "Live Action" },
];

const QUICK_GENRES = [
  "Action",
  "Adventure",
  "Comedy",
  "Crime",
  "Drama",
  "Family",
  "Fantasy",
  "Horror",
  "Mystery",
  "Romance",
  "Sci-Fi",
  "Thriller",
];

const RUNTIME_OPTIONS: Array<{ label: string; value: number | null }> = [
  { label: "Any length", value: null },
  { label: "≤ 90m", value: 90 },
  { label: "≤ 2h", value: 120 },
  { label: "≤ 2h 30m", value: 150 },
];

type Phase = "setup" | "deck" | "decision";

interface RelaxationOption {
  filter: string;
  label: string;
  estimated_count: number;
}

interface PoolInfo {
  requested_limit: number;
  returned_count: number;
  pre_runtime_count: number;
  known_runtime_count: number;
  unknown_runtime_count: number;
  missing_runtime_excluded: number;
  shortage_reason: string | null;
  message: string | null;
  relaxation_options: RelaxationOption[];
}

interface SetupMetadata {
  has_taste_history: boolean;
  confidence: string;
  total_eligible?: number;
  runtime_available_count?: number;
  available_languages?: Array<{ code: string; count: number }>;
}

interface UndoEntry {
  index: number;
  action: "pass" | "shortlist";
  movie: Movie;
}

interface PersistedSoloState {
  phase: Phase;
  deck: Movie[];
  currentIndex: number;
  shortlisted: Movie[];
  passed: Movie[];
  undoHistory: UndoEntry[];
  committedMovie: Movie | null;
  selectedMood: string | null;
  selectedIntensity: string | null;
  selectedLanguage: string | null;
  selectedEra: string | null;
  selectedFormat: "any" | "animation" | "live_action";
  selectedGenres: string[];
  genreMatch?: "any" | "all";
  maxRuntime: number | null;
  poolInfo: PoolInfo | null;
}

function isValidMovie(m: unknown): m is Movie {
  return (
    typeof m === "object" &&
    m !== null &&
    typeof (m as Movie).id === "number" &&
    Number.isFinite((m as Movie).id) &&
    typeof (m as Movie).title === "string"
  );
}

function isValidUndoEntry(u: unknown): u is UndoEntry {
  if (typeof u !== "object" || u === null) return false;
  const entry = u as Partial<UndoEntry>;
  return (
    typeof entry.index === "number" &&
    Number.isInteger(entry.index) &&
    entry.index >= 0 &&
    (entry.action === "pass" || entry.action === "shortlist") &&
    isValidMovie(entry.movie)
  );
}

function loadPersistedState(): PersistedSoloState | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedSoloState>;
    if (
      !parsed ||
      (parsed.phase !== "setup" && parsed.phase !== "deck" && parsed.phase !== "decision") ||
      !Array.isArray(parsed.deck) ||
      !parsed.deck.every(isValidMovie) ||
      typeof parsed.currentIndex !== "number" ||
      !Number.isInteger(parsed.currentIndex) ||
      parsed.currentIndex < 0 ||
      !Array.isArray(parsed.shortlisted) ||
      !parsed.shortlisted.every(isValidMovie) ||
      !Array.isArray(parsed.passed) ||
      !parsed.passed.every(isValidMovie) ||
      !Array.isArray(parsed.undoHistory) ||
      !parsed.undoHistory.every(isValidUndoEntry)
    ) {
      sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }
    if (
      parsed.phase === "deck" &&
      (parsed.deck.length === 0 || parsed.currentIndex >= parsed.deck.length)
    ) {
      sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }
    if (
      parsed.phase === "decision" &&
      parsed.deck.length === 0 &&
      !isValidMovie(parsed.committedMovie)
    ) {
      sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }
    const validRuntime =
      typeof parsed.maxRuntime === "number" &&
      Number.isInteger(parsed.maxRuntime) &&
      parsed.maxRuntime >= 30 &&
      parsed.maxRuntime <= 360
        ? parsed.maxRuntime
        : null;
    const validFormat =
      parsed.selectedFormat === "animation" || parsed.selectedFormat === "live_action"
        ? parsed.selectedFormat
        : "any";
    return {
      phase: parsed.phase,
      deck: parsed.deck,
      currentIndex: parsed.currentIndex,
      shortlisted: parsed.shortlisted,
      passed: parsed.passed,
      undoHistory: parsed.undoHistory,
      committedMovie: isValidMovie(parsed.committedMovie) ? parsed.committedMovie : null,
      selectedMood: typeof parsed.selectedMood === "string" ? parsed.selectedMood : null,
      selectedIntensity: typeof parsed.selectedIntensity === "string" ? parsed.selectedIntensity : null,
      selectedLanguage: typeof parsed.selectedLanguage === "string" ? parsed.selectedLanguage : null,
      selectedEra: typeof parsed.selectedEra === "string" ? parsed.selectedEra : null,
      selectedFormat: validFormat,
      selectedGenres: Array.isArray(parsed.selectedGenres)
        ? parsed.selectedGenres.filter((g): g is string => typeof g === "string")
        : [],
      genreMatch: parsed.genreMatch === "all" ? "all" : "any",
      maxRuntime: validRuntime,
      poolInfo:
        parsed.poolInfo && typeof parsed.poolInfo === "object"
          ? (parsed.poolInfo as PoolInfo)
          : null,
    };
  } catch {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    return null;
  }
}

function savePersistedState(state: PersistedSoloState): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export default function SoloQuickPickPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const prefersReducedMotion = usePrefersReducedMotion();

  const initial = loadPersistedState();
  const urlMoodParam = !initial ? (searchParams.get("mood") || "").trim().toLowerCase() : "";
  const vibePreset =
    urlMoodParam === "cozy"
      ? { mood: "laughing_light", intensity: "light", language: null, genres: ["Comedy"], maxRuntime: null }
      : urlMoodParam === "thriller"
      ? { mood: "thrilled_pumped", intensity: null, language: null, genres: ["Thriller"], maxRuntime: null }
      : urlMoodParam === "bollywood"
      ? { mood: null, intensity: null, language: "hi", genres: [] as string[], maxRuntime: null }
      : urlMoodParam === "quick"
      ? { mood: null, intensity: "light", language: null, genres: [] as string[], maxRuntime: 90 }
      : urlMoodParam && ["laughing_light", "thrilled_pumped", "mind_blown", "unsettled_haunted"].includes(urlMoodParam)
      ? { mood: urlMoodParam, intensity: null, language: null, genres: [] as string[], maxRuntime: null }
      : null;

  const [phase, setPhase] = useState<Phase>(initial?.phase ?? "setup");
  const [deck, setDeck] = useState<Movie[]>(initial?.deck ?? []);
  const [currentIndex, setCurrentIndex] = useState<number>(initial?.currentIndex ?? 0);
  const [shortlisted, setShortlisted] = useState<Movie[]>(initial?.shortlisted ?? []);
  const [passed, setPassed] = useState<Movie[]>(initial?.passed ?? []);
  const [undoHistory, setUndoHistory] = useState<UndoEntry[]>(initial?.undoHistory ?? []);
  const [committedMovie, setCommittedMovie] = useState<Movie | null>(initial?.committedMovie ?? null);

  const [selectedMood, setSelectedMood] = useState<string | null>(
    initial?.selectedMood ?? vibePreset?.mood ?? null
  );
  const [selectedIntensity, setSelectedIntensity] = useState<string | null>(
    initial?.selectedIntensity ?? vibePreset?.intensity ?? null
  );
  const [selectedLanguage, setSelectedLanguage] = useState<string | null>(
    initial?.selectedLanguage ?? vibePreset?.language ?? null
  );
  const [selectedEra, setSelectedEra] = useState<string | null>(initial?.selectedEra ?? null);
  const [selectedFormat, setSelectedFormat] = useState<"any" | "animation" | "live_action">(
    initial?.selectedFormat ?? "any"
  );
  const [selectedGenres, setSelectedGenres] = useState<string[]>(
    initial?.selectedGenres ?? vibePreset?.genres ?? []
  );
  const [genreMatch, setGenreMatch] = useState<"any" | "all">(initial?.genreMatch ?? "any");
  const [maxRuntime, setMaxRuntime] = useState<number | null>(
    initial?.maxRuntime ?? vibePreset?.maxRuntime ?? null
  );
  const [poolInfo, setPoolInfo] = useState<PoolInfo | null>(initial?.poolInfo ?? null);
  const [setupMeta, setSetupMeta] = useState<SetupMetadata | null>(null);
  const [showPreferences, setShowPreferences] = useState<boolean>(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [posterLoaded, setPosterLoaded] = useState(false);
  const [detailMovie, setDetailMovie] = useState<Movie | null>(null);
  const [showPassedReview, setShowPassedReview] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [swipeDirection, setSwipeDirection] = useState<"like" | "dislike">("like");
  const [swipeNotice, setSwipeNotice] = useState<{ text: string; tone: "shortlist" | "pass" | "undo" } | null>(null);
  const swipeNoticeTimerRef = useRef<number | null>(null);
  const requestSeqRef = useRef(0);
  const feedbackSeqRef = useRef(0);
  const activeCardDragX = useMotionValue(0);

  const sendSoloFeedback = useCallback(
    (
      movie: Movie,
      action: "shortlist" | "pass" | "watch_tonight" | "undo",
      undoneAction?: "shortlist" | "pass" | "watch_tonight"
    ) => {
      if (typeof movie.id !== "number") return;
      if (typeof window === "undefined" || !window.localStorage.getItem("auth_token")) return;
      feedbackSeqRef.current += 1;
      const clientEventId = `sqp_${action}_${movie.id}_${Date.now()}_${feedbackSeqRef.current}`;
      const bodyPayload: Record<string, unknown> = {
        movie_id: movie.id,
        action,
        client_event_id: clientEventId,
      };
      if (undoneAction) bodyPayload.undone_action = undoneAction;
      if (selectedMood) bodyPayload.mood = selectedMood;
      if (selectedIntensity) bodyPayload.intensity = selectedIntensity;

      void Promise.resolve(
        apiRequest("/api/solo-quick-pick/feedback/", {
          method: "POST",
          body: JSON.stringify(bodyPayload),
        })
      ).catch(() => {
        // Solo Quick-Pick remains fluid even if background telemetry/feedback fails
      });
    },
    [selectedMood, selectedIntensity]
  );

  const showSwipeNotice = useCallback((text: string, tone: "shortlist" | "pass" | "undo") => {
    setSwipeNotice({ text, tone });
    if (swipeNoticeTimerRef.current !== null) {
      window.clearTimeout(swipeNoticeTimerRef.current);
    }
    swipeNoticeTimerRef.current = window.setTimeout(() => {
      setSwipeNotice(null);
      swipeNoticeTimerRef.current = null;
    }, 1400);
  }, []);

  useEffect(() => {
    return () => {
      if (swipeNoticeTimerRef.current !== null) {
        window.clearTimeout(swipeNoticeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    savePersistedState({
      phase,
      deck,
      currentIndex,
      shortlisted,
      passed,
      undoHistory,
      committedMovie,
      selectedMood,
      selectedIntensity,
      selectedLanguage,
      selectedEra,
      selectedFormat,
      selectedGenres,
      genreMatch,
      maxRuntime,
      poolInfo,
    });
  }, [
    phase,
    deck,
    currentIndex,
    shortlisted,
    passed,
    undoHistory,
    committedMovie,
    selectedMood,
    selectedIntensity,
    selectedLanguage,
    selectedEra,
    selectedFormat,
    selectedGenres,
    genreMatch,
    maxRuntime,
    poolInfo,
  ]);

  const fetchDeck = useCallback(
    async (opts?: {
      mood?: string | null;
      intensity?: string | null;
      language?: string | null;
      era?: string | null;
      mediaFormat?: "any" | "animation" | "live_action";
      genres?: string[];
      runtime?: number | null;
      excludeIds?: number[];
      mode?: "auto" | "taste" | "surprise";
    }) => {
      const seq = ++requestSeqRef.current;
      setLoading(true);
      setError(null);
      setShowPassedReview(false);
      try {
        const params = new URLSearchParams();
        params.set("limit", "10");
        const moodToUse = opts?.mood !== undefined ? opts.mood : selectedMood;
        const intensityToUse = opts?.intensity !== undefined ? opts.intensity : selectedIntensity;
        const langToUse = opts?.language !== undefined ? opts.language : selectedLanguage;
        const eraToUse = opts?.era !== undefined ? opts.era : selectedEra;
        const formatToUse = opts?.mediaFormat !== undefined ? opts.mediaFormat : selectedFormat;
        const genresToUse = opts?.genres ?? selectedGenres;
        const runtimeToUse = opts?.runtime !== undefined ? opts.runtime : maxRuntime;

        if (moodToUse) params.set("mood", moodToUse);
        if (intensityToUse) params.set("intensity", intensityToUse);
        if (langToUse) params.set("language", langToUse);
        if (eraToUse) params.set("era", eraToUse);
        if (formatToUse && formatToUse !== "any") params.set("media_format", formatToUse);
        if (genresToUse.length > 0) {
          params.set("genres", genresToUse.join(","));
          if (genresToUse.length > 1) {
            params.set("genre_match", genreMatch);
          }
        }
        if (runtimeToUse !== null) params.set("max_runtime", String(runtimeToUse));
        if (opts?.mode && opts.mode !== "auto") params.set("mode", opts.mode);
        if (opts?.excludeIds && opts.excludeIds.length > 0) {
          params.set("exclude_ids", opts.excludeIds.slice(0, 100).join(","));
        }

        const res = (await apiRequest(
          `/api/solo-quick-pick/?${params.toString()}`
        )) as {
          success?: boolean;
          movies?: Movie[];
          count?: number;
          personalized?: boolean;
          confidence?: string;
          pool_info?: PoolInfo | null;
          error?: unknown;
        };

        if (seq !== requestSeqRef.current) return;

        const modeUsed = opts?.mode ?? "auto";
        trackEvent("solo_deck_requested", {
          mode: modeUsed,
          mood: moodToUse ?? null,
          intensity: intensityToUse ?? null,
          language: langToUse ?? null,
          era: eraToUse ?? null,
          media_format: formatToUse,
          genres_count: genresToUse.length,
          genre_match: genresToUse.length > 1 ? genreMatch : "all",
          has_max_runtime: runtimeToUse !== null,
        });

        if (!res || res.success === false || !Array.isArray(res.movies)) {
          const msg =
            typeof res?.error === "string" && !res.error.trim().startsWith("<")
              ? res.error
              : "Could not load your Solo Quick-Pick deck.";
          throw new Error(msg);
        }

        const movies = res.movies.filter(isValidMovie);
        trackEvent("solo_deck_loaded", {
          count: movies.length,
          personalized: Boolean(res.personalized),
          confidence: res.confidence ?? "COLD_START",
          shortage_reason: res.pool_info?.shortage_reason ?? null,
        });
        setDeck(movies);
        setPoolInfo(res.pool_info ?? null);
        setCurrentIndex(0);
        setShortlisted([]);
        setPassed([]);
        setUndoHistory([]);
        setCommittedMovie(null);
        setPosterLoaded(false);
        setPhase(movies.length === 0 ? "decision" : "deck");
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        const msg = err instanceof Error ? err.message : "Could not load your Solo Quick-Pick deck.";
        trackEvent("solo_deck_load_failed", { reason: msg });
        setError(msg);
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [selectedMood, selectedIntensity, selectedLanguage, selectedEra, selectedFormat, selectedGenres, genreMatch, maxRuntime]
  );

  // Load lightweight setup metadata on mount instead of serving unrequested COLD_START picks
  useEffect(() => {
    let cancelled = false;
    Promise.resolve(apiRequest("/api/solo-quick-pick/?meta_only=1"))
      .then((res: unknown) => {
        if (cancelled || !res || typeof res !== "object") return;
        const payload = res as Partial<SetupMetadata>;
        if (typeof payload.has_taste_history === "boolean") {
          const metaConf = typeof payload.confidence === "string" ? payload.confidence : "COLD_START";
          setSetupMeta({
            has_taste_history: payload.has_taste_history,
            confidence: metaConf,
            total_eligible: payload.total_eligible,
            runtime_available_count: payload.runtime_available_count,
            available_languages: Array.isArray(payload.available_languages)
              ? payload.available_languages
              : undefined,
          });
          trackEvent("solo_quick_pick_viewed", {
            has_taste_history: payload.has_taste_history,
            confidence: metaConf,
            restored_phase: initial?.phase ?? "setup",
          });
        }
      })
      .catch(() => {
        // Setup remains fully usable offline or when metadata endpoint is unavailable
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleGenre = (genre: string) => {
    setSelectedGenres((prev) =>
      prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre]
    );
  };

  const currentMovie = deck[currentIndex] ?? null;
  const nextMovie = deck[currentIndex + 1] ?? null;
  const actionsDisabled = Boolean(committedMovie) || loading;

  useEffect(() => {
    if (!nextMovie?.poster_url || typeof window === "undefined") return;
    try {
      const img = new Image();
      img.src = nextMovie.poster_url;
    } catch {
      // ignore in restricted environments
    }
  }, [nextMovie?.poster_url]);

  const handleSwipe = useCallback(
    (reaction: "like" | "dislike") => {
      if (actionsDisabled || !currentMovie) return;
      const action: "shortlist" | "pass" = reaction === "like" ? "shortlist" : "pass";

      setSwipeDirection(reaction);
      activeCardDragX.set(0);
      setUndoHistory((prev) => [...prev, { index: currentIndex, action, movie: currentMovie }]);
      if (action === "shortlist") {
        setShortlisted((prev) =>
          prev.some((m) => m.id === currentMovie.id) ? prev : [...prev, currentMovie]
        );
      } else {
        setPassed((prev) =>
          prev.some((m) => m.id === currentMovie.id) ? prev : [...prev, currentMovie]
        );
      }

      const nextIndex = currentIndex + 1;
      setPosterLoaded(false);
      sendSoloFeedback(currentMovie, action);
      trackEvent("solo_card_swiped", {
        action,
        movie_id: currentMovie.id,
        card_index: currentIndex,
        deck_size: deck.length,
      });
      showSwipeNotice(
        action === "shortlist" ? `Shortlisted ${currentMovie.title}` : `Passed ${currentMovie.title}`,
        action === "shortlist" ? "shortlist" : "pass"
      );
      if (nextIndex >= deck.length) {
        trackEvent("solo_decision_reached", {
          shortlisted_count: action === "shortlist" ? shortlisted.length + 1 : shortlisted.length,
          passed_count: action === "pass" ? passed.length + 1 : passed.length,
          deck_size: deck.length,
        });
        setCurrentIndex(nextIndex);
        setPhase("decision");
      } else {
        setCurrentIndex(nextIndex);
      }
    },
    [actionsDisabled, activeCardDragX, currentMovie, currentIndex, deck.length, shortlisted.length, passed.length, sendSoloFeedback, showSwipeNotice]
  );

  const handleUndo = useCallback(() => {
    if (actionsDisabled || undoHistory.length === 0) return;
    const last = undoHistory[undoHistory.length - 1];
    setSwipeDirection(last.action === "shortlist" ? "like" : "dislike");
    activeCardDragX.set(0);
    setUndoHistory((prev) => prev.slice(0, -1));
    if (last.action === "shortlist") {
      setShortlisted((prev) => prev.filter((m) => m.id !== last.movie.id));
    } else {
      setPassed((prev) => prev.filter((m) => m.id !== last.movie.id));
    }
    setCurrentIndex(last.index);
    setPosterLoaded(false);
    setPhase("deck");
    sendSoloFeedback(last.movie, "undo", last.action);
    trackEvent("solo_swipe_undone", { movie_id: last.movie.id, undone_action: last.action });
    showSwipeNotice(`Undid ${last.movie.title}`, "undo");
  }, [actionsDisabled, activeCardDragX, undoHistory, sendSoloFeedback, showSwipeNotice]);

  const handleCommitWatchTonight = useCallback(
    (movie: Movie) => {
      sendSoloFeedback(movie, "watch_tonight");
      trackEvent("solo_watch_tonight_committed", {
        movie_id: movie.id,
        source: phase === "deck" ? "deck" : "decision",
        cards_viewed: Math.min(deck.length, currentIndex + 1),
      });
      setCommittedMovie(movie);
      setPhase("decision");
    },
    [sendSoloFeedback, phase, deck.length, currentIndex]
  );

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (detailMovie) return;

      if (phase === "decision" && !committedMovie && undoHistory.length > 0 && !loading) {
        if (e.key === "z" || e.key === "Z") {
          e.preventDefault();
          handleUndo();
        }
        return;
      }

      if (phase !== "deck" || actionsDisabled || !currentMovie) return;

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        handleSwipe("dislike");
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleSwipe("like");
      } else if (e.key === "z" || e.key === "Z" || e.key === "Backspace") {
        if (undoHistory.length > 0) {
          e.preventDefault();
          handleUndo();
        }
      } else if (e.key === "i" || e.key === "I") {
        e.preventDefault();
        setDetailMovie(currentMovie);
      } else if (e.key === "Enter") {
        const activeTag = target?.tagName;
        if (activeTag !== "BUTTON" && activeTag !== "A") {
          e.preventDefault();
          handleCommitWatchTonight(currentMovie);
        }
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    phase,
    actionsDisabled,
    currentMovie,
    committedMovie,
    undoHistory.length,
    loading,
    detailMovie,
    handleSwipe,
    handleUndo,
    handleCommitWatchTonight,
  ]);

  const handleStartFresh = () => {
    if (loading) return;
    const seenIds = deck.map((m) => m.id).filter((id): id is number => typeof id === "number");
    fetchDeck({ excludeIds: seenIds });
  };

  const handleClearPreferences = () => {
    if (loading) return;
    setSelectedMood(null);
    setSelectedIntensity(null);
    setSelectedLanguage(null);
    setSelectedEra(null);
    setSelectedFormat("any");
    setSelectedGenres([]);
    setMaxRuntime(null);
  };

  const handleRelaxFilters = () => {
    if (loading) return;
    trackEvent("solo_filter_relaxed", { filter: "all" });
    handleClearPreferences();
    fetchDeck({
      mood: null,
      intensity: null,
      language: null,
      era: null,
      mediaFormat: "any",
      genres: [],
      runtime: null,
    });
  };

  const handleRelaxSingleFilter = (filterKey: string) => {
    if (loading) return;
    trackEvent("solo_filter_relaxed", { filter: filterKey });
    if (filterKey === "max_runtime") {
      setMaxRuntime(null);
      fetchDeck({ runtime: null });
    } else if (filterKey === "genres") {
      setSelectedGenres([]);
      fetchDeck({ genres: [] });
    } else if (filterKey === "era") {
      setSelectedEra(null);
      fetchDeck({ era: null });
    } else if (filterKey === "language") {
      setSelectedLanguage(null);
      fetchDeck({ language: null });
    } else if (filterKey === "media_format" || filterKey === "format") {
      setSelectedFormat("any");
      fetchDeck({ mediaFormat: "any" });
    } else if (filterKey === "mood") {
      setSelectedMood(null);
      fetchDeck({ mood: null });
    } else if (filterKey === "intensity") {
      setSelectedIntensity(null);
      fetchDeck({ intensity: null });
    }
  };

  const renderContenderCard = (movie: Movie, isSpotlight = false) => {
    const runtimeLabel = formatRuntime(movie.runtime);
    return (
      <article
        key={movie.id}
        className={`rounded-2xl border border-border bg-card p-4 sm:p-5 flex flex-col gap-3.5 ${
          isSpotlight ? "max-w-xl mx-auto w-full shadow-lg" : ""
        }`}
      >
        <div className="flex gap-3.5 sm:gap-4">
          {movie.poster_url ? (
            <img
              src={movie.poster_url}
              alt={movie.title}
              className="w-22 h-33 sm:w-28 sm:h-40 object-cover rounded-xl shrink-0 bg-muted"
            />
          ) : (
            <div className="w-22 h-33 sm:w-28 sm:h-40 rounded-xl shrink-0 bg-muted flex items-center justify-center text-xs text-muted-foreground">
              No Poster
            </div>
          )}
          <div className="flex-1 min-w-0 flex flex-col justify-center">
            <h3 className="text-base sm:text-lg font-semibold text-foreground leading-snug line-clamp-2">
              {movie.title}
              {movie.release_year ? (
                <span className="text-muted-foreground font-normal ml-1.5">
                  ({movie.release_year})
                </span>
              ) : null}
            </h3>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
              {runtimeLabel && <span>{runtimeLabel}</span>}
              {typeof movie.rating === "number" && movie.rating > 0 && (
                <span>★ {movie.rating.toFixed(1)}</span>
              )}
            </div>
            {Array.isArray(movie.genres) && movie.genres.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {movie.genres.slice(0, 3).map((g) => (
                  <span
                    key={g}
                    className="px-2.5 py-0.5 rounded-full text-xs bg-secondary text-secondary-foreground"
                  >
                    {g}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className={`grid gap-2 ${!committedMovie ? "grid-cols-2" : "grid-cols-1"}`}>
          {!committedMovie && (
            <button
              type="button"
              onClick={() => handleCommitWatchTonight(movie)}
              className="min-h-11 px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-xs sm:text-sm font-semibold hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer"
            >
              Watch Tonight
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              trackEvent("solo_movie_details_opened", { movie_id: movie.id, phase: "decision" });
              setDetailMovie(movie);
            }}
            className="min-h-11 px-3 py-2 rounded-xl border border-border text-xs sm:text-sm font-medium text-foreground hover:bg-muted active:scale-[0.98] transition-all cursor-pointer"
          >
            Details & Trailer
          </button>
        </div>

        {typeof movie.id === "number" && (
          <div className="border-t border-border pt-3">
            <StreamingOptions movieId={movie.id} movieTitle={movie.title} />
          </div>
        )}
      </article>
    );
  };

  const optionalPreferenceCount =
    (selectedIntensity ? 1 : 0) +
    (selectedLanguage ? 1 : 0) +
    (selectedEra ? 1 : 0) +
    (selectedFormat !== "any" ? 1 : 0) +
    selectedGenres.length +
    (maxRuntime !== null ? 1 : 0);

  const activeFilterCount = (selectedMood ? 1 : 0) + optionalPreferenceCount;

  const languageOptions: Array<{ code: string; label: string }> =
    setupMeta?.available_languages && setupMeta.available_languages.length > 0
      ? setupMeta.available_languages.map((item) => ({
          code: item.code,
          label: LANGUAGE_LABELS[item.code.toLowerCase()] ?? item.code.toUpperCase(),
        }))
      : DEFAULT_LANGUAGES;

  const isPartialDeck = Boolean(
    poolInfo && poolInfo.returned_count > 0 && poolInfo.returned_count < (poolInfo.requested_limit || 10)
  );

  const renderRelaxationControls = (compact = false) => {
    if (!poolInfo || !Array.isArray(poolInfo.relaxation_options) || poolInfo.relaxation_options.length === 0) {
      return null;
    }
    return (
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {poolInfo.relaxation_options.slice(0, compact ? 3 : 5).map((opt) => (
          <button
            key={opt.filter}
            type="button"
            disabled={loading}
            onClick={() => handleRelaxSingleFilter(opt.filter)}
            className="min-h-10 sm:min-h-8 px-3 py-1.5 rounded-lg border border-border bg-background text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50 transition cursor-pointer"
          >
            {opt.label} ({opt.estimated_count})
          </button>
        ))}
      </div>
    );
  };

  const renderMoodChoices = () => (
    <div className="grid grid-cols-2 gap-2.5">
      {MOOD_OPTIONS.map((opt) => {
        const active = selectedMood === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => setSelectedMood(active ? null : opt.value)}
            className={`min-h-[72px] p-3 sm:px-3.5 sm:py-3 rounded-2xl border text-left flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-3 transition active:scale-[0.98] cursor-pointer ${
              active
                ? "border-primary bg-primary/10 text-foreground ring-1 ring-primary/30"
                : "border-border/80 bg-card/60 text-foreground hover:bg-muted/70"
            }`}
          >
            <span
              aria-hidden="true"
              className={`material-symbols-outlined text-[20px] shrink-0 ${
                active ? "text-primary" : "text-muted-foreground"
              }`}
            >
              {opt.icon}
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] sm:text-sm font-semibold leading-tight">
                {opt.label}
              </span>
              <span className="block text-[11px] sm:text-xs text-muted-foreground mt-0.5 leading-snug line-clamp-2">
                {opt.hint}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );

  const renderOptionalPreferencesFields = () => (
    <div className="space-y-4 pt-3">
      <p className="text-xs text-muted-foreground">
        No preferences are applied unless you choose them.
      </p>

      <div className="space-y-1.5">
        <span className="text-xs font-medium text-muted-foreground block">Intensity</span>
        <div className="flex flex-wrap gap-2">
          {INTENSITY_OPTIONS.map((opt) => {
            const active = selectedIntensity === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedIntensity(active ? null : opt.value)}
                className={`min-h-11 sm:min-h-9 px-3.5 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-foreground border-border hover:bg-muted"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="space-y-1.5 block">
          <span className="text-xs font-medium text-muted-foreground block">Language</span>
          <select
            aria-label="Language"
            value={selectedLanguage ?? ""}
            onChange={(e) => setSelectedLanguage(e.target.value || null)}
            className="w-full min-h-11 sm:min-h-10 rounded-xl border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <option value="">Any language</option>
            {languageOptions.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.label}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1.5 block">
          <span className="text-xs font-medium text-muted-foreground block">Release era</span>
          <select
            aria-label="Release era"
            value={selectedEra ?? ""}
            onChange={(e) => setSelectedEra(e.target.value || null)}
            className="w-full min-h-11 sm:min-h-10 rounded-xl border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {ERA_OPTIONS.map((era) => (
              <option key={era.label} value={era.value ?? ""}>
                {era.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="space-y-1.5">
        <span className="text-xs font-medium text-muted-foreground block">
          Maximum runtime
        </span>
        <div className="flex flex-nowrap overflow-x-auto sm:flex-wrap gap-2 pb-0.5">
          {RUNTIME_OPTIONS.map((opt) => {
            const active = maxRuntime === opt.value;
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => setMaxRuntime(opt.value)}
                aria-pressed={active}
                className={`min-h-11 sm:min-h-9 px-3.5 py-1.5 rounded-xl text-xs font-medium border whitespace-nowrap shrink-0 transition cursor-pointer ${
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-foreground border-border hover:bg-muted"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
        {setupMeta && setupMeta.runtime_available_count === 0 && (
          <p className="text-[11px] text-muted-foreground">
            Runtime metadata isn&apos;t populated yet for the local catalogue — applying a strict runtime limit may return 0 matches.
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <span className="text-xs font-medium text-muted-foreground block">Format</span>
        <div className="flex flex-wrap gap-2">
          {FORMAT_OPTIONS.map((opt) => {
            const active = selectedFormat === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedFormat(opt.value)}
                className={`min-h-11 sm:min-h-9 px-3.5 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-foreground border-border hover:bg-muted"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-medium text-muted-foreground">Genres</span>
          <div className="inline-flex items-center rounded-lg border border-border bg-background p-0.5 text-[11px]">
            <button
              type="button"
              aria-pressed={genreMatch === "any"}
              onClick={() => setGenreMatch("any")}
              className={`px-2 py-0.5 rounded-md font-medium transition cursor-pointer ${
                genreMatch === "any"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Match any
            </button>
            <button
              type="button"
              aria-pressed={genreMatch === "all"}
              onClick={() => setGenreMatch("all")}
              className={`px-2 py-0.5 rounded-md font-medium transition cursor-pointer ${
                genreMatch === "all"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Match all
            </button>
          </div>
        </div>
        <div className="flex flex-nowrap overflow-x-auto sm:flex-wrap gap-2 pb-1">
          {QUICK_GENRES.map((genre) => {
            const active = selectedGenres.includes(genre);
            return (
              <button
                key={genre}
                type="button"
                onClick={() => toggleGenre(genre)}
                aria-pressed={active}
                className={`min-h-11 sm:min-h-9 px-3.5 py-1.5 rounded-full text-xs font-medium border whitespace-nowrap shrink-0 transition cursor-pointer ${
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-foreground border-border hover:bg-muted"
                }`}
              >
                {genre}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  const renderPreferencesDrawer = (mode: "setup" | "deck") => (
    <div className="space-y-4">
      {mode === "deck" && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-foreground">Mood</h3>
            {activeFilterCount > 0 && (
              <button
                type="button"
                disabled={loading}
                onClick={handleClearPreferences}
                className="min-h-9 px-2 text-xs font-medium text-muted-foreground hover:text-foreground underline underline-offset-4 disabled:opacity-50 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
          {renderMoodChoices()}
        </div>
      )}

      <div>
        <button
          type="button"
          aria-expanded={showPreferences}
          onClick={() => setShowPreferences((prev) => !prev)}
          className="min-h-11 sm:min-h-10 inline-flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground transition cursor-pointer"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
            {showPreferences ? "expand_less" : "expand_more"}
          </span>
          <span>Adjust preferences (optional)</span>
          {optionalPreferenceCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-primary/12 text-primary text-[11px] font-semibold">
              {optionalPreferenceCount} active
            </span>
          )}
        </button>

        {showPreferences && (
          <div className="mt-1 border-t border-border/60">
            {renderOptionalPreferencesFields()}
          </div>
        )}
      </div>

      {mode === "deck" && (
        <div className="flex items-center gap-2.5 pt-3 border-t border-border/60">
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              const swipedIds = [...passed, ...shortlisted]
                .map((m) => m.id)
                .filter((id): id is number => typeof id === "number");
              setShowFilters(false);
              fetchDeck(swipedIds.length > 0 ? { excludeIds: swipedIds } : undefined);
            }}
            className="flex-1 sm:flex-none min-h-11 px-5 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 disabled:opacity-50 transition cursor-pointer"
          >
            {loading ? "Finding movies…" : "Apply Filters"}
          </button>
          {activeFilterCount > 0 && (
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setShowFilters(false);
                handleRelaxFilters();
              }}
              className="min-h-11 px-4 py-2 rounded-xl border border-border text-sm font-medium hover:bg-muted disabled:opacity-50 transition cursor-pointer sm:ml-auto"
            >
              Reset all
            </button>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col pb-24 md:pb-10">
      <CinemaHeader />

      <main
        className={`flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 ${
          phase === "deck" ? "py-2.5 sm:py-4" : "py-4 sm:py-7"
        }`}
      >
        {phase === "setup" ? (
          <div className="mb-4 sm:mb-5">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
              What are we watching tonight?
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Pick a mood or skip straight to recommendations — no need to overthink it.
            </p>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 mb-3 sm:mb-4 min-h-11">
            <button
              type="button"
              onClick={() => {
                setShowFilters(false);
                setPhase("setup");
              }}
              className="min-h-11 sm:min-h-9 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border text-xs font-medium hover:bg-muted transition cursor-pointer shrink-0"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[16px]">
                arrow_back
              </span>
              <span>Change Setup</span>
            </button>

            <span className="text-xs font-medium text-muted-foreground truncate">
              {phase === "deck"
                ? `${currentIndex + 1} / ${deck.length}`
                : committedMovie
                ? "Locked in"
                : "Your picks"}
            </span>

            <button
              type="button"
              aria-expanded={showFilters}
              onClick={() => {
                setShowFilters((prev) => {
                  const next = !prev;
                  if (next) setShowPreferences(true);
                  return next;
                });
              }}
              className={`min-h-11 sm:min-h-9 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition cursor-pointer shrink-0 ${
                showFilters || activeFilterCount > 0
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border hover:bg-muted"
              }`}
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[15px]">
                tune
              </span>
              <span>{activeFilterCount > 0 ? `Filters (${activeFilterCount})` : "Filters"}</span>
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive flex items-center justify-between gap-3 flex-wrap"
          >
            <span>{error}</span>
            {phase === "setup" && (
              <button
                type="button"
                disabled={loading}
                onClick={() => fetchDeck()}
                className="min-h-10 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition shrink-0"
              >
                Try Again
              </button>
            )}
          </div>
        )}

        {phase !== "setup" && showFilters && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowFilters(false);
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-label="Movie filters"
              className="w-full sm:max-w-lg max-h-[85dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-border bg-card p-4 sm:p-5 shadow-2xl space-y-3"
            >
              <div className="flex items-center justify-between gap-2 pb-1">
                <div className="w-10 h-1 rounded-full bg-border mx-auto sm:hidden absolute left-1/2 -translate-x-1/2 top-2" />
                <h2 className="text-base font-semibold text-foreground">Filters</h2>
                <button
                  type="button"
                  aria-label="Close filters"
                  onClick={() => setShowFilters(false)}
                  className="size-11 sm:size-9 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
                    close
                  </span>
                </button>
              </div>
              {renderPreferencesDrawer("deck")}
            </section>
          </div>
        )}

        {phase === "setup" && loading && (
          <section
            aria-label="Loading movies"
            className="rounded-2xl border border-border bg-card p-8 sm:p-10 text-center space-y-4 max-w-md mx-auto"
          >
            <div className="size-12 rounded-full border-2 border-primary/30 border-t-primary animate-spin mx-auto" />
            <div className="space-y-1">
              <h2 className="text-lg font-semibold">Finding movies for tonight…</h2>
              <p className="text-sm text-muted-foreground">
                Matching picks against your preferences.
              </p>
            </div>
          </section>
        )}

        {phase === "setup" && !loading && (
          <section aria-label="Solo Quick-Pick setup" className="space-y-4 sm:space-y-5">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-medium text-foreground">
                  What are you in the mood for?
                </h2>
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleClearPreferences}
                    className="min-h-9 px-2 text-xs font-medium text-muted-foreground hover:text-foreground underline underline-offset-4 disabled:opacity-50 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              {renderMoodChoices()}
            </div>

            <div className="space-y-2.5 sm:space-y-0 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5 pt-1">
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setShowFilters(false);
                  fetchDeck();
                }}
                className="w-full sm:w-auto min-h-12 sm:min-h-11 px-6 py-2.5 rounded-2xl sm:rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 active:scale-[0.99] disabled:opacity-50 transition cursor-pointer"
              >
                {loading ? "Finding movies…" : "Find me a movie"}
              </button>
              <div className={`grid gap-2.5 sm:flex sm:items-center ${setupMeta?.has_taste_history ? "grid-cols-2" : "grid-cols-1"}`}>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => fetchDeck({ mode: "surprise" })}
                  className="min-h-11 px-4 py-2.5 rounded-xl border border-border bg-background text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50 transition cursor-pointer"
                >
                  Surprise me
                </button>
                {setupMeta?.has_taste_history && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => fetchDeck({ mode: "taste" })}
                    className="min-h-11 px-4 py-2.5 rounded-xl border border-border bg-background text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50 transition cursor-pointer"
                  >
                    Use My Taste
                  </button>
                )}
              </div>
            </div>

            {renderPreferencesDrawer("setup")}
          </section>
        )}

        {phase === "deck" && currentMovie && (
          <section className="space-y-2.5 sm:space-y-3">
            {isPartialDeck && poolInfo && (
              <div
                role="status"
                className="max-w-md mx-auto rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs space-y-2"
              >
                <p className="font-medium text-foreground">
                  Showing {deck.length} matching movie{deck.length === 1 ? "" : "s"} (fewer than{" "}
                  {poolInfo.requested_limit} matched)
                </p>
                {poolInfo.message && (
                  <p className="text-muted-foreground">{poolInfo.message}</p>
                )}
                {renderRelaxationControls(true)}
              </div>
            )}
            {/* Progress header + segmented filmstrip */}
            <div className="space-y-1.5 max-w-md mx-auto">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>
                  Card {currentIndex + 1} of {deck.length}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold transition-colors ${
                    shortlisted.length > 0
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-500 dark:text-emerald-400"
                      : "border-border bg-card text-muted-foreground"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined text-[13px]"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    bookmark
                  </span>
                  Shortlisted: {shortlisted.length}
                </span>
              </div>

              <div
                aria-hidden="true"
                className="flex items-center gap-1"
              >
                {deck.map((item, idx) => {
                  const isCurrent = idx === currentIndex;
                  const isShort = shortlisted.some((s) => s.id === item.id);
                  const isPass = passed.some((p) => p.id === item.id);
                  return (
                    <span
                      key={`${item.id}-${idx}`}
                      className={`h-1.5 rounded-full transition-all duration-200 ${
                        isCurrent
                          ? "flex-[2] bg-primary"
                          : isShort
                          ? "flex-1 bg-emerald-500/75"
                          : isPass
                          ? "flex-1 bg-muted-foreground/30"
                          : "flex-1 bg-border"
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Card Stack Stage */}
            <div className="relative w-full h-[min(56dvh,450px)] sm:h-[430px] flex items-center justify-center overflow-visible">
              {/* Floating swipe feedback */}
              <div
                className="absolute top-2 left-1/2 -translate-x-1/2 z-30 pointer-events-none"
                aria-live="polite"
              >
                <AnimatePresence mode="wait">
                  {swipeNotice && (
                    <motion.span
                      key={swipeNotice.text}
                      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.96 }}
                      transition={{ duration: 0.16 }}
                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium border shadow-md backdrop-blur-md max-w-[260px] truncate ${
                        swipeNotice.tone === "shortlist"
                          ? "bg-primary/90 border-primary text-primary-foreground"
                          : swipeNotice.tone === "pass"
                          ? "bg-card/90 border-border text-foreground"
                          : "bg-card/90 border-border text-foreground"
                      }`}
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[13px]">
                        {swipeNotice.tone === "shortlist"
                          ? "bookmark_added"
                          : swipeNotice.tone === "pass"
                          ? "close"
                          : "undo"}
                      </span>
                      <span className="truncate">{swipeNotice.text}</span>
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>

              {/* Underneath preview card for stack depth */}
              {nextMovie && (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 flex items-center justify-center pointer-events-none"
                >
                  <div className="relative h-full max-h-[580px] aspect-[2/3] w-auto max-w-[calc(100vw-1.5rem)] sm:max-w-sm rounded-2xl overflow-hidden border border-border/70 bg-surface shadow-md scale-[0.94] translate-y-2 opacity-60">
                    {nextMovie.poster_url && (
                      <img
                        src={nextMovie.poster_url}
                        alt=""
                        className="w-full h-full object-cover blur-[1px] brightness-75"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                  </div>
                </div>
              )}

              <AnimatePresence custom={swipeDirection} mode="popLayout">
                <MovieSwipeCard
                  key={`${currentMovie.id}-${currentIndex}`}
                  custom={swipeDirection}
                  movie={{
                    ...currentMovie,
                    id: currentMovie.id as number,
                    poster_url: currentMovie.poster_url ?? "",
                    rating: currentMovie.rating ?? undefined,
                    vote_count: currentMovie.vote_count ?? undefined,
                    release_year: currentMovie.release_year ?? undefined,
                    genres: currentMovie.genres ?? undefined,
                    trailer_url: currentMovie.trailer_url ?? undefined,
                  }}
                  dragX={activeCardDragX}
                  onSwipe={handleSwipe}
                  onInfoClick={() => {
                    trackEvent("solo_movie_details_opened", { movie_id: currentMovie.id, phase: "deck" });
                    setDetailMovie(currentMovie);
                  }}
                  posterLoaded={posterLoaded}
                  onPosterLoad={() => setPosterLoaded(true)}
                  disabled={actionsDisabled}
                  renderMode={prefersReducedMotion ? "reduced" : "full"}
                />
              </AnimatePresence>
            </div>

            {/* Grounded curatorial hook (only when recommendation provides one) */}
            {currentMovie.explanation?.reason?.trim() &&
              currentMovie.explanation?.confidence !== "COLD_START" && (
                <p className="max-w-md mx-auto text-center text-xs font-medium text-primary leading-snug px-2 line-clamp-1">
                  {currentMovie.explanation.reason.trim()}
                </p>
              )}

            {/* Unified Single-Row Tactile Control Dock */}
            <div className="max-w-md mx-auto pt-1 space-y-2">
              <div className="flex items-center justify-center gap-3 sm:gap-5">
                {/* Undo */}
                <div className="flex flex-col items-center gap-1">
                  <motion.button
                    type="button"
                    whileTap={
                      !actionsDisabled && undoHistory.length > 0 && !prefersReducedMotion
                        ? { scale: 0.9 }
                        : undefined
                    }
                    disabled={actionsDisabled || undoHistory.length === 0}
                    onClick={handleUndo}
                    aria-label="Undo"
                    title="Undo (Z)"
                    className={`size-11 rounded-full border flex items-center justify-center shadow-sm transition-all touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      !actionsDisabled && undoHistory.length > 0
                        ? "border-border bg-card text-foreground hover:bg-muted hover:scale-105 cursor-pointer"
                        : "border-border/50 bg-card/40 text-muted-foreground/40 cursor-not-allowed"
                    }`}
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[19px]">undo</span>
                  </motion.button>
                  <span className="text-[11px] font-medium text-muted-foreground">Undo</span>
                </div>

                {/* Pass */}
                <div className="flex flex-col items-center gap-1">
                  <motion.button
                    type="button"
                    whileTap={!actionsDisabled && !prefersReducedMotion ? { scale: 0.9 } : undefined}
                    disabled={actionsDisabled}
                    onClick={() => handleSwipe("dislike")}
                    aria-label="Pass"
                    title="Pass (←)"
                    className={`size-12 sm:size-13 rounded-full border flex items-center justify-center shadow-sm transition-all touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error ${
                      !actionsDisabled
                        ? "border-error/35 bg-surface text-error hover:border-error hover:bg-error/10 hover:scale-105 cursor-pointer"
                        : "border-border/50 bg-surface/40 text-foreground-secondary/40 cursor-not-allowed"
                    }`}
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[22px]">close</span>
                  </motion.button>
                  <span className="text-[11px] font-medium text-foreground-secondary">Pass</span>
                </div>

                {/* Watch Tonight (Center Primary CTA) */}
                <div className="flex flex-col items-center gap-1">
                  <motion.button
                    type="button"
                    whileTap={!actionsDisabled && !prefersReducedMotion ? { scale: 0.97 } : undefined}
                    disabled={actionsDisabled}
                    onClick={() => handleCommitWatchTonight(currentMovie)}
                    className="min-h-12 sm:min-h-13 px-4 sm:px-6 rounded-full bg-primary hover:bg-primary-hover text-primary-foreground text-xs sm:text-sm font-semibold tracking-tight shadow-sm hover:shadow-md disabled:opacity-40 transition-all inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  >
                    <span
                      aria-hidden="true"
                      className="material-symbols-outlined text-[18px]"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      play_arrow
                    </span>
                    <span>Watch Tonight</span>
                  </motion.button>
                  <span className="text-[11px] font-medium text-transparent select-none" aria-hidden="true">
                    Pick
                  </span>
                </div>

                {/* Shortlist */}
                <div className="flex flex-col items-center gap-1">
                  <motion.button
                    type="button"
                    whileTap={!actionsDisabled && !prefersReducedMotion ? { scale: 0.9 } : undefined}
                    disabled={actionsDisabled}
                    onClick={() => handleSwipe("like")}
                    aria-label="Shortlist"
                    title="Shortlist (→)"
                    className={`size-12 sm:size-13 rounded-full border flex items-center justify-center shadow-sm transition-all touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      !actionsDisabled
                        ? "border-primary/45 bg-primary/12 text-primary hover:bg-primary/20 hover:border-primary hover:scale-105 cursor-pointer"
                        : "border-border/50 bg-surface/40 text-foreground-secondary/40 cursor-not-allowed"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="material-symbols-outlined text-[22px]"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      bookmark_add
                    </span>
                  </motion.button>
                  <span className="text-[11px] font-semibold text-foreground">Shortlist</span>
                </div>
              </div>

              {/* Desktop Keyboard Shortcut Guide */}
              <div
                aria-label="Keyboard shortcuts"
                className="hidden md:flex items-center justify-center gap-2.5 text-[11px] text-muted-foreground/80 whitespace-nowrap select-none"
              >
                <span className="inline-flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 rounded border border-border bg-card font-mono text-[10px]">
                    ←
                  </kbd>
                  <span>Pass</span>
                </span>
                <span aria-hidden="true" className="text-border">·</span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 rounded border border-border bg-card font-mono text-[10px]">
                    Z
                  </kbd>
                  <span>Undo</span>
                </span>
                <span aria-hidden="true" className="text-border">·</span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 rounded border border-border bg-card font-mono text-[10px]">
                    →
                  </kbd>
                  <span>Shortlist</span>
                </span>
                <span aria-hidden="true" className="text-border">·</span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 rounded border border-border bg-card font-mono text-[10px]">
                    Enter
                  </kbd>
                  <span>Watch Tonight</span>
                </span>
                <span aria-hidden="true" className="text-border">·</span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 rounded border border-border bg-card font-mono text-[10px]">
                    I
                  </kbd>
                  <span>Details</span>
                </span>
              </div>
            </div>
          </section>
        )}

        {phase === "decision" && (
          <section className="space-y-5">
            {committedMovie ? (
              <div className="space-y-4">
                <div className="text-center space-y-1">
                  <p className="text-sm font-semibold text-primary">
                    Locked In For Tonight
                  </p>
                  <h2 className="text-2xl font-semibold">Enjoy your movie night</h2>
                </div>
                {renderContenderCard(committedMovie, true)}
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      trackEvent("solo_to_duo_clicked", { source: "solo_committed" });
                      navigate("/create");
                    }}
                    className="min-h-11 px-5 py-2.5 rounded-xl bg-primary/10 hover:bg-primary/20 border border-primary/30 text-primary text-sm font-semibold transition cursor-pointer"
                  >
                    Turn this into a 2-person room →
                  </button>
                </div>
              </div>
            ) : shortlisted.length === 1 ? (
              <div className="space-y-4">
                <div className="text-center space-y-1">
                  <p className="text-sm font-semibold text-primary">
                    Your Solo Pick
                  </p>
                  <h2 className="text-2xl font-semibold">One clear standout</h2>
                </div>
                {renderContenderCard(shortlisted[0], true)}
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      trackEvent("solo_to_duo_clicked", { source: "solo_standout" });
                      navigate("/create");
                    }}
                    className="min-h-11 px-5 py-2.5 rounded-xl bg-primary/10 hover:bg-primary/20 border border-primary/30 text-primary text-sm font-semibold transition cursor-pointer"
                  >
                    Turn this into a 2-person room →
                  </button>
                </div>
              </div>
            ) : shortlisted.length >= 2 ? (
              <div className="space-y-4">
                <div className="text-center space-y-1">
                  <p className="text-sm font-semibold text-primary">
                    Finalists
                  </p>
                  <h2 className="text-2xl font-semibold">
                    Compare your {shortlisted.length} shortlisted picks
                  </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {shortlisted.map((movie) => renderContenderCard(movie))}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-border bg-card p-6 text-center space-y-4">
                <h2 className="text-xl font-semibold">
                  {deck.length === 0
                    ? poolInfo?.shortage_reason === "missing_runtime_metadata"
                      ? "Runtime data unavailable for matching movies"
                      : "No movies matched those filters"
                    : "Nothing shortlisted from this deck"}
                </h2>
                <p className="text-sm text-muted-foreground max-w-md mx-auto">
                  {deck.length === 0
                    ? poolInfo?.message ||
                      "Try relaxing one of your filters or returning to setup to adjust your preferences."
                    : "You can review the movies you passed, draw a fresh selection, or relax your filters."}
                </p>

                {deck.length === 0 && poolInfo?.relaxation_options && poolInfo.relaxation_options.length > 0 && (
                  <div className="flex flex-col items-center gap-2 pt-1">
                    <span className="text-xs font-medium text-muted-foreground">
                      Relax a specific filter:
                    </span>
                    {renderRelaxationControls(false)}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center gap-3">
                  {passed.length > 0 && (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => setShowPassedReview((prev) => !prev)}
                      className="min-h-11 px-4 py-2 rounded-xl border border-border text-sm font-medium hover:bg-muted disabled:opacity-50 transition cursor-pointer"
                    >
                      {showPassedReview ? "Hide Passed Movies" : `Review Passed (${passed.length})`}
                    </button>
                  )}
                  {deck.length > 0 && (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleStartFresh}
                      className="min-h-11 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 disabled:opacity-50 transition cursor-pointer"
                    >
                      {loading ? "Loading..." : "Fresh Selection"}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => setPhase("setup")}
                    className="min-h-11 px-4 py-2 rounded-xl border border-border text-sm font-medium hover:bg-muted disabled:opacity-50 transition cursor-pointer"
                  >
                    Edit Setup
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleRelaxFilters}
                    className="min-h-11 px-4 py-2 rounded-xl border border-border text-sm font-medium hover:bg-muted disabled:opacity-50 transition cursor-pointer"
                  >
                    {loading ? "Loading..." : "Relax Filters"}
                  </button>
                </div>

                {showPassedReview && passed.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left pt-4">
                    {passed.map((movie) => renderContenderCard(movie))}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              {!committedMovie && undoHistory.length > 0 && (
                <button
                  type="button"
                  onClick={handleUndo}
                  className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-4"
                >
                  Undo Last Swipe
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate("/home")}
                className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-4"
              >
                Back to Home
              </button>
            </div>
          </section>
        )}
      </main>

      {detailMovie && (
        <MovieDetailSheet
          movie={detailMovie}
          inWatchlist={false}
          onWatchlist={() => {}}
          onClose={() => setDetailMovie(null)}
        />
      )}

      <BottomNav current="home" />
    </div>
  );
}
