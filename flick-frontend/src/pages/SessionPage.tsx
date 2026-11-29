import { useEffect, useState, useCallback, useRef, useMemo, forwardRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { apiRequest, getWsUrl } from "../lib/api";
import { isGuest } from "../lib/auth";
import { trackEvent } from "../lib/analytics";
import {
  buildInviteShareUrl,
  createOpaqueInviteId,
  registerAndTrackInviteShare,
  trackRoomCompletedOnce,
} from "../lib/attribution";
import confetti from "canvas-confetti";
import { motion, AnimatePresence, useMotionValue, useTransform, animate, type Variants, type MotionValue } from "framer-motion";
import { useAccessibleDialog, useSheetSwipeDismiss } from "../lib/useAccessibleDialog";
import StreamingOptions from "../components/StreamingOptions";
import CinematicLoader from "../components/CinematicLoader";
import { DeckCardSkeleton, MatchItemSkeleton, StreamingItemSkeleton } from "../components/Skeleton";
import {
  bottomSheetVariants,
  backdropVariants,
  backdropVariantsReduced,
  expandModalVariants,
  expandModalVariantsReduced,
  inlineExpandVariants,
  inlineExpandVariantsReduced,
  SHARED_LAYOUT_SPRING,
  STAGED_FOCUS,
  prefersReducedMotion,
  usePrefersReducedMotion,
} from "../lib/motion";
import { ConstraintExhaustionNoticeModal } from "../components/session/ConstraintExhaustionNoticeModal";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { markTourFinished, type TourIdentityInput } from "../lib/tutorial";
import SpotlightTour, { type SpotlightTourStep } from "../components/SpotlightTour";
import { CurtainCallMatchModal } from "../components/session/CurtainCallMatchModal";
import { ActionButton } from "../components/motion/ActionButton";
import { IconTransition } from "../components/motion/IconTransition";
import { SharedElement } from "../components/motion/SharedElement";
import { BoundedOverscroll } from "../components/motion/BoundedOverscroll";
import { useActionStatus, useKeyedActionStatus } from "../lib/motion";
import { sound } from "../lib/sound";
import { formatRuntime } from "../lib/formatRuntime";
import { safeExternalUrl } from "../lib/safeUrl";

/* ============================
   TYPES (MATCH BACKEND)
============================ */

export type Movie = {
  id: number;
  title: string;
  overview: string;
  poster_url: string;
  rating?: number;
  vote_count?: number;
  release_year?: number;
  trailer_url?: string;
  genres?: string[];
  runtime?: number | null;
  metadataStatus?: "pending" | "success" | "failed";
  superlike_attribution?: "none" | "host" | "guest" | "mutual" | "unknown";
  match_type?: "ordinary" | "superlike" | "mutual_superlike" | "unknown";
};

type Match = {
  session_id: number;
  movie_id: number;
  movie_title: string;
  matched_at?: string;
  poster_url?: string;
  tmdb_id?: number;
  rating?: number;
  vote_count?: number;
  release_year?: number;
  overview?: string;
  genres?: string[];
  runtime?: number | null;
  original_language?: string;
  superlike_attribution?: "none" | "host" | "guest" | "mutual" | "unknown";
  match_type?: "ordinary" | "superlike" | "mutual_superlike" | "unknown";
};

type Session = {
  id: number;
  code: string;
  room_ref?: string | null;
  host_joined: boolean;
  guest_joined: boolean;
  ended: boolean;
  preferences_set: boolean;
  user_preferences_set?: boolean;
  host_preferences_set?: boolean;
  guest_preferences_set?: boolean;
  user_role?: "host" | "guest" | null;
  host_id?: string | number | null;
  guest_id?: string | number | null;
  host_display_name?: string;
  guest_display_name?: string;
  is_legacy?: boolean;
  reviewed_count?: number;
  matched_count?: number;
  affinity_percent?: number;
  status?: string;
};

const SESSION_TOUR_STEPS: SpotlightTourStep[] = [
  {
    id: "like",
    target: '[data-tour="session-like"]',
    title: "Swipe Right to Like",
    description:
      "Drag a movie card right or tap the heart button to like a movie. When you both like one, it's a match.",
    icon: "favorite",
    shortcutHint: "→",
    shortcutLabel: "Like",
    gestureHint: "swipe-right",
  },
  {
    id: "pass",
    target: '[data-tour="session-pass"]',
    title: "Swipe Left to Pass",
    description:
      "Drag left or tap × to skip a movie in this room and move on to the next one.",
    icon: "close",
    shortcutHint: "←",
    shortcutLabel: "Pass",
    gestureHint: "swipe-left",
  },
  {
    id: "superlike",
    target: '[data-tour="session-superlike"]',
    title: "Super-Like Your Top Pick",
    description:
      "Tap ★ to flag a must-watch movie with a priority highlight when you match.",
    icon: "star",
    shortcutHint: "↑",
    shortcutLabel: "Super-like",
    gestureHint: "superlike",
  },
  {
    id: "info-undo",
    target: '[data-tour="session-card"]',
    title: "Film Info & Undo",
    description:
      "Tap the movie card's info button for full synopsis and ratings. After swiping, Undo unlocks to recall your last choice.",
    icon: "info",
    shortcutHint: "Space",
    shortcutLabel: "Movie details",
    gestureHint: "info-undo",
  },
  {
    id: "live-matches",
    target: '[data-tour="session-header"]',
    title: "Live Matches & Progress",
    description:
      "Track your friend's live status, adjust taste filters, and see matches appear in real time.",
    icon: "sync",
    nextLabel: "Start Swiping",
  },
];

// Module-level connection registry to prevent duplicate WebSocket instances for the same session in a single tab
const activeSessionSockets = new Map<string, WebSocket>();

/* ============================
   SWIPE CARD MOTION VARIANTS & COMPONENT
============================ */

const cardVariants: Variants = {
  enter: {
    opacity: 0,
    scale: 0.96,
  },
  center: {
    opacity: 1,
    scale: 1,
    x: 0,
    y: 0,
    rotate: 0,
    transition: {
      duration: prefersReducedMotion() ? 0.08 : 0.2,
      ease: [0.16, 1, 0.3, 1],
    },
  },
  exit: (direction: "like" | "dislike" | "superlike") => {
    if (prefersReducedMotion()) {
      return {
        opacity: 0,
        pointerEvents: "none",
        transition: { duration: 0.1 },
      };
    }
    if (direction === "like") {
      return {
        opacity: 0,
        x: 580,
        y: -24,
        rotate: 16,
        pointerEvents: "none",
        transition: {
          duration: 0.22,
          ease: [0.18, 0.9, 0.2, 1],
        },
      };
    }
    if (direction === "dislike") {
      return {
        opacity: 0,
        x: -580,
        y: -24,
        rotate: -16,
        pointerEvents: "none",
        transition: {
          duration: 0.22,
          ease: [0.18, 0.9, 0.2, 1],
        },
      };
    }
    if (direction === "superlike") {
      return {
        opacity: 0,
        y: -720,
        scale: 1.08,
        rotate: 0,
        pointerEvents: "none",
        transition: {
          duration: 0.26,
          ease: [0.16, 1, 0.3, 1],
        },
      };
    }
    return {
      opacity: 0,
      scale: 0.95,
      pointerEvents: "none",
      transition: { duration: 0.2 },
    };
  },
};

interface DeckCardPayload {
  movie_id: number;
  title?: string;
  overview?: string;
  poster_path?: string | null;
  release_date?: string | null;
  rating?: number | null;
  vote_count?: number | null;
  genres?: string[];
  runtime?: number | null;
  card_index: number;
  slot_type?: string;
  [key: string]: unknown;
}

function normalizeDeckCard(card: DeckCardPayload): Movie {
  const posterUrl = card.poster_path
    ? (card.poster_path.startsWith("http")
        ? card.poster_path
        : `https://image.tmdb.org/t/p/w780${card.poster_path}`)
    : "";
  const releaseYear = card.release_date
    ? parseInt(String(card.release_date).slice(0, 4), 10)
    : undefined;

  return {
    id: card.movie_id,
    title: card.title || "Film Selection",
    overview: card.overview || "",
    poster_url: posterUrl,
    rating: typeof card.rating === "number" ? card.rating : undefined,
    vote_count: typeof card.vote_count === "number" ? card.vote_count : undefined,
    release_year: releaseYear,
    genres: Array.isArray(card.genres) ? card.genres.filter((g): g is string => typeof g === "string" && g.length > 0) : undefined,
    runtime: typeof card.runtime === "number" ? card.runtime : null,
    metadataStatus: "success",
  };
}

const preloadedPosters = new Set<string>();
function preloadPoster(url?: string) {
  if (!url || typeof window === "undefined" || preloadedPosters.has(url)) return;
  try {
    preloadedPosters.add(url);
    const img = new Image();
    img.src = url;
  } catch {
    // Non-blocking no-op in headless/restricted test environments
  }
}

interface MovieSwipeCardProps {
  movie: Movie;
  onSwipe: (reaction: "like" | "dislike") => void;
  onInfoClick: () => void;
  posterLoaded: boolean;
  onPosterLoad: () => void;
  custom?: "like" | "dislike" | "superlike";
  disabled?: boolean;
  dragX?: MotionValue<number>;
  activeReaction?: "like" | "dislike" | "superlike" | null;
  renderMode?: "full" | "reduced" | "minimal";
}

export const MovieSwipeCard = forwardRef<HTMLDivElement, MovieSwipeCardProps>(
  function MovieSwipeCard(
    { movie, onSwipe, onInfoClick, posterLoaded, onPosterLoad, custom, disabled, dragX: externalDragX, activeReaction, renderMode },
    ref
  ) {
    // Fluid responsive motion values: continuous 1:1 finger tracking with proportional subtle rotation
    const internalDragX = useMotionValue(0);
    const dragX = externalDragX || internalDragX;
    // Ergonomic Pivot Anchor: rotation pivot sits below thumb/wrist joint (50% 115%)
    const cardRotate = useTransform(dragX, [-280, 0, 280], [-12, 0, 12]);
    // Ergonomic Thumb Dip: subtle downward arc following natural thumb sweep
    const cardY = useTransform(dragX, [-260, 0, 260], [8, 0, 8]);
    const considerOpacity = useTransform(dragX, [30, 90], [0, 1]);
    const considerScale = useTransform(dragX, [30, 95], [0.8, 1.05]);
    const passOpacity = useTransform(dragX, [-30, -90], [0, 1]);
    const passScale = useTransform(dragX, [-30, -95], [0.8, 1.05]);
    const cardScale = useTransform(dragX, [-280, 0, 280], [1.02, 1, 1.02]);
    const considerGlowOpacity = useTransform(dragX, [20, 140], [0, 0.7]);
    const passGlowOpacity = useTransform(dragX, [-20, -140], [0, 0.7]);
    const hasSwipedRef = useRef(false);
    const hasHapticFiredRef = useRef(false);

    // Phase 1 & 2 Micro-Haptics & Commit Tick: Subtle 8ms tactile click when crossing 100px commit threshold
    useEffect(() => {
      if (typeof dragX?.on !== "function") return;
      const unsubscribe = dragX.on("change", (latest) => {
        const absVal = Math.abs(latest);
        if (absVal >= 100 && !hasHapticFiredRef.current) {
          hasHapticFiredRef.current = true;
          sound.playCommitTick();
          if (typeof navigator !== "undefined" && "vibrate" in navigator) {
            try {
              navigator.vibrate(8);
            } catch {
              // Ignore vibration exceptions in restricted contexts
            }
          }
        } else if (absVal < 80 && hasHapticFiredRef.current) {
          hasHapticFiredRef.current = false;
        }
      });
      return () => {
        if (typeof unsubscribe === "function") unsubscribe();
      };
    }, [dragX]);

    const handleDragEnd = (
      _: unknown,
      info: { offset: { x: number; y: number }; velocity: { x: number; y: number } }
    ) => {
      if (disabled || hasSwipedRef.current) return;

      const offsetX = info.offset.x;
      const velocityX = info.velocity.x;

      // Responsive commit threshold (displacement or swipe flick velocity)
      if (offsetX > 100 || velocityX > 400) {
        hasSwipedRef.current = true;
        if (externalDragX) {
          animate(externalDragX, 0, {
            type: "spring",
            stiffness: 350,
            damping: 28,
          });
        }
        onSwipe("like");
      } else if (offsetX < -100 || velocityX < -400) {
        hasSwipedRef.current = true;
        if (externalDragX) {
          animate(externalDragX, 0, {
            type: "spring",
            stiffness: 350,
            damping: 28,
          });
        }
        onSwipe("dislike");
      } else {
        hasHapticFiredRef.current = false;
        // Smooth responsive spring return to center on uncommitted gesture
        animate(dragX, 0, {
          type: "spring",
          stiffness: 420,
          damping: 30,
          mass: 0.75,
        });
      }
    };

    return (
      <motion.div
        ref={ref}
        data-tour="session-card"
        custom={custom}
        style={{
          x: dragX,
          y: cardY,
          rotate: cardRotate,
          scale: cardScale,
          transformOrigin: "50% 115%",
        }}
        drag={disabled ? undefined : "x"}
        onDragEnd={handleDragEnd}
        variants={cardVariants}
        initial="enter"
        animate="center"
        exit="exit"
        className={`relative h-full max-h-[580px] aspect-[2/3] w-auto max-w-[calc(100vw-1.5rem)] sm:max-w-sm rounded-2xl overflow-hidden border border-border shadow-lg bg-surface z-10 touch-pan-y will-change-transform select-none ${
          disabled ? "pointer-events-none opacity-90 cursor-not-allowed" : "cursor-grab active:cursor-grabbing"
        }`}
      >
        {/* Atmospheric Consider Glow (emerald border + right radial glow) */}
        <motion.div
          style={{ opacity: considerGlowOpacity }}
          className="absolute inset-0 rounded-2xl pointer-events-none z-15 border-2 border-emerald-500/70 shadow-[inset_0_0_35px_rgba(16,185,129,0.22)] bg-gradient-to-l from-emerald-500/15 via-transparent to-transparent"
        />

        {/* Atmospheric Pass Glow (rose border + left radial glow) */}
        <motion.div
          style={{ opacity: passGlowOpacity }}
          className="absolute inset-0 rounded-2xl pointer-events-none z-15 border-2 border-rose-500/70 shadow-[inset_0_0_35px_rgba(244,63,94,0.22)] bg-gradient-to-r from-rose-500/15 via-transparent to-transparent"
        />

        {/* 35mm Celluloid Sprocket Borders (pointer-events-none inside draggable card bounds) */}
        {renderMode !== "minimal" && (
          <>
            <div
              aria-hidden="true"
              data-testid="sprocket-border-left"
              className="absolute inset-y-0 left-0 w-3 pointer-events-none z-25 flex flex-col justify-around items-center py-4 opacity-40 select-none"
            >
              {[...Array(6)].map((_, i) => (
                <div
                  key={`sprocket-l-${i}`}
                  className="w-1.5 h-2.5 rounded-[1px] border border-white/30 bg-black/60 shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]"
                />
              ))}
              <span className="text-[11px] text-white/50 font-mono tracking-wider [writing-mode:vertical-lr] rotate-180 uppercase">
                35mm safety
              </span>
            </div>
            <div
              aria-hidden="true"
              data-testid="sprocket-border-right"
              className="absolute inset-y-0 right-0 w-3 pointer-events-none z-25 flex flex-col justify-around items-center py-4 opacity-40 select-none"
            >
              {[...Array(6)].map((_, i) => (
                <div
                  key={`sprocket-r-${i}`}
                  className="w-1.5 h-2.5 rounded-[1px] border border-white/30 bg-black/60 shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]"
                />
              ))}
              <span className="text-[11px] text-white/50 font-mono tracking-wider [writing-mode:vertical-lr] uppercase">
                celluloid
              </span>
            </div>
          </>
        )}

        {/* CONSIDER letterpress deboss stamp */}
        <motion.div
          style={{ opacity: activeReaction === "like" ? 1 : considerOpacity, scale: considerScale, rotate: -14 }}
          className="absolute top-3 left-3 sm:top-5 sm:left-5 z-30 pointer-events-none px-2 sm:px-3 py-0.5 sm:py-1 rounded-lg border-2 border-emerald-500 bg-emerald-950/85 text-emerald-300 font-editorial font-bold text-[11px] sm:text-xs md:text-sm uppercase tracking-wider shadow-lg backdrop-blur-xs select-none whitespace-nowrap"
        >
          {renderMode === "full" || renderMode === "reduced" ? "Considered for Screening" : "Consider"}
        </motion.div>

        {/* PASS letterpress deboss stamp */}
        <motion.div
          style={{ opacity: activeReaction === "dislike" ? 1 : passOpacity, scale: passScale, rotate: 14 }}
          className="absolute top-3 right-3 sm:top-5 sm:right-5 z-30 pointer-events-none px-2 sm:px-3 py-0.5 sm:py-1 rounded-lg border-2 border-rose-500 bg-rose-950/85 text-rose-300 font-editorial font-bold text-[11px] sm:text-xs md:text-sm uppercase tracking-wider shadow-lg backdrop-blur-xs select-none whitespace-nowrap"
        >
          {renderMode === "full" || renderMode === "reduced" ? "Passed to Vault" : "Pass"}
        </motion.div>

        {/* SUPER-LIKE letterpress deboss stamp */}
        <motion.div
          style={{
            opacity: activeReaction === "superlike" ? 1 : 0,
            scale: activeReaction === "superlike" ? 1.05 : 0.8,
            rotate: 0,
          }}
          className="absolute top-3 sm:top-5 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-2.5 sm:px-4 py-0.5 sm:py-1 rounded-lg border-2 border-amber-500 bg-amber-950/90 text-amber-300 font-editorial font-bold text-[11px] sm:text-xs md:text-sm uppercase tracking-wider shadow-md backdrop-blur-xs transition-all duration-150 whitespace-nowrap select-none"
        >
          ★ Super-Like · Priority Selection ★
        </motion.div>

        {/* Shimmer skeleton (underneath poster) */}
        {movie.poster_url && !posterLoaded && (
          <div className="absolute inset-0 bg-surface-secondary z-0 flex items-center justify-center">
            <span className="material-symbols-outlined text-foreground-secondary text-[36px] animate-pulse">movie</span>
          </div>
        )}

        {/* Poster image */}
        {movie.poster_url ? (
          <img
            src={movie.poster_url}
            alt={movie.title}
            loading="eager"
            onLoad={onPosterLoad}
            className="absolute inset-0 w-full h-full object-cover z-0"
          />
        ) : (
          <div className="absolute inset-0 bg-surface-secondary flex items-center justify-center p-6 text-center">
            <span className="material-symbols-outlined text-foreground-secondary text-[48px]">movie</span>
          </div>
        )}

        {/* Cinema Gradient overlay: natural fade focused only on bottom text area */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/40 to-transparent from-0% via-30% to-65% pointer-events-none z-10" />

        {/* Drag cues */}
        <div className="absolute inset-x-0 top-2.5 sm:top-3 flex justify-center pointer-events-none z-20">
          <span className="bg-black/60 backdrop-blur-md rounded-full px-3 py-1 text-xs uppercase tracking-widest text-white/90 font-medium">
            ← Pass · Consider →
          </span>
        </div>

        {/* Bottom metadata banner */}
        <div className="absolute bottom-0 left-0 right-0 px-4 pb-4 pt-6 sm:p-5 flex justify-between items-end gap-2 z-20">
          <div className="flex-1 min-w-0 pr-1 sm:pr-3">
            <h1 className="font-editorial text-xl sm:text-2xl font-bold text-white leading-tight drop-shadow-sm line-clamp-2 mb-1">
              {movie.title}
            </h1>
            <div className="flex items-center gap-1.5 sm:gap-2 text-xs text-white/85 font-medium">
              <span>{movie.release_year ?? new Date().getFullYear()}</span>
              {movie.rating != null && (
                <>
                  <span>·</span>
                  <span className="flex items-center gap-0.5 text-primary">
                    <span className="material-symbols-outlined text-[13px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                    <span className="text-white font-semibold">{movie.rating.toFixed(1)}</span>
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Info button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onInfoClick();
            }}
            className="size-11 sm:size-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-all active:scale-90 shrink-0 touch-manipulation"
            aria-label="View film details"
          >
            <span className="material-symbols-outlined text-[20px]">info</span>
          </button>
        </div>
      </motion.div>
    );
  }
);

/* ============================
   COMPONENT
============================ */

function SessionPageInner() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const shouldReduceMotion = usePrefersReducedMotion();
  const [savedBurstId, setSavedBurstId] = useState<number | null>(null);
  const savedBurstTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (savedBurstTimerRef.current !== null) {
        clearTimeout(savedBurstTimerRef.current);
      }
    };
  }, []);

  /* ----------------------------
     STATE
  ---------------------------- */

  const [session, setSession] = useState<Session | null>(null);
  const sessionRef = useRef<Session | null>(null);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const [movies, setMovies] = useState<Movie[]>([]);
  const moviesRef = useRef<Movie[]>([]);
  useEffect(() => {
    moviesRef.current = movies;
  }, [movies]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [moviesLoaded, setMoviesLoaded] = useState(false);
  const [summaryLoaded, setSummaryLoaded] = useState(false);

  // Phase 3 Collaborative Manifest Deck State
  const [isManifestDeck, setIsManifestDeck] = useState(false);
  const [currentDeckCard, setCurrentDeckCard] = useState<DeckCardPayload | null>(null);
  const currentDeckCardRef = useRef<DeckCardPayload | null>(null);
  const [, setNextDeckCard] = useState<DeckCardPayload | null>(null);
  const nextDeckCardRef = useRef<DeckCardPayload | null>(null);
  const [deckCardIndex, setDeckCardIndex] = useState(0);
  const [totalDeckCards, setTotalDeckCards] = useState(40);
  const [waitingForPartner, setWaitingForPartner] = useState(false);
  const waitingForPartnerRef = useRef(false);
  useEffect(() => {
    waitingForPartnerRef.current = waitingForPartner;
  }, [waitingForPartner]);

  const [isDeckCompleted, setIsDeckCompleted] = useState(false);
  const [deckError, setDeckError] = useState<string | null>(null);
  const [isCandidateExhausted, setIsCandidateExhausted] = useState(false);
  const [lastSwipedCard, setLastSwipedCard] = useState<{
    card_index: number;
    movie_id: number;
    movie: Movie;
  } | null>(null);

  const [showMatch, setShowMatch] = useState(false);
  const [matchedMovie, setMatchedMovie] = useState<Movie | null>(null);

  const [matches, setMatches] = useState<Match[]>([]);
  const [loadingMatches, setLoadingMatches] = useState(false);

  const [error, setError] = useState("");
  const [swipeToast, setSwipeToast] = useState("");

  const [sessionLocked, setSessionLocked] = useState(false);
  const [partnerDisconnected, setPartnerDisconnected] = useState(false);
  const [swipeDirection, setSwipeDirection] = useState<"like" | "dislike" | "superlike">("like");
  const [partnerStatus, setPartnerStatus] = useState<"online" | "offline" | "swiping">("online");
  const [swipeCount, setSwipeCount] = useState(0);
  const recommendationsFetchedRef = useRef(false);
  const swipedMovieIdsRef = useRef(new Set<number>());
  const [checkingMore, setCheckingMore] = useState(false);
  const preferencesRedirectedRef = useRef(false);
  const isMountedRef = useRef(true);
  const isEndingRef = useRef(false);
  const isSwipePendingRef = useRef(false);
  const [isSwiping, setIsSwiping] = useState(false);
  const isSessionTerminatedRef = useRef(false);
  const [endSessionLoading, setEndSessionLoading] = useState(false);
  const [matchQueue, setMatchQueue] = useState<Movie[]>([]);

  // Theatrical Elevation: Three-tier rendering mode state and strict session-scoped deduplication
  const [renderMode, setRenderMode] = useState<"full" | "reduced" | "minimal">("full");
  const processedMatchIdsRef = useRef<Set<number>>(new Set());
  const celebratedMatchIdsRef = useRef<Map<number, boolean>>(new Map());
  const recordSessionMatch = useCallback((movieId: number): boolean => {
    const existing = celebratedMatchIdsRef.current.get(movieId);
    if (existing !== undefined) return existing;
    const repeat = celebratedMatchIdsRef.current.size >= 1;
    celebratedMatchIdsRef.current.set(movieId, repeat);
    return repeat;
  }, []);
  const isMonitoringActiveRef = useRef<boolean>(false);
  const frameMonitorStateRef = useRef<{ samples: number[]; lastTime: number | null }>({
    samples: [],
    lastTime: null,
  });

  // Explicit session identity reset keyed to route id
  useEffect(() => {
    if (!id) return;
    setRenderMode("full");
    processedMatchIdsRef.current.clear();
    celebratedMatchIdsRef.current.clear();
    frameMonitorStateRef.current = { samples: [], lastTime: null };
  }, [id]);

  // Race-safe rAF frame monitor
  useEffect(() => {
    if (!id || sessionLocked || session?.ended || isSessionTerminatedRef.current || !moviesLoaded) {
      isMonitoringActiveRef.current = false;
      return;
    }

    if (showMatch || isSwiping) {
      // Pause sampling during active drag or open match modal
      isMonitoringActiveRef.current = false;
      frameMonitorStateRef.current.lastTime = null;
      frameMonitorStateRef.current.samples = [];
      return;
    }

    isMonitoringActiveRef.current = true;
    let rafId: number | null = null;

    const checkFrame = (now: DOMHighResTimeStamp) => {
      if (!isMonitoringActiveRef.current) return;

      const state = frameMonitorStateRef.current;
      if (state.lastTime !== null) {
        const delta = now - state.lastTime;
        state.samples.push(delta);
        if (state.samples.length > 60) {
          state.samples.shift();
        }

        if (state.samples.length >= 30) {
          const slowFrames = state.samples.filter((d) => d > 33.3).length;
          if (slowFrames / state.samples.length >= 0.2) {
            // Trigger deferred one-way downgrade
            setRenderMode((prev) => {
              if (prev === "full") return "reduced";
              if (prev === "reduced") return "minimal";
              return prev;
            });
            state.samples = [];
          }
        }
      }
      state.lastTime = now;

      if (isMonitoringActiveRef.current) {
        rafId = requestAnimationFrame(checkFrame);
      }
    };

    rafId = requestAnimationFrame(checkFrame);

    return () => {
      isMonitoringActiveRef.current = false;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
    };
  }, [id, sessionLocked, session?.ended, moviesLoaded, showMatch, isSwiping]);

  // Listen to document visibility changes to pause/resume frame sampling safely
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        isMonitoringActiveRef.current = false;
        frameMonitorStateRef.current.lastTime = null;
        frameMonitorStateRef.current.samples = [];
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);
  const [partnerJoinedToast, setPartnerJoinedToast] = useState(false);
  const [partnerJoinedToastMsg, setPartnerJoinedToastMsg] = useState("");
  const [partnerDisplayName, setPartnerDisplayName] = useState<string>("");
  const [selectedMatchDetail, setSelectedMatchDetail] = useState<Match | null>(null);
  const [selectedMatchLayoutId, setSelectedMatchLayoutId] = useState<string | null>(null);
  const [matchConvertDismissed, setMatchConvertDismissed] = useState<boolean>(() => {
    try {
      return typeof window !== "undefined" && window.sessionStorage.getItem("flick_match_convert_dismissed") === "true";
    } catch {
      return false;
    }
  });

  const isGuestAccount = (() => {
    try {
      return isGuest();
    } catch {
      return false;
    }
  })();

  const dismissMatchConvertCard = () => {
    setMatchConvertDismissed(true);
    try {
      window.sessionStorage.setItem("flick_match_convert_dismissed", "true");
    } catch {
      /* ignore */
    }
  };

  // Phase 1 Deck Depth Physics: Shared real-time drag motion value driving stack depth
  const activeCardDragX = useMotionValue(0);
  const nextCardScale = useTransform(activeCardDragX, [-180, 0, 180], [1, 0.94, 1]);
  const nextCardY = useTransform(activeCardDragX, [-180, 0, 180], [0, 8, 0]);
  const nextCardOpacity = useTransform(activeCardDragX, [-180, 0, 180], [0.95, 0.55, 0.95]);
  const nextCardDimmer = useTransform(activeCardDragX, [-180, 0, 180], [0, 0.45, 0]);

  // Phase 3 Synchronized Micro-Vignette & Button Haptics
  const [buttonVignette, setButtonVignette] = useState<"like" | "dislike" | "superlike" | null>(null);
  const vignetteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerVignetteFlash = useCallback((reaction: "like" | "dislike" | "superlike") => {
    if (vignetteTimerRef.current) {
      clearTimeout(vignetteTimerRef.current);
    }
    setButtonVignette(reaction);
    vignetteTimerRef.current = setTimeout(() => {
      if (isMountedRef.current) {
        setButtonVignette(null);
      }
    }, 420);
  }, []);

  const triggerButtonHaptic = useCallback((durationMs = 12) => {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      try {
        navigator.vibrate(durationMs);
      } catch {
        // Safe no-op in restricted environments
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      if (vignetteTimerRef.current) clearTimeout(vignetteTimerRef.current);
    };
  }, []);

  useEffect(() => {
    activeCardDragX.set(0);
  }, [currentIndex, deckCardIndex, activeCardDragX]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Preload upcoming movie posters for buttery smooth card transitions
  useEffect(() => {
    if (!movies || movies.length === 0) return;
    for (let i = 1; i <= 3; i++) {
      const next = movies[currentIndex + i];
      if (next?.poster_url) {
        const img = new Image();
        img.src = next.poster_url;
      }
    }
  }, [currentIndex, movies]);

  const userDisplayName = localStorage.getItem("display_name") || localStorage.getItem("username") || "";
  const effectivePartnerName = partnerDisplayName || (
    session?.host_display_name && session.host_display_name !== userDisplayName
      ? session.host_display_name
      : session?.guest_display_name && session.guest_display_name !== userDisplayName
      ? session.guest_display_name
      : ""
  );

  /* ── Info bottom sheet ── */
  const [showInfoSheet, setShowInfoSheet] = useState(false);
  const infoSheetRef = useRef<HTMLDivElement>(null);
  const infoSwipe = useSheetSwipeDismiss(() => setShowInfoSheet(false), shouldReduceMotion);
  useAccessibleDialog(showInfoSheet, () => setShowInfoSheet(false), infoSheetRef);

  /* ── Streaming bottom sheet ── */
  const [showStreamingSheet, setShowStreamingSheet] = useState(false);
  const streamingSheetRef = useRef<HTMLDivElement>(null);
  const streamingSwipe = useSheetSwipeDismiss(() => setShowStreamingSheet(false), shouldReduceMotion);
  useAccessibleDialog(showStreamingSheet, () => setShowStreamingSheet(false), streamingSheetRef);
  const [streamingProviders, setStreamingProviders] = useState<{name:string;logo_url:string;url:string;type:string}[]>([]);
  const [streamingLoading, setStreamingLoading] = useState(false);
  const [streamingMovieId, setStreamingMovieId] = useState<number|null>(null);
  const [streamingMovieTitle, setStreamingMovieTitle] = useState<string>("");

  /* ── Watchlist ── */
  const [watchlistedIds, setWatchlistedIds] = useState<Set<number>>(new Set());
  const watchlistAction = useKeyedActionStatus<number>({ errorDurationMs: 0 });
  const pendingWatchlistIdsRef = useRef<Set<number>>(new Set());

  /* ── Re-questionnaire ── */
  const [showReQuestionnaire, setShowReQuestionnaire] = useState(false);

  /* ── Poster loaded tracking ── */
  const [posterLoaded, setPosterLoaded] = useState<Record<number, boolean>>({});

  /* ── Undo ── */
  const [lastSwiped, setLastSwiped] = useState<{movieId:number;index:number}|null>(null);
  const [undoLoading, setUndoLoading] = useState(false);
  const [checkingPartner, setCheckingPartner] = useState(false);

  // Waiting screen state
  const codeCopy = useActionStatus();
  const linkCopy = useActionStatus();
  const [waitingShareExpanded, setWaitingShareExpanded] = useState(false);

  /* ── Slice D: partner waiting overlay (non-blocking) ── */
  const [partnerLeftSession, setPartnerLeftSession] = useState(false);

  /* ── Slice E: role-aware end/leave controls ── */
  const [showEndConfirm, setShowEndConfirm] = useState(false);
  const [endSessionError, setEndSessionError] = useState("");
  const [leaveSessionLoading, setLeaveSessionLoading] = useState(false);
  const [hasLeftSession, setHasLeftSession] = useState(false);

  /* ── Super-like ── */
  const [superLikeLoading, setSuperLikeLoading] = useState(false);
  const [showSuperLikeBurst, setShowSuperLikeBurst] = useState(false);

  /* ── Summary search ── */
  const [matchSearch, setMatchSearch] = useState("");

  /* ── Session Spotlight Tutorial ── */
  const [showSessionTour, setShowSessionTour] = useState(false);
  const sessionTourStepRef = useRef<{ index: number; id: string }>({ index: 0, id: "like" });

  const sessionUserId =
    session?.user_role === "guest" ? session?.guest_id : session?.host_id;
  const tourIdentity: TourIdentityInput = useMemo(
    () => ({ userId: sessionUserId }),
    [sessionUserId]
  );

  const activeCardMovie = movies[currentIndex];
  const isSessionTourLocked = showSessionTour;

  useEffect(() => {
    if (showSessionTour && (session?.ended || sessionLocked || showMatch)) {
      setShowSessionTour(false);
    }
  }, [showSessionTour, session?.ended, sessionLocked, showMatch]);

  const handleSessionTourComplete = useCallback(() => {
    markTourFinished("session", "completed", tourIdentity);
    trackEvent("tutorial_completed", { tour: "session", session_id: Number(id) || undefined });
    setShowSessionTour(false);
  }, [tourIdentity, id]);

  const handleSessionTourSkip = useCallback(() => {
    markTourFinished("session", "skipped", tourIdentity);
    trackEvent("tutorial_skipped", {
      tour: "session",
      session_id: Number(id) || undefined,
      step_id: sessionTourStepRef.current.id,
      step_index: sessionTourStepRef.current.index,
    });
    setShowSessionTour(false);
  }, [tourIdentity, id]);

  /* ── Component-scoped swipe eligibility gate ── */
  const canSwipe = Boolean(
    (!error || error === "Swipe action could not be recorded.") &&
    session &&
    !session.ended &&
    !sessionLocked &&
    !isSessionTerminatedRef.current &&
    session.host_joined &&
    session.guest_joined &&
    moviesLoaded &&
    !superLikeLoading &&
    !isSwiping &&
    !isSwipePendingRef.current &&
    !waitingForPartner &&
    !showMatch &&
    !showReQuestionnaire &&
    !selectedMatchDetail &&
    !showStreamingSheet &&
    !showInfoSheet &&
    !isSessionTourLocked &&
    (isManifestDeck ? Boolean(currentDeckCard) && !isDeckCompleted && !isCandidateExhausted : currentIndex < movies.length)
  );

  /* ============================
     LOAD MATCH HISTORY
  ============================ */

  const loadMatchHistory = useCallback(async () => {
    try {
      setLoadingMatches(true);
      const data = await apiRequest(`/api/matches/?session_id=${id}`);
      if (Array.isArray(data.matches)) {
        setMatches(data.matches);
      } else {
        setMatches([]);
      }
      const matchCount = Array.isArray(data.matches) ? data.matches.length : (typeof data.matched_count === "number" ? data.matched_count : 0);
      const incomingReviewed = typeof data.reviewed_count === "number" ? Math.max(data.reviewed_count, matchCount) : matchCount;
      if (incomingReviewed > 0) {
        setSwipeCount((prev) => Math.max(prev, incomingReviewed));
      }
      if (typeof data.matched_count === "number" || typeof data.affinity_percent === "number" || typeof data.reviewed_count === "number") {
        setSession((prev) => {
          if (!prev) return prev;
          const finalMatched = typeof data.matched_count === "number" ? data.matched_count : (prev.matched_count ?? matchCount);
          const candidateReviewed = typeof data.reviewed_count === "number" ? data.reviewed_count : (prev.reviewed_count ?? incomingReviewed);
          const finalReviewed = Math.max(candidateReviewed, finalMatched);
          const finalAffinity = (typeof data.affinity_percent === "number" && (typeof data.reviewed_count !== "number" || data.reviewed_count >= finalMatched))
            ? data.affinity_percent
            : (finalReviewed > 0 ? Math.min(100, Math.max(0, Math.round((finalMatched / finalReviewed) * 100))) : 0);
          return {
            ...prev,
            reviewed_count: finalReviewed,
            matched_count: finalMatched,
            affinity_percent: finalAffinity,
          };
        });
      }
    } catch {
      setMatches([]);
    } finally {
      setLoadingMatches(false);
    }
  }, [id]);

  /* ── Load watchlist IDs ── */
  const loadWatchlist = useCallback(async () => {
    try {
      const data = await apiRequest("/api/watchlist/");
      const ids = new Set<number>((data.watchlist || []).map((item: {movie_id: number}) => item.movie_id));
      setWatchlistedIds(ids);
    } catch { /* ignored */ }
  }, []);

  const toggleWatchlist = async (movieId: number, sessionId?: number) => {
    if (pendingWatchlistIdsRef.current.has(movieId)) return;
    pendingWatchlistIdsRef.current.add(movieId);
    watchlistAction.setPending(movieId);
    try {
      if (watchlistedIds.has(movieId)) {
        await apiRequest(`/api/watchlist/${movieId}/`, { method: "DELETE" });
        setWatchlistedIds(prev => { const s = new Set(prev); s.delete(movieId); return s; });
        watchlistAction.setConfirmed(movieId);
        trackEvent("watchlist_removed", { movie_id: movieId, session_id: sessionId, source: "session" });
      } else {
        await apiRequest("/api/watchlist/", {
          method: "POST",
          body: JSON.stringify({ movie_id: movieId, session_id: sessionId }),
        });
        setWatchlistedIds(prev => new Set([...prev, movieId]));
        if (savedBurstTimerRef.current !== null) {
          clearTimeout(savedBurstTimerRef.current);
        }
        setSavedBurstId(movieId);
        savedBurstTimerRef.current = setTimeout(() => {
          setSavedBurstId(null);
          savedBurstTimerRef.current = null;
        }, 1200);
        watchlistAction.setConfirmed(movieId);
        trackEvent("watchlist_added", { movie_id: movieId, session_id: sessionId, source: "session" });
      }
    } catch {
      watchlistAction.setError(movieId, "Couldn't update watchlist. Please try again.");
    } finally {
      pendingWatchlistIdsRef.current.delete(movieId);
    }
  };

  /* ============================
     METADATA RETRIEVAL & RECOVERY
  ============================ */

  const fetchMetadata = useCallback(async (movieId: number, fallbackTitle: string) => {
    try {
      const movieData = await apiRequest(`/api/movies/${movieId}/`);
      if (!isMountedRef.current) return;
      setMatchQueue((prev) =>
        prev.map((m) =>
          m.id === movieId
            ? {
                id: movieData.id,
                title: movieData.title || m.title || fallbackTitle,
                overview: movieData.overview || "",
                poster_url: movieData.poster_url || "",
                rating: movieData.rating ?? undefined,
                vote_count: movieData.vote_count ?? undefined,
                release_year: movieData.release_year ?? undefined,
                trailer_url: movieData.trailer_url ?? undefined,
                metadataStatus: "success",
              }
            : m
        )
      );
      setMatchedMovie((current) => {
        if (current && current.id === movieId) {
          return {
            ...current,
            title: movieData.title || current.title || fallbackTitle,
            overview: movieData.overview || current.overview,
            poster_url: movieData.poster_url || current.poster_url,
            rating: movieData.rating ?? current.rating,
            vote_count: movieData.vote_count ?? current.vote_count,
            release_year: movieData.release_year ?? current.release_year,
            trailer_url: movieData.trailer_url ?? current.trailer_url,
            metadataStatus: "success",
          };
        }
        return current;
      });
    } catch {
      if (!isMountedRef.current) return;
      setMatchQueue((prev) =>
        prev.map((m) =>
          m.id === movieId
            ? {
                ...m,
                metadataStatus: "failed",
              }
            : m
        )
      );
      setMatchedMovie((current) => {
        if (current && current.id === movieId) {
          return { ...current, metadataStatus: "failed" };
        }
        return current;
      });
    }
  }, []);

  /* ============================
     PHASE 3: DECK RETRIEVAL (SAFE FALLBACK)
  ============================ */

  const fetchDeckCard = useCallback(async (sessionId: string | number) => {
    try {
      const data = await apiRequest(`/api/sessions/${sessionId}/deck/card/`);
      if (data && data.is_legacy) {
        return { status: "legacy" as const };
      }
      if (data && data.transient_error) {
        setIsManifestDeck(true);
        setIsCandidateExhausted(false);
        const errStr = data.error || "Temporary movie service connection error. Tap retry to reconnect.";
        setDeckError(errStr);
        trackEvent("deck_load_failed", { session_id: Number(sessionId), reason: "transient_error" });
        return { status: "retryable_error" as const, error: errStr };
      }
      if (data && data.replenishing) {
        setIsManifestDeck(true);
        setIsCandidateExhausted(false);
        setDeckError(null);
        setTimeout(() => {
          if (isMountedRef.current && sessionId) {
            fetchDeckCard(sessionId);
          }
        }, 1500);
        return { status: "replenishing" as const };
      }
      if (data && (data.exhausted || data.proposal_required)) {
        setIsManifestDeck(true);
        setIsCandidateExhausted(true);
        const errStr = data.error || "Eligible candidate pool exhausted (< 16).";
        setDeckError(errStr);
        trackEvent("deck_exhausted", { session_id: Number(sessionId) });
        return { status: "exhausted" as const, error: errStr };
      }
      if (data && data.success) {
        setIsManifestDeck(true);
        setDeckError(null);
        setIsCandidateExhausted(false);
        setDeckCardIndex(data.card_index ?? 0);
        setTotalDeckCards(data.total_cards || 40);
        setWaitingForPartner(Boolean(data.waiting_for_partner));
        setIsDeckCompleted(Boolean(data.is_completed));

        if (data.card) {
          const normalized = normalizeDeckCard(data.card);
          const normalizedNext = data.next_card ? normalizeDeckCard(data.next_card) : null;
          setCurrentDeckCard(data.card);
          currentDeckCardRef.current = data.card;
          setNextDeckCard(data.next_card || null);
          nextDeckCardRef.current = data.next_card || null;
          const movieList = [normalized, normalizedNext].filter(Boolean) as Movie[];
          setMovies(movieList);
          moviesRef.current = movieList;
          setCurrentIndex(0);
          setMoviesLoaded(true);
          if (normalizedNext?.poster_url) {
            preloadPoster(normalizedNext.poster_url);
          }
        } else if (data.is_completed) {
          setCurrentDeckCard(null);
          currentDeckCardRef.current = null;
          setNextDeckCard(null);
          nextDeckCardRef.current = null;
          setMovies([]);
          moviesRef.current = [];
          setMoviesLoaded(true);
        } else if (data.waiting_for_partner) {
          // No new card yet — partner hasn't caught up. Keep existing card visible
          // and set moviesLoaded so the compact waiting banner renders in the swiping UI.
          setMoviesLoaded(true);
        }
        return { status: "success" as const };
      }
      const errStr = data?.error || "Deck delivery returned unsuccessful";
      setDeckError(errStr);
      return { status: "retryable_error" as const, error: errStr };
    } catch (err: unknown) {
      console.warn("[fetchDeckCard] Collaborative deck retrieval error:", err);
      if (typeof err === "object" && err !== null) {
        const errorObj = err as {
          status?: number;
          data?: { is_legacy?: boolean; exhausted?: boolean; proposal_required?: boolean; error?: string };
          message?: string;
        };
        if (errorObj.data?.is_legacy) {
          return { status: "legacy" as const };
        }
        if (errorObj.data?.exhausted || errorObj.data?.proposal_required) {
          setIsManifestDeck(true);
          setIsCandidateExhausted(true);
          const errStr = errorObj.data?.error || "Eligible candidate pool exhausted (< 16).";
          setDeckError(errStr);
          trackEvent("deck_exhausted", { session_id: Number(sessionId) });
          return { status: "exhausted" as const, error: errStr };
        }
        if (errorObj.status === 401 || errorObj.status === 403) {
          const errStr = errorObj.data?.error || errorObj.message || "Authentication error";
          setDeckError(errStr);
          trackEvent("deck_load_failed", { session_id: Number(sessionId), status: errorObj.status, reason: "auth_error" });
          return { status: "auth_error" as const, error: errStr, statusCode: errorObj.status };
        }
        const errStr = errorObj.data?.error || errorObj.message || "Couldn't load room movies. Tap retry to reconnect.";
        setDeckError(errStr);
        trackEvent("deck_load_failed", { session_id: Number(sessionId), status: errorObj.status, reason: "request_error" });
        return { status: "retryable_error" as const, error: errStr, statusCode: errorObj.status };
      }
      const genericError = "Couldn't load room movies. Tap retry to reconnect.";
      setDeckError(genericError);
      trackEvent("deck_load_failed", { session_id: Number(sessionId), reason: "network_error" });
      return { status: "retryable_error" as const, error: genericError };
    }
  }, []);

  /* ============================
     SESSION POLLING DEFINITION
  ============================ */

  const pollSession = useCallback(async () => {
    if (!id) return;
    try {
      const data = await apiRequest(`/api/sessions/${id}/`);
      const s: Session = data.session;
      if (s) {
        const sMatched = typeof s.matched_count === "number" ? s.matched_count : 0;
        const sReviewed = typeof s.reviewed_count === "number" ? Math.max(s.reviewed_count, sMatched) : sMatched;
        const sAffinity = (typeof s.affinity_percent === "number" && (typeof s.reviewed_count !== "number" || s.reviewed_count >= sMatched))
          ? s.affinity_percent
          : (sReviewed > 0 ? Math.min(100, Math.max(0, Math.round((sMatched / sReviewed) * 100))) : 0);

        const normalizedSession: Session = {
          ...s,
          reviewed_count: sReviewed,
          matched_count: sMatched,
          affinity_percent: sAffinity,
        };
        setSession((prev) => {
          if (isSessionTerminatedRef.current && prev?.ended && !normalizedSession.ended) {
            return {
              ...normalizedSession,
              ended: true,
              reviewed_count: Math.max(normalizedSession.reviewed_count ?? 0, prev.reviewed_count ?? 0),
              matched_count: Math.max(normalizedSession.matched_count ?? 0, prev.matched_count ?? 0),
              affinity_percent: prev.affinity_percent ?? normalizedSession.affinity_percent,
            };
          }
          return normalizedSession;
        });

        if (sReviewed > 0) {
          setSwipeCount((prev) => Math.max(prev, sReviewed));
        }

        if (s.ended) {
          const wasTerminated = isSessionTerminatedRef.current;
          isSessionTerminatedRef.current = true;
          setSessionLocked(true);
          if (sReviewed > 0) {
            setSwipeCount(sReviewed);
          }
          if (!summaryLoaded) {
            loadMatchHistory();
            loadWatchlist();
            setSummaryLoaded(true);
            trackEvent("session_summary_loaded", {
              ...(s.room_ref ? { room_ref: s.room_ref } : {}),
            });
            if (!wasTerminated) {
              trackRoomCompletedOnce({
                roomRef: s.room_ref || null,
                matchedCount: sMatched,
                reviewedCount: sReviewed,
                endedReason: "ws_ended",
              });
            }
          }
          return;
        }
      }

      if (
        s.host_joined &&
        s.guest_joined &&
        s.user_preferences_set === false &&
        !s.preferences_set
      ) {
        navigate(`/session/${id}/preferences`, { replace: true });
        return;
      }

      if (s.preferences_set) {
        preferencesRedirectedRef.current = false;
      }

      if (moviesLoaded) return;

      if (
        s.host_joined &&
        s.guest_joined &&
        s.preferences_set &&
        !recommendationsFetchedRef.current
      ) {
        recommendationsFetchedRef.current = true;

        if (s.is_legacy) {
          try {
            const recos = await apiRequest(`/api/recommendations/?session_id=${id}`);
            const recosList = Array.isArray(recos.movies) ? recos.movies : [];
            setMovies(recosList);
            moviesRef.current = recosList;
            setCurrentIndex(0);
            setMoviesLoaded(true);
            setIsManifestDeck(false);
            trackEvent("movies_loaded", { count: recosList.length });
          } catch (err: unknown) {
            console.error("Failed to load recommendations:", err);
            setError("Failed to load movies. Please refresh.");
            recommendationsFetchedRef.current = false;
          }
          return;
        }

        const deckRes = await fetchDeckCard(id);
        if (deckRes.status === "success") {
          trackEvent("manifest_deck_loaded", { session_id: s.id });
        } else if (deckRes.status === "legacy") {
          try {
            const recos = await apiRequest(`/api/recommendations/?session_id=${id}`);
            const recosList = Array.isArray(recos.movies) ? recos.movies : [];
            setMovies(recosList);
            moviesRef.current = recosList;
            setCurrentIndex(0);
            setMoviesLoaded(true);
            setIsManifestDeck(false);
            trackEvent("movies_loaded", { count: recosList.length });
          } catch (err: unknown) {
            console.error("Failed to load recommendations:", err);
            setError("Failed to load movies. Please refresh.");
            recommendationsFetchedRef.current = false;
          }
        } else if (deckRes.status === "exhausted") {
          setIsCandidateExhausted(true);
        } else {
          // Retryable error / transient network or 500 error
          // Do NOT load legacy recommendations. Reset ref so user or retry button can re-attempt.
          recommendationsFetchedRef.current = false;
        }
      }
    } catch {
      if (!sessionRef.current && !moviesLoaded) {
        setError("Failed to load session");
      } else {
        console.warn("[pollSession] Background poll failed transiently, active session preserved");
      }
    }
  }, [id, moviesLoaded, summaryLoaded, loadMatchHistory, loadWatchlist, navigate, fetchDeckCard]);

  const pollSessionRef = useRef(pollSession);
  useEffect(() => {
    pollSessionRef.current = pollSession;
  }, [pollSession]);

  const fetchDeckCardRef = useRef(fetchDeckCard);
  useEffect(() => {
    fetchDeckCardRef.current = fetchDeckCard;
  }, [fetchDeckCard]);

  /* ============================
     WEBSOCKET (REAL-TIME STATE SYNCHRONIZATION & LIFECYCLE)
  ============================ */

  useEffect(() => {
    if (!id) return;

    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let fallbackPollTimer: number | null = null;
    let retryCount = 0;
    let isDisposed = false;
    let hadConnectedOnce = false;
    const sessionKey = String(id);

    // Initial REST fetch on mount to ensure immediate state hydration
    pollSessionRef.current();

    function stopFallbackPolling() {
      if (fallbackPollTimer !== null) {
        clearInterval(fallbackPollTimer);
        fallbackPollTimer = null;
      }
    }

    function startFallbackPolling() {
      if (isDisposed || isSessionTerminatedRef.current || fallbackPollTimer !== null) return;
      fallbackPollTimer = window.setInterval(() => {
        if (!isDisposed && !isSessionTerminatedRef.current) {
          pollSessionRef.current();
        } else {
          stopFallbackPolling();
        }
      }, 6000);
    }

    function cleanupSocket(code = 1000) {
      if (reconnectTimer !== null) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (socket) {
        const existing = activeSessionSockets.get(sessionKey);
        if (existing === socket) {
          activeSessionSockets.delete(sessionKey);
        }
        try {
          if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
            socket.close(code, "Session unmounted or terminated");
          }
        } catch {
          // ignore
        }
        socket = null;
      }
    }

    function connect() {
      if (isDisposed || isSessionTerminatedRef.current) return;

      // Tab-level deduplication: reuse active socket or prevent concurrent instances for the same session
      const existing = activeSessionSockets.get(sessionKey);
      if (existing && (existing.readyState === WebSocket.OPEN || existing.readyState === WebSocket.CONNECTING)) {
        socket = existing;
        return;
      }

      const wsUrl = getWsUrl(id!);
      const token = localStorage.getItem("auth_token");
      try {
        socket = new WebSocket(wsUrl, token ? ["token", token] : []);
        activeSessionSockets.set(sessionKey, socket);
      } catch (err) {
        console.warn("[Flick WS] Socket instantiation error:", err);
        startFallbackPolling();
        return;
      }

      socket.onopen = () => {
        retryCount = 0;
        setPartnerDisconnected(false);
        stopFallbackPolling();

        if (hadConnectedOnce) {
          // Resynchronize state after reconnection
          pollSessionRef.current();
          if (id) {
            fetchDeckCardRef.current(id);
          }
        }
        hadConnectedOnce = true;
      };

      socket.onerror = (err) => {
        console.warn("[Flick WS] Socket encountered error:", err);
      };

      socket.onclose = (event) => {
        if (activeSessionSockets.get(sessionKey) === socket) {
          activeSessionSockets.delete(sessionKey);
        }
        if (isDisposed || isSessionTerminatedRef.current) return;

        // Terminal close codes: 1000 (normal), 4000 (session terminated), 4001 (unauthorized), 4003 (forbidden), 4004 (not found)
        if (event.code === 1000 || event.code === 4000 || event.code === 4001 || event.code === 4003 || event.code === 4004) {
          console.warn(`[Flick WS] Connection closed terminally (${event.code}): ${event.reason}`);
          if (event.code === 1000 || event.code === 4000) {
            isSessionTerminatedRef.current = true;
            setSessionLocked(true);
            setPartnerStatus("offline");
            setSession((prev) => (prev ? { ...prev, ended: true } : prev));
          }
          stopFallbackPolling();
          return;
        }

        // Temporary interruption or transport failure: maintain controlled 6-second fallback polling to keep active session synchronized
        startFallbackPolling();

        // Exhausted reconnect limit: stop further WebSocket reconnection attempts, but preserve fallback polling while session remains active
        if (retryCount >= 5) {
          console.warn(`[Flick WS] Max reconnect attempts reached (retries=${retryCount}); stopping WS reconnect while preserving fallback polling.`);
          return;
        }

        // Resilient reconnect with exponential backoff + full random jitter capped at 10s
        const backoffMs = Math.min(1000 * Math.pow(1.5, retryCount), 10000) + Math.random() * 500;
        retryCount++;
        reconnectTimer = window.setTimeout(connect, backoffMs);
      };

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);

          if (data.type === "partner_disconnected") {
            setPartnerDisconnected(true);
            trackEvent("partner_disconnected", { session_id: Number(id) });
          }

          if (data.type === "partner_swiping") {
            setPartnerStatus("swiping");
            if (waitingForPartnerRef.current && id) {
              fetchDeckCard(id);
            }
            setTimeout(() => {
              setPartnerStatus((prev) => (prev === "swiping" ? "online" : prev));
            }, 1500);
          }

          if (data.type === "presence") {
            if (data.user_id !== undefined) {
              setPartnerStatus(data.status);
            }
          }

          if (data.type === "partner_joined") {
            if (data.display_name) {
              setPartnerDisplayName(data.display_name);
            }
            const name = data.display_name || "Collaborator";
            setPartnerJoinedToastMsg(`${name} connected`);
            setPartnerJoinedToast(true);
            setTimeout(() => setPartnerJoinedToast(false), 3500);
            setSession((prev) => (prev ? { ...prev, guest_joined: true } : prev));
          }

          if (data.type === "match_event") {
            const incomingMovieId = Number(data.movie_id);
            if (
              processedMatchIdsRef.current.has(incomingMovieId) ||
              (matchedMovie && matchedMovie.id === incomingMovieId)
            ) {
              return;
            }

            const fallbackTitle = data.movie_title || "Discovered Film";
            const deckMovie = moviesRef.current.find((m) => m.id === incomingMovieId);
            const incomingPosterUrl = data.poster_url || deckMovie?.poster_url || "";
            const incomingRating = data.rating ?? deckMovie?.rating;
            const incomingYear = data.release_year ?? deckMovie?.release_year;
            const incomingSuperlikeAttr = data.superlike_attribution || "none";
            const incomingMatchType = data.match_type || (incomingSuperlikeAttr === "mutual" ? "mutual_superlike" : (incomingSuperlikeAttr === "host" || incomingSuperlikeAttr === "guest") ? "superlike" : incomingSuperlikeAttr === "unknown" ? "unknown" : "ordinary");
            let shouldFetch = false;

            setMatchQueue((prev) => {
              const existingMatch = prev.find((m) => m.id === incomingMovieId);
              if (existingMatch) {
                // If failed earlier, safely retry recovery!
                if (existingMatch.metadataStatus === "failed") {
                  shouldFetch = !incomingPosterUrl;
                  return prev.map((m) => m.id === incomingMovieId ? {
                    ...m,
                    poster_url: incomingPosterUrl || m.poster_url,
                    rating: incomingRating ?? m.rating,
                    release_year: incomingYear ?? m.release_year,
                    superlike_attribution: incomingSuperlikeAttr,
                    match_type: incomingMatchType,
                    metadataStatus: incomingPosterUrl ? "success" : "pending",
                  } : m);
                }
                return prev;
              }
              processedMatchIdsRef.current.add(incomingMovieId);

              // If poster_url is already available from websocket or in-memory deck, mark success immediately!
              if (incomingPosterUrl) {
                return [
                  ...prev,
                  {
                    id: incomingMovieId,
                    title: fallbackTitle,
                    overview: deckMovie?.overview || "",
                    poster_url: incomingPosterUrl,
                    rating: incomingRating,
                    release_year: incomingYear,
                    trailer_url: deckMovie?.trailer_url,
                    superlike_attribution: incomingSuperlikeAttr,
                    match_type: incomingMatchType,
                    metadataStatus: "success",
                  },
                ];
              }

              // Fresh placeholder inserted immediately to prevent concurrent duplicates
              shouldFetch = true;
              return [
                ...prev,
                {
                  id: incomingMovieId,
                  title: fallbackTitle,
                  overview: "",
                  poster_url: "",
                  superlike_attribution: incomingSuperlikeAttr,
                  match_type: incomingMatchType,
                  metadataStatus: "pending",
                },
              ];
            });

            if (shouldFetch) {
              fetchMetadata(incomingMovieId, fallbackTitle);
            }

            const repeatMatch = recordSessionMatch(incomingMovieId);

            if (!prefersReducedMotion() && !repeatMatch) {
              confetti({
                particleCount: 80,
                spread: 60,
                scalar: 0.8,
                colors: ["#42634A", "#86A58A", "#D9D3C6", "#20221E"],
              });
            }

            trackEvent("match_queued", {
              session_id: Number(id),
              movie_id: incomingMovieId,
              source: "websocket",
            });
          }

          if (data.type === "session_ended" || data.type === "session_state_changed") {
            if (data.type === "session_ended" || (data.session && (data.session.ended || data.session.status === "ended")) || data.status === "ended" || data.ended) {
              isSessionTerminatedRef.current = true;
              setSessionLocked(true);
              setPartnerStatus("offline");
              setSession((prev) => (prev ? { ...prev, ended: true } : prev));
              trackEvent("session_ended_ws", {
                ...(data.session?.room_ref ? { room_ref: data.session.room_ref } : {}),
              });
              if (typeof data.session?.matched_count === "number") {
                trackRoomCompletedOnce({
                  roomRef: data.session?.room_ref || null,
                  matchedCount: data.session.matched_count,
                  endedReason: "ws_ended",
                });
              }
              stopFallbackPolling();
              cleanupSocket(1000);
              loadMatchHistory();
              loadWatchlist();
              setSummaryLoaded(true);
              pollSessionRef.current();
              return;
            }
            if (data.type === "session_state_changed" && data.session) {
              setSession((prev) => {
                if (!prev) return data.session;
                const keepEnded = isSessionTerminatedRef.current && prev.ended;
                return { ...prev, ...data.session, ended: keepEnded ? true : (data.session.ended ?? prev.ended) };
              });
            }
          }

          if (data.type === "partner_left") {
            // Guest left voluntarily — session remains active for host
            setPartnerStatus("offline");
            setPartnerLeftSession(true);
            trackEvent("partner_left_session", { session_id: Number(id), role: data.role });
          }

          if (data.type === "preferences_updated") {
            setSession((prev) => {
              if (!prev) return prev;
              const isHost = prev.user_role === "host";
              const isGuest = prev.user_role === "guest";
              const myPrefsSet = isHost
                ? Boolean(data.host_preferences_set)
                : isGuest
                ? Boolean(data.guest_preferences_set)
                : prev.user_preferences_set;
              return {
                ...prev,
                preferences_set: Boolean(data.preferences_set),
                host_preferences_set: Boolean(data.host_preferences_set),
                guest_preferences_set: Boolean(data.guest_preferences_set),
                user_preferences_set: myPrefsSet,
              };
            });
            if (data.preferences_set) {
              recommendationsFetchedRef.current = false;
              setMoviesLoaded(false);
              setIsCandidateExhausted(false);
              setDeckError(null);
              setMovies([]);
              setCurrentIndex(0);
              if (id) {
                fetchDeckCardRef.current(id);
              }
            } else {
              recommendationsFetchedRef.current = false;
              setMoviesLoaded(false);
            }
          }

          if (data.type === "proposal_event") {
            if (data.event === "constraints_updated") {
              setIsCandidateExhausted(false);
              setDeckError(null);
              if (id) fetchDeckCardRef.current(id);
            } else if (data.event === "replenishment_exhausted") {
              setDeckError("Constraint replenishment exhausted (< 16 matching titles).");
            }
          }
        } catch (_e) {
          void _e;
        }
      };
    }

    connect();

    return () => {
      isDisposed = true;
      stopFallbackPolling();
      cleanupSocket(1000);
    };
  }, [id]);

  // Process match queue sequentially
  useEffect(() => {
    if (!showMatch && matchQueue.length > 0) {
      const timer = setTimeout(() => {
        const nextMatch = matchQueue[0];
        setMatchedMovie(nextMatch);
        setShowMatch(true);

        // Optional progressive haptic feedback on devices that support Vibration API
        if (typeof navigator !== "undefined" && "vibrate" in navigator) {
          try {
            const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            if (!prefersReduced) {
              navigator.vibrate([40, 60, 40]);
            }
          } catch {
            // Graceful fallback for environments with restricted permissions
          }
        }
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [showMatch, matchQueue]);

  /* ============================
     SWIPE HANDLER
  ============================ */

  async function handleSwipe(reaction: "like" | "dislike" | "superlike") {
    if (!canSwipe || isSwiping || isSwipePendingRef.current) return;
    setIsSwiping(true);
    isSwipePendingRef.current = true;
    if (typeof activeCardDragX?.get === "function" && activeCardDragX.get() !== 0) {
      animate(activeCardDragX, 0, {
        type: "spring",
        stiffness: 350,
        damping: 28,
      });
    }

    if (reaction === "like") {
      sound.playLike();
    } else if (reaction === "dislike") {
      sound.playPass();
    } else if (reaction === "superlike") {
      sound.playSuperlike();
    }
    triggerVignetteFlash(reaction);
    triggerButtonHaptic(12);

    if (isManifestDeck) {
      const card = currentDeckCardRef.current;
      if (!card) {
        setIsSwiping(false);
        isSwipePendingRef.current = false;
        return;
      }

      const upcomingRaw = nextDeckCardRef.current;
      const currentMovie = movies[0] || normalizeDeckCard(card);

      try {
        setSwipeDirection(reaction);
        setLastSwipedCard({
          card_index: card.card_index,
          movie_id: card.movie_id,
          movie: currentMovie,
        });
        setLastSwiped({ movieId: card.movie_id, index: card.card_index });

        trackEvent(
          reaction === "like" ? "swipe_like" : reaction === "superlike" ? "swipe_superlike" : "swipe_dislike",
          { movie_id: card.movie_id, card_index: card.card_index }
        );

        setSwipeCount((prev) => prev + 1);

        // Immediate visual promotion: promote already-mounted next card
        if (upcomingRaw) {
          const nextNormalized = normalizeDeckCard(upcomingRaw);
          setCurrentDeckCard(upcomingRaw);
          currentDeckCardRef.current = upcomingRaw;
          setDeckCardIndex((prev) => prev + 1);
          setNextDeckCard(null);
          nextDeckCardRef.current = null;
          setMovies([nextNormalized]);
          moviesRef.current = [nextNormalized];
        }

        // Release swipe gesture animation lock promptly
        const exitAnimDuration = prefersReducedMotion() ? 50 : 240;
        setTimeout(() => {
          if (isMountedRef.current) {
            setIsSwiping(false);
          }
        }, exitAnimDuration);

        const idempotencyKey = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${id}-${card.movie_id}-${card.card_index}-${Date.now()}`;

        const res = await apiRequest(`/api/sessions/${id}/deck/swipe/`, {
          method: "POST",
          headers: {
            "Idempotency-Key": idempotencyKey,
          },
          body: JSON.stringify({
            card_index: card.card_index,
            movie_id: card.movie_id,
            reaction,
          }),
        });

        if (res && res.success) {
          if (res.match_formed) {
            const posterUrl = card.poster_path
              ? (card.poster_path.startsWith("http")
                  ? card.poster_path
                  : `https://image.tmdb.org/t/p/w780${card.poster_path}`)
              : "";
            const releaseYear = card.release_date
              ? parseInt(String(card.release_date).slice(0, 4), 10)
              : undefined;

            const matched: Movie = {
              id: card.movie_id,
              title: card.title || "Film Selection",
              overview: card.overview || "",
              poster_url: posterUrl,
              rating: typeof card.rating === "number" ? card.rating : undefined,
              vote_count: typeof card.vote_count === "number" ? card.vote_count : undefined,
              release_year: releaseYear,
              superlike_attribution: res.superlike_attribution || (reaction === "superlike" ? (session?.user_role || "host") : "none"),
              match_type: res.match_type || (reaction === "superlike" ? "superlike" : "ordinary"),
              metadataStatus: "success",
            };
            const repeatMatch = recordSessionMatch(matched.id);
            setMatchedMovie(matched);
            setShowMatch(true);
            if (!prefersReducedMotion() && !repeatMatch) {
              confetti({
                particleCount: 80,
                spread: 60,
                scalar: 0.8,
                colors: ["#42634A", "#86A58A", "#D9D3C6", "#20221E"],
              });
            }
          }

          if (res.waiting_for_partner) {
            setWaitingForPartner(true);
            setCurrentDeckCard(null);
            currentDeckCardRef.current = null;
            setNextDeckCard(null);
            nextDeckCardRef.current = null;
            setMovies([]);
            moviesRef.current = [];
          } else if (res.is_completed) {
            setIsDeckCompleted(true);
            setCurrentDeckCard(null);
            currentDeckCardRef.current = null;
            setNextDeckCard(null);
            nextDeckCardRef.current = null;
            setMovies([]);
            moviesRef.current = [];
          } else if (res.card) {
            // Guard against late/out-of-order response overwriting newer card
            if (
              currentDeckCardRef.current &&
              typeof currentDeckCardRef.current.card_index === "number" &&
              currentDeckCardRef.current.card_index > res.card.card_index
            ) {
              return;
            }
            // Server authoritative promoted card + buffer refill
            const activeServerCard = res.card;
            const nextServerCard = res.next_card || null;
            setCurrentDeckCard(activeServerCard);
            currentDeckCardRef.current = activeServerCard;
            setDeckCardIndex(activeServerCard.card_index ?? (deckCardIndex + 1));
            setNextDeckCard(nextServerCard);
            nextDeckCardRef.current = nextServerCard;

            const activeNormalized = normalizeDeckCard(activeServerCard);
            const nextNormalized = nextServerCard ? normalizeDeckCard(nextServerCard) : null;
            const movieList = [activeNormalized, nextNormalized].filter(Boolean) as Movie[];
            setMovies(movieList);
            moviesRef.current = movieList;

            if (nextNormalized?.poster_url) {
              preloadPoster(nextNormalized.poster_url);
            }
          } else {
            await fetchDeckCard(id!);
          }
        }
      } catch (err: unknown) {
        console.error("[SessionPage] Manifest deck swipe error:", err);
        let resynced = false;
        let isEnded = false;

        if (typeof err === "object" && err !== null && "status" in err) {
          const errorObj = err as { status: number; data?: { error?: string; detail?: string; resync_required?: boolean } };
          const errMsg = errorObj.data?.error || errorObj.data?.detail || "";
          if (
            errMsg.toLowerCase().includes("ended") ||
            errorObj.status === 410
          ) {
            isEnded = true;
            isSessionTerminatedRef.current = true;
            setSessionLocked(true);
            setSession((prev) => (prev ? { ...prev, ended: true } : prev));
            return;
          }

          if (
            errorObj.status === 409 ||
            errorObj.status === 400 ||
            errorObj.data?.resync_required ||
            errMsg.toLowerCase().includes("expected card_index") ||
            errMsg.toLowerCase().includes("does not match manifest")
          ) {
            try {
              await fetchDeckCard(id!);
              resynced = true;
            } catch (syncErr) {
              console.warn("[SessionPage] Failed to fetch current deck card after swipe error:", syncErr);
            }
          }
        }

        if (!isEnded && !resynced) {
          try {
            await fetchDeckCard(id!);
            resynced = true;
          } catch (syncErr) {
            console.warn("[SessionPage] Fallback fetchDeckCard failed:", syncErr);
          }
        }

        setLastSwipedCard(null);
        setLastSwiped(null);

        if (!isEnded) {
          trackEvent("swipe_failed", {
            session_id: Number(id),
            movie_id: card.movie_id,
            card_index: card.card_index,
            reaction,
            resynced,
            mode: "manifest",
          });
          setSwipeToast(resynced ? "Deck updated. Please swipe again." : "Swipe could not be recorded. Please retry.");
          setTimeout(() => {
            if (isMountedRef.current) setSwipeToast("");
          }, 3500);
        }
      } finally {
        setIsSwiping(false);
        isSwipePendingRef.current = false;
      }
      return;
    }

    const movie = movies[currentIndex];
    if (!movie) {
      setIsSwiping(false);
      isSwipePendingRef.current = false;
      return;
    }

    // Strict client-side idempotency lock per movie ID
    if (swipedMovieIdsRef.current.has(movie.id)) {
      setIsSwiping(false);
      isSwipePendingRef.current = false;
      return;
    }
    swipedMovieIdsRef.current.add(movie.id);

    try {
      // Direction is set for the exiting card and preserved throughout transition
      setSwipeDirection(reaction);
      setCurrentIndex((prev) => prev + 1);
      setLastSwiped({ movieId: movie.id, index: currentIndex });
      setTimeout(() => setLastSwiped(null), 10000);

      trackEvent(
        reaction === "like" ? "swipe_like" : reaction === "superlike" ? "swipe_superlike" : "swipe_dislike",
        { movie_id: movie.id }
      );

      setSwipeCount((prev) => prev + 1);

      const idempotencyKey = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${id}-${movie.id}-${currentIndex}-${Date.now()}`;

      // Decoupled asynchronous API submission — never blocks the swipe deck
      await apiRequest("/api/swipes/", {
        method: "POST",
        headers: {
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          session: Number(id),
          movie: movie.id,
          reaction,
          idempotency_key: idempotencyKey,
        }),
      });
    } catch (err: unknown) {
      console.error("[SessionPage] Legacy swipe error:", err);
      let sessionEnded = false;
      if (typeof err === "object" && err !== null && "status" in err) {
        const errorObj = err as { status: number; data?: { error?: string; detail?: string } };
        const errMsg = errorObj.data?.error || errorObj.data?.detail || "";
        if (errorObj.status === 409 || errMsg.toLowerCase().includes("ended")) {
          sessionEnded = true;
        }
      }
      if (sessionEnded) {
        return;
      }
      // Revert optimistic client state so the movie is preserved and user can retry
      swipedMovieIdsRef.current.delete(movie.id);
      setCurrentIndex((prev) => Math.max(0, prev - 1));
      setSwipeCount((prev) => Math.max(0, prev - 1));
      setLastSwiped(null);

      trackEvent("swipe_failed", {
        session_id: Number(id),
        movie_id: movie.id,
        reaction,
        mode: "legacy",
      });
      setSwipeToast("Swipe could not be recorded. Please retry.");
      setTimeout(() => {
        if (isMountedRef.current) setSwipeToast("");
      }, 4000);
    } finally {
      setIsSwiping(false);
      isSwipePendingRef.current = false;
    }
  }

  /* ============================
     END SESSION HELPER
  ============================ */

  async function endSession() {
    if (sessionLocked || session?.ended || isEndingRef.current) return;
    isEndingRef.current = true;
    setEndSessionLoading(true);
    setEndSessionError("");
    try {
      const res = await apiRequest("/api/sessions/end/", {
        method: "POST",
        body: JSON.stringify({ session_id: Number(id) }),
      });
      if (res && res.success === false) {
        throw new Error(res.error || "Unable to conclude session.");
      }
      if (isMountedRef.current) {
        isSessionTerminatedRef.current = true;
        setSessionLocked(true);
        setShowEndConfirm(false);
        setShowMatch(false);
        setMatchedMovie(null);
        setEndSessionError("");
        trackEvent("session_end_manual", { session_id: Number(id) });
        if (Array.isArray(res?.matches)) {
          setMatches(res.matches);
        }
        const resMatched = typeof res?.matched_count === "number"
          ? res.matched_count
          : (Array.isArray(res?.matches) ? res.matches.length : 0);
        const resReviewed = typeof res?.reviewed_count === "number"
          ? Math.max(res.reviewed_count, resMatched)
          : resMatched;
        if (!res?.already_ended) {
          trackRoomCompletedOnce({
            roomRef: res?.room_ref || session?.room_ref || null,
            matchedCount: resMatched,
            reviewedCount: resReviewed,
            endedReason: "manual_end",
          });
        }
        const resAffinity = (typeof res?.affinity_percent === "number" && (typeof res?.reviewed_count !== "number" || res.reviewed_count >= resMatched))
          ? res.affinity_percent
          : (resReviewed > 0 ? Math.min(100, Math.max(0, Math.round((resMatched / resReviewed) * 100))) : 0);

        if (resReviewed > 0) {
          setSwipeCount(resReviewed);
        }
        setSession((prev) => (prev ? {
          ...prev,
          ended: true,
          reviewed_count: resReviewed,
          matched_count: resMatched,
          affinity_percent: resAffinity,
        } : prev));
        const active = activeSessionSockets.get(String(id));
        if (active) {
          try { active.close(1000, "Session ended by user"); } catch { /* ignore */ }
          activeSessionSockets.delete(String(id));
        }
        loadMatchHistory();
        loadWatchlist();
        setSummaryLoaded(true);
      }
    } catch (err: unknown) {
      console.error("[endSession] API error:", err);
      const errMsg =
        err instanceof Error && err.message
          ? err.message
          : "Unable to conclude session. Please check your connection and retry.";
      trackEvent("session_end_failed", { session_id: Number(id), reason: errMsg });
      if (isMountedRef.current) {
        // Unlock on failure so temporary network interruptions allow retry
        isEndingRef.current = false;
        setEndSessionLoading(false);
        setEndSessionError(errMsg);
        setSwipeToast(errMsg);
        setTimeout(() => {
          if (isMountedRef.current) setSwipeToast("");
        }, 4500);
      }
      return;
    } finally {
      if (isMountedRef.current) {
        setEndSessionLoading(false);
      }
    }
  }

  /* ============================
     LEAVE SESSION HELPER (guest only)
  ============================ */

  async function leaveSession() {
    if (leaveSessionLoading || session?.ended || hasLeftSession) return;
    setLeaveSessionLoading(true);
    try {
      await apiRequest("/api/sessions/leave/", {
        method: "POST",
        body: JSON.stringify({ session_id: Number(id) }),
      });
      if (isMountedRef.current) {
        isSessionTerminatedRef.current = true;
        setSessionLocked(true);
        setHasLeftSession(true);
        const active = activeSessionSockets.get(String(id));
        if (active) {
          try { active.close(1000, "Session left by user"); } catch { /* ignore */ }
          activeSessionSockets.delete(String(id));
        }
      }
    } catch (err: unknown) {
      console.error("[leaveSession] API error:", err);
      if (isMountedRef.current) {
        setSwipeToast("Unable to leave session. Please check your connection and retry.");
        setTimeout(() => {
          if (isMountedRef.current) setSwipeToast("");
        }, 4500);
      }
    } finally {
      if (isMountedRef.current) setLeaveSessionLoading(false);
    }
  }

  /* ============================
     UNDO HANDLER
  ============================ */

  async function handleUndo() {
    if (isSessionTourLocked) return;
    sound.playUndo();
    triggerButtonHaptic(10);
    if (isManifestDeck) {
      if (!lastSwipedCard || !session || undoLoading || isSwipePendingRef.current) return;
      setUndoLoading(true);
      try {
        const undoRes = await apiRequest(`/api/sessions/${id}/deck/undo/`, {
          method: "POST",
          body: JSON.stringify({
            card_index: lastSwipedCard.card_index,
            movie_id: lastSwipedCard.movie_id,
          }),
        });
        setLastSwipedCard(null);
        setLastSwiped(null);
        setWaitingForPartner(false);
        setIsDeckCompleted(false);
        setSwipeCount((prev) => Math.max(0, prev - 1));

        if (undoRes && undoRes.card) {
          const restoredCard = undoRes.card;
          const restoredNext = undoRes.next_card || null;
          setCurrentDeckCard(restoredCard);
          currentDeckCardRef.current = restoredCard;
          setNextDeckCard(restoredNext);
          nextDeckCardRef.current = restoredNext;
          setDeckCardIndex(restoredCard.card_index ?? 0);
          const normalized = normalizeDeckCard(restoredCard);
          const normalizedNext = restoredNext ? normalizeDeckCard(restoredNext) : null;
          const movieList = [normalized, normalizedNext].filter(Boolean) as Movie[];
          setMovies(movieList);
          moviesRef.current = movieList;
          setCurrentIndex(0);
          setMoviesLoaded(true);
          if (normalizedNext?.poster_url) {
            preloadPoster(normalizedNext.poster_url);
          }
        } else {
          await fetchDeckCard(id!);
        }
        trackEvent("deck_swipe_undo", { movie_id: lastSwipedCard.movie_id, card_index: lastSwipedCard.card_index });
      } catch (err: unknown) {
        if (typeof err === "object" && err !== null && "status" in err) {
          const e = err as { status: number };
          if (e.status === 400 || e.status === 403) setLastSwipedCard(null);
        }
        setSwipeToast("Undo could not be completed.");
        setTimeout(() => {
          if (isMountedRef.current) setSwipeToast("");
        }, 4000);
      } finally {
        setUndoLoading(false);
      }
      return;
    }

    if (!lastSwiped || !session || undoLoading || isSwipePendingRef.current) return;
    setUndoLoading(true);
    try {
      await apiRequest("/api/swipes/undo/", {
        method: "DELETE",
        body: JSON.stringify({
          session_id: Number(id),
          movie_id: lastSwiped.movieId,
        }),
      });
      swipedMovieIdsRef.current.delete(lastSwiped.movieId);
      setCurrentIndex(lastSwiped.index);
      setLastSwiped(null);
      trackEvent("swipe_undo", { movie_id: lastSwiped.movieId });
    } catch (err: unknown) {
      if (typeof err === "object" && err !== null && "status" in err) {
        const e = err as { status: number };
        if (e.status === 403) setLastSwiped(null);
      }
    } finally {
      setUndoLoading(false);
    }
  }

  /* ============================
     SUPER-LIKE HANDLER
  ============================ */

  async function handleSuperLike() {
    if (!canSwipe || isSessionTourLocked || !session || superLikeLoading || isSwipePendingRef.current || showMatch || sessionLocked || session.ended) return;
    const movie = movies[currentIndex];
    if (!movie || !moviesLoaded) return;
    if (swipedMovieIdsRef.current.has(movie.id)) return;

    setSuperLikeLoading(true);
    setShowSuperLikeBurst(true);
    setTimeout(() => setShowSuperLikeBurst(false), 900);

    try {
      await handleSwipe("superlike");
    } finally {
      setSuperLikeLoading(false);
    }
  }

  /* ============================
     STREAMING SHEET HANDLER
  ============================ */

  async function openStreamingSheet(movieId: number, movieTitle?: string) {
    trackEvent("streaming_options_viewed", { movie_id: movieId, session_id: Number(id) || undefined });
    if (streamingMovieId === movieId) {
      setShowStreamingSheet(true);
      return;
    }
    setStreamingLoading(true);
    setShowStreamingSheet(true);
    setStreamingMovieId(movieId);
    if (movieTitle) setStreamingMovieTitle(movieTitle);
    try {
      const data = await apiRequest(`/api/movies/${movieId}/streaming-options/`);
      setStreamingProviders(Array.isArray(data.providers) ? data.providers : []);
    } catch {
      setStreamingProviders([]);
    } finally {
      setStreamingLoading(false);
    }
  }

  /* ============================
     KEYBOARD SHORTCUTS & DISMISSAL LISTENER
  ============================ */

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (isSessionTourLocked) return;
      const target = e.target as HTMLElement | null;
      const isTextInput = target && (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable
      );
      const isInteractive = target && (
        isTextInput ||
        target.tagName === "SELECT" ||
        target.tagName === "BUTTON" ||
        target.tagName === "A" ||
        (typeof target.getAttribute === "function" && target.getAttribute("role") === "button")
      );

      // Escape key handling
      if (e.key === "Escape") {
        if (isTextInput && !showStreamingSheet && !showInfoSheet && !showReQuestionnaire && !selectedMatchDetail && !showMatch) {
          target.blur();
          return;
        }

        // Strict topmost dismissal order (one sheet/modal at a time)
        if (showEndConfirm) {
          e.preventDefault();
          if (!endSessionLoading) {
            setShowEndConfirm(false);
            setEndSessionError("");
          }
          return;
        }
        if (showStreamingSheet) {
          e.preventDefault();
          setShowStreamingSheet(false);
          return;
        }
        if (showInfoSheet) {
          e.preventDefault();
          setShowInfoSheet(false);
          return;
        }
        if (showReQuestionnaire) {
          e.preventDefault();
          setShowReQuestionnaire(false);
          return;
        }
        if (selectedMatchDetail) {
          e.preventDefault();
          setSelectedMatchDetail(null);
          return;
        }
        if (showMatch) {
          e.preventDefault();
          trackEvent("match_continue");
          setShowMatch(false);
          setMatchedMovie(null);
          setMatchQueue((prev) => prev.slice(1));
          return;
        }
        return;
      }

      // Ignore all other shortcuts when focus is inside an interactive control
      if (isInteractive) return;

      // Prevent duplicate triggers from holding down a key
      if (e.repeat) return;

      // Toggle movie info sheet: Space or I/KeyI
      if (e.key === " " || e.key === "Spacebar" || e.key === "i" || e.key === "I") {
        const canToggleInfo = (
          session &&
          !session.ended &&
          !sessionLocked &&
          moviesLoaded &&
          currentIndex < movies.length &&
          !showMatch &&
          !showReQuestionnaire &&
          !selectedMatchDetail &&
          !showStreamingSheet
        );
        if (canToggleInfo) {
          e.preventDefault();
          setShowInfoSheet((prev) => !prev);
          return;
        }
      }

      // Screening deck swipe shortcuts: ArrowLeft (Pass), ArrowRight (Like), ArrowUp (Super-like)
      if (!canSwipe) return;

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        handleSwipe("dislike");
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleSwipe("like");
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        handleSuperLike();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    canSwipe,
    isSessionTourLocked,
    showEndConfirm,
    endSessionLoading,
    showStreamingSheet,
    showInfoSheet,
    showReQuestionnaire,
    selectedMatchDetail,
    showMatch,
    session,
    sessionLocked,
    moviesLoaded,
    currentIndex,
    movies,
  ]);

  /* ============================
     UI STATES — LOADING / ERROR
  ============================ */

  if (error && !moviesLoaded) {
    return (
      <div className="bg-background font-sans text-foreground min-h-screen flex flex-col items-center justify-center px-6 gap-4">
        <span className="material-symbols-outlined text-error text-[44px]">error</span>
        <p className="text-error text-sm font-medium text-center">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-2 h-11 px-6 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-semibold tracking-wider uppercase transition-colors"
        >
          Refresh Room
        </button>
      </div>
    );
  }

  if (!session) {
    return (
      <CinematicLoader
        message="Joining Room"
        submessage="Loading your shared movies..."
        fullScreen={true}
      />
    );
  }

  /* ============================
     GUEST VOLUNTARY EXIT VIEW
  ============================ */

  if (hasLeftSession && !session.ended) {
    return (
      <div className="bg-background font-sans text-foreground min-h-screen min-h-[100dvh] flex flex-col items-center justify-center px-4 sm:px-6">
        <div
          data-testid="guest-left-session-view"
          className="w-full max-w-sm flex flex-col items-center gap-6 text-center p-8 rounded-2xl border border-border bg-surface shadow-sm"
        >
          <div className="size-16 rounded-full bg-surface-secondary border border-border flex items-center justify-center text-primary">
            <span className="material-symbols-outlined text-[32px]">exit_to_app</span>
          </div>
          <div>
            <h1 className="font-editorial text-2xl font-semibold tracking-tight text-foreground mb-1.5">
              You Left the Room
            </h1>
            <p className="text-foreground-secondary text-sm leading-relaxed max-w-xs mx-auto">
              The host&apos;s room stays open until they close it.
            </p>
          </div>
          <div className="w-full flex flex-col gap-2.5">
            <button
              onClick={() => navigate("/home", { replace: true })}
              className="w-full h-11 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground font-semibold text-sm transition-colors flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              Return Home
            </button>
            <button
              onClick={() => navigate("/sessions", { replace: true })}
              className="w-full h-11 rounded-xl border border-border bg-surface hover:bg-surface-secondary text-foreground font-medium text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              View Rooms
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ============================
     SESSION ENDED — RECAP
  ============================ */

  if (session.ended) {
    const filteredMatches = matches.filter((m) =>
      m.movie_title.toLowerCase().includes(matchSearch.toLowerCase())
    );
    const effectiveMatched = (session && typeof session.matched_count === "number" && session.ended)
      ? session.matched_count
      : matches.length;

    const rawReviewed = (session && typeof session.reviewed_count === "number" && session.reviewed_count > 0)
      ? session.reviewed_count
      : swipeCount;

    // Mathematical invariant: every mutual match was reviewed by both participants
    const effectiveReviewed = Math.max(rawReviewed, effectiveMatched);

    const effectiveAffinity = (session && typeof session.affinity_percent === "number" && session.ended && (typeof session.reviewed_count !== "number" || session.reviewed_count >= effectiveMatched))
      ? session.affinity_percent
      : (effectiveReviewed > 0 ? Math.min(100, Math.max(0, Math.round((effectiveMatched / effectiveReviewed) * 100))) : 0);

    return (
      <div className="bg-background font-sans text-foreground min-h-screen min-h-[100dvh] flex flex-col max-w-lg mx-auto border-x border-border/40 md:max-w-xl md:my-auto md:min-h-[min(94dvh,920px)] md:rounded-3xl md:border md:border-border/60 md:shadow-2xl overflow-hidden">

        {/* ── Recap hero ── */}
        <div className="relative px-6 pt-12 pb-8 text-center border-b border-border/60 bg-surface">
          <span className="text-xs font-semibold text-primary mb-1 block">
            Screening Concluded
          </span>
          <h1 className="font-editorial text-3xl md:text-4xl font-semibold tracking-tight text-foreground mb-2">
            Room Matches
          </h1>
          <p className="text-foreground-secondary text-xs leading-relaxed max-w-sm mx-auto mb-6">
            {matches.length === 0
              ? "No matches this time. Try another round with slightly broader genres or eras."
              : `You and your friend both liked ${matches.length} movie${matches.length !== 1 ? "s" : ""}.`}
          </p>

          {/* Stats row */}
          <div className="grid grid-cols-3 gap-3 max-w-xs mx-auto">
            <div className="rounded-xl bg-surface-secondary/70 border border-border p-3 flex flex-col items-center">
              <span data-testid="stat-reviewed-count" className="font-editorial text-2xl font-bold text-foreground">{effectiveReviewed}</span>
              <span className="text-xs text-foreground-secondary font-medium mt-0.5">Swiped</span>
            </div>
            <div className="rounded-xl bg-primary/10 border border-primary/30 p-3 flex flex-col items-center">
              <span data-testid="stat-matched-count" className="font-editorial text-2xl font-bold text-primary">{effectiveMatched}</span>
              <span className="text-xs text-primary font-medium mt-0.5">Matched</span>
            </div>
            <div className="rounded-xl bg-surface-secondary/70 border border-border p-3 flex flex-col items-center">
              <span data-testid="stat-affinity-percent" className="font-editorial text-2xl font-bold text-foreground">{effectiveAffinity}%</span>
              <span className="text-xs text-foreground-secondary font-medium mt-0.5">Match rate</span>
              <div className="w-full bg-border/60 h-1.5 rounded-full mt-2 overflow-hidden">
                <motion.div
                  data-testid="recap-affinity-progress"
                  className="h-full bg-primary rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(100, Math.max(0, effectiveAffinity))}%` }}
                  transition={shouldReduceMotion ? { duration: 0 } : { type: "spring", stiffness: 120, damping: 20 }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* ── Match list header ── */}
        {matches.length > 0 && (
          <div className="px-6 pt-5 pb-3">
            <div className="flex w-full items-center rounded-xl h-11 bg-surface border border-border focus-within:border-primary transition-colors px-3 gap-2">
              <span className="material-symbols-outlined text-foreground-secondary text-[18px]">search</span>
              <input
                value={matchSearch}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setMatchSearch(e.target.value)}
                placeholder="Filter agreed films..."
                className="w-full bg-transparent border-none text-foreground placeholder:text-foreground-secondary text-xs outline-none"
              />
            </div>
          </div>
        )}

        {/* ── Match list ── */}
        <main className="flex-1 flex flex-col min-h-0">
          <motion.div
            data-staged-focus={selectedMatchDetail ? "dimmed" : "restored"}
            animate={
              selectedMatchDetail
                ? shouldReduceMotion
                  ? STAGED_FOCUS.inactiveDimmedReduced
                  : STAGED_FOCUS.inactiveDimmed
                : STAGED_FOCUS.activeRestored
            }
            className="flex-1 flex flex-col min-h-0"
          >
          <BoundedOverscroll
            axis="y"
            className="flex-1 overflow-y-auto overscroll-contain px-6 pb-36"
            innerClassName="divide-y divide-border/60"
          >
          {loadingMatches && (
            <div className="py-2 space-y-1">
              {Array.from({ length: 4 }).map((_, i) => (
                <MatchItemSkeleton key={i} />
              ))}
            </div>
          )}

          {!loadingMatches && filteredMatches.length === 0 && matches.length === 0 && (
            <div className="flex flex-col items-center gap-3 py-16 text-center">
              <span className="material-symbols-outlined text-foreground-secondary text-[40px]">movie</span>
              <p className="text-foreground-secondary text-xs leading-relaxed max-w-xs">
                No matching titles found in this session. Start a new screening with varied mood and genre selections.
              </p>
            </div>
          )}

          {!loadingMatches && filteredMatches.map((m, index) => {
            const isWatchlisted = watchlistedIds.has(m.movie_id);
            const rowPosterLayoutId = `match-poster-${m.movie_id}-${index}`;
            const openDetail = () => {
              setSelectedMatchLayoutId(rowPosterLayoutId);
              setSelectedMatchDetail(m);
            };
            return (
              <div
                key={`${m.movie_id}-${index}`}
                className="flex items-center gap-3.5 py-3 hover:bg-surface-secondary/40 transition-colors rounded-xl px-2 -mx-2"
              >
                {/* Poster thumbnail */}
                <SharedElement
                  layoutId={rowPosterLayoutId}
                  className="shrink-0 w-12 aspect-[2/3] rounded-md overflow-hidden bg-surface-secondary border border-border shadow-sm cursor-pointer relative"
                  onClick={openDetail}
                >
                  {m.poster_url ? (
                    <img
                      src={m.poster_url}
                      alt={m.movie_title}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display = "none";
                      }}
                    />
                  ) : null}
                  <div className="w-full h-full flex items-center justify-center text-foreground-secondary absolute inset-0 -z-0">
                    <span className="material-symbols-outlined text-[18px]">movie</span>
                  </div>
                </SharedElement>

                {/* Info */}
                <button type="button" className="flex-1 min-w-0 cursor-pointer text-left" onClick={openDetail}>
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-editorial text-sm font-semibold text-foreground line-clamp-1">{m.movie_title}</h3>
                    {m.match_type === "mutual_superlike" && (
                      <span className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-xs font-bold bg-amber-500/15 text-amber-500 border border-amber-500/30">
                        <span className="material-symbols-outlined text-[12px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                        Mutual
                      </span>
                    )}
                    {m.match_type === "superlike" && (
                      <span className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-xs font-bold bg-primary/15 text-primary border border-primary/30">
                        <span className="material-symbols-outlined text-[12px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                        Super-Liked
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-0.5 text-xs text-foreground-secondary">
                    {m.rating != null && (
                      <span className="flex items-center gap-0.5 text-primary font-semibold">
                        <span className="material-symbols-outlined text-[11px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                        {m.rating.toFixed(1)}
                      </span>
                    )}
                    {m.release_year && <span>· {m.release_year}</span>}
                    {m.matched_at && (
                      <span className="hidden sm:inline">· Agreed {new Date(m.matched_at).toLocaleDateString()}</span>
                    )}
                  </div>
                </button>

                {/* Actions */}
                <div className="flex items-center gap-1.5 shrink-0">
                  {/* Info button */}
                  <button
                    type="button"
                    onClick={openDetail}
                    className="size-11 sm:size-9 rounded-full flex items-center justify-center border border-border bg-surface text-foreground-secondary hover:text-foreground hover:bg-surface-secondary transition-all cursor-pointer"
                    title="Film details"
                    aria-label="Film details"
                  >
                    <span className="material-symbols-outlined text-[18px]">info</span>
                  </button>

                  {/* Watchlist button */}
                  <ActionButton
                    status={watchlistAction.getStatus(m.movie_id)}
                    onClick={() => toggleWatchlist(m.movie_id, m.session_id)}
                    disabled={watchlistAction.getStatus(m.movie_id) === "pending"}
                    enforceTouchTarget={true}
                    confirmedClassName="ring-1 ring-primary/40"
                    errorClassName="bg-error/10 border-error/60 text-error"
                    className={`size-11 sm:size-9 sm:min-h-9 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
                      isWatchlisted
                        ? "bg-primary/10 border-primary text-primary"
                        : "bg-surface border-border text-foreground-secondary hover:text-foreground hover:border-foreground-secondary"
                    }`}
                    ariaLabel={isWatchlisted ? "Saved in watchlist" : "Save to watchlist"}
                  >
                    <IconTransition
                      iconKey={`${watchlistAction.getStatus(m.movie_id)}-${isWatchlisted}`}
                      sizeClassName="size-[18px]"
                    >
                      {watchlistAction.getStatus(m.movie_id) === "pending" ? (
                        <span className="size-3.5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <span
                          className="material-symbols-outlined text-[18px]"
                          style={{ fontVariationSettings: isWatchlisted ? "'FILL' 1" : undefined }}
                        >
                          {watchlistAction.getStatus(m.movie_id) === "error" ? "error_outline" : "bookmark"}
                        </span>
                      )}
                    </IconTransition>
                  </ActionButton>
                </div>
              </div>
            );
          })}

          {isGuestAccount && !loadingMatches && matches.length >= 1 && !matchConvertDismissed && (
            <div className="pt-4">
              <div
                data-testid="post-match-guest-convert-card"
                className="rounded-2xl border border-border bg-surface p-4 flex flex-col gap-3 shadow-2xs"
              >
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-foreground">
                    {matches.length === 1
                      ? `Keep "${matches[0].movie_title}" easy to revisit`
                      : `Keep all ${matches.length} matched films handy`}
                  </p>
                  <p className="text-xs text-foreground-secondary leading-relaxed">
                    Linking an email and password preserves your existing guest account—keeping your rooms, Watchlist, and matches intact—and makes it easier to recover access across devices or if browser data is cleared (alongside your recovery key).
                  </p>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={dismissMatchConvertCard}
                    aria-label="Dismiss post-match account prompt"
                    className="min-h-11 sm:min-h-9 px-3 rounded-full border border-border bg-surface hover:bg-surface-secondary text-foreground-secondary hover:text-foreground text-xs font-medium transition-colors cursor-pointer"
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate("/convert?from=match")}
                    className="min-h-11 sm:min-h-9 px-4 rounded-full bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                  >
                    <span>Link email</span>
                    <span aria-hidden="true" className="material-symbols-outlined text-[15px]">arrow_forward</span>
                  </button>
                </div>
              </div>
            </div>
          )}
          </BoundedOverscroll>
          </motion.div>
        </main>

        {/* ── Selected match detail sheet ── */}
        <AnimatePresence>
          {selectedMatchDetail && (
            <motion.div
              data-staged-focus="active"
              variants={shouldReduceMotion ? backdropVariantsReduced : backdropVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className={`fixed inset-0 ${STAGED_FOCUS.backdropClassName} z-50 flex items-end sm:items-center sm:justify-center p-0 sm:p-4`}
              onClick={() => setSelectedMatchDetail(null)}
            >
              <motion.div
                variants={shouldReduceMotion ? expandModalVariantsReduced : expandModalVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                className="w-full max-w-lg bg-surface rounded-t-3xl sm:rounded-2xl border-t sm:border border-border p-6 pb-[max(2.5rem,calc(1.5rem+env(safe-area-inset-bottom)))] max-h-[85vh] overflow-y-auto overscroll-contain shadow-2xl"
                onClick={(e: React.MouseEvent) => e.stopPropagation()}
              >
                <div className="flex justify-center sm:hidden mb-4">
                  <div className="w-10 h-1 rounded-full bg-border" />
                </div>

                <div className="flex items-start justify-between gap-4 mb-4">
                  <div className="flex gap-4">
                    <SharedElement
                      layoutId={selectedMatchLayoutId ?? undefined}
                      className="w-16 sm:w-20 aspect-[2/3] rounded-lg overflow-hidden bg-surface-secondary border border-border shrink-0"
                    >
                      {selectedMatchDetail.poster_url ? (
                        <img src={selectedMatchDetail.poster_url} alt={selectedMatchDetail.movie_title} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-foreground-secondary">
                          <span className="material-symbols-outlined text-[24px]">movie</span>
                        </div>
                      )}
                    </SharedElement>
                    <div>
                      <h3 className="font-editorial text-xl font-bold text-foreground leading-tight">{selectedMatchDetail.movie_title}</h3>
                      <div className="flex items-center gap-2 mt-1 text-xs text-foreground-secondary flex-wrap">
                        {selectedMatchDetail.rating != null && (
                          <span className="flex items-center gap-0.5 text-primary font-semibold">
                            <span className="material-symbols-outlined text-[13px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                            {selectedMatchDetail.rating.toFixed(1)}
                            {selectedMatchDetail.vote_count && <span className="text-foreground-secondary font-normal">({selectedMatchDetail.vote_count})</span>}
                          </span>
                        )}
                        {selectedMatchDetail.release_year && (
                          <span>· {selectedMatchDetail.release_year}</span>
                        )}
                        {formatRuntime(selectedMatchDetail.runtime) && (
                          <span data-testid="match-detail-runtime">· {formatRuntime(selectedMatchDetail.runtime)}</span>
                        )}
                        {selectedMatchDetail.original_language && (
                          <span className="uppercase text-[10px] px-1.5 py-0.5 bg-surface-secondary rounded border border-border">
                            {selectedMatchDetail.original_language}
                          </span>
                        )}
                      </div>
                      {Array.isArray(selectedMatchDetail.genres) && selectedMatchDetail.genres.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {selectedMatchDetail.genres.map((g, i) => (
                            <span key={i} className="text-[10px] font-medium bg-primary/10 text-primary px-2 py-0.5 rounded-full border border-primary/20">
                              {g}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedMatchDetail(null)}
                    aria-label="Close match details"
                    className="size-11 sm:size-9 rounded-full bg-surface-secondary flex items-center justify-center text-foreground-secondary hover:text-foreground shrink-0 transition-transform active:scale-90 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">close</span>
                  </button>
                </div>

                {selectedMatchDetail.overview && (
                  <div className="mb-5">
                    <span className="text-xs font-semibold text-primary mb-1 block">Synopsis</span>
                    <p className="text-foreground text-sm leading-relaxed">{selectedMatchDetail.overview}</p>
                  </div>
                )}

                <div className="mb-5">
                  <span className="text-xs font-semibold text-primary mb-2 block">Where to watch</span>
                  <StreamingOptions movieId={selectedMatchDetail.movie_id} movieTitle={selectedMatchDetail.movie_title} />
                </div>

                <div className="flex gap-2">
                  <ActionButton
                    status={watchlistAction.getStatus(selectedMatchDetail.movie_id)}
                    onClick={() => toggleWatchlist(selectedMatchDetail.movie_id, selectedMatchDetail.session_id)}
                    confirmedClassName="ring-1 ring-primary/40"
                    errorClassName="border-error/60 bg-error/10 text-error"
                    className={`flex-1 h-11 rounded-xl border text-sm font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                      watchlistedIds.has(selectedMatchDetail.movie_id)
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-surface hover:bg-surface-secondary text-foreground"
                    }`}
                  >
                    <IconTransition
                      iconKey={`${watchlistAction.getStatus(selectedMatchDetail.movie_id)}-${watchlistedIds.has(selectedMatchDetail.movie_id)}`}
                      sizeClassName="size-4"
                    >
                      {watchlistAction.getStatus(selectedMatchDetail.movie_id) === "pending" ? (
                        <span className="size-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <span
                          className="material-symbols-outlined text-[16px]"
                          style={{
                            fontVariationSettings: watchlistedIds.has(selectedMatchDetail.movie_id)
                              ? "'FILL' 1"
                              : undefined,
                          }}
                        >
                          {watchlistAction.getStatus(selectedMatchDetail.movie_id) === "error"
                            ? "error_outline"
                            : "bookmark"}
                        </span>
                      )}
                    </IconTransition>
                    <span>
                      {watchlistAction.getStatus(selectedMatchDetail.movie_id) === "pending"
                        ? "Saving…"
                        : watchlistAction.getStatus(selectedMatchDetail.movie_id) === "error"
                        ? "Retry Save"
                        : watchlistedIds.has(selectedMatchDetail.movie_id)
                        ? "Saved in Watchlist"
                        : "Save to Watchlist"}
                    </span>
                  </ActionButton>
                  <button
                    onClick={() => setSelectedMatchDetail(null)}
                    className="h-11 px-5 rounded-xl border border-border bg-surface hover:bg-surface-secondary text-foreground text-sm font-medium transition-colors active:scale-95 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                {watchlistAction.errorState?.key === selectedMatchDetail.movie_id && (
                  <p role="alert" className="mt-2 text-xs font-medium text-error">
                    {watchlistAction.errorState.message}
                  </p>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Bottom CTAs ── */}
        <div className="fixed bottom-0 left-0 right-0 max-w-lg mx-auto apple-glass-chrome border-t border-border/55 px-4 pt-4 pb-[max(1rem,calc(0.5rem+env(safe-area-inset-bottom)))] flex flex-col gap-2.5 z-20">
          <button
            onClick={() => { trackEvent("start_new_session_clicked"); navigate("/session/create"); }}
            className="w-full h-12 rounded-full bg-primary hover:bg-primary-hover text-primary-foreground font-semibold text-sm transition-all active:scale-[0.98] flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">add_circle</span>
            Start New Room
          </button>
          <button
            onClick={() => navigate("/sessions?tab=history")}
            className="w-full h-11 rounded-full bg-surface border border-border hover:bg-surface-secondary text-foreground font-medium text-sm transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">history</span>
            Past Rooms
          </button>
        </div>
      </div>
    );
  }

  /* ============================
     WAITING ROOM
  ============================ */

  const sessionLink = session ? `${window.location.origin}/join/${session.code}` : "";
  const copyCode = async () => {
    if (!session) return;
    codeCopy.setPending();
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(session.code);
      codeCopy.setConfirmed();
      registerAndTrackInviteShare({
        sessionId: session.id,
        roomRef: session.room_ref,
        channel: "copy_code",
      });
    } catch {
      codeCopy.setError("Couldn't copy code automatically — select and copy manually.");
    }
  };
  const copyLink = async () => {
    if (!session || !sessionLink) return;
    const inviteId = createOpaqueInviteId();
    const trackedUrl = buildInviteShareUrl(sessionLink, inviteId, "copy_link");
    linkCopy.setPending();
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(trackedUrl);
      linkCopy.setConfirmed();
      registerAndTrackInviteShare({
        sessionId: session.id,
        roomRef: session.room_ref,
        channel: "copy_link",
        inviteId,
      });
    } catch {
      linkCopy.setError("Couldn't copy link automatically — share manually.");
    }
  };
  const shareLink = async () => {
    if (!session || !sessionLink) return;
    if (navigator.share) {
      const inviteId = createOpaqueInviteId();
      const trackedUrl = buildInviteShareUrl(sessionLink, inviteId, "web_share");
      try {
        await navigator.share({ title: "Join my movie room on Flick", url: trackedUrl });
        registerAndTrackInviteShare({
          sessionId: session.id,
          roomRef: session.room_ref,
          channel: "web_share",
          inviteId,
        });
      } catch {
        // Ignore cancelled share
      }
    } else {
      copyLink();
    }
  };

  if (!session.host_joined || !session.guest_joined) {
    return (
      <div className="bg-background font-sans text-foreground min-h-screen min-h-[100dvh] flex flex-col items-center justify-center px-4 sm:px-6">
        {partnerJoinedToast && (
          <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 bg-primary text-primary-foreground text-xs font-semibold px-4 py-2.5 rounded-full shadow-lg flex items-center gap-2 animate-fade-in-down">
            <span className="material-symbols-outlined text-[16px]">person_add</span>
            {partnerJoinedToastMsg || "Friend joined"}
          </div>
        )}

        <div className="w-full max-w-sm flex flex-col items-center gap-6 text-center">
          <div className="size-20 rounded-full bg-surface-secondary border border-border flex items-center justify-center text-primary relative">
            <span className="material-symbols-outlined text-[36px]">group</span>
            <div className="absolute inset-0 rounded-full border border-primary/30 animate-ping" style={{ animationDuration: "2.5s" }} />
          </div>

          <div>
            <h1 className="font-editorial text-2xl md:text-3xl font-semibold tracking-tight text-foreground mb-1.5">
              Waiting for a friend
            </h1>
            <p className="text-foreground-secondary text-sm leading-relaxed max-w-xs mx-auto">
              Share the code below so your friend can join this room.
            </p>
          </div>

          {/* Session code card */}
          <motion.div
            layout={!shouldReduceMotion}
            transition={SHARED_LAYOUT_SPRING}
            className="w-full bg-surface border border-border rounded-2xl p-6 flex flex-col items-center gap-3 shadow-sm overflow-hidden"
          >
            <span className="text-[10px] text-foreground-secondary uppercase tracking-widest font-semibold">Passcode</span>
            <div className="font-editorial text-4xl font-bold tracking-[0.25em] text-foreground">{session.code}</div>
            <ActionButton
              status={codeCopy.status}
              onClick={copyCode}
              confirmedClassName="text-primary"
              errorClassName="text-error"
              className="min-h-11 px-3 flex items-center justify-center gap-1.5 text-xs text-foreground-secondary hover:text-foreground transition-colors font-medium mt-1 rounded-xl cursor-pointer"
            >
              <IconTransition iconKey={codeCopy.status} sizeClassName="size-4">
                <span className="material-symbols-outlined text-[15px]">
                  {codeCopy.status === "confirmed"
                    ? "check"
                    : codeCopy.status === "error"
                    ? "error_outline"
                    : "content_copy"}
                </span>
              </IconTransition>
              <span>
                {codeCopy.status === "confirmed"
                  ? "Copied"
                  : codeCopy.status === "error"
                  ? "Copy failed"
                  : "Copy code"}
              </span>
            </ActionButton>
            {(codeCopy.errorMessage || linkCopy.errorMessage) && (
              <p role="alert" className="mt-1 text-[11px] font-medium text-error text-center">
                {codeCopy.errorMessage || linkCopy.errorMessage}
              </p>
            )}

            {/* Primary Copy Link + Expandable Share Options inside invitation */}
            <div className="w-full flex gap-2.5 pt-2 border-t border-border/50">
              <ActionButton
                status={linkCopy.status}
                onClick={copyLink}
                confirmedClassName="border-primary/50 bg-primary/10 text-primary"
                errorClassName="border-error/60 bg-error/10 text-error"
                className="flex-1 h-11 rounded-xl bg-surface-secondary border border-border hover:bg-surface text-foreground font-semibold text-xs tracking-wider uppercase transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <IconTransition iconKey={linkCopy.status} sizeClassName="size-4">
                  <span className="material-symbols-outlined text-[16px]">
                    {linkCopy.status === "confirmed"
                      ? "check"
                      : linkCopy.status === "error"
                      ? "error_outline"
                      : "link"}
                  </span>
                </IconTransition>
                <span>
                  {linkCopy.status === "confirmed"
                    ? "Copied"
                    : linkCopy.status === "error"
                    ? "Copy Failed"
                    : "Copy Link"}
                </span>
              </ActionButton>
              <button
                type="button"
                aria-expanded={waitingShareExpanded}
                aria-controls="waiting-share-drawer"
                onClick={() => setWaitingShareExpanded((prev) => !prev)}
                className={`flex-1 min-h-11 h-11 rounded-xl border font-semibold text-xs tracking-wider uppercase transition-colors flex items-center justify-center gap-2 cursor-pointer ${
                  waitingShareExpanded
                    ? "border-primary/50 bg-primary/10 text-primary"
                    : "border-border bg-surface hover:bg-surface-secondary text-foreground"
                }`}
              >
                <IconTransition iconKey={waitingShareExpanded ? "close" : "share"} sizeClassName="size-4">
                  <span className="material-symbols-outlined text-[16px]">
                    {waitingShareExpanded ? "expand_less" : "share"}
                  </span>
                </IconTransition>
                <span>Share Options</span>
              </button>
            </div>

            <AnimatePresence initial={false}>
              {waitingShareExpanded && (
                <motion.div
                  id="waiting-share-drawer"
                  data-testid="waiting-share-drawer"
                  variants={shouldReduceMotion ? inlineExpandVariantsReduced : inlineExpandVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="w-full overflow-hidden"
                >
                  <div className="w-full flex flex-col gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!session || !sessionLink) return;
                        const inviteId = createOpaqueInviteId();
                        const trackedUrl = buildInviteShareUrl(sessionLink, inviteId, "whatsapp");
                        const text = encodeURIComponent(
                          `🎬 Join my movie night on Flick! Swipe together to match on what to watch in 3 minutes:\n${trackedUrl}`
                        );
                        window.open(`https://api.whatsapp.com/send?text=${text}`, "_blank", "noopener,noreferrer");
                        registerAndTrackInviteShare({
                          sessionId: session.id,
                          roomRef: session.room_ref,
                          channel: "whatsapp",
                          inviteId,
                        });
                      }}
                      className="w-full h-11 rounded-xl bg-[#25D366]/15 hover:bg-[#25D366]/25 border border-[#25D366]/40 text-[#25D366] font-semibold text-xs tracking-wider uppercase transition-all flex items-center justify-center gap-2 shadow-xs cursor-pointer active:scale-[0.99]"
                    >
                      <span className="font-bold text-sm">💬</span>
                      <span>Send via WhatsApp</span>
                    </button>
                    <button
                      type="button"
                      onClick={shareLink}
                      className="w-full h-11 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground font-semibold text-xs tracking-wider uppercase transition-colors flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">ios_share</span>
                      <span>Share Invite</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* Pulsing indicator */}
          <div className="flex gap-2 pt-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="size-2 rounded-full bg-primary/40 animate-pulse"
                   style={{ animationDelay: `${i * 0.25}s` }} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  /* ============================
     MATCH POPUP MODAL
  ============================ */

  if (showMatch && matchedMovie) {
    return (
      <CurtainCallMatchModal
        matchedMovie={matchedMovie}
        renderMode={renderMode}
        shouldReduceMotion={shouldReduceMotion}
        isRepeatMatch={celebratedMatchIdsRef.current.get(matchedMovie.id) ?? false}
        userRole={session?.user_role}
        isWatchlisted={watchlistedIds.has(matchedMovie.id)}
        watchlistLoading={watchlistAction.getStatus(matchedMovie.id) === "pending"}
        onToggleWatchlist={() => toggleWatchlist(matchedMovie.id, Number(id))}
        savedBurstId={savedBurstId}
        watchlistStatus={watchlistAction.getStatus(matchedMovie.id)}
        watchlistError={
          watchlistAction.errorState?.key === matchedMovie.id
            ? watchlistAction.errorState.message
            : null
        }
        onDismiss={() => {
          trackEvent("match_continue");
          setShowMatch(false);
          setMatchedMovie(null);
          setMatchQueue((prev) => prev.slice(1));
        }}
        onEndSession={async () => {
          trackEvent("match_end_session");
          await endSession();
        }}
        endSessionLoading={endSessionLoading}
        sessionLocked={sessionLocked}
        sessionEnded={Boolean(session?.ended)}
        onFetchMetadata={() => fetchMetadata(matchedMovie.id, matchedMovie.title)}
        onTrailerClick={() => trackEvent("match_trailer_clicked", { movie_id: matchedMovie.id })}
        sessionCode={session?.code}
        onSharePassClick={() =>
          trackEvent("match_share_pass_clicked", {
            movie_id: matchedMovie.id,
            ...(session?.room_ref ? { room_ref: session.room_ref } : {}),
          })
        }
      />
    );
  }

  /* ============================
     AWAITING PARTNER PREFERENCES
  ============================ */

  if (
    session &&
    session.host_joined &&
    session.guest_joined &&
    session.user_preferences_set &&
    !session.preferences_set
  ) {
    return (
      <div className="bg-background font-sans text-foreground min-h-screen min-h-[100dvh] flex flex-col items-center justify-center px-4 sm:px-6">
        <div className="w-full max-w-sm flex flex-col items-center gap-6 text-center p-8 rounded-2xl border border-border bg-surface shadow-sm">
          <div className="size-20 rounded-full bg-surface-secondary border border-border flex items-center justify-center text-primary relative">
            <span className="material-symbols-outlined text-[36px]">tune</span>
            <div className="absolute inset-0 rounded-full border border-primary/30 animate-ping" style={{ animationDuration: "2.5s" }} />
          </div>

          <div>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-primary mb-1 block">
              Hang tight
            </span>
            <h1 className="font-editorial text-2xl md:text-3xl font-semibold tracking-tight text-foreground mb-1.5">
              Waiting for your friend…
            </h1>
            <p className="text-foreground-secondary text-xs leading-relaxed max-w-xs mx-auto">
              You're all set. Just waiting for your friend to pick their preferences.
            </p>
          </div>

          <div className="flex gap-2 pt-2">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="size-2 rounded-full bg-primary/40 animate-pulse"
                style={{ animationDelay: `${i * 0.25}s` }}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  /* ============================
     UNSET USER PREFERENCES FALLBACK
  ============================ */

  if (
    session &&
    session.host_joined &&
    session.guest_joined &&
    session.user_preferences_set === false &&
    !session.preferences_set
  ) {
    return (
      <div className="bg-background font-sans text-foreground min-h-screen min-h-[100dvh] flex flex-col items-center justify-center px-4 sm:px-6">
        <div className="w-full max-w-sm flex flex-col items-center gap-6 text-center p-8 rounded-2xl border border-border bg-surface shadow-sm">
          <div className="size-20 rounded-full bg-surface-secondary border border-border flex items-center justify-center text-primary relative">
            <span className="material-symbols-outlined text-[36px]">tune</span>
          </div>

          <div>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-primary mb-1 block">
              Quick setup
            </span>
            <h1 className="font-editorial text-2xl md:text-3xl font-semibold tracking-tight text-foreground mb-1.5">
              Tell us what you like
            </h1>
            <p className="text-foreground-secondary text-xs leading-relaxed max-w-xs mx-auto">
              Answer a few quick questions so we can find movies you'll both enjoy.
            </p>
          </div>

          <button
            onClick={() => navigate(`/session/${id}/preferences`)}
            className="w-full h-11 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground font-semibold text-xs tracking-wider uppercase transition-all flex items-center justify-center gap-2 active:scale-[0.98]"
          >
            <span className="material-symbols-outlined text-[16px]">tune</span>
            Complete Questionnaire
          </button>
        </div>
      </div>
    );
  }

  /* ============================
     AWAITING PARTNER SYNCHRONY (BUFFER LIMIT)
     — no longer a full-screen takeover; now rendered as an inline overlay
       inside the main swiping UI further below.
  ============================ */

  /* ============================
     MANIFEST DECK CONCLUDED
  ============================ */

  if (isManifestDeck && isDeckCompleted && !showMatch && !session?.ended) {
    return (
      <div className="bg-background font-sans text-foreground min-h-screen min-h-[100dvh] flex flex-col items-center justify-center px-4 sm:px-6">
        <div className="w-full max-w-sm flex flex-col items-center gap-6 text-center p-8 rounded-2xl border border-border bg-surface shadow-sm">
          <div className="size-20 rounded-full bg-surface-secondary border border-border flex items-center justify-center text-primary">
            <span className="material-symbols-outlined text-[36px]">auto_awesome</span>
          </div>

          <div>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-primary mb-1 block">
              All done!
            </span>
            <h2 className="font-editorial text-2xl md:text-3xl font-semibold tracking-tight text-foreground mb-1.5">
              You've seen them all
            </h2>
            <p className="text-foreground-secondary text-xs leading-relaxed max-w-xs mx-auto">
              You and your friend have rated all {totalDeckCards} movies. See what you both liked!
            </p>
          </div>

          <div className="w-full flex flex-col gap-2.5">
            <button
              onClick={endSession}
              disabled={endSessionLoading || sessionLocked || session?.ended}
              className="w-full h-12 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground font-semibold text-xs tracking-wider uppercase transition-colors flex items-center justify-center gap-2 shadow-sm"
            >
              {endSessionLoading ? (
                <span className="size-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <span className="material-symbols-outlined text-[18px]">movie</span>
                  See What You Matched
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ============================
     LOADING MOVIES SKELETON & RETRY VIEW
  ============================ */

  if (!moviesLoaded && movies.length === 0) {
    if (deckError && !isCandidateExhausted) {
      return (
        <div className="bg-background font-sans text-foreground min-h-screen flex flex-col items-center justify-center px-6">
          <div className="w-full max-w-sm flex flex-col items-center gap-6 text-center p-8 rounded-2xl border border-border bg-surface shadow-sm">
            <div className="size-20 rounded-full bg-surface-secondary border border-border flex items-center justify-center text-amber-500">
              <span className="material-symbols-outlined text-[36px]">wifi_off</span>
            </div>

            <div>
              <span className="text-[11px] font-semibold uppercase tracking-widest text-amber-500 mb-1 block">
                Connection Notice
              </span>
              <h1 className="font-editorial text-2xl md:text-3xl font-semibold tracking-tight text-foreground mb-1.5">
                Couldn't load movies
              </h1>
              <p className="text-foreground-secondary text-xs leading-relaxed max-w-xs mx-auto" data-testid="deck-error-message">
                {deckError}
              </p>
            </div>

            <button
              onClick={() => {
                setDeckError(null);
                recommendationsFetchedRef.current = false;
                if (id) fetchDeckCard(id);
              }}
              data-testid="deck-retry-button"
              className="w-full h-11 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground font-semibold text-xs tracking-wider uppercase transition-colors flex items-center justify-center gap-2 shadow-sm"
            >
              <span className="material-symbols-outlined text-[16px]">refresh</span>
              Try Again
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="bg-background font-sans text-foreground min-h-screen min-h-[100dvh] h-[100dvh] max-h-[100dvh] flex flex-col justify-between overflow-hidden max-w-lg mx-auto border-x border-border/40 p-4 sm:p-6 select-none relative md:max-w-xl md:my-auto md:h-[min(94dvh,920px)] md:rounded-3xl md:border md:border-border/60 md:shadow-2xl">
        <div className="flex items-center justify-between py-2.5 sm:py-3.5 border-b border-border/60">
          <div className="h-4 w-32 bg-surface-secondary rounded animate-pulse" />
          <div className="size-8 rounded-full bg-surface-secondary animate-pulse" />
        </div>
        <div className="flex-grow flex items-center justify-center py-4 sm:py-6">
          <DeckCardSkeleton />
        </div>
        <div className="pb-[max(1.25rem,calc(0.75rem+env(safe-area-inset-bottom)))] sm:pb-8 pt-1 sm:pt-2 flex justify-around items-center max-w-sm mx-auto w-full">
          <div className="size-11 sm:size-12 rounded-full bg-surface-secondary animate-pulse" />
          <div className="size-13 sm:size-14 rounded-full bg-surface-secondary animate-pulse" />
          <div className="size-14 sm:size-16 rounded-full bg-primary/20 animate-pulse" />
          <div className="size-11 sm:size-12 rounded-full bg-surface-secondary animate-pulse" />
        </div>

        <ConstraintExhaustionNoticeModal
          isOpen={isCandidateExhausted}
          sessionId={id!}
          userRole={session?.user_role || (session?.host_joined ? "host" : "guest")}
          onClose={() => setIsCandidateExhausted(false)}
          onReplenished={() => {
            setIsCandidateExhausted(false);
            setDeckError(null);
            if (id) fetchDeckCard(id);
          }}
          onConcludeSession={endSession}
          onAdjustPreferences={() => {
            setIsCandidateExhausted(false);
            recommendationsFetchedRef.current = false;
            setMoviesLoaded(false);
            setDeckError(null);
            navigate(`/session/${id}/preferences`);
          }}
        />
      </div>
    );
  }

  /* ============================
     NO MORE MOVIES
  ============================ */

  if (currentIndex >= movies.length && !waitingForPartner) {
    const fetchMoreMovies = async () => {
      setCheckingMore(true);
      try {
        const recos = await apiRequest(`/api/recommendations/?session_id=${id}`);
        if (recos.exhausted || recos.movies.length === 0) {
          setError("No more movies match right now.");
        } else {
          const newMovies = Array.isArray(recos.movies) ? recos.movies : [];
          setMovies(newMovies);
          moviesRef.current = newMovies;
          setCurrentIndex(0);
          trackEvent("movies_refetched", { session_id: Number(id), count: newMovies.length });
        }
      } catch {
        setError("Couldn't load more movies — try again.");
      } finally {
        setCheckingMore(false);
      }
    };

    return (
      <div className="bg-background font-sans text-foreground min-h-screen min-h-[100dvh] flex flex-col items-center justify-center px-4 sm:px-6">
        <div className="w-full max-w-sm flex flex-col items-center gap-6 text-center p-8 rounded-2xl border border-border bg-surface shadow-sm">
          <div className="size-20 rounded-full bg-surface-secondary border border-border flex items-center justify-center text-primary">
            <span className="material-symbols-outlined text-[36px]">movie_filter</span>
          </div>

          <div>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-primary mb-1 block">
              You've seen them all
            </span>
            <h2 className="font-editorial text-2xl font-semibold tracking-tight text-foreground mb-1.5">
              No more movies
            </h2>
            <p className="text-foreground-secondary text-xs leading-relaxed max-w-xs mx-auto">
              You've gone through all the movies for this session.
            </p>
          </div>

          <div className="w-full flex flex-col gap-2.5">
            <button
              onClick={fetchMoreMovies}
              disabled={checkingMore}
              className="w-full h-12 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground font-semibold text-xs tracking-wider uppercase transition-colors flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
            >
              {checkingMore ? (
                <span className="size-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <span className="material-symbols-outlined text-[18px]">refresh</span>
                  Load More Movies
                </>
              )}
            </button>

            <button
              onClick={endSession}
              disabled={endSessionLoading || sessionLocked || session?.ended}
              className="w-full h-11 rounded-xl border border-border bg-surface hover:bg-surface-secondary text-foreground font-semibold text-xs tracking-wider uppercase transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {endSessionLoading ? (
                <span className="size-4 border-2 border-foreground border-t-transparent rounded-full animate-spin" />
              ) : (
                "Finish & See Matches"
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ============================
     MAIN SWIPING UI
  ============================ */

  const movie = activeCardMovie;
  const nextMovie = movies[currentIndex + 1];
  const deepMovie = movies[currentIndex + 2];

  return (
    <div className="fixed inset-0 w-full h-full max-h-[100dvh] overflow-hidden overscroll-none flex flex-col justify-center items-center bg-background select-none z-0">
      <div className="w-full h-full max-w-lg mx-auto border-x border-border/40 flex flex-col justify-between overflow-hidden relative md:max-w-xl md:h-[min(94dvh,920px)] md:rounded-3xl md:border md:border-border/60 md:shadow-2xl bg-background font-sans text-foreground">

      {/* ── Ambient Theatrical Projector Spill (Static CSS-blurred image using existing poster URL, without canvas pixel access) ── */}
      {renderMode === "full" && (
        <div
          data-testid="ambient-projector-spill"
          className="absolute inset-0 overflow-hidden pointer-events-none z-0"
          aria-hidden="true"
        >
          <div
            className="absolute -top-[10%] -left-[10%] w-[120%] h-[80%] rounded-full opacity-20 dark:opacity-25 blur-3xl pointer-events-none"
            style={{
              backgroundImage: movie?.poster_url ? `url(${movie.poster_url})` : undefined,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: "radial-gradient(circle at 50% 30%, transparent 0%, var(--color-background, #0a0d0a) 75%)",
            }}
          />
        </div>
      )}
      {renderMode === "reduced" && (
        <div
          data-testid="ambient-projector-spill"
          className="absolute inset-0 pointer-events-none z-0"
          aria-hidden="true"
          style={{
            background: "linear-gradient(to bottom, rgba(16, 185, 129, 0.05) 0%, var(--color-background, #0a0d0a) 80%)",
          }}
        />
      )}

      {/* ── Partner status pill (top bar) ── */}
      <div
        data-tour="session-header"
        className="flex items-center justify-between px-4 sm:px-6 py-2 sm:py-2.5 apple-glass-chrome border-b border-border/55 z-10 relative shrink-0"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="relative flex items-center justify-center shrink-0">
            {(partnerStatus === "online" || partnerStatus === "swiping") && !shouldReduceMotion && (
              <span
                data-testid="partner-radar-pulse"
                className={`absolute w-3.5 h-3.5 rounded-full bg-primary/30 pointer-events-none ${
                  partnerStatus === "swiping"
                    ? "animate-ping opacity-80"
                    : "animate-[ping_2.5s_cubic-bezier(0,0,0.2,1)_infinite] opacity-40"
                }`}
                aria-hidden="true"
              />
            )}
            <span
              data-testid="partner-status-dot"
              className={`relative w-2 h-2 rounded-full ${
                partnerStatus === "online"  ? "bg-primary" :
                partnerStatus === "swiping" ? "bg-primary animate-pulse" :
                                              "bg-foreground-secondary/40"
              }`}
            />
          </div>
          <span className="text-xs font-medium text-foreground-secondary tracking-wide truncate max-w-[180px] sm:max-w-xs">
            {partnerStatus === "online"  && (effectivePartnerName ? `${effectivePartnerName} connected` : "Friend connected")}
            {partnerStatus === "swiping" && (effectivePartnerName ? `${effectivePartnerName} swiping…` : "Friend swiping…")}
            {partnerStatus === "offline" && (effectivePartnerName ? `${effectivePartnerName} disconnected` : "Friend disconnected")}
          </span>
        </div>

        {/* End / Preferences top-right */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowSessionTour(true)}
            className="size-11 sm:size-9 rounded-full flex items-center justify-center text-foreground-secondary hover:text-foreground hover:bg-surface-secondary transition-colors touch-manipulation"
            title="Swipe guide"
            aria-label="Swipe guide"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[19px] sm:text-[18px]">help</span>
          </button>
          <button
            onClick={() => setShowReQuestionnaire(true)}
            className="size-11 sm:size-9 rounded-full flex items-center justify-center text-foreground-secondary hover:text-foreground hover:bg-surface-secondary transition-colors touch-manipulation"
            title="Adjust taste parameters"
            aria-label="Adjust taste parameters"
          >
            <span className="material-symbols-outlined text-[19px] sm:text-[18px]">tune</span>
          </button>
          {session?.user_role === "guest" ? (
            <button
              onClick={leaveSession}
              disabled={leaveSessionLoading || sessionLocked || session?.ended}
              data-testid="leave-screening-btn"
              className="inline-flex min-h-11 sm:min-h-9 items-center px-2.5 -mr-2 rounded-lg text-xs font-semibold text-foreground-secondary hover:text-foreground hover:bg-surface-secondary transition-colors disabled:opacity-50 cursor-pointer touch-manipulation"
            >
              {leaveSessionLoading ? "Leaving…" : "Leave"}
            </button>
          ) : (
            <button
              onClick={() => {
                setEndSessionError("");
                setShowEndConfirm(true);
              }}
              disabled={endSessionLoading || sessionLocked || session?.ended}
              data-testid="conclude-screening-btn"
              className="inline-flex min-h-11 sm:min-h-9 items-center px-2.5 -mr-2 rounded-lg text-xs font-semibold text-foreground-secondary hover:text-foreground hover:bg-surface-secondary transition-colors disabled:opacity-50 cursor-pointer touch-manipulation"
            >
              {endSessionLoading ? "Ending…" : "End Room"}
            </button>
          )}
        </div>
      </div>

      {/* ── Live affinity hairline indicator (interpolated spring width) ── */}
      {typeof session?.affinity_percent === "number" && (
        <div className="w-full bg-border/40 h-1 overflow-hidden relative" title={`Match rate: ${session.affinity_percent}%`}>
          <motion.div
            data-testid="live-affinity-bar"
            className="h-full bg-primary relative"
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(100, Math.max(0, session.affinity_percent))}%` }}
            transition={shouldReduceMotion ? { duration: 0 } : { type: "spring", stiffness: 140, damping: 24 }}
          />
        </div>
      )}

      {/* ── Slot type badge (Collaborative Deck) ── */}
      {isManifestDeck && currentDeckCard?.slot_type && (
        <div className="flex justify-center pt-2 px-6 z-10">
          <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-primary/10 border border-primary/20 text-primary capitalize">
            {currentDeckCard.slot_type.replace(/_/g, " ")}
          </span>
        </div>
      )}

      {/* ── Boutique curatorial note (Phase 3 Section 8) ── */}
      {isManifestDeck && totalDeckCards < 40 && !isDeckCompleted && (
        <div className="flex justify-center pt-1.5 px-6 z-10" data-testid="boutique-selection-note">
          <span className="text-[11px] font-medium tracking-wide text-primary bg-primary/10 border border-primary/20 rounded-full px-3 py-0.5">
            Curated boutique selection of {totalDeckCards} matching films
          </span>
        </div>
      )}

      {/* ── In-deck retryable error banner (Phase 3 Safe Fallback) ── */}
      {deckError && (
        <div className="mx-6 mt-2 rounded-xl bg-amber-500/10 border border-amber-500/30 px-3.5 py-2.5 text-xs text-amber-700 dark:text-amber-300 flex items-center justify-between gap-2 z-10" data-testid="deck-error-banner">
          <span>{deckError}</span>
          <button
            onClick={() => {
              setDeckError(null);
              if (id) fetchDeckCard(id);
            }}
            className="relative px-2.5 py-1 text-[11px] font-semibold bg-amber-500/20 hover:bg-amber-500/30 rounded-lg active:scale-[0.97] transition-all shrink-0 cursor-pointer before:content-[''] before:absolute before:-inset-2"
          >
            Retry
          </button>
        </div>
      )}

      {/* ── Partner disconnected notification ── */}
      {partnerDisconnected && (
        <div className="mx-6 mt-2 rounded-xl bg-amber-500/10 border border-amber-500/20 px-3.5 py-2 text-xs text-amber-700 dark:text-amber-300 text-center z-10">
          {effectivePartnerName ? `${effectivePartnerName} temporarily disconnected. Waiting for reconnection…` : "Your friend temporarily disconnected. Waiting for reconnection…"}
        </div>
      )}

      {/* ── Partner left session notification (guest left voluntarily) ── */}
      {partnerLeftSession && (
        <div
          data-testid="partner-left-banner"
          className="mx-6 mt-2 rounded-xl bg-surface border border-border px-3.5 py-2 text-xs text-foreground-secondary text-center z-10 flex items-center justify-center gap-2"
        >
          <span className="material-symbols-outlined text-[14px]">person_remove</span>
          <span>{effectivePartnerName ? `${effectivePartnerName} has left the room.` : "Your friend has left the room."} Your room stays open.</span>
        </div>
      )}

      {/* ── Compact partner-synchrony waiting banner (Slice D) ── */}
      {isManifestDeck && waitingForPartner && !showMatch && !session?.ended && (
        <div
          data-testid="partner-waiting-banner"
          className="mx-6 mt-2 rounded-xl bg-primary/8 border border-primary/25 px-3.5 py-2.5 z-20 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="relative shrink-0">
              <span className="material-symbols-outlined text-primary text-[18px]">sync</span>
              <span className="absolute inset-0 rounded-full border border-primary/40 animate-ping" style={{ animationDuration: "2s" }} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-primary leading-none mb-0.5">Partner catching up</p>
              <p className="text-[11px] text-foreground-secondary leading-tight truncate">
                {effectivePartnerName ? `Waiting for ${effectivePartnerName}…` : "Waiting for your friend…"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {lastSwipedCard && (
              <button
                onClick={handleUndo}
                disabled={undoLoading}
                data-testid="waiting-undo-btn"
                className="relative h-8 sm:h-7 px-2.5 rounded-lg border border-border bg-surface text-foreground-secondary hover:text-foreground text-[11px] font-semibold active:scale-[0.97] transition-all disabled:opacity-50 flex items-center gap-1 before:content-[''] before:absolute before:-inset-y-1.5 before:-inset-x-1 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[13px]">undo</span>
                Undo
              </button>
            )}
            <button
              onClick={async () => {
                if (!id || checkingPartner) return;
                setCheckingPartner(true);
                try {
                  await fetchDeckCard(id);
                } finally {
                  setCheckingPartner(false);
                }
              }}
              disabled={checkingPartner}
              data-testid="check-partner-status-btn"
              className="relative h-8 sm:h-7 px-2.5 rounded-lg bg-primary/15 hover:bg-primary/25 text-primary text-[11px] font-semibold active:scale-[0.97] transition-all disabled:opacity-60 flex items-center gap-1 before:content-[''] before:absolute before:-inset-y-1.5 before:-inset-x-1 cursor-pointer"
            >
              <span className={`material-symbols-outlined text-[13px] ${checkingPartner ? "animate-spin" : ""}`}>refresh</span>
              {checkingPartner ? "Checking…" : "Check"}
            </button>
            <button
              onClick={session?.user_role === "guest" ? leaveSession : () => setShowEndConfirm(true)}
              disabled={endSessionLoading || leaveSessionLoading || sessionLocked || session?.ended}
              data-testid="waiting-leave-btn"
              className="relative h-8 sm:h-7 px-2.5 rounded-lg border border-border bg-surface text-foreground-secondary hover:text-foreground text-[11px] font-semibold active:scale-[0.97] transition-all disabled:opacity-50 before:content-[''] before:absolute before:-inset-y-1.5 before:-inset-x-1 cursor-pointer"
              title={session?.user_role === "guest" ? "Leave room" : "End room"}
            >
              <span className="material-symbols-outlined text-[13px]">exit_to_app</span>
            </button>
          </div>
        </div>
      )}

      {/* ── Transient swipe error notification ── */}
      {swipeToast && (
        <div className="mx-6 mt-2 rounded-xl bg-red-500/10 border border-red-500/20 px-3.5 py-2 text-xs text-red-600 dark:text-red-400 text-center z-10 flex items-center justify-center gap-2">
          <span className="material-symbols-outlined text-[16px]">warning</span>
          <span>{swipeToast}</span>
        </div>
      )}

      {/* ── Movie card (Art-House aesthetic) ── */}
      <div className="flex-1 min-h-0 w-full flex items-center justify-center px-3 sm:px-4 py-1 sm:py-2 z-0 relative overflow-hidden">
        {/* Synchronized Micro-Vignette Color Feedback for Button & Shortcut Swipes */}
        <AnimatePresence>
          {buttonVignette && (
            <motion.div
              data-testid="button-vignette-overlay"
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReducedMotion() ? 0.08 : 0.22, ease: "easeOut" }}
              className={`absolute inset-0 pointer-events-none z-30 transition-colors ${
                buttonVignette === "like"
                  ? "shadow-[inset_0_0_90px_rgba(16,185,129,0.3)] bg-gradient-to-t from-emerald-950/25 via-emerald-950/5 to-transparent"
                  : buttonVignette === "dislike"
                  ? "shadow-[inset_0_0_90px_rgba(244,63,94,0.3)] bg-gradient-to-t from-rose-950/25 via-rose-950/5 to-transparent"
                  : "shadow-[inset_0_0_100px_rgba(245,158,11,0.35)] bg-gradient-to-t from-amber-950/30 via-amber-950/10 to-transparent"
              }`}
            />
          )}
        </AnimatePresence>

        {/* Layer 3: Deep Deck (Full Mode only, rendered only when 3+ distinct cards available) */}
        {renderMode === "full" && (deepMovie || (isManifestDeck && deckCardIndex + 2 < totalDeckCards && !isDeckCompleted)) && (
          <div
            aria-hidden="true"
            data-testid="deep-deck-layer"
            style={{
              transform: "scale(0.91) translateY(18px) rotate(-1.5deg)",
              opacity: 0.4,
            }}
            className="absolute h-full max-h-[580px] aspect-[2/3] w-auto max-w-[calc(100vw-1.5rem)] sm:max-w-sm rounded-2xl overflow-hidden border border-border/40 bg-surface shadow-sm pointer-events-none select-none z-0"
          >
            {deepMovie?.poster_url ? (
              <img
                src={deepMovie.poster_url}
                alt=""
                className="w-full h-full object-cover opacity-50"
              />
            ) : (
              <div className="w-full h-full bg-surface-secondary flex items-center justify-center p-6 text-center">
                <span className="material-symbols-outlined text-foreground-secondary/30 text-[48px]">movie</span>
              </div>
            )}
            <div className="absolute inset-0 bg-black/60 pointer-events-none" />
          </div>
        )}

        {/* Layer 2: Next Reel (Full and Reduced Modes) */}
        {renderMode !== "minimal" && (nextMovie || (isManifestDeck && deckCardIndex + 1 < totalDeckCards && !isDeckCompleted)) && (
          <motion.div
            aria-hidden="true"
            data-testid="next-card-layer"
            style={{
              scale: renderMode === "reduced" ? 0.96 : nextCardScale,
              y: renderMode === "reduced" ? 8 : nextCardY,
              opacity: renderMode === "reduced" ? 0.85 : nextCardOpacity,
              rotate: renderMode === "reduced" ? 0 : 1.2,
            }}
            className="absolute h-full max-h-[580px] aspect-[2/3] w-auto max-w-[calc(100vw-1.5rem)] sm:max-w-sm rounded-2xl overflow-hidden border border-border/60 bg-surface shadow-md pointer-events-none select-none z-5"
          >
            {nextMovie?.poster_url ? (
              <img
                src={nextMovie.poster_url}
                alt=""
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-surface-secondary flex flex-col items-center justify-center p-6 text-center">
                <span className="material-symbols-outlined text-foreground-secondary/40 text-[48px] mb-2">
                  movie
                </span>
                <span className="text-xs uppercase tracking-widest text-foreground-secondary/60 font-semibold">
                  Next Screening Title
                </span>
              </div>
            )}
            <motion.div
              style={{ opacity: nextCardDimmer }}
              className="absolute inset-0 bg-black pointer-events-none"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent pointer-events-none" />
            <div className="absolute bottom-0 left-0 right-0 p-5 bg-black/40 backdrop-blur-sm border-t border-white/10 pointer-events-none">
              <h2 className="font-editorial text-2xl font-bold text-white/90 leading-tight truncate">
                {nextMovie ? nextMovie.title : `Selection ${deckCardIndex + 2} of ${totalDeckCards}`}
              </h2>
              {nextMovie && (nextMovie.release_year || nextMovie.rating) && (
                <div className="flex items-center gap-2 mt-1 text-xs text-white/70">
                  {nextMovie.release_year && <span>{nextMovie.release_year}</span>}
                  {nextMovie.release_year && nextMovie.rating && <span>•</span>}
                  {nextMovie.rating && (
                    <span className="flex items-center gap-0.5">
                      <span className="material-symbols-outlined text-[13px] text-amber-400" style={{ fontVariationSettings: "'FILL' 1" }}>
                        star
                      </span>
                      {Number(nextMovie.rating).toFixed(1)}
                    </span>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* Layer 1: Active Screening Card */}
        <AnimatePresence custom={swipeDirection} mode="popLayout">
          {movie && (
            <MovieSwipeCard
              key={movie.id}
              custom={swipeDirection}
              movie={movie}
              disabled={!canSwipe}
              dragX={activeCardDragX}
              activeReaction={superLikeLoading ? "superlike" : buttonVignette}
              renderMode={renderMode}
              onSwipe={(reaction) => handleSwipe(reaction)}
              onInfoClick={() => !isSessionTourLocked && setShowInfoSheet(true)}
              posterLoaded={!!posterLoaded[movie.id]}
              onPosterLoad={() => setPosterLoaded((prev) => ({ ...prev, [movie.id]: true }))}
            />
          )}
        </AnimatePresence>
      </div>

      {/* ── Action buttons & counter ── */}
      <div className="pb-[max(1rem,calc(0.5rem+env(safe-area-inset-bottom)))] sm:pb-5 pt-1 px-4 sm:px-6 z-10 relative shrink-0">
        <div className="flex justify-around items-center max-w-sm mx-auto">

          {/* Undo */}
          <motion.button
            whileTap={lastSwiped && !undoLoading && !isSessionTourLocked ? { scale: 0.88 } : undefined}
            data-tour="session-undo"
            onClick={handleUndo}
            disabled={!lastSwiped || undoLoading || isSessionTourLocked}
            className={`size-11 md:size-12 rounded-full border flex items-center justify-center transition-all touch-manipulation ${
              lastSwiped && !undoLoading && !isSessionTourLocked
                ? "border-border bg-surface text-foreground hover:bg-surface-secondary shadow-sm active:scale-95"
                : "border-border/40 bg-surface/40 text-foreground-secondary/30 cursor-not-allowed"
            }`}
            title="Recall last action"
            aria-label="Recall last action"
          >
            {undoLoading ? (
              <span className="size-4 border-2 border-foreground border-t-transparent rounded-full animate-spin" />
            ) : (
              <span className="material-symbols-outlined text-[18px] sm:text-[20px]">undo</span>
            )}
          </motion.button>

          {/* Dislike / Pass */}
          <motion.button
            whileTap={canSwipe ? { scale: 0.88 } : undefined}
            data-tour="session-pass"
            onClick={() => handleSwipe("dislike")}
            disabled={!canSwipe}
            className={`size-12 sm:size-13 md:size-14 rounded-full border border-border bg-surface flex items-center justify-center shadow-sm transition-all ${
              canSwipe
                ? "hover:border-error/80 hover:text-error hover:bg-error/5 text-foreground-secondary hover:scale-105 active:scale-90 cursor-pointer"
                : "opacity-40 cursor-not-allowed text-foreground-secondary/40"
            }`}
            title="Pass"
            aria-label="Pass"
          >
            <span className="material-symbols-outlined text-[20px] sm:text-[24px]">close</span>
          </motion.button>

          {/* Like / Primary CTA */}
          <motion.button
            whileTap={canSwipe ? { scale: 0.90 } : undefined}
            data-tour="session-like"
            onClick={() => handleSwipe("like")}
            disabled={!canSwipe}
            className={`size-13 sm:size-15 md:size-16 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-md transition-all ${
              canSwipe
                ? "hover:bg-primary-hover hover:scale-105 hover:shadow-lg active:scale-90 cursor-pointer"
                : "opacity-40 cursor-not-allowed"
            }`}
            title="Recommend"
            aria-label="Recommend"
          >
            <span className="material-symbols-outlined text-[24px] sm:text-[28px]" style={{ fontVariationSettings: "'FILL' 1" }}>
              favorite
            </span>
          </motion.button>

          {/* Super-like */}
          <div className="relative">
            {showSuperLikeBurst && (
              <div className="absolute inset-0 rounded-full bg-rating/25 animate-ping pointer-events-none" />
            )}
            <motion.button
              whileTap={canSwipe ? { scale: 0.88 } : undefined}
              data-tour="session-superlike"
              onClick={handleSuperLike}
              disabled={!canSwipe}
              className={`size-11 md:size-12 rounded-full border border-rating/45 bg-rating/12 text-rating flex items-center justify-center shadow-sm transition-all touch-manipulation ${
                canSwipe
                  ? "hover:bg-rating/20 hover:border-rating hover:scale-105 active:scale-90 cursor-pointer"
                  : "opacity-40 cursor-not-allowed"
              }`}
              title="Priority interest"
              aria-label="Priority interest"
            >
              {superLikeLoading ? (
                <span className="size-4 border-2 border-rating border-t-transparent rounded-full animate-spin" />
              ) : (
                <span className="material-symbols-outlined text-[18px] sm:text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
              )}
            </motion.button>
          </div>
        </div>

        {/* Film counter */}
        <p
          data-tour="session-progress"
          className="text-center text-xs font-medium text-foreground-secondary mt-1.5 sm:mt-2.5"
        >
          {isManifestDeck
            ? `Film ${deckCardIndex + 1} of ${totalDeckCards}`
            : `Film ${currentIndex + 1} of ${movies.length}`}
        </p>

        {/* Subtle desktop keyboard shortcuts */}
        <div className="hidden md:flex items-center justify-center gap-2.5 text-[11px] text-foreground-secondary/70 mt-1.5 sm:mt-2 select-none">
          <span className="flex items-center gap-1">
            <kbd className="px-1.5 py-0.5 rounded border border-border bg-surface-secondary font-mono text-[10px]">←</kbd>
            <span>Pass</span>
          </span>
          <span className="text-border">·</span>
          <span className="flex items-center gap-1">
            <kbd className="px-1.5 py-0.5 rounded border border-border bg-surface-secondary font-mono text-[10px]">↑</kbd>
            <span>Super-like</span>
          </span>
          <span className="text-border">·</span>
          <span className="flex items-center gap-1">
            <kbd className="px-1.5 py-0.5 rounded border border-border bg-surface-secondary font-mono text-[10px]">→</kbd>
            <span>Like</span>
          </span>
          <span className="text-border">·</span>
          <span className="flex items-center gap-1">
            <kbd className="px-1.5 py-0.5 rounded border border-border bg-surface-secondary font-mono text-[10px]">Space</kbd>
            <span>Info</span>
          </span>
        </div>
      </div>

      {/* ── INFO BOTTOM SHEET ── */}
      <AnimatePresence>
        {showInfoSheet && (
          <>
            <motion.div
              data-staged-focus="active"
              variants={shouldReduceMotion ? backdropVariantsReduced : backdropVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className={`fixed inset-0 ${STAGED_FOCUS.backdropClassName} z-40`}
              onClick={() => setShowInfoSheet(false)}
            />
            <motion.div
              ref={infoSheetRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="session-info-sheet-title"
              tabIndex={-1}
              variants={shouldReduceMotion ? expandModalVariantsReduced : bottomSheetVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              style={infoSwipe.dragOffsetY > 0 ? { transform: `translateY(${infoSwipe.dragOffsetY}px)` } : undefined}
              className="fixed bottom-0 left-0 right-0 max-w-lg mx-auto z-50 bg-surface border-t border-border rounded-t-3xl max-h-[85vh] overflow-y-auto overscroll-contain px-6 pt-3 pb-[max(2.5rem,calc(1.5rem+env(safe-area-inset-bottom)))] shadow-2xl"
            >
              <div
                {...infoSwipe.handleProps}
                className="flex justify-center mb-3 py-2 -mx-6 px-6 touch-none cursor-grab active:cursor-grabbing"
              >
                <div className="w-10 h-1 bg-border rounded-full" aria-hidden="true" />
              </div>

              <div className="flex justify-between items-center mb-5">
                <h2 id="session-info-sheet-title" className="font-editorial text-2xl font-semibold text-foreground">Film Overview</h2>
                <button
                  type="button"
                  onClick={() => setShowInfoSheet(false)}
                  aria-label="Close film overview"
                  className="size-11 sm:size-9 flex items-center justify-center rounded-full bg-surface-secondary text-foreground-secondary hover:text-foreground transition-transform active:scale-90 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              </div>

              {movie && (
                <div className="space-y-5">
                  {Array.isArray(movie.genres) && movie.genres.length > 0 && (
                    <div data-testid="film-overview-genres" className="flex flex-wrap gap-1.5">
                      {movie.genres.map((g, i) => (
                        <span
                          key={`${g}-${i}`}
                          className="text-xs font-medium bg-primary/10 text-primary px-2.5 py-0.5 rounded-full border border-primary/20"
                        >
                          {g}
                        </span>
                      ))}
                    </div>
                  )}

                  <div>
                    <span className="text-xs font-semibold uppercase tracking-widest text-primary mb-2 block">Synopsis</span>
                    <p className="text-foreground text-[15px] leading-relaxed">{movie.overview || "No synopsis available."}</p>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {movie.rating && (
                      <span className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-surface-secondary border border-border text-xs font-semibold text-foreground">
                        <span className="material-symbols-outlined text-primary text-[14px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                        {movie.rating.toFixed(1)}
                        {movie.vote_count && <span className="text-foreground-secondary font-normal">({movie.vote_count})</span>}
                      </span>
                    )}
                    {movie.release_year && (
                      <span className="px-3 py-1.5 rounded-lg bg-surface-secondary border border-border text-xs text-foreground-secondary font-medium">
                        {movie.release_year}
                      </span>
                    )}
                    {formatRuntime(movie.runtime) && (
                      <span
                        data-testid="film-overview-runtime"
                        className="px-3 py-1.5 rounded-lg bg-surface-secondary border border-border text-xs text-foreground-secondary font-medium"
                      >
                        {formatRuntime(movie.runtime)}
                      </span>
                    )}
                    {(() => {
                      const safeTrailer = safeExternalUrl(movie.trailer_url);
                      return safeTrailer ? (
                        <a
                          href={safeTrailer}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 border border-primary/30 text-primary text-xs font-semibold hover:bg-primary/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          <span aria-hidden="true" className="material-symbols-outlined text-[16px]">play_circle</span>
                          Trailer
                        </a>
                      ) : null;
                    })()}
                  </div>

                  <div>
                    <span className="text-xs font-semibold text-primary mb-2 block">Where to watch</span>
                    <button
                      onClick={() => { setShowInfoSheet(false); openStreamingSheet(movie.id, movie.title); }}
                      className="flex items-center gap-2 w-full px-4 py-3 rounded-xl border border-border bg-surface-secondary hover:bg-surface-secondary/70 transition-colors text-left"
                    >
                      <span className="material-symbols-outlined text-primary text-[18px]">play_circle</span>
                      <span className="text-xs font-semibold text-foreground">Streaming Availability</span>
                      <span className="material-symbols-outlined text-foreground-secondary text-[16px] ml-auto">chevron_right</span>
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ── STREAMING BOTTOM SHEET ── */}
      <AnimatePresence>
        {showStreamingSheet && (
          <>
            <motion.div
              variants={shouldReduceMotion ? backdropVariantsReduced : backdropVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
              onClick={() => setShowStreamingSheet(false)}
            />
            <motion.div
              ref={streamingSheetRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="streaming-sheet-title"
              tabIndex={-1}
              variants={shouldReduceMotion ? expandModalVariantsReduced : bottomSheetVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              style={streamingSwipe.dragOffsetY > 0 ? { transform: `translateY(${streamingSwipe.dragOffsetY}px)` } : undefined}
              className="fixed inset-x-0 bottom-0 max-w-lg mx-auto z-50"
            >
              <div className="bg-surface rounded-t-3xl border-t border-border max-h-[70vh] flex flex-col px-6 pt-3 pb-[max(2rem,calc(1rem+env(safe-area-inset-bottom)))] shadow-2xl">
                <div
                  {...streamingSwipe.handleProps}
                  className="flex justify-center mb-2 py-2 -mx-6 px-6 touch-none cursor-grab active:cursor-grabbing"
                >
                  <div className="w-10 h-1 rounded-full bg-border" aria-hidden="true" />
                </div>

                <div className="flex items-center justify-between pb-3 border-b border-border/60 mb-4">
                  <div>
                    <h3 id="streaming-sheet-title" className="font-editorial text-xl font-semibold text-foreground">Streaming Availability</h3>
                    {streamingMovieTitle && <p className="text-xs text-foreground-secondary mt-0.5">{streamingMovieTitle}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowStreamingSheet(false)}
                    aria-label="Close streaming availability"
                    className="size-11 sm:size-9 rounded-full bg-surface-secondary flex items-center justify-center text-foreground-secondary hover:text-foreground transition-transform active:scale-90 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">close</span>
                  </button>
                </div>

                <div className="overflow-y-auto overscroll-contain flex-1">
                  {streamingLoading ? (
                    <div className="py-4 space-y-2">
                      <StreamingItemSkeleton />
                      <StreamingItemSkeleton />
                      <StreamingItemSkeleton />
                    </div>
                  ) : streamingProviders.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-10 gap-2 text-center">
                      <span className="material-symbols-outlined text-foreground-secondary text-[36px]">tv_off</span>
                      <p className="text-xs font-semibold text-foreground">No current streaming outlets verified</p>
                      <p className="text-[11px] text-foreground-secondary">Available via archival rental or regional theatrical platforms.</p>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {["flatrate", "rent", "buy"].map((type) => {
                        const group = streamingProviders.filter(p => p.type === type);
                        if (group.length === 0) return null;
                        const label = type === "flatrate" ? "Subscription" : type === "rent" ? "Digital Rental" : "Digital Purchase";
                        return (
                          <div key={type}>
                            <span className="text-xs font-semibold text-primary mb-1.5 block">{label}</span>
                            <div className="flex flex-col gap-1.5">
                              {group.map((p, i) => {
                                const safeProviderUrl = safeExternalUrl(p.url);
                                const item = (
                                  <div key={i} className="flex items-center gap-3 bg-surface-secondary/60 hover:bg-surface-secondary rounded-xl px-3 py-2 border border-border transition-colors">
                                    {p.logo_url ? (
                                      <img src={p.logo_url} alt={p.name} className="size-7 rounded-md object-contain bg-surface p-0.5 border border-border" />
                                    ) : (
                                      <div className="size-7 rounded-md bg-primary/10 flex items-center justify-center text-primary">
                                        <span className="material-symbols-outlined text-[16px]">smart_display</span>
                                      </div>
                                    )}
                                    <span className="text-xs font-medium text-foreground flex-1">{p.name}</span>
                                    {safeProviderUrl && (
                                      <span aria-hidden="true" className="material-symbols-outlined text-foreground-secondary text-[14px]">open_in_new</span>
                                    )}
                                  </div>
                                );
                                return safeProviderUrl ? (
                                  <a
                                    key={i}
                                    href={safeProviderUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() =>
                                      trackEvent("streaming_provider_clicked", {
                                        movie_id: streamingMovieId,
                                        provider_name: p.name,
                                        monetization_type: p.type,
                                        session_id: Number(id) || undefined,
                                      })
                                    }
                                    className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                  >
                                    {item}
                                  </a>
                                ) : (
                                  item
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                      <div className="pt-2 text-xs text-foreground-secondary text-center font-sans">
                        Data provided by JustWatch via TMDB
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ── RE-QUESTIONNAIRE SHEET ── */}
      <AnimatePresence>
        {showReQuestionnaire && (
          <>
            <motion.div
              variants={backdropVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end"
              onClick={() => setShowReQuestionnaire(false)}
            />
            <motion.div
              variants={bottomSheetVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="fixed bottom-0 inset-x-0 max-w-lg mx-auto z-50"
            >
              <div className="w-full bg-surface rounded-t-3xl border-t border-border p-6 pb-[max(2rem,calc(1rem+env(safe-area-inset-bottom)))] shadow-2xl" onClick={(e) => e.stopPropagation()}>
                <div className="flex justify-center mb-4">
                  <div className="w-10 h-1 rounded-full bg-border" />
                </div>
                <h3 className="font-editorial text-xl font-semibold text-foreground mb-1">Adjust Taste Parameters</h3>
                <p className="text-xs text-foreground-secondary mb-5 leading-relaxed">
                  Both viewers will re-align their mood and genre selections. Your existing match log remains preserved.
                </p>
                <div className="flex flex-col gap-2.5">
                  <button
                    onClick={async () => {
                      setShowReQuestionnaire(false);
                      recommendationsFetchedRef.current = false;
                      setMoviesLoaded(false);
                      setIsCandidateExhausted(false);
                      setDeckError(null);
                      try {
                        await apiRequest(`/api/sessions/${id}/reset-preferences/`, { method: "POST" });
                      } catch { /* ignored */ }
                      navigate(`/session/${id}/preferences`);
                    }}
                    className="w-full h-11 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground font-semibold text-xs tracking-wider uppercase transition-all flex items-center justify-center gap-2 active:scale-[0.98]"
                  >
                    <span className="material-symbols-outlined text-[16px]">tune</span>
                    Reconfigure Taste Parameters
                  </button>
                  <button
                    onClick={() => setShowReQuestionnaire(false)}
                    className="w-full h-11 rounded-xl border border-border bg-surface hover:bg-surface-secondary text-foreground font-semibold text-xs tracking-wider uppercase transition-all active:scale-[0.98]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ── Constraint Exhaustion Notice Modal (Phase 3 Section 15) ── */}
      <ConstraintExhaustionNoticeModal
        isOpen={isCandidateExhausted}
        sessionId={id!}
        userRole={session?.user_role || (session?.host_joined ? "host" : "guest")}
        onClose={() => setIsCandidateExhausted(false)}
        onReplenished={() => {
          setIsCandidateExhausted(false);
          setDeckError(null);
          if (id) fetchDeckCard(id);
        }}
        onConcludeSession={endSession}
        onAdjustPreferences={() => {
          setIsCandidateExhausted(false);
          recommendationsFetchedRef.current = false;
          setMoviesLoaded(false);
          setDeckError(null);
          navigate(`/session/${id}/preferences`);
        }}
      />

      {/* ── End Screening Confirmation Modal (Slice E — host only) ── */}
      {showEndConfirm && (
        <div
          data-testid="end-confirm-modal"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget && !endSessionLoading) {
              setShowEndConfirm(false);
              setEndSessionError("");
            }
          }}
        >
          <div className="w-full max-w-sm bg-surface border border-border rounded-2xl shadow-xl p-6 flex flex-col gap-4">
            <div className="flex flex-col gap-1 text-center">
              <span className="material-symbols-outlined text-primary text-[32px] mx-auto">stop_circle</span>
              <h2 className="font-editorial text-lg font-semibold tracking-tight text-foreground">End this room?</h2>
              <p className="text-xs text-foreground-secondary leading-relaxed">
                This will end the room for both of you. Your matches will still be saved in Past Rooms.
              </p>
            </div>
            {endSessionError && (
              <div
                role="alert"
                data-testid="end-confirm-error"
                className="rounded-xl bg-error/10 border border-error/25 px-3.5 py-2.5 text-xs text-error text-center font-medium"
              >
                {endSessionError}
              </div>
            )}
            <div className="flex flex-col gap-2.5">
              <button
                onClick={endSession}
                disabled={endSessionLoading}
                data-testid="end-confirm-proceed-btn"
                className="w-full h-11 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground font-semibold text-xs tracking-wider uppercase transition-colors flex items-center justify-center gap-2 shadow-sm disabled:opacity-60 cursor-pointer touch-manipulation"
              >
                {endSessionLoading ? (
                  <span className="size-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <span className="material-symbols-outlined text-[16px]">stop_circle</span>
                    End Room for Both
                  </>
                )}
              </button>
              <button
                onClick={() => {
                  setShowEndConfirm(false);
                  setEndSessionError("");
                }}
                disabled={endSessionLoading}
                className="w-full h-11 rounded-xl border border-border bg-surface hover:bg-surface-secondary text-foreground font-semibold text-xs tracking-wider uppercase transition-colors disabled:opacity-50 cursor-pointer touch-manipulation"
              >
                Keep Room
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Session Spotlight Tutorial ── */}
      <SpotlightTour
        isOpen={showSessionTour}
        steps={SESSION_TOUR_STEPS}
        ariaLabel="Room guide"
        onStepChange={(index, step) => {
          sessionTourStepRef.current = { index, id: step.id };
        }}
        onComplete={handleSessionTourComplete}
        onSkip={handleSessionTourSkip}
      />
      </div>
    </div>
  );
}

export default function SessionPage() {
  return (
    <ErrorBoundary>
      <SessionPageInner />
    </ErrorBoundary>
  );
}
