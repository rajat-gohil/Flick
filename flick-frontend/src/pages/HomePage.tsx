import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence, type Variants } from "framer-motion";
import { apiRequest, ApiError } from "../lib/api";
import { identifyUser, resetAnalyticsIdentity, trackEvent } from "../lib/analytics";
import { isAnalyticsOptedOut } from "../lib/analyticsPrivacy";
import { isGuest, isLoggedIn } from "../lib/auth";
import { markTourFinished, type TourIdentityInput } from "../lib/tutorial";
import CinemaHeader from "../components/CinemaHeader";
import BottomNav from "../components/BottomNav";
import AmbientPosterBackdrop, { AmbientCardBackdrop } from "../components/AmbientPosterBackdrop";
import SpotlightTour, { type SpotlightTourStep } from "../components/SpotlightTour";
import CinemaAdmissionTicket from "../components/CinemaAdmissionTicket";
import CinemaSalonPass from "../components/CinemaSalonPass";
import CuratorsDoubleFeature from "../components/CuratorsDoubleFeature";
import { MovieDetailSheet, type Movie } from "./DiscoverPage";
import { ActionButton } from "../components/motion/ActionButton";
import { IconTransition } from "../components/motion/IconTransition";
import { useKeyedActionStatus, useActionStatus } from "../lib/motion";
import { usePrefersReducedMotion } from "../lib/motion";
import { useAccessibleDialog, useSheetSwipeDismiss } from "../lib/useAccessibleDialog";

const homeStaggerContainer: Variants = {
  initial: {},
  animate: {
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.02,
    },
  },
};

const homeSectionItem: Variants = {
  initial: { opacity: 0, y: 12 },
  animate: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.28,
      ease: [0.16, 1, 0.3, 1],
    },
  },
};

const HOME_TOUR_STEPS: SpotlightTourStep[] = [
  {
    id: "welcome",
    title: "Welcome to Flick",
    description:
      "Pick a movie on your own in seconds, or start a room to swipe and match with a friend.",
    icon: "theaters",
    placement: "center",
    nextLabel: "Start Tour",
  },
  {
    id: "launch-deck",
    target: '[data-tour="home-launch-deck"]',
    title: "Start a Room",
    description:
      "Pick genres and languages — or tap Quick Start — then share the room code or invite link.",
    icon: "confirmation_number",
  },
  {
    id: "join-room",
    target: '[data-tour="home-join-code"]',
    title: "Join with a Room Code",
    description:
      "Have a 6-character code from a friend? Enter it here to join their room.",
    icon: "meeting_room",
  },
  {
    id: "curator-archive",
    target: [
      '[data-tour="home-curator-feature"]',
      '[data-tour="home-curator"]',
      '[data-tour="home-explore-catalogue"]',
    ],
    title: "Featured Movie & Browse",
    description:
      "Check out the featured pick, inspect details, save to your Watchlist, or browse all movies.",
    icon: "auto_awesome",
  },
  {
    id: "navigation",
    target: ['[data-tour="nav-mobile"]', '[data-tour="nav-desktop"]'],
    title: "Navigate the App",
    description:
      "Switch between Home, Rooms, Browse, Watchlist, and Profile.",
    icon: "explore",
    nextLabel: "Finish",
  },
];

function safeStorageGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore restricted/unavailable storage errors
  }
}

function safeIsLoggedIn(): boolean {
  try {
    return isLoggedIn();
  } catch {
    return false;
  }
}

function safeIsGuest(): boolean {
  try {
    return isGuest();
  } catch {
    return false;
  }
}

/* ============================
   TYPES
============================ */

type ApiErrorResponse = {
  error?: string;
  errors?: { detail?: string; non_field_errors?: string[] };
};

type RecentSession = {
  id: number;
  name: string;
  date: string;
  matches: number;
  ended: boolean;
  participants: { avatar?: string; initials: string }[];
};

type DiscoverApiResponse = {
  movies?: Movie[];
  results?: Movie[];
};

/* ============================
   HELPERS & SUB-COMPONENTS
============================ */

function AvatarPlaceholder({ initials }: { initials: string }) {
  return (
    <div className="size-7 rounded-full border border-border bg-surface-secondary flex items-center justify-center text-[10px] font-bold text-foreground">
      {initials}
    </div>
  );
}

/* ============================
   MAIN HOMEPAGE
============================ */

