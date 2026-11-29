import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { apiRequest } from "../lib/api";
import { trackEvent } from "../lib/analytics";
import {
  buildInviteShareUrl,
  createOpaqueInviteId,
  registerAndTrackInviteShare,
} from "../lib/attribution";
import {
  DURATION,
  EASING,
  MASK_REVEAL,
  SHARED_LAYOUT_SPRING,
  inlineExpandVariants,
  inlineExpandVariantsReduced,
  useActionStatus,
  usePrefersReducedMotion,
} from "../lib/motion";
import { ActionButton } from "../components/motion/ActionButton";
import { IconTransition } from "../components/motion/IconTransition";
import CinemaHeader from "../components/CinemaHeader";
import BottomNav from "../components/BottomNav";

/* ============================
   TYPES
============================ */

type Genre = {
  id: number;
  name: string;
};

type Industry = "bollywood" | "hollywood" | "mixed";

type LanguageOption = {
  code: string;
  name: string;
};

/* ============================
   LANGUAGE OPTIONS
============================ */

const LANGUAGE_OPTIONS: Record<Industry, LanguageOption[]> = {
  bollywood: [
    { code: "hi", name: "Hindi" },
    { code: "ta", name: "Tamil" },
    { code: "te", name: "Telugu" },
    { code: "bn", name: "Bengali" },
    { code: "mr", name: "Marathi" },
    { code: "gu", name: "Gujarati" },
    { code: "kn", name: "Kannada" },
    { code: "ml", name: "Malayalam" },
    { code: "pa", name: "Punjabi" },
  ],
  hollywood: [
    { code: "en", name: "English" },
  ],
  mixed: [
    { code: "hi", name: "Hindi" },
    { code: "ta", name: "Tamil" },
    { code: "te", name: "Telugu" },
    { code: "en", name: "English" },
    { code: "mr", name: "Marathi" },
    { code: "gu", name: "Gujarati" },
    { code: "es", name: "Spanish" },
    { code: "fr", name: "French" },
    { code: "ko", name: "Korean" },
    { code: "ja", name: "Japanese" },
  ],
};

/* ============================
   GENRE ICON HELPER
============================ */

function getGenreIcon(name: string): { type: "material" | "emoji"; value: string } {
  switch (name.toLowerCase()) {
    case "horror":      return { type: "material", value: "skull" };
    case "romance":     return { type: "material", value: "favorite" };
    case "action":      return { type: "material", value: "local_fire_department" };
    case "comedy":      return { type: "material", value: "theater_comedy" };
    case "drama":       return { type: "material", value: "masks" };
    case "sci-fi":
    case "science fiction": return { type: "material", value: "rocket_launch" };
    case "fantasy":     return { type: "material", value: "auto_awesome" };
    case "thriller":    return { type: "material", value: "warning" };
    case "family":      return { type: "material", value: "family_restroom" };
    case "documentary": return { type: "material", value: "movie" };
    case "animation":   return { type: "material", value: "animation" };
    default:            return { type: "material", value: "theaters" };
  }
}

/* ============================
   INDUSTRY OPTIONS
============================ */

const INDUSTRY_OPTIONS: {
  value: Industry;
  label: string;
  description: string;
  icon: string;
}[] = [
  {
    value: "hollywood",
    label: "Hollywood & Global English",
    description: "Features and studio releases in English",
    icon: "movie",
  },
  {
    value: "bollywood",
    label: "Indian Cinema",
    description: "Bollywood, South Indian, and regional languages",
    icon: "theater_comedy",
  },
  {
    value: "mixed",
    label: "World Cinema & Festivals",
    description: "Curated international titles across languages",
    icon: "public",
  },
];

const STREAMING_SERVICES = [
  { id: "8", name: "Netflix" },
  { id: "119", name: "Prime Video" },
  { id: "122", name: "Disney+ Hotstar" },
  { id: "350", name: "Apple TV+" },
  { id: "237", name: "SonyLIV" },
  { id: "232", name: "Zee5" },
];

/* ============================
   PRE-SEEDED MOVIE TYPINGS & MAPPINGS
============================ */

type PreseedMovie = {
  id?: number;
  tmdb_id?: number;
  title?: string;
  original_language?: string;
  genres?: string[];
  genre_ids?: number[];
};

const GENRE_NAME_TO_ID: Record<string, number> = {
  action: 1,
  adventure: 2,
  animation: 3,
  comedy: 4,
  crime: 5,
  documentary: 6,
  drama: 7,
  family: 8,
  fantasy: 9,
  history: 10,
  horror: 11,
  music: 12,
  mystery: 13,
  romance: 14,
  "science fiction": 15,
  "sci-fi": 15,
  scifi: 15,
  "tv movie": 16,
  thriller: 17,
  war: 18,
  western: 19,
};

const INDIAN_LANG_CODES = new Set(["hi", "ta", "te", "bn", "mr", "gu", "kn", "ml", "pa"]);

/* ============================
   COMPONENT
============================ */