export default function HomePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const userDisplayName = safeStorageGet("display_name") || safeStorageGet("username") || "";

  // Session & Join State
  const [joinCode, setJoinCode] = useState("");
  const [joinLoading, setJoinLoading] = useState(false);
  const [joinError, setJoinError] = useState("");
  const [recentSessions, setRecentSessions] = useState<RecentSession[]>([]);

  // Featured Movie State
  const [curatorMovie, setCuratorMovie] = useState<Movie | null>(null);
  const [curatorShelf, setCuratorShelf] = useState<Movie[]>([]);
  const [curatorLoading, setCuratorLoading] = useState(true);
  const [curatorError, setCuratorError] = useState(false);
  const [spotlightImgError, setSpotlightImgError] = useState(false);
  const curatorFetchInFlightRef = useRef(false);
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);
  const [watchlistIds, setWatchlistIds] = useState<Set<number>>(new Set());
  const watchlistAction = useKeyedActionStatus<number>({ errorDurationMs: 0 });
  const pendingWatchlistRef = useRef<Set<number>>(new Set());

  // Account Activation State
  const [profileUser, setProfileUser] = useState<{
    id?: number;
    username?: string;
    display_name?: string;
    email?: string;
    email_verified?: boolean;
    is_guest?: boolean;
    analytics_id?: string;
    recovery_code?: string;
  } | null>(null);
  const [homeTourOpen, setHomeTourOpen] = useState(false);
  const homeTourDismissedRef = useRef(false);
  const homeTourStepRef = useRef<{ index: number; id: string }>({ index: 0, id: "welcome" });
  const [showActivationModal, setShowActivationModal] = useState(false);
  const activationCopy = useActionStatus();
  const [resendingVerification, setResendingVerification] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);

  /* ── Load user profile for activation status & canonical tour identity ── */
  useEffect(() => {
    let active = true;
    if (!safeIsLoggedIn()) {
      return;
    }
    apiRequest("/api/users/profile/")
      .then((res: { success?: boolean; user?: typeof profileUser }) => {
        if (!active) return;
        if (res?.success && res.user) {
          setProfileUser(res.user);
          if (res.user.id !== undefined && res.user.id !== null) {
            safeStorageSet("user_id", String(res.user.id));
            identifyUser(res.user.analytics_id ?? null, {
              is_guest: Boolean(res.user.is_guest),
              analytics_id: res.user.analytics_id,
            });
          }
          if (res.user.is_guest === false) {
            safeStorageSet("is_guest", "false");
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const tourIdentity: TourIdentityInput = useMemo(
    () => ({
      userId: profileUser?.id,
      username: profileUser?.username,
    }),
    [profileUser?.id, profileUser?.username]
  );

  const handleCompleteHomeTour = () => {
    homeTourDismissedRef.current = true;
    markTourFinished("home", "completed", tourIdentity);
    trackEvent("tutorial_completed", { tour: "home" });
    setHomeTourOpen(false);
  };

  const handleSkipHomeTour = () => {
    homeTourDismissedRef.current = true;
    markTourFinished("home", "skipped", tourIdentity);
    trackEvent("tutorial_skipped", {
      tour: "home",
      step_id: homeTourStepRef.current.id,
      step_index: homeTourStepRef.current.index,
    });
    setHomeTourOpen(false);
  };

  // An account is unactivated ONLY if it is an unconverted guest account.
  // When profile is fetched from backend, profileUser.is_guest is authoritative.
  const isGuestAccount = profileUser ? Boolean(profileUser.is_guest) : safeIsGuest();
  // isAccountUnactivated drives the activation modal (banner UI was removed; modal kept for profile page trigger)
  const _isAccountUnactivated = safeIsLoggedIn() && isGuestAccount;
  void _isAccountUnactivated; // suppress unused-var; modal still referenced via showActivationModal

  /* ── Load recent sessions ── */
  useEffect(() => {
    apiRequest("/api/sessions/recent/")
      .then((data: { sessions?: RecentSession[] }) => {
        if (Array.isArray(data.sessions)) {
          setRecentSessions(data.sessions);
        }
      })
      .catch(() => {});
  }, []);

  /* ── Load user watchlist for status checks ── */
  const loadWatchlist = () => {
    apiRequest("/api/watchlist/")
      .then((data: { watchlist?: { movie_id: number; tmdb_id?: number }[] }) => {
        if (Array.isArray(data.watchlist)) {
          const ids = new Set<number>();
          data.watchlist.forEach((item) => {
            if (item.movie_id) ids.add(item.movie_id);
            if (item.tmdb_id) ids.add(item.tmdb_id);
          });
          setWatchlistIds(ids);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadWatchlist();
  }, []);

  /* ── Load Curator's Selection from Curators Selection API ── */
  const loadCuratorSelection = useCallback(async () => {
    if (curatorFetchInFlightRef.current) return;
    curatorFetchInFlightRef.current = true;
    setCuratorLoading(true);
    setCuratorError(false);
    try {
      const data = await apiRequest("/api/curators-selection/");
      const list: Movie[] = Array.isArray(data?.movies)
        ? data.movies
        : Array.isArray(data?.results)
        ? data.results
        : Array.isArray(data)
        ? data
        : [];

      if (list.length > 0) {
        const spotlight = list[0];
        setCuratorMovie(spotlight);
        setSpotlightImgError(false);
        setCuratorShelf(
          list.filter((m: Movie) => (m.id || m.tmdb_id) !== (spotlight.id || spotlight.tmdb_id)).slice(0, 5)
        );
      } else {
        const fallback: DiscoverApiResponse = await apiRequest("/api/discover/?category=top_rated&page=1");
        const fallbackList = Array.isArray(fallback?.movies) ? fallback.movies : [];
        if (fallbackList.length > 0) {
          setCuratorMovie(fallbackList[0]);
          setCuratorShelf(fallbackList.slice(1, 6));
        } else {
          setCuratorMovie(null);
          setCuratorShelf([]);
        }
      }
    } catch (err) {
      console.error("[HomePage] Error loading featured movie, falling back to top_rated:", err);
      try {
        const fallback: DiscoverApiResponse = await apiRequest("/api/discover/?category=top_rated&page=1");
        const list = Array.isArray(fallback?.movies) ? fallback.movies : [];
        if (list.length > 0) {
          setCuratorMovie(list[0]);
          setCuratorShelf(list.slice(1, 6));
        } else {
          setCuratorMovie(null);
          setCuratorShelf([]);
        }
      } catch (errFallback) {
        console.error("[HomePage] Error loading featured fallback:", errFallback);
        setCuratorMovie(null);
        setCuratorShelf([]);
        setCuratorError(true);
      }
    } finally {
      curatorFetchInFlightRef.current = false;
      setCuratorLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCuratorSelection();
  }, [loadCuratorSelection]);

  /* ── Watchlist Toggle ── */
  const handleToggleWatchlist = async (movie: Movie) => {
    const targetId = movie.id || movie.tmdb_id;
    if (pendingWatchlistRef.current.has(targetId)) return;
    const inList = watchlistIds.has(targetId);
    pendingWatchlistRef.current.add(targetId);
    watchlistAction.setPending(targetId);

    if (inList) {
      try {
        await apiRequest(`/api/watchlist/${targetId}/`, { method: "DELETE" });
        setWatchlistIds((prev) => {
          const next = new Set(prev);
          next.delete(targetId);
          return next;
        });
        watchlistAction.setConfirmed(targetId);
        trackEvent("watchlist_removed", { movie_id: targetId, source: "home" });
      } catch {
        watchlistAction.setError(targetId, "Couldn't update Watchlist. Please try again.");
      } finally {
        pendingWatchlistRef.current.delete(targetId);
      }
    } else {
      try {
        await apiRequest("/api/watchlist/", {
          method: "POST",
          body: JSON.stringify({
            tmdb_id: movie.tmdb_id,
            title: movie.title,
            poster_url: movie.poster_url,
            release_year: movie.release_year,
            rating: movie.rating,
          }),
        });
        setWatchlistIds((prev) => new Set(prev).add(targetId));
        watchlistAction.setConfirmed(targetId);
        trackEvent("watchlist_added", { movie_id: targetId, source: "home" });
      } catch {
        watchlistAction.setError(targetId, "Couldn't save movie to Watchlist. Please try again.");
      } finally {
        pendingWatchlistRef.current.delete(targetId);
      }
    }
  };

  /* ── Join Session Handler ── */
  async function handleJoinSession() {
    const code = joinCode.trim().toUpperCase();
    if (!code) { setJoinError("Please enter a 6-character code"); return; }
    if (code.length !== 6) { setJoinError("Session codes are 6 characters"); return; }
    setJoinError("");
    setJoinLoading(true);
    try {
      const optedOut = isAnalyticsOptedOut();
      const data = await apiRequest("/api/sessions/join/", {
        method: "POST",
        body: JSON.stringify(
          optedOut ? { code } : { code, join_method: "manual_code" }
        ),
      });
      const attr = data?.analytics_attribution;
      if (!data?.already_joined) {
        trackEvent("invite_joined", {
          join_method: attr?.join_method || "manual_code",
          channel: attr?.channel || "copy_code",
          ...(attr?.room_ref || data?.room_ref
            ? { room_ref: attr?.room_ref || data?.room_ref }
            : {}),
          ...(typeof attr?.is_new_user === "boolean"
            ? { is_new_user: attr.is_new_user }
            : {}),
        });
      }
      if (data.user_preferences_set) {
        navigate(`/session/${data.session_id}`);
      } else {
        navigate(`/session/${data.session_id}/preferences`);
      }
    } catch (err: unknown) {
      let message = "Unable to join session";
      if (err instanceof ApiError) {
        message = err.message;
      } else if (err instanceof Error) {
        message = err.message;
      } else if (typeof err === "object" && err !== null) {
        const apiError = err as ApiErrorResponse;
        if (apiError.error) {
          message = apiError.error;
        } else if (Array.isArray(apiError.errors?.non_field_errors)) {
          message = apiError.errors.non_field_errors[0] || message;
        }
      }
      setJoinError(message);
      trackEvent("invite_join_failed", {
        join_method: "manual_code",
        channel: "copy_code",
        reason: message,
      });
    } finally {
      setJoinLoading(false);
    }
  }

  function handleLogout() {
    try {
      ["auth_token", "username", "display_name", "email", "user_id"].forEach((k) =>
        localStorage.removeItem(k)
      );
    } catch {
      // Ignore storage errors
    }
    resetAnalyticsIdentity();
    navigate("/", { replace: true });
  }

  const isReduced = usePrefersReducedMotion();
  const activationDialogRef = useRef<HTMLDivElement>(null);
  useAccessibleDialog(showActivationModal, () => setShowActivationModal(false), activationDialogRef);
  const activationSwipe = useSheetSwipeDismiss(() => setShowActivationModal(false), isReduced);

  /* ============================
     RENDER
  ============================ */

  return (
    <div className="relative bg-background font-sans text-foreground min-h-screen min-h-[100dvh] flex flex-col antialiased selection:bg-primary/20 selection:text-foreground">
      <AmbientPosterBackdrop />

      {/* ── Top Editorial Navigation ── */}
      <CinemaHeader current="home" />

      {/* ── Main Content Container ── */}
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 md:py-10 pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))] md:pb-16">
        <motion.div
          variants={isReduced ? undefined : homeStaggerContainer}
          initial={isReduced ? false : "initial"}
          animate="animate"
          className="space-y-12 sm:space-y-16"
        >
          {/* ══════════════════════════════════════════════════════
              SECTION A — PRIMARY ACTIONS
          ══════════════════════════════════════════════════════ */}
          <motion.div variants={isReduced ? undefined : homeSectionItem}>
            <section aria-labelledby="salon-entrance-heading" className="space-y-5 lg:space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1 max-w-2xl">
                  {userDisplayName && (
                    <p className="text-sm font-medium text-primary">
                      Welcome, {userDisplayName}
                    </p>
                  )}
                  <h1
                    id="salon-entrance-heading"
                    className="font-editorial text-3xl sm:text-4xl md:text-5xl font-semibold text-foreground tracking-tight leading-[1.12]"
                  >
                    What are we watching?
                  </h1>
                </div>

                <button
                  type="button"
                  onClick={() => setHomeTourOpen(true)}
                  className="self-start sm:self-auto inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-full border border-border bg-surface hover:bg-surface-secondary active:scale-[0.98] text-xs sm:text-sm font-medium text-foreground-secondary hover:text-foreground transition-all cursor-pointer shrink-0"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[16px]">help</span>
                  <span>Quick guide</span>
                </button>
              </div>

              {/* Primary Two-Card Visual Split + Compact Room Code Bar */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                {/* Pick a movie alone — Elevated Surface + Fanned Poster Stack */}
                <div className="lg:col-span-6 relative overflow-hidden rounded-2xl border border-border bg-surface hover:border-border/90 p-6 sm:p-7 flex flex-col justify-between gap-6 shadow-sm hover:shadow-md transition-all group">
                  <AmbientCardBackdrop
                    src="/card-bg-solo.jpg"
                    variant="split"
                    objectPosition="object-[72%_32%]"
                  />
                  <div className="flex items-start justify-between gap-3 sm:gap-4 relative z-10">
                    <div className="space-y-2 min-w-0 flex-1 max-w-xs">
                      <div className="inline-flex size-10 items-center justify-center rounded-xl bg-surface-secondary text-foreground border border-border/60 mb-1">
                        <span aria-hidden="true" className="material-symbols-outlined text-[22px]">
                          style
                        </span>
                      </div>
                      <h2 className="font-editorial text-2xl sm:text-[1.75rem] font-semibold text-foreground tracking-tight leading-snug">
                        Pick a movie alone
                      </h2>
                      <p className="text-sm text-foreground-secondary leading-relaxed">
                        Swipe 10 picks and decide fast.
                      </p>
                    </div>

                    {/* Fanned Live Movie Posters Preview */}
                    {(() => {
                      const seen = new Set<number | string>();
                      const previewPosters = [curatorMovie, ...curatorShelf]
                        .filter((m): m is Movie => {
                          if (!m?.poster_url) return false;
                          const key = m.id || m.tmdb_id || m.title;
                          if (seen.has(key)) return false;
                          seen.add(key);
                          return true;
                        })
                        .slice(0, 3);
                      if (previewPosters.length === 0) return null;
                      return (
                        <div
                          aria-hidden="true"
                          className="flex items-center justify-end relative h-24 w-24 sm:h-28 sm:w-32 shrink-0 pr-0.5 sm:pr-1 pt-1"
                        >
                          {previewPosters.map((m, idx) => {
                            const rotations = [
                              "-rotate-6 -translate-x-5 sm:-translate-x-8 translate-y-1",
                              "rotate-0 z-10",
                              "rotate-6 translate-x-4 sm:translate-x-7 translate-y-1",
                            ];
                            return (
                              <div
                                key={`preview-${m.id || m.tmdb_id || m.title}-${idx}`}
                                className={`absolute right-3.5 sm:right-5 w-12 sm:w-16 aspect-[2/3] rounded-lg overflow-hidden border border-border shadow-md bg-surface-secondary transition-transform duration-300 group-hover:scale-105 ${rotations[idx] || ""}`}
                              >
                                <img
                                  src={m.poster_url || ""}
                                  alt=""
                                  className="w-full h-full object-cover"
                                />
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>

                  <div className="relative z-10 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        const moodParam = searchParams.get("mood");
                        navigate(
                          moodParam
                            ? `/solo-quick-pick?mood=${encodeURIComponent(moodParam)}`
                            : "/solo-quick-pick"
                        );
                      }}
                      className="min-h-11 px-6 rounded-full bg-foreground hover:bg-foreground/90 text-surface text-sm font-semibold transition-all active:scale-[0.98] cursor-pointer inline-flex items-center justify-center gap-2 shadow-xs"
                    >
                      <span>Pick a Movie</span>
                      <span aria-hidden="true" className="material-symbols-outlined text-[18px]">arrow_forward</span>
                    </button>
                  </div>
                </div>

                {/* Watch with a friend — Deep Forest Card */}
                <div className="lg:col-span-6 flex">
                  <CinemaAdmissionTicket
                    onLaunch={() => navigate("/session/create")}
                    onExplore={() => navigate("/discover?view=catalogue")}
                    className="w-full h-full"
                  />
                </div>
              </div>

              {/* Join with a room code */}
              <CinemaSalonPass
                joinCode={joinCode}
                setJoinCode={setJoinCode}
                onJoin={handleJoinSession}
                loading={joinLoading}
                error={joinError}
              />
            </section>
          </motion.div>

          {/* ══════════════════════════════════════════════════════
              SECTION B — FEATURED MOVIE
          ══════════════════════════════════════════════════════ */}
          <motion.div variants={isReduced ? undefined : homeSectionItem}>
            <section aria-labelledby="curator-heading" className="space-y-5">
              <div
                data-tour="home-curator"
                className="flex items-end justify-between gap-3 border-b border-border/60 pb-3"
              >
                <h2 id="curator-heading" className="font-editorial text-2xl sm:text-3xl font-semibold text-foreground leading-tight">
                  Featured Movie
                </h2>
                <button
                  type="button"
                  onClick={() => navigate("/discover?view=catalogue")}
                  className="shrink-0 whitespace-nowrap min-h-11 sm:min-h-9 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline active:scale-[0.98] transition-transform group cursor-pointer"
                >
                  <span>Browse Movies</span>
                  <span aria-hidden="true" className="material-symbols-outlined text-[16px] group-hover:translate-x-0.5 transition-transform">
                    arrow_forward
                  </span>
                </button>
              </div>

              {curatorLoading ? (
                <div className="rounded-3xl border border-border bg-surface p-8 animate-pulse h-64 flex items-center justify-center">
                  <span className="text-sm text-foreground-secondary">
                    Loading featured movie…
                  </span>
                </div>
              ) : curatorMovie ? (
                <div className="space-y-6">
                  {/* Atmospheric Full-Bleed Backdrop Showcase */}
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={curatorMovie.id || curatorMovie.tmdb_id || curatorMovie.title}
                      initial={isReduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={isReduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                      transition={{
                        duration: 0.22,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      data-tour="home-curator-feature"
                      className="relative rounded-3xl overflow-hidden apple-showcase-surface text-white shadow-lg ring-1 ring-inset ring-white/12 group"
                    >
                      {/* Diffused film still backdrop */}
                      {!spotlightImgError && (curatorMovie.backdrop_url || curatorMovie.poster_url) && (
                        <img
                          src={curatorMovie.backdrop_url || curatorMovie.poster_url || ""}
                          alt=""
                          aria-hidden="true"
                          className="absolute inset-0 w-full h-full object-cover object-center opacity-35 scale-105 blur-[2px]"
                        />
                      )}
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-r from-[#080C09]/95 via-[#0B110C]/82 to-[#0D1610]/58"
                      />

                      <div className="relative z-10 p-5 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center gap-6 sm:gap-8">
                        {/* Framed Crisp Poster (controlled proportion, never giant height) */}
                        <div className="w-36 sm:w-44 md:w-48 aspect-[2/3] rounded-2xl overflow-hidden bg-[#131A15] ring-1 ring-white/20 shadow-2xl shrink-0 mx-auto sm:mx-0">
                          {!spotlightImgError && curatorMovie.poster_url ? (
                            <img
                              src={curatorMovie.poster_url}
                              alt={curatorMovie.title}
                              className={`w-full h-full object-cover object-center transition-transform duration-500 ease-out ${
                                isReduced ? "" : "group-hover:scale-[1.03]"
                              }`}
                              onError={() => setSpotlightImgError(true)}
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center text-white/70 p-4 text-center">
                              <span aria-hidden="true" className="material-symbols-outlined text-4xl mb-1">movie</span>
                              <span className="text-xs font-editorial font-semibold line-clamp-2">{curatorMovie.title}</span>
                            </div>
                          )}
                        </div>

                        {/* Showcase Details & Actions */}
                        <div className="flex-1 min-w-0 space-y-4">
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-2.5 text-sm text-white/75">
                              {curatorMovie.release_year && (
                                <span className="font-medium">{curatorMovie.release_year}</span>
                              )}
                              {curatorMovie.rating && (
                                <>
                                  {curatorMovie.release_year && <span aria-hidden="true">·</span>}
                                  <span className="font-semibold text-[#F4B942] inline-flex items-center gap-1">
                                    <span aria-hidden="true" className="material-symbols-outlined text-[15px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                                      star
                                    </span>
                                    {curatorMovie.rating.toFixed(1)}
                                  </span>
                                </>
                              )}
                            </div>

                            <h3 className="font-editorial text-2xl sm:text-3xl md:text-4xl font-semibold text-white tracking-tight leading-tight">
                              {curatorMovie.title}
                            </h3>

                            {curatorMovie.explanation?.reason?.trim() && curatorMovie.explanation?.confidence !== "COLD_START" && (
                              <p className="text-sm text-[#7AD19A] font-medium leading-snug">
                                {curatorMovie.explanation.reason.trim()}
                              </p>
                            )}

                            {curatorMovie.overview && (
                              <p className="text-sm text-white/80 line-clamp-3 leading-relaxed max-w-2xl">
                                {curatorMovie.overview}
                              </p>
                            )}
                          </div>

                          <div className="pt-1 flex flex-wrap items-center gap-2.5">
                            <ActionButton
                              status={watchlistAction.getStatus(curatorMovie.id || curatorMovie.tmdb_id)}
                              onClick={() => handleToggleWatchlist(curatorMovie)}
                              confirmedClassName="ring-1 ring-[#7AD19A]/60"
                              errorClassName="border-error/60 bg-error/25 text-white"
                              className={`min-h-11 sm:min-h-10 px-4 rounded-full border text-sm font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
                                watchlistIds.has(curatorMovie.id || curatorMovie.tmdb_id)
                                  ? "border-[#7AD19A]/60 bg-[#6FA77E]/25 text-[#A7E6BE]"
                                  : "border-white/25 hover:border-white/50 bg-white/10 hover:bg-white/15 text-white"
                              }`}
                            >
                              <IconTransition
                                iconKey={`${watchlistAction.getStatus(curatorMovie.id || curatorMovie.tmdb_id)}-${watchlistIds.has(curatorMovie.id || curatorMovie.tmdb_id)}`}
                                sizeClassName="size-4"
                              >
                                {watchlistAction.getStatus(curatorMovie.id || curatorMovie.tmdb_id) === "pending" ? (
                                  <span className="size-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                                ) : (
                                  <span className="material-symbols-outlined text-[16px]">
                                    {watchlistAction.getStatus(curatorMovie.id || curatorMovie.tmdb_id) === "error"
                                      ? "error_outline"
                                      : watchlistIds.has(curatorMovie.id || curatorMovie.tmdb_id)
                                      ? "bookmark_added"
                                      : "bookmark"}
                                  </span>
                                )}
                              </IconTransition>
                              <span>
                                {watchlistAction.getStatus(curatorMovie.id || curatorMovie.tmdb_id) === "pending"
                                  ? "Saving…"
                                  : watchlistAction.getStatus(curatorMovie.id || curatorMovie.tmdb_id) === "error"
                                  ? "Retry"
                                  : watchlistIds.has(curatorMovie.id || curatorMovie.tmdb_id)
                                  ? "In Watchlist"
                                  : "Add to Watchlist"}
                              </span>
                            </ActionButton>

                            <button
                              type="button"
                              onClick={() => setSelectedMovie(curatorMovie)}
                              className="min-h-11 sm:min-h-10 px-4 rounded-full border border-white/25 bg-white/10 hover:bg-white/18 active:scale-[0.98] text-white font-medium text-sm transition-all flex items-center gap-1.5 cursor-pointer"
                            >
                              Details
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                navigate("/session/create", {
                                  state: { preseedMovie: curatorMovie },
                                })
                              }
                              className="min-h-11 sm:min-h-10 px-5 rounded-full bg-white hover:bg-white/90 active:scale-[0.98] text-[#0B100C] text-sm font-semibold transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
                            >
                              <span>Match with a friend</span>
                            </button>
                          </div>
                          {watchlistAction.errorState?.key === (curatorMovie.id || curatorMovie.tmdb_id) && (
                            <p role="alert" className="text-xs font-medium text-rose-200">
                              {watchlistAction.errorState.message}
                            </p>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  </AnimatePresence>

                  {/* More Picks — Horizontal Poster Strip */}
                  {curatorShelf.length > 0 && (
                    <div className="space-y-3">
                      <h4 className="text-sm font-semibold text-foreground-secondary">
                        More picks
                      </h4>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5 sm:gap-4">
                        {curatorShelf.map((m, idx) => {
                          const id = m.id || m.tmdb_id;
                          const isSelected = curatorMovie && (curatorMovie.id || curatorMovie.tmdb_id) === id;
                          return (
                            <button
                              key={`more-pick-${id}-${idx}`}
                              type="button"
                              aria-pressed={Boolean(isSelected)}
                              onClick={() => {
                                setSpotlightImgError(false);
                                setCuratorMovie(m);
                              }}
                              className="text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-2xl active:scale-[0.98] transition-transform"
                            >
                              <div
                                className={`aspect-[2/3] w-full rounded-2xl overflow-hidden bg-surface-secondary border transition-all shadow-xs ${
                                  isSelected
                                    ? "ring-2 ring-primary ring-offset-2 ring-offset-background border-primary shadow-md"
                                    : "border-border group-hover:border-primary/50 group-hover:shadow-md"
                                }`}
                              >
                                {m.poster_url ? (
                                  <img
                                    src={m.poster_url}
                                    alt={m.title}
                                    loading="lazy"
                                    className={`w-full h-full object-cover transition-transform duration-300 ${
                                      isReduced ? "" : "group-hover:scale-[1.03]"
                                    }`}
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-foreground-secondary">
                                    <span aria-hidden="true" className="material-symbols-outlined text-2xl">movie</span>
                                  </div>
                                )}
                              </div>
                              <div className="mt-2 px-0.5">
                                <h5 className={`font-editorial text-sm font-semibold truncate transition-colors ${isSelected ? "text-primary" : "text-foreground group-hover:text-primary"}`}>
                                  {m.title}
                                </h5>
                                <div className="flex items-center gap-1.5 text-xs text-foreground-secondary mt-0.5">
                                  <span>{m.release_year || "Movie"}</span>
                                  {m.rating && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="font-medium text-foreground inline-flex items-center gap-0.5">
                                        <span aria-hidden="true" className="text-rating">★</span>
                                        {m.rating.toFixed(1)}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div
                  data-testid="curator-fallback-card"
                  data-state={curatorError ? "error" : "empty"}
                  className="rounded-2xl border border-border bg-surface p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5 shadow-xs"
                >
                  <div className="space-y-1">
                    <h3 className="font-editorial text-lg sm:text-xl font-semibold text-foreground">
                      Featured movie is temporarily unavailable
                    </h3>
                    <p className="text-sm text-foreground-secondary leading-relaxed max-w-lg">
                      Couldn&apos;t load today&apos;s featured pick. Try again or browse all movies.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => loadCuratorSelection()}
                      disabled={curatorLoading}
                      className="min-h-11 sm:min-h-10 px-5 rounded-full bg-primary hover:bg-primary-hover text-primary-foreground text-sm font-semibold active:scale-[0.98] transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[16px]">refresh</span>
                      <span>{curatorLoading ? "Retrying…" : "Retry"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate("/discover?view=catalogue")}
                      className="min-h-11 sm:min-h-10 px-5 rounded-full border border-border bg-background hover:bg-surface-secondary text-foreground text-sm font-medium transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Browse Movies</span>
                      <span aria-hidden="true" className="material-symbols-outlined text-[16px]">arrow_forward</span>
                    </button>
                  </div>
                </div>
              )}
            </section>
          </motion.div>

          {/* ══════════════════════════════════════════════════════
              SECTION C — DOUBLE FEATURE
          ══════════════════════════════════════════════════════ */}
          <motion.div variants={isReduced ? undefined : homeSectionItem}>
            <CuratorsDoubleFeature
              onMovieClick={(movie) => setSelectedMovie(movie)}
              onScreenDoubleFeature={(m1, m2) => {
                const id1 = m1.id || m1.tmdb_id;
                const id2 = m2.id || m2.tmdb_id;
                navigate("/session/create", {
                  state: {
                    prioritizedMovieIds: [id1, id2],
                    preseedMovies: [m1, m2],
                  },
                });
              }}
              watchlistIds={watchlistIds}
              onWatchlistUpdated={(addedIds) => {
                setWatchlistIds((prev) => {
                  const next = new Set(prev);
                  addedIds.forEach((id) => next.add(id));
                  return next;
                });
              }}
            />
          </motion.div>

          {/* ══════════════════════════════════════════════════════
              SECTION D — RECENT ROOMS
          ══════════════════════════════════════════════════════ */}
          <motion.div variants={isReduced ? undefined : homeSectionItem}>
            <section aria-labelledby="recent-rooms-heading" className="space-y-4">
              <div className="flex items-end justify-between gap-3 border-b border-border/60 pb-3">
                <h2 id="recent-rooms-heading" className="font-editorial text-2xl sm:text-3xl font-semibold text-foreground">
                  Recent Rooms
                </h2>
                <button
                  type="button"
                  onClick={() => navigate("/sessions")}
                  className="shrink-0 whitespace-nowrap min-h-11 sm:min-h-9 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline group cursor-pointer"
                >
                  <span>All Rooms</span>
                  <span aria-hidden="true" className="material-symbols-outlined text-[16px] group-hover:translate-x-0.5 transition-transform">
                    arrow_forward
                  </span>
                </button>
              </div>

              {recentSessions.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {recentSessions.slice(0, 3).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => navigate(s.ended ? `/sessions` : `/session/${s.id}`)}
                      className="w-full text-left p-4 rounded-2xl bg-surface border border-border hover:border-primary/50 hover:shadow-sm active:scale-[0.99] transition-all cursor-pointer flex items-center justify-between group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <div className="flex items-center gap-3 min-w-0 pr-3">
                        {s.participants && s.participants.length > 0 && (
                          <div className="flex -space-x-1.5 shrink-0">
                            {s.participants.slice(0, 2).map((p, i) => (
                              <AvatarPlaceholder key={i} initials={p.initials} />
                            ))}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-editorial text-sm font-semibold text-foreground truncate group-hover:text-primary transition-colors">{s.name}</p>
                          <div className="flex items-center gap-2 mt-1 text-xs text-foreground-secondary">
                            <span>{s.date}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-primary font-medium">
                              {s.matches} {s.matches === 1 ? "Match" : "Matches"}
                            </span>
                          </div>
                        </div>
                      </div>
                      <span aria-hidden="true" className="material-symbols-outlined text-foreground-secondary text-sm shrink-0 group-hover:translate-x-0.5 transition-transform">
                        {s.ended ? "check_circle" : "arrow_forward"}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-border bg-surface p-6 text-center text-sm text-foreground-secondary">
                  No rooms yet. Start one above!
                </div>
              )}
            </section>
          </motion.div>

          {/* Footer */}
          <motion.div variants={isReduced ? undefined : homeSectionItem}>
            <footer className="pt-8 border-t border-border/60 text-center space-y-3">
              <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-4 text-xs sm:text-sm text-foreground-secondary">
                <button
                  type="button"
                  onClick={() => navigate("/discover?view=catalogue")}
                  className="min-h-11 sm:min-h-9 inline-flex items-center px-2 rounded-md hover:text-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  Browse Movies
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => navigate("/watchlist")}
                  className="min-h-11 sm:min-h-9 inline-flex items-center px-2 rounded-md hover:text-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  Watchlist
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => navigate("/sessions")}
                  className="min-h-11 sm:min-h-9 inline-flex items-center px-2 rounded-md hover:text-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  Rooms
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => navigate("/profile")}
                  className="min-h-11 sm:min-h-9 inline-flex items-center px-2 rounded-md hover:text-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  Profile
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="min-h-11 sm:min-h-9 inline-flex items-center px-2 rounded-md text-error/80 hover:text-error transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  Sign Out
                </button>
              </div>
            </footer>
          </motion.div>
        </motion.div>
      </main>

      {/* ── Movie Detail Sheet / Modal (Reused from DiscoverPage) ── */}
      {selectedMovie && (
        <MovieDetailSheet
          movie={selectedMovie}
          inWatchlist={watchlistIds.has(selectedMovie.id || selectedMovie.tmdb_id)}
          onWatchlist={handleToggleWatchlist}
          onClose={() => setSelectedMovie(null)}
          watchlistStatus={watchlistAction.getStatus(selectedMovie.id || selectedMovie.tmdb_id)}
          watchlistError={
            watchlistAction.errorState?.key === (selectedMovie.id || selectedMovie.tmdb_id)
              ? watchlistAction.errorState.message
              : null
          }
        />
      )}

      {/* ── Activation Steps Modal ── */}
      {showActivationModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-black/80 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setShowActivationModal(false)}
        >
          <div
            ref={activationDialogRef}
            role="dialog"
            aria-modal="true"
            aria-label={isGuestAccount ? "Activate Your Flick Account" : "Activate Full Privileges"}
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            style={activationSwipe.dragOffsetY > 0 ? { transform: `translateY(${activationSwipe.dragOffsetY}px)` } : undefined}
            className="relative w-full max-w-lg bg-surface border border-border rounded-t-3xl sm:rounded-3xl p-6 sm:p-8 flex flex-col gap-6 shadow-2xl text-foreground max-h-[90vh] overflow-y-auto"
          >
            <div
              {...activationSwipe.handleProps}
              className="sm:hidden flex justify-center -mt-3 py-1.5 -mx-6 px-6 touch-none cursor-grab active:cursor-grabbing"
            >
              <div className="w-10 h-1 rounded-full bg-border" aria-hidden="true" />
            </div>
            {/* Close button */}
            <button
              type="button"
              onClick={() => setShowActivationModal(false)}
              aria-label="Close activation modal"
              className="absolute top-4 right-4 size-11 sm:size-9 rounded-full border border-border/80 flex items-center justify-center text-foreground-secondary hover:text-foreground hover:bg-surface-secondary transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>

            {/* Header */}
            <div className="flex items-start gap-4 pr-10">
              <div className="size-12 rounded-2xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary shrink-0">
                <span className="material-symbols-outlined text-[28px]">
                  {isGuestAccount ? "workspace_premium" : "verified"}
                </span>
              </div>
              <div>
                <p className="text-xs text-primary font-semibold">
                  {isGuestAccount ? "Guest Account Setup" : "Email Verification"}
                </p>
                <h2 className="font-editorial text-2xl font-bold text-foreground mt-0.5">
                  {isGuestAccount ? "Activate Your Flick Account" : "Activate Full Privileges"}
                </h2>
                <p className="text-sm text-foreground-secondary mt-1 leading-relaxed">
                  {isGuestAccount
                    ? "Follow these 3 simple steps to make your account permanent without losing any movies or matches."
                    : "Verify your email to secure your account and recover it anytime."}
                </p>
              </div>
            </div>

            {isGuestAccount ? (
              <div className="space-y-4">
                {/* Step 1 */}
                <div className="p-4 rounded-2xl bg-surface-secondary/60 border border-border/70 space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="size-6 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center">1</span>
                    <h3 className="text-sm font-semibold text-foreground">Save Your Recovery Key</h3>
                  </div>
                  <p className="text-xs text-foreground-secondary leading-relaxed pl-8.5">
                    This 16-character code is currently the only key to this session. Store it safely before clearing your browser cookies.
                  </p>
                  {/* Recovery Code Display */}
                  <div className="ml-8.5 p-3 rounded-xl bg-surface border border-border flex items-center justify-between gap-2">
                    <span className="font-mono text-xs sm:text-sm font-semibold tracking-wider text-foreground select-all break-all">
                      {profileUser?.recovery_code || "Loading code…"}
                    </span>
                    <ActionButton
                      type="button"
                      status={activationCopy.status}
                      onClick={async () => {
                        const code = profileUser?.recovery_code;
                        if (!code) return;
                        activationCopy.setPending();
                        try {
                          if (!navigator?.clipboard?.writeText) {
                            throw new Error("Clipboard unavailable");
                          }
                          await navigator.clipboard.writeText(code);
                          activationCopy.setConfirmed();
                        } catch {
                          activationCopy.setError("Couldn't copy code automatically — select to copy.");
                        }
                      }}
                      confirmedClassName="border-primary/50 bg-primary/10 text-primary"
                      errorClassName="border-error/60 bg-error/10 text-error"
                      className="min-h-11 sm:min-h-9 px-2.5 rounded-lg bg-surface-secondary hover:bg-primary hover:text-primary-foreground border border-border text-xs font-semibold flex items-center gap-1 transition-colors shrink-0 cursor-pointer"
                    >
                      <IconTransition iconKey={activationCopy.status} sizeClassName="size-3.5">
                        <span className="material-symbols-outlined text-[14px]">
                          {activationCopy.status === "confirmed"
                            ? "check"
                            : activationCopy.status === "error"
                            ? "error_outline"
                            : "content_copy"}
                        </span>
                      </IconTransition>
                      <span>
                        {activationCopy.status === "confirmed"
                          ? "Copied"
                          : activationCopy.status === "error"
                          ? "Failed"
                          : "Copy"}
                      </span>
                    </ActionButton>
                  </div>
                  {activationCopy.errorMessage && (
                    <p role="alert" className="ml-8.5 text-xs font-medium text-error">
                      {activationCopy.errorMessage}
                    </p>
                  )}
                </div>

                {/* Step 2 */}
                <div className="p-4 rounded-2xl bg-surface-secondary/60 border border-border/70 space-y-2">
                  <div className="flex items-center gap-2.5">
                    <span className="size-6 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center">2</span>
                    <h3 className="text-sm font-semibold text-foreground">Add Your Email & Password</h3>
                  </div>
                  <p className="text-xs text-foreground-secondary leading-relaxed pl-8.5">
                    Link your email and choose a password. All your existing movie swipes, watchlist entries, and taste signals will be 100% preserved.
                  </p>
                </div>

                {/* Step 3 */}
                <div className="p-4 rounded-2xl bg-surface-secondary/60 border border-border/70 space-y-2">
                  <div className="flex items-center gap-2.5">
                    <span className="size-6 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center">3</span>
                    <h3 className="text-sm font-semibold text-foreground">Sign In from Any Device</h3>
                  </div>
                  <p className="text-xs text-foreground-secondary leading-relaxed pl-8.5">
                    Once activated, log into Flick on your phone, tablet, or smart TV with your email anytime.
                  </p>
                </div>

                {/* Modal Actions */}
                <div className="pt-2 flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setShowActivationModal(false);
                      navigate("/convert");
                    }}
                    className="flex-1 h-11 rounded-full bg-primary hover:bg-primary-hover text-primary-foreground text-sm font-semibold flex items-center justify-center gap-2 shadow-xs transition-all active:scale-[0.98] cursor-pointer"
                  >
                    <span>Activate Account Now</span>
                    <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowActivationModal(false);
                      navigate("/account-settings");
                    }}
                    className="h-11 px-4 rounded-full border border-border text-foreground hover:bg-surface-secondary text-sm font-medium transition-colors cursor-pointer"
                  >
                    View in Settings
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Email Verification Steps */}
                <div className="p-4 rounded-2xl bg-surface-secondary/60 border border-border/70 space-y-2">
                  <div className="flex items-center gap-2.5">
                    <span className="size-6 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center">1</span>
                    <h3 className="text-sm font-semibold text-foreground">Check Your Email Inbox</h3>
                  </div>
                  <p className="text-xs text-foreground-secondary leading-relaxed pl-8.5">
                    We sent a verification link to <strong className="text-foreground">{profileUser?.email}</strong>.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-surface-secondary/60 border border-border/70 space-y-2">
                  <div className="flex items-center gap-2.5">
                    <span className="size-6 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center">2</span>
                    <h3 className="text-sm font-semibold text-foreground">Click the Verification Link</h3>
                  </div>
                  <p className="text-xs text-foreground-secondary leading-relaxed pl-8.5">
                    Tap the button in the email to instantly confirm your email and activate your account.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-surface-secondary/60 border border-border/70 space-y-2">
                  <div className="flex items-center gap-2.5">
                    <span className="size-6 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center">3</span>
                    <h3 className="text-sm font-semibold text-foreground">Didn't Receive the Email?</h3>
                  </div>
                  <p className="text-xs text-foreground-secondary leading-relaxed pl-8.5">
                    Check your spam/promotions folder or click the button below to send a new verification link.
                  </p>
                </div>

                {verificationSent && (
                  <p className="text-xs text-primary font-semibold text-center">✓ Verification email sent! Please check your inbox.</p>
                )}

                <div className="pt-2 flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={async () => {
                      setResendingVerification(true);
                      try {
                        await apiRequest("/api/auth/send-verification/", { method: "POST" });
                        setVerificationSent(true);
                        setTimeout(() => setVerificationSent(false), 4000);
                      } catch (err) {
                        console.debug("[HomePage] Resend error:", err);
                      }
                      finally { setResendingVerification(false); }
                    }}
                    disabled={resendingVerification}
                    className="flex-1 h-11 rounded-full bg-primary hover:bg-primary-hover text-primary-foreground text-sm font-semibold flex items-center justify-center gap-2 shadow-xs transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                  >
                    <span>{resendingVerification ? "Sending…" : "Resend Verification Email"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowActivationModal(false);
                      navigate("/verify-email");
                    }}
                    className="h-11 px-4 rounded-full border border-border text-foreground hover:bg-surface-secondary text-sm font-medium transition-colors cursor-pointer"
                  >
                    Verify Page
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── First-Visit Homepage Spotlight Tour ── */}
      <SpotlightTour
        isOpen={homeTourOpen && !showActivationModal && !selectedMovie}
        steps={HOME_TOUR_STEPS}
        ariaLabel="Flick homepage tour"
        onStepChange={(index, step) => {
          homeTourStepRef.current = { index, id: step.id };
        }}
        onComplete={handleCompleteHomeTour}
        onSkip={handleSkipHomeTour}
      />

      {/* ── Mobile Navigation Bar ── */}
      <BottomNav current="home" />
    </div>
  );
}