export default function CreateSessionPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const locationState = location.state as {
    prioritizedMovieIds?: number[];
    preseedMovie?: PreseedMovie;
    preseedMovies?: PreseedMovie[];
    watchlistSource?: {
      count: number;
      unavailableCount?: number;
      under100Only?: boolean;
    };
  } | null;

  const watchlistSource = locationState?.watchlistSource;

  const rawPreseed = useMemo(() => {
    if (locationState?.preseedMovies && locationState.preseedMovies.length > 0) {
      return locationState.preseedMovies;
    }
    if (locationState?.preseedMovie) {
      return [locationState.preseedMovie];
    }
    return [];
  }, [locationState]);

  const prioritizedMovieIds = useMemo(() => {
    if (locationState?.prioritizedMovieIds && locationState.prioritizedMovieIds.length > 0) {
      return locationState.prioritizedMovieIds;
    }
    if (rawPreseed.length > 0) {
      return rawPreseed.map((m) => m.id || m.tmdb_id).filter(Boolean) as number[];
    }
    return undefined;
  }, [locationState?.prioritizedMovieIds, rawPreseed]);

  const [step, setStep] = useState<"industry" | "language" | "genre" | "created">("industry");
  const [industry, setIndustry] = useState<Industry | null>(null);
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([]);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [selectedGenreIds, setSelectedGenreIds] = useState<number[]>([]);
  const [selectedProviders, setSelectedProviders] = useState<string[]>([]);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [sessionCode, setSessionCode] = useState<string | null>(null);
  const [roomRef, setRoomRef] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const shouldReduceMotion = usePrefersReducedMotion();
  const codeCopy = useActionStatus();
  const linkCopy = useActionStatus();
  const createAction = useActionStatus({ confirmedDurationMs: 600 });
  const [shareExpanded, setShareExpanded] = useState(false);

  // Auto-creation state when preseeded from Curator's Selection or Double Feature
  const [autoCreating, setAutoCreating] = useState(false);
  const [preseededTitles] = useState<string[]>(() =>
    rawPreseed.map((m) => m.title).filter(Boolean) as string[]
  );
  const [unavailablePrioritizedCount, setUnavailablePrioritizedCount] = useState(0);
  const autoCreatedRef = useRef(false);
  const isCreatingRef = useRef(false);

  /* ----------------------------
     FETCH GENRES WHEN INDUSTRY CHANGES
  ---------------------------- */
  const fetchGenres = useCallback(async (ind: Industry) => {
    setIsLoading(true);
    setError("");
    try {
      const data = await apiRequest(`/api/genres/?industry=${ind}`);
      const list = data.genres || [];
      setGenres(list);

      // Default to empty selection so user picks intended genre(s)
      setSelectedGenreIds([]);
    } catch {
      setError("Failed to load genres. Please retry.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (industry && !autoCreating) {
      fetchGenres(industry);
      // Default to empty selection so user intentionally picks their preferred language(s)
      setSelectedLanguages([]);
    }
  }, [industry, fetchGenres, autoCreating]);

  /* ----------------------------
     AUTO-INITIALIZE SESSION WHEN PRE-SEEDED
  ---------------------------- */
  useEffect(() => {
    if (rawPreseed.length === 0 || autoCreatedRef.current) return;
    autoCreatedRef.current = true;

    async function autoInitSession() {
      setAutoCreating(true);
      setError("");

      try {
        // 1. Deducing Languages & Industry
        const langs = Array.from(
          new Set(
            rawPreseed
              .map((m) => m.original_language?.toLowerCase().trim())
              .filter(Boolean) as string[]
          )
        );
        const effectiveLangs = langs.length > 0 ? langs : ["en"];
        const isAllIndian = effectiveLangs.every((l) => INDIAN_LANG_CODES.has(l));
        const isAllEnglish = effectiveLangs.every((l) => l === "en");
        const effectiveIndustry: Industry = isAllIndian ? "bollywood" : isAllEnglish ? "hollywood" : "mixed";

        // 2. Deducing Genre IDs
        const genreIdSet = new Set<number>();
        rawPreseed.forEach((m) => {
          if (Array.isArray(m.genres)) {
            m.genres.forEach((g) => {
              const gid = GENRE_NAME_TO_ID[g.toLowerCase().trim()];
              if (gid) genreIdSet.add(gid);
            });
          }
          if (Array.isArray(m.genre_ids)) {
            m.genre_ids.forEach((gid) => {
              if (typeof gid === "number" && gid > 0) genreIdSet.add(gid);
            });
          }
        });
        const effectiveGenreIds = genreIdSet.size > 0 ? Array.from(genreIdSet) : [7]; // Default to Drama (7)

        // 3. Deducing Prioritized Movie IDs
        const pids = rawPreseed
          .map((m) => m.id || m.tmdb_id)
          .filter(Boolean) as number[];

        // 4. API Handshake: Create Session & Set Genre
        const sessionData = await apiRequest("/api/sessions/create/", {
          method: "POST",
          body: JSON.stringify({}),
        });

        await apiRequest("/api/sessions/genre/", {
          method: "POST",
          body: JSON.stringify({
            genre_ids: effectiveGenreIds,
            genre_id: effectiveGenreIds[0],
            session_id: sessionData.id,
            industry: effectiveIndustry,
            languages: effectiveLangs,
            streaming_provider_ids: [],
            ...(pids.length > 0 ? { prioritized_movie_ids: pids } : {}),
          }),
        });

        setIndustry(effectiveIndustry);
        setSelectedLanguages(effectiveLangs);
        setSelectedGenreIds(effectiveGenreIds);
        setSessionId(sessionData.id);
        setSessionCode(sessionData.code);
        setRoomRef(sessionData.room_ref || null);
        setStep("created");

        trackEvent("session_created_from_curator", {
          industry: effectiveIndustry,
          languages: effectiveLangs,
          genres_count: effectiveGenreIds.length,
          preseeded_movies_count: pids.length,
          ...(sessionData.room_ref ? { room_ref: sessionData.room_ref } : {}),
        });
      } catch (err) {
        console.error("[CreateSessionPage] Auto-init failed, falling back to manual:", err);
        setError("Couldn't auto-create this room. Pick your preferences below.");
      } finally {
        setAutoCreating(false);
      }
    }

    autoInitSession();
  }, [rawPreseed]);

  /* ----------------------------
     CREATE SESSION ON BACKEND
  ---------------------------- */
  async function createSession() {
    if (!industry) { setError("Please select an industry"); return; }
    if (selectedLanguages.length === 0) { setError("Please select at least one language"); return; }
    if (selectedGenreIds.length === 0) { setError("Please select at least one genre"); return; }

    if (isCreatingRef.current) return;
    isCreatingRef.current = true;
    setIsLoading(true);
    setError("");
    createAction.setPending();
    try {
      const sessionData = await apiRequest("/api/sessions/create/", {
        method: "POST",
        body: JSON.stringify({}),
      });

      const genreRes = await apiRequest("/api/sessions/genre/", {
        method: "POST",
        body: JSON.stringify({
          genre_ids: selectedGenreIds,
          genre_id: selectedGenreIds[0],
          session_id: sessionData.id,
          industry: industry,
          languages: selectedLanguages,
          streaming_provider_ids: selectedProviders.map((p) => Number(p)),
          ...(prioritizedMovieIds && prioritizedMovieIds.length > 0
            ? { prioritized_movie_ids: prioritizedMovieIds }
            : {}),
        }),
      });

      setUnavailablePrioritizedCount(
        typeof genreRes?.unavailable_prioritized_count === "number"
          ? genreRes.unavailable_prioritized_count
          : 0
      );

      setSessionId(sessionData.id);
      setSessionCode(sessionData.code);
      setRoomRef(sessionData.room_ref || null);
      createAction.setConfirmed();
      setShareExpanded(false);
      setStep("created");

      const selectedProviderNames = STREAMING_SERVICES.filter((p) =>
        selectedProviders.includes(p.id)
      ).map((p) => p.name);

      trackEvent("session_created", {
        industry,
        genres_count: selectedGenreIds.length,
        languages: selectedLanguages,
        languages_count: selectedLanguages.length,
        streaming_providers: selectedProviderNames,
        streaming_provider_ids: selectedProviders.map((p) => Number(p)),
        streaming_providers_count: selectedProviders.length,
        ...(sessionData.room_ref ? { room_ref: sessionData.room_ref } : {}),
      });
    } catch {
      createAction.setError("Couldn't create room. Please try again.");
      setError("Couldn't create room. Please try again.");
    } finally {
      isCreatingRef.current = false;
      setIsLoading(false);
    }
  }

  function shuffleItems<T>(items: T[]): T[] {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  async function quickStartSession() {
    if (isCreatingRef.current) return;
    isCreatingRef.current = true;
    setIsLoading(true);
    setError("");
    createAction.setPending();
    try {
      const defaultIndustry: Industry = "mixed";
      const defaultLanguages = ["en", "hi"];
      // Randomize 3 popular genres on every Quick Start instead of picking the same fixed trio
      const fallbackPopularIds = [7, 4, 1, 17, 14, 13, 2, 15];
      let quickGenreIds = shuffleItems(fallbackPopularIds).slice(0, 3);
      try {
        const gRes = await apiRequest(`/api/genres/?industry=${defaultIndustry}`);
        if (Array.isArray(gRes?.genres) && gRes.genres.length > 0) {
          const preferredNames = new Set([
            "drama",
            "comedy",
            "action",
            "thriller",
            "romance",
            "mystery",
            "adventure",
            "science fiction",
            "crime",
          ]);
          const matchedIds = (gRes.genres as Genre[])
            .filter((g) => preferredNames.has(g.name.toLowerCase()))
            .map((g) => g.id);
          const candidatePool =
            matchedIds.length >= 3
              ? matchedIds
              : (gRes.genres as Genre[]).map((g) => g.id);
          quickGenreIds = shuffleItems(candidatePool).slice(0, 3);
        }
      } catch {
        // Fallback to shuffled default canonical IDs above
      }

      const sessionData = await apiRequest("/api/sessions/create/", {
        method: "POST",
        body: JSON.stringify({}),
      });

      await apiRequest("/api/sessions/genre/", {
        method: "POST",
        body: JSON.stringify({
          genre_ids: quickGenreIds,
          genre_id: quickGenreIds[0],
          session_id: sessionData.id,
          industry: defaultIndustry,
          languages: defaultLanguages,
          streaming_provider_ids: [],
        }),
      });

      setIndustry(defaultIndustry);
      setSelectedLanguages(defaultLanguages);
      setSelectedGenreIds(quickGenreIds);
      setSessionId(sessionData.id);
      setSessionCode(sessionData.code);
      setRoomRef(sessionData.room_ref || null);
      createAction.setConfirmed();
      setShareExpanded(false);
      setStep("created");

      trackEvent("session_created", {
        industry: defaultIndustry,
        genres_count: quickGenreIds.length,
        languages: defaultLanguages,
        languages_count: defaultLanguages.length,
        quick_start: true,
        ...(sessionData.room_ref ? { room_ref: sessionData.room_ref } : {}),
      });
    } catch {
      createAction.setError("Couldn't start room. Please try again.");
      setError("Couldn't start room. Please try again.");
    } finally {
      isCreatingRef.current = false;
      setIsLoading(false);
    }
  }

  /* ----------------------------
     HANDLERS
  ---------------------------- */
  const toggleGenre = (id: number) => {
    setSelectedGenreIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleLanguage = (code: string) => {
    setSelectedLanguages((prev) =>
      prev.includes(code) ? prev.filter((x) => x !== code) : [...prev, code]
    );
  };

  const handleBack = () => {
    setError("");
    if (step === "language") setStep("industry");
    if (step === "genre") setStep("language");
  };

  const handleClear = () => {
    if (step === "genre") setSelectedGenreIds([]);
    if (step === "language") setSelectedLanguages([]);
  };

  const handleLanguageContinue = () => {
    if (selectedLanguages.length === 0) {
      setError("Please select at least one language");
      return;
    }
    setError("");
    setStep("genre");
  };

  const inviteLink = sessionCode
    ? `${window.location.origin}/join/${sessionCode}`
    : "";

  const handleCopyCode = async () => {
    if (!sessionCode) return;
    codeCopy.setPending();
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(sessionCode);
      codeCopy.setConfirmed();
      registerAndTrackInviteShare({
        sessionId,
        roomRef,
        channel: "copy_code",
      });
    } catch {
      codeCopy.setError("Couldn't copy code automatically — select the code to copy.");
    }
  };

  const handleCopyLink = async () => {
    if (!inviteLink) return;
    const inviteId = createOpaqueInviteId();
    const trackedUrl = buildInviteShareUrl(inviteLink, inviteId, "copy_link");
    linkCopy.setPending();
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(trackedUrl);
      linkCopy.setConfirmed();
      registerAndTrackInviteShare({
        sessionId,
        roomRef,
        channel: "copy_link",
        inviteId,
      });
    } catch {
      linkCopy.setError("Couldn't copy invite link — select the link field to copy.");
    }
  };

  const handleShare = async () => {
    if (!sessionCode) return;
    if (navigator.share) {
      const inviteId = createOpaqueInviteId();
      const trackedUrl = buildInviteShareUrl(inviteLink, inviteId, "web_share");
      const shareData = {
        title: "Join my movie room on Flick",
        text: `Join my Flick room with code ${sessionCode}!`,
        url: trackedUrl,
      };
      try {
        await navigator.share(shareData);
        registerAndTrackInviteShare({
          sessionId,
          roomRef,
          channel: "web_share",
          inviteId,
        });
      } catch {
        handleCopyLink();
      }
    } else {
      handleCopyLink();
    }
  };

  const progress =
    step === "industry" ? 33 : step === "language" ? 66 : 100;

  const STEP_TITLES: Record<typeof step, string> = {
    industry: "Choose Industry",
    language: "Choose Languages",
    genre: "Choose Genres",
    created: "Room Created",
  };

  /* ============================
     RENDER
  ============================ */

  return (
    <div className="relative min-h-screen min-h-[100dvh] bg-background text-foreground font-sans flex flex-col antialiased transition-colors duration-200">

      {/* ── GLOBAL CINEMA HEADER ── */}
      <CinemaHeader
        current="sessions"
        title={autoCreating ? "Setting Up Room" : STEP_TITLES[step]}
        onBack={step === "created" ? () => navigate("/home") : step !== "industry" ? handleBack : () => navigate("/home")}
        rightAction={
          (!autoCreating && (step === "genre" || step === "language")) ? (
            <button
              onClick={handleClear}
              className="text-primary hover:text-primary-hover text-xs font-semibold uppercase tracking-wider transition-colors min-h-11 sm:min-h-9 inline-flex items-center px-2.5 touch-manipulation"
            >
              Clear
            </button>
          ) : undefined
        }
      />

      <div className="w-full max-w-xl mx-auto flex-1 flex flex-col px-4 sm:px-6 py-4 pb-48 md:pb-28">

        {/* ── AUTO-CREATING ATMOSPHERIC LOADER ── */}
        {autoCreating && (
          <main className="flex-1 flex flex-col items-center justify-center py-20 px-4 text-center">
            <div className="relative size-20 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center mb-6 text-primary">
              <span className="material-symbols-outlined text-[36px] animate-pulse">theaters</span>
              <div className="absolute inset-0 rounded-full border border-primary/40 animate-ping" style={{ animationDuration: "2.4s" }} />
            </div>
            <span className="text-xs font-semibold text-primary mb-1 block">
              Setting up your room
            </span>
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold tracking-tight text-foreground mb-2">
              Picking your movies
            </h2>
            <p className="text-xs text-foreground-secondary max-w-sm mx-auto leading-relaxed">
              Prioritizing {preseededTitles.map((t, idx) => (
                <span key={idx} className="font-semibold text-foreground">
                  "{t}"{idx < preseededTitles.length - 1 ? " & " : ""}
                </span>
              ))} as your opening feature and generating your collaborative room code...
            </p>
          </main>
        )}

        {/* ── DESKTOP STEP HEADING ── */}
        {!autoCreating && (
          <div className="hidden md:flex items-center justify-between pb-3 mb-2 border-b border-border/40">
            <div>
              <h2 className="font-editorial text-2xl font-bold tracking-tight text-foreground">
                {STEP_TITLES[step]}
              </h2>
              <p className="text-xs text-foreground-secondary mt-0.5">
                {step === "industry" && "Step 1 of 3 · Pick the kind of movies you want"}
                {step === "language" && "Step 2 of 3 · Select preferred streaming languages"}
                {step === "genre" && "Step 3 of 3 · Pick genres to match"}
                {step === "created" && "Share the code below so your friend can join"}
              </p>
            </div>
            {(step === "genre" || step === "language") && (
              <button
                onClick={handleClear}
                className="text-primary hover:text-primary-hover text-xs font-semibold transition-colors px-3 py-1.5 rounded-lg border border-primary/30 hover:bg-primary/10 cursor-pointer"
              >
                Clear All
              </button>
            )}
          </div>
        )}

        {!autoCreating && prioritizedMovieIds && prioritizedMovieIds.length > 0 && step !== "created" && (
          <div className="mb-4 px-3.5 py-2.5 rounded-xl border border-primary/30 bg-primary/10 flex items-start gap-2.5 text-xs text-primary font-medium leading-relaxed">
            <span aria-hidden="true" className="material-symbols-outlined text-[16px] shrink-0 mt-0.5">
              {watchlistSource ? "bookmark" : "theaters"}
            </span>
            <span>
              {watchlistSource ? (
                <>
                  Watchlist Room: prioritizing {watchlistSource.count} unwatched movie
                  {watchlistSource.count === 1 ? "" : "s"} first. Titles outside your chosen industry, languages, or genres—or unavailable for matching—will be skipped automatically.
                  {watchlistSource.unavailableCount && watchlistSource.unavailableCount > 0
                    ? ` (${watchlistSource.unavailableCount} unavailable saved title${watchlistSource.unavailableCount === 1 ? "" : "s"} already excluded.)`
                    : ""}
                </>
              ) : (
                "Double Feature: selected movies will appear first in your room"
              )}
            </span>
          </div>
        )}

        {/* ── PROGRESS BAR (steps 2 & 3) ── */}
        {!autoCreating && (step === "language" || step === "genre") && (
          <div className="flex flex-col gap-1.5 pt-1 pb-3">
            <div className="flex justify-between items-center text-xs text-foreground-secondary">
              <span>Step {step === "language" ? 2 : 3} of 3</span>
              <span className="font-mono">{progress}%</span>
            </div>
            <div className="rounded-full bg-surface-secondary overflow-hidden h-1.5 border border-border/50">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {/* ── ERROR ── */}
        {error && (
          <div className="mb-3">
            <div className="p-3 bg-error/10 border border-error/20 rounded-xl">
              <p className="text-xs text-error text-center font-medium">{error}</p>
            </div>
          </div>
        )}

      {/* ══════════════════════════════════
          STEP 1 — INDUSTRY
      ══════════════════════════════════ */}
      {!autoCreating && step === "industry" && (
        <main className="flex-1 overflow-y-auto pb-28 md:pb-10">
          {/* Quick Start Option (Sensible Defaults) */}
          <div className="mb-5 rounded-2xl border border-primary/35 bg-primary/10 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm sm:text-base font-semibold text-foreground">
                Quick Start
              </p>
              <p className="text-xs sm:text-sm text-foreground-secondary mt-0.5">
                Start immediately with English &amp; Hindi popular genres, or customize below.
              </p>
            </div>
            <button
              type="button"
              onClick={quickStartSession}
              disabled={isLoading}
              className="min-h-11 px-5 rounded-full bg-primary hover:bg-primary-hover text-primary-foreground text-sm font-semibold transition-colors disabled:opacity-60 shrink-0 cursor-pointer flex items-center justify-center gap-2 shadow-xs"
            >
              {isLoading ? (
                <span className="size-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <span aria-hidden="true" className="material-symbols-outlined text-[18px]">bolt</span>
                  <span>Quick Start</span>
                </>
              )}
            </button>
          </div>

          <div className="pt-1 pb-5 text-center">
            <div className="size-14 sm:size-16 rounded-2xl bg-surface-secondary border border-border flex items-center justify-center mx-auto mb-3.5 shadow-xs">
              <span className="material-symbols-outlined text-primary text-[28px] sm:text-[32px]">theaters</span>
            </div>
            <h1 className="font-editorial text-2xl sm:text-3xl font-normal leading-tight mb-1.5 text-foreground">
              What kind of movies?
            </h1>
            <p className="text-foreground-secondary text-sm">
              Or set your preferences step by step
            </p>
          </div>

          <div className="flex flex-col gap-3">
            {INDUSTRY_OPTIONS.map((opt) => {
              const isSelected = industry === opt.value;
              return (
                <button
                  key={opt.value}
                  onClick={() => { setIndustry(opt.value); setError(""); }}
                  className={`w-full flex items-center gap-4 p-4 rounded-xl border text-left transition-all ${
                    isSelected
                      ? "border-primary bg-primary/10 ring-2 ring-primary/20 shadow-xs"
                      : "border-border bg-surface hover:border-primary/50"
                  }`}
                >
                  <div className={`flex size-12 shrink-0 items-center justify-center rounded-lg transition-colors ${
                    isSelected ? "bg-primary/20 text-primary" : "bg-surface-secondary text-foreground-secondary"
                  }`}>
                    <span className="material-symbols-outlined text-[24px]">{opt.icon}</span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-semibold leading-tight mb-0.5 ${isSelected ? "text-foreground font-bold" : "text-foreground"}`}>
                      {opt.label}
                    </p>
                    <p className="text-xs text-foreground-secondary">{opt.description}</p>
                  </div>

                  <div className={`size-5 rounded-full border flex items-center justify-center shrink-0 transition-all ${
                    isSelected ? "border-primary bg-primary text-primary-foreground" : "border-border"
                  }`}>
                    {isSelected && (
                      <span className="material-symbols-outlined text-[14px]">check</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </main>
      )}

      {/* ══════════════════════════════════
          STEP 2 — LANGUAGE
      ══════════════════════════════════ */}
      {!autoCreating && step === "language" && industry && (
        <div className="flex-1 overflow-y-auto pb-28 md:pb-10">
          <div className="pt-2 pb-2">
            <h1 className="font-editorial text-2xl sm:text-3xl font-normal leading-tight text-foreground mb-1">
              Select Languages
            </h1>
            <p className="text-foreground-secondary text-xs sm:text-sm">
              Choose the languages you prefer to stream in
            </p>
          </div>

          {/* Select All toggle & count */}
          <div className="pt-2 pb-2 flex justify-between items-center text-xs">
            <span className="text-foreground-secondary">
              {selectedLanguages.length} of {LANGUAGE_OPTIONS[industry].length} selected
            </span>
            <button
              onClick={() => {
                const allSelected = LANGUAGE_OPTIONS[industry].every((lang) =>
                  selectedLanguages.includes(lang.code)
                );
                setSelectedLanguages(
                  allSelected ? [] : LANGUAGE_OPTIONS[industry].map((l) => l.code)
                );
              }}
              className="font-semibold text-primary uppercase tracking-wider hover:underline"
            >
              {LANGUAGE_OPTIONS[industry].every((lang) =>
                selectedLanguages.includes(lang.code)
              )
                ? "Deselect All"
                : "Select All"}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {LANGUAGE_OPTIONS[industry].map((lang) => {
              const isSelected = selectedLanguages.includes(lang.code);
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => toggleLanguage(lang.code)}
                  className={`w-full flex items-center gap-3.5 rounded-xl border px-4 py-3 text-left transition-all ${
                    isSelected
                      ? "border-primary bg-primary/10 shadow-xs"
                      : "border-border bg-surface hover:border-primary/50"
                  }`}
                >
                  <span className={`size-8 rounded-md border text-xs font-bold flex items-center justify-center shrink-0 uppercase tracking-wider font-mono transition-colors ${
                    isSelected
                      ? "bg-primary/20 border-primary text-primary"
                      : "bg-surface-secondary border-border text-foreground-secondary"
                  }`}>
                    {lang.code}
                  </span>
                  <span
                    className={`text-sm flex-1 ${
                      isSelected ? "font-bold text-foreground" : "font-normal text-foreground-secondary"
                    }`}
                  >
                    {lang.name}
                  </span>
                  {isSelected && (
                    <span className="material-symbols-outlined text-primary text-[18px]">
                      check_circle
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ══════════════════════════════════
          STEP 3 — GENRE
      ══════════════════════════════════ */}
      {!autoCreating && step === "genre" && industry && (
        <div className="flex-1 overflow-y-auto pb-28 md:pb-10">
          <div className="pt-2 pb-2">
            <h1 className="font-editorial text-2xl sm:text-3xl font-normal leading-tight text-foreground mb-1">
              Select Movie Genres
            </h1>
            <p className="text-foreground-secondary text-xs sm:text-sm">
              Choose one or more — matching movies will appear in your room
            </p>
          </div>

          {/* Select All */}
          <div className="pt-2 pb-2 flex justify-between items-center text-xs">
            <span className="text-foreground-secondary">
              {selectedGenreIds.length} of {genres.length} selected
            </span>
            <button
              onClick={() => {
                const allSelected = genres.every((g) => selectedGenreIds.includes(g.id));
                setSelectedGenreIds(allSelected ? [] : genres.map((g) => g.id));
              }}
              className="font-semibold text-primary uppercase tracking-wider hover:underline"
            >
              {genres.every((g) => selectedGenreIds.includes(g.id)) ? "Deselect All" : "Select All"}
            </button>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <div className="size-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {genres.map((genre) => {
                const isSelected = selectedGenreIds.includes(genre.id);
                const icon = getGenreIcon(genre.name);
                return (
                  <button
                    key={genre.id}
                    type="button"
                    onClick={() => toggleGenre(genre.id)}
                    className={`flex h-12 w-full shrink-0 items-center justify-start gap-x-2.5 rounded-full px-3.5 transition-all text-left text-xs ${
                      isSelected
                        ? "bg-primary text-primary-foreground border border-primary font-semibold shadow-xs"
                        : "border border-border bg-surface text-foreground hover:border-primary/50"
                    }`}
                  >
                    {icon.type === "material" ? (
                      <span className="material-symbols-outlined text-[18px]">{icon.value}</span>
                    ) : (
                      <span className="text-base leading-none">{icon.value}</span>
                    )}
                    <span className="truncate">{genre.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Optional Streaming Services */}
          <div className="pt-6 border-t border-border/60">
            <div className="flex items-center justify-between mb-2">
              <div>
                <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[15px] text-primary">live_tv</span>
                  Streaming Services (Optional)
                </span>
                <p className="text-xs text-foreground-secondary">
                  Only show movies available on platforms you both share
                </p>
              </div>
              {selectedProviders.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedProviders([])}
                  className="min-h-11 sm:min-h-9 px-2 text-xs text-primary hover:underline font-medium cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {STREAMING_SERVICES.map((provider) => {
                const isSelected = selectedProviders.includes(provider.id);
                return (
                  <button
                    key={provider.id}
                    type="button"
                    onClick={() => {
                      setSelectedProviders((prev) =>
                        prev.includes(provider.id)
                          ? prev.filter((p) => p !== provider.id)
                          : [...prev, provider.id]
                      );
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all border ${
                      isSelected
                        ? "bg-primary text-primary-foreground border-primary font-semibold shadow-xs"
                        : "border-border bg-surface text-foreground hover:border-primary/50"
                    }`}
                  >
                    <span>{provider.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════
          STEP 4 — SESSION CREATED
      ══════════════════════════════════ */}
      {!autoCreating && step === "created" && sessionId && sessionCode && (
        <main className="flex-1 overflow-y-auto pb-4 pt-2">
          <div className="text-center mb-6">
            <div className="size-16 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center mx-auto mb-3 text-primary">
              <span className="material-symbols-outlined text-[36px]">theaters</span>
            </div>
            <h1 className="font-editorial text-3xl font-normal text-foreground">Room Ready</h1>
            <p className="text-xs text-foreground-secondary mt-1">
              Invite your friend using the code below
            </p>
          </div>

          {/* Watchlist Prioritization Callout Banner */}
          {preseededTitles.length === 0 && watchlistSource && (
            <div className="mb-5 p-3.5 rounded-xl bg-primary/10 border border-primary/25 flex items-start justify-center gap-2.5 text-xs text-primary text-center shadow-2xs leading-relaxed">
              <span className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5">bookmark</span>
              <span>
                Up to {Math.max(0, watchlistSource.count - unavailablePrioritizedCount)} Watchlist movie
                {watchlistSource.count - unavailablePrioritizedCount === 1 ? "" : "s"} queued first for this room
                {unavailablePrioritizedCount > 0 || (watchlistSource.unavailableCount ?? 0) > 0
                  ? ` (${unavailablePrioritizedCount + (watchlistSource.unavailableCount ?? 0)} unavailable title${unavailablePrioritizedCount + (watchlistSource.unavailableCount ?? 0) === 1 ? "" : "s"} skipped).`
                  : " (any titles outside your chosen filters will be skipped automatically)."}
              </span>
            </div>
          )}

          {/* Pre-seeded Title Callout Banner */}
          {preseededTitles.length > 0 && (
            <div className="mb-5 p-3.5 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center gap-2.5 text-xs text-primary font-mono text-center shadow-2xs">
              <span className="material-symbols-outlined text-[18px] text-primary shrink-0">verified</span>
              <span>
                {preseededTitles.length === 1
                  ? `"${preseededTitles[0]}" is queued first in your room.`
                  : `"${preseededTitles[0]}" & "${preseededTitles[1]}" are queued first in your room.`}
              </span>
            </div>
          )}

          {/* Code Card: outer wrapper owns one-shot mask reveal; inner card owns layout height expansion */}
          <motion.div
            data-testid="session-code-ticket"
            initial={shouldReduceMotion ? MASK_REVEAL.reduced.initial : MASK_REVEAL.curtain.initial}
            animate={shouldReduceMotion ? MASK_REVEAL.reduced.animate : MASK_REVEAL.curtain.animate}
            className="mb-5"
          >
            <motion.div
              layout={!shouldReduceMotion}
              transition={SHARED_LAYOUT_SPRING}
              className="bg-surface border border-border rounded-2xl p-6 flex flex-col items-center text-center relative overflow-hidden shadow-xs"
            >
            <div className="h-1 w-full bg-primary/40 absolute top-0 left-0" />

            <p className="text-xs font-semibold text-foreground-secondary mb-3">
              Room Code
            </p>

            <button
              onClick={handleCopyCode}
              title="Click to copy code"
              className={`relative text-4xl sm:text-5xl font-mono font-black tracking-[0.2em] text-foreground mb-4 py-3 px-6 rounded-xl border transition-all active:scale-[0.98] cursor-pointer ${
                codeCopy.status === "confirmed"
                  ? "bg-primary/10 border-primary/50"
                  : "bg-surface-secondary border-border hover:border-primary/50"
              }`}
            >
              {sessionCode}
              {codeCopy.status === "confirmed" && (
                <span className="ml-3 inline-flex items-center gap-1 align-middle text-xs font-sans font-semibold tracking-normal text-primary">
                  <span aria-hidden="true" className="material-symbols-outlined text-[16px]">check</span>
                  Copied
                </span>
              )}
            </button>

            <div className="grid grid-cols-2 gap-2.5 w-full mb-2.5">
              <ActionButton
                status={codeCopy.status}
                onClick={handleCopyCode}
                confirmedClassName="border-primary/50 bg-primary/10 text-primary"
                errorClassName="border-error/60 bg-error/10 text-error"
                className="h-11 bg-surface-secondary hover:bg-surface border border-border text-foreground font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <IconTransition iconKey={codeCopy.status} sizeClassName="size-4">
                  <span className="material-symbols-outlined text-[16px]">
                    {codeCopy.status === "confirmed"
                      ? "check"
                      : codeCopy.status === "error"
                      ? "error_outline"
                      : "content_copy"}
                  </span>
                </IconTransition>
                <span>
                  {codeCopy.status === "confirmed"
                    ? "Copied!"
                    : codeCopy.status === "error"
                    ? "Copy Failed"
                    : "Copy Code"}
                </span>
              </ActionButton>
              <button
                type="button"
                aria-expanded={shareExpanded}
                aria-controls="invite-share-drawer"
                onClick={() => setShareExpanded((prev) => !prev)}
                className={`min-h-11 h-11 border font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98] cursor-pointer ${
                  shareExpanded
                    ? "bg-primary/10 border-primary/50 text-primary"
                    : "bg-surface-secondary hover:bg-surface border-border text-foreground"
                }`}
              >
                <IconTransition iconKey={shareExpanded ? "close" : "share"} sizeClassName="size-4">
                  <span className="material-symbols-outlined text-[16px]">
                    {shareExpanded ? "expand_less" : "share"}
                  </span>
                </IconTransition>
                <span>Share Options</span>
              </button>
            </div>

            <AnimatePresence initial={false}>
              {shareExpanded && (
                <motion.div
                  id="invite-share-drawer"
                  data-testid="invite-share-drawer"
                  variants={shouldReduceMotion ? inlineExpandVariantsReduced : inlineExpandVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="w-full overflow-hidden"
                >
                  <div className="pt-2.5 mt-0.5 border-t border-border/60 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!inviteLink) return;
                        const inviteId = createOpaqueInviteId();
                        const trackedUrl = buildInviteShareUrl(inviteLink, inviteId, "whatsapp");
                        const text = encodeURIComponent(
                          `🎬 Join my movie night on Flick! Swipe together to match on what to watch in 3 minutes:\n${trackedUrl}`
                        );
                        window.open(`https://api.whatsapp.com/send?text=${text}`, "_blank", "noopener,noreferrer");
                        registerAndTrackInviteShare({
                          sessionId,
                          roomRef,
                          channel: "whatsapp",
                          inviteId,
                        });
                      }}
                      className="w-full min-h-11 h-11 bg-[#25D366]/15 hover:bg-[#25D366]/25 border border-[#25D366]/40 text-[#25D366] font-semibold text-xs rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs active:scale-[0.99]"
                    >
                      <span className="font-bold text-sm">💬</span>
                      <span>Send via WhatsApp</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleShare}
                      className="w-full min-h-11 h-11 bg-surface-secondary hover:bg-surface border border-border text-foreground font-semibold text-xs rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.99]"
                    >
                      <span className="material-symbols-outlined text-[16px]">ios_share</span>
                      <span>{typeof navigator !== "undefined" && typeof navigator.share === "function" ? "Share via Device" : "Copy Room Link"}</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            </motion.div>
          </motion.div>

          {/* Invite link direct row */}
          <div className="mb-4">
            <p className="text-xs text-foreground-secondary text-center mb-2">Or send direct room link:</p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                aria-label="Room invite link"
                value={inviteLink}
                className="flex-1 min-h-11 rounded-xl border border-border bg-surface px-3 py-2 text-xs text-foreground-secondary font-mono focus-visible:outline-2 focus-visible:outline-focus"
              />
              <ActionButton
                type="button"
                status={linkCopy.status}
                onClick={handleCopyLink}
                confirmedClassName="border-primary/50 bg-primary/10 text-primary"
                errorClassName="border-error/60 bg-error/10 text-error"
                className="min-h-11 min-w-[88px] rounded-xl border border-border bg-surface-secondary px-3.5 py-2 text-xs font-semibold hover:bg-surface text-foreground transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <IconTransition iconKey={linkCopy.status} sizeClassName="size-4">
                  <span className="material-symbols-outlined text-[15px]">
                    {linkCopy.status === "confirmed"
                      ? "check"
                      : linkCopy.status === "error"
                      ? "error_outline"
                      : "content_copy"}
                  </span>
                </IconTransition>
                <span>
                  {linkCopy.status === "confirmed"
                    ? "Copied!"
                    : linkCopy.status === "error"
                    ? "Failed"
                    : "Copy"}
                </span>
              </ActionButton>
            </div>
            {(codeCopy.errorMessage || linkCopy.errorMessage) && (
              <p role="alert" className="mt-2 text-xs font-medium text-error">
                {codeCopy.errorMessage || linkCopy.errorMessage}
              </p>
            )}
          </div>

          {/* Optional: Adjust criteria */}
          <div className="text-center mb-4">
            <button
              type="button"
              onClick={() => {
                fetchGenres(industry || "hollywood");
                setStep("industry");
              }}
              className="min-h-11 inline-flex items-center justify-center px-3 text-xs text-foreground-secondary hover:text-foreground font-medium underline underline-offset-4 transition-colors cursor-pointer touch-manipulation"
            >
              Change Industry, Languages & Genres
            </button>
          </div>

          {/* Continue CTA */}
          <button
            onClick={() => navigate(`/session/${sessionId}`)}
            className="w-full min-h-12 h-12 rounded-full bg-primary hover:bg-primary-hover text-primary-foreground font-semibold text-sm tracking-wide transition-colors flex items-center justify-center gap-2 shadow-xs touch-manipulation"
          >
            <span>Start Swiping</span>
            <span className="material-symbols-outlined text-[18px]">play_arrow</span>
          </button>
        </main>
      )}

      </div>

      {/* ══════════════════════════════════
          FIXED BOTTOM BUTTON (Steps 1-3)
      ══════════════════════════════════ */}
      {!autoCreating && step !== "created" && (
        <div className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] md:bottom-0 left-0 right-0 z-30 pointer-events-none">
          <div className="w-full max-w-xl mx-auto px-4 pb-4 pt-3 md:pb-6 bg-gradient-to-t from-background via-background/95 to-transparent pointer-events-auto">
            <motion.button
              type="button"
              whileTap={
                shouldReduceMotion ||
                (step === "industry" && !industry) ||
                (step === "language" && selectedLanguages.length === 0) ||
                (step === "genre" && (selectedGenreIds.length === 0 || isLoading))
                  ? undefined
                  : { scale: 0.97 }
              }
              animate={
                !shouldReduceMotion && step === "genre" && createAction.status === "error"
                  ? { x: [0, -5, 5, -3, 2, 0] }
                  : { x: 0 }
              }
              transition={{ duration: DURATION.micro, ease: EASING.easeOutCubic }}
              onClick={() => {
                if (step === "industry") {
                  if (!industry) { setError("Please select an industry to continue"); return; }
                  setError("");
                  setStep("language");
                }
                if (step === "language") handleLanguageContinue();
                if (step === "genre")    createSession();
              }}
              disabled={
                (step === "industry" && !industry) ||
                (step === "language" && selectedLanguages.length === 0) ||
                (step === "genre" && (selectedGenreIds.length === 0 || isLoading))
              }
              className={`flex w-full items-center justify-center rounded-full h-12 px-5 transition-colors text-sm font-semibold tracking-wide shadow-xs focus-visible:outline-2 focus-visible:outline-focus ${
                (step === "industry" && !industry) ||
                (step === "language" && selectedLanguages.length === 0) ||
                (step === "genre" && (selectedGenreIds.length === 0 || isLoading))
                  ? "bg-surface-secondary text-foreground-secondary border border-border cursor-not-allowed"
                  : step === "genre" && createAction.status === "error"
                  ? "bg-error hover:bg-error/90 text-white"
                  : "bg-primary hover:bg-primary-hover text-primary-foreground"
              }`}
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="size-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                  Setting up your room…
                </span>
              ) : (
                <span>
                  {step === "industry" && "Continue to Languages →"}
                  {step === "language" && (selectedLanguages.length > 0 ? `Continue to Genres · ${selectedLanguages.length} language${selectedLanguages.length > 1 ? "s" : ""} →` : "Select at least one language")}
                  {step === "genre"    && (selectedGenreIds.length > 0 ? `Create Room · ${selectedGenreIds.length} genre${selectedGenreIds.length > 1 ? "s" : ""}` : "Create Room")}
                </span>
              )}
            </motion.button>
          </div>
        </div>
      )}

      {/* ── GLOBAL BOTTOM NAV (Mobile) ── */}
      <BottomNav current="sessions" />
    </div>
  );
}
