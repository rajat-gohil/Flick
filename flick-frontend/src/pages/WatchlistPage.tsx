import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { apiRequest } from "../lib/api";
import { isGuest } from "../lib/auth";
import { ActionButton } from "../components/motion/ActionButton";
import { IconTransition } from "../components/motion/IconTransition";
import { useKeyedActionStatus, usePrefersReducedMotion } from "../lib/motion";
import CinemaHeader from "../components/CinemaHeader";
import BottomNav from "../components/BottomNav";
import AmbientPosterBackdrop from "../components/AmbientPosterBackdrop";

type WatchlistItem = {
  id: number;
  movie_id: number;
  movie_title: string;
  poster_url: string | null;
  rating: number | null;
  release_year: number | null;
  runtime?: number | null;
  original_language?: string | null;
  genres?: string[];
  is_eligible?: boolean;
  trailer_url: string | null;
  session_id: number | null;
  added_at: string;
  watched: boolean;
};

const WATCHLIST_CONVERT_DISMISSED_KEY = "flick_watchlist_convert_dismissed";

function safeIsGuest(): boolean {
  try {
    return isGuest();
  } catch {
    return false;
  }
}

function readSessionDismissed(key: string): boolean {
  try {
    return typeof window !== "undefined" && window.sessionStorage.getItem(key) === "true";
  } catch {
    return false;
  }
}

function matchesMaxRuntime(item: WatchlistItem, maxMinutes: number): boolean {
  return typeof item.runtime === "number" && item.runtime > 0 && item.runtime <= maxMinutes;
}

export default function WatchlistPage() {
  const navigate = useNavigate();
  const shouldReduceMotion = usePrefersReducedMotion();
  const [items, setItems] = useState<WatchlistItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [filter, setFilter] = useState<"all" | "unwatched" | "watched">("all");
  const [under100Only, setUnder100Only] = useState(false);
  const [convertDismissed, setConvertDismissed] = useState<boolean>(() =>
    readSessionDismissed(WATCHLIST_CONVERT_DISMISSED_KEY)
  );
  const toggleAction = useKeyedActionStatus<number>({ errorDurationMs: 0 });
  const removeAction = useKeyedActionStatus<number>({ errorDurationMs: 0 });
  const pendingToggleRef = useRef<Set<number>>(new Set());
  const pendingRemoveRef = useRef<Set<number>>(new Set());
  const toggleSeqRef = useRef<Map<number, number>>(new Map());
  const actionError = toggleAction.errorState?.message || removeAction.errorState?.message || null;

  const fetchWatchlist = useCallback(async (offset = 0, append = false) => {
    if (append) setLoadingMore(true);
    try {
      const endpoint = offset === 0 ? "/api/watchlist/" : `/api/watchlist/?limit=100&offset=${offset}`;
      const data = await apiRequest(endpoint);
      const pageItems: WatchlistItem[] = Array.isArray(data.watchlist) ? data.watchlist : [];
      setItems(prev => {
        if (!append) return pageItems;
        const seen = new Set(prev.map(i => i.movie_id));
        return [...prev, ...pageItems.filter(i => !seen.has(i.movie_id))];
      });
      setTotalCount(typeof data.total_count === "number" ? data.total_count : offset + pageItems.length);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    fetchWatchlist(0, false);
  }, [fetchWatchlist]);

  const toggleWatched = async (movieId: number, current: boolean) => {
    if (pendingToggleRef.current.has(movieId)) return;
    pendingToggleRef.current.add(movieId);
    const nextWatched = !current;
    const seq = (toggleSeqRef.current.get(movieId) ?? 0) + 1;
    toggleSeqRef.current.set(movieId, seq);

    removeAction.clearError();
    toggleAction.setPending(movieId);
    setItems(prev => prev.map(i => (i.movie_id === movieId ? { ...i, watched: nextWatched } : i)));

    try {
      await apiRequest(`/api/watchlist/${movieId}/`, {
        method: "PATCH",
        body: JSON.stringify({ watched: nextWatched }),
      });
      toggleAction.setConfirmed(movieId);
    } catch {
      if (toggleSeqRef.current.get(movieId) === seq) {
        setItems(prev => prev.map(i => (i.movie_id === movieId ? { ...i, watched: current } : i)));
      }
      toggleAction.setError(movieId, "Couldn't update Watchlist. Please try again.");
    } finally {
      pendingToggleRef.current.delete(movieId);
    }
  };

  const removeItem = async (movieId: number) => {
    if (pendingRemoveRef.current.has(movieId)) return;
    pendingRemoveRef.current.add(movieId);
    toggleAction.clearError();
    removeAction.setPending(movieId);

    try {
      await apiRequest(`/api/watchlist/${movieId}/`, { method: "DELETE" });
      setItems(prev => prev.filter(i => i.movie_id !== movieId));
      setTotalCount(prev => Math.max(0, prev - 1));
    } catch {
      removeAction.setError(movieId, "Couldn't remove movie from Watchlist. Please try again.");
    } finally {
      pendingRemoveRef.current.delete(movieId);
    }
  };

  const filtered = items.filter(i => {
    if (filter === "watched" && !i.watched) return false;
    if (filter === "unwatched" && i.watched) return false;
    if (under100Only && !matchesMaxRuntime(i, 100)) return false;
    return true;
  });

  const unwatchedCount = items.filter(i => !i.watched).length;
  const unwatchedPool = items.filter(i => !i.watched && (!under100Only || matchesMaxRuntime(i, 100)));
  const unavailableForRoom = unwatchedPool.filter(i => i.is_eligible === false);
  const eligibleForRoom = unwatchedPool.filter(i => i.is_eligible !== false);
  const prioritizedForRoom = eligibleForRoom.slice(0, 15);
  const canStartRoomFromWatchlist = prioritizedForRoom.length >= 2;
  const isGuestAccount = safeIsGuest();
  const actualWatchlistCount = totalCount;
  const showGuestConvertCard =
    !loading && isGuestAccount && actualWatchlistCount >= 2 && !convertDismissed;

  const dismissConvertCard = () => {
    setConvertDismissed(true);
    try {
      window.sessionStorage.setItem(WATCHLIST_CONVERT_DISMISSED_KEY, "true");
    } catch {
      /* ignore */
    }
  };

  const handleStartRoomWithWatchlist = () => {
    if (!canStartRoomFromWatchlist) return;
    navigate("/session/create", {
      state: {
        prioritizedMovieIds: prioritizedForRoom.map(i => i.movie_id),
        watchlistSource: {
          count: prioritizedForRoom.length,
          unavailableCount: unavailableForRoom.length,
          under100Only,
        },
      },
    });
  };

  return (
    <div className="relative bg-background font-sans text-foreground min-h-screen min-h-[100dvh] flex flex-col antialiased">
      <AmbientPosterBackdrop />

      {/* Header */}
      <CinemaHeader
        current="watchlist"
        title="Watchlist"
        subtitle={unwatchedCount > 0 ? `${unwatchedCount} to watch` : undefined}
        onBack={() => navigate(-1)}
      />

      <div className="relative z-10 w-full max-w-6xl mx-auto flex-1 flex flex-col px-4 sm:px-6 lg:px-8 py-4 pb-24 md:pb-12">

        {/* Filter tabs & runtime filter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-center gap-2.5 max-w-2xl mx-auto w-full pt-1 pb-4">
          <div className="flex gap-2 flex-1">
            {(["all", "unwatched", "watched"] as const).map(f => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`flex-1 min-h-11 sm:min-h-9 rounded-xl text-xs font-semibold transition-all border relative overflow-hidden cursor-pointer ${
                  filter === f
                    ? "border-primary text-primary-foreground shadow-xs"
                    : "bg-surface border-border text-foreground-secondary hover:text-foreground"
                }`}
              >
                {filter === f && (
                  <motion.span
                    layoutId={shouldReduceMotion ? undefined : "watchlistFilterPill"}
                    className="absolute inset-0 bg-primary rounded-xl -z-0"
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 420, damping: 34, mass: 0.8 }
                    }
                  />
                )}
                <span className="relative z-10">{f === "all" ? "All" : f === "unwatched" ? "To Watch" : "Watched"}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-pressed={under100Only}
            onClick={() => setUnder100Only(prev => !prev)}
            className={`min-h-11 sm:min-h-9 px-3.5 rounded-xl text-xs font-semibold transition-colors border inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer ${
              under100Only
                ? "bg-primary/12 border-primary text-primary"
                : "bg-surface border-border text-foreground-secondary hover:text-foreground"
            }`}
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[15px]">schedule</span>
            <span>Under 100 min</span>
          </button>
        </div>

        {/* Start a Room with Watchlist bar */}
        {!loading && unwatchedCount > 0 && (
          <div className="mb-4 rounded-2xl border border-border bg-surface/95 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-semibold text-foreground">
                Swipe your Watchlist with a friend
              </p>
              <p className="text-xs text-foreground-secondary leading-relaxed">
                {canStartRoomFromWatchlist ? (
                  <>
                    Queues {prioritizedForRoom.length}
                    {eligibleForRoom.length > 15 ? ` of ${eligibleForRoom.length}` : ""} unwatched movie
                    {prioritizedForRoom.length === 1 ? "" : "s"}
                    {under100Only ? " under 100 min" : ""} first when you set up your room.
                    {unavailableForRoom.length > 0
                      ? ` ${unavailableForRoom.length} unavailable title${unavailableForRoom.length === 1 ? "" : "s"} will be skipped.`
                      : ""}
                  </>
                ) : (
                  <>
                    Need at least 2 available unwatched movies{under100Only ? " under 100 min" : ""} to start a room.
                    {unavailableForRoom.length > 0
                      ? ` (${unavailableForRoom.length} currently unavailable.)`
                      : ""}
                  </>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={handleStartRoomWithWatchlist}
              disabled={!canStartRoomFromWatchlist}
              className="min-h-11 px-4 rounded-full bg-primary hover:bg-primary-hover text-primary-foreground disabled:opacity-45 disabled:cursor-not-allowed text-xs sm:text-sm font-semibold transition-colors inline-flex items-center justify-center gap-1.5 shrink-0 shadow-xs cursor-pointer"
            >
              <span>Start a Room with Watchlist</span>
              <span aria-hidden="true" className="material-symbols-outlined text-[17px]">arrow_forward</span>
            </button>
          </div>
        )}

        {/* Guest milestone conversion card */}
        {showGuestConvertCard && (
          <div
            data-testid="watchlist-guest-convert-card"
            className="mb-4 rounded-2xl border border-border bg-surface/95 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
          >
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-semibold text-foreground">
                Keep your {actualWatchlistCount} Watchlist movies easy to recover
              </p>
              <p className="text-xs text-foreground-secondary leading-relaxed">
                Your Watchlist is saved on your guest account, while this browser holds your access credentials. Link an email and password to sign in across devices or after clearing browser data, alongside your recovery key.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={dismissConvertCard}
                aria-label="Dismiss save account prompt"
                className="min-h-11 sm:min-h-9 px-3 rounded-full border border-border bg-surface hover:bg-surface-secondary text-foreground-secondary hover:text-foreground text-xs font-medium transition-colors cursor-pointer"
              >
                Dismiss
              </button>
              <button
                type="button"
                onClick={() => navigate("/convert?from=watchlist")}
                className="min-h-11 sm:min-h-9 px-4 rounded-full bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap"
              >
                <span>Link email</span>
                <span aria-hidden="true" className="material-symbols-outlined text-[15px]">arrow_forward</span>
              </button>
            </div>
          </div>
        )}

        {/* Content */}
        <main className="flex-1 overflow-y-auto pt-1">
          {actionError && (
            <div
              role="alert"
              className="mb-3 rounded-xl border border-error/40 bg-error/10 px-3.5 py-2.5 text-xs font-medium text-error flex items-center justify-between gap-2"
            >
              <span>{actionError}</span>
              <button
                type="button"
                onClick={() => {
                  toggleAction.clearError();
                  removeAction.clearError();
                }}
                className="text-error/80 hover:text-error text-xs font-semibold shrink-0 cursor-pointer"
                aria-label="Dismiss watchlist error"
              >
                Dismiss
              </button>
            </div>
          )}
          {loading && (
            <div className="flex items-center justify-center py-20">
              <div className="size-7 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          )}

          {!loading && filtered.length === 0 && (
            <motion.div
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col items-center gap-3 py-20 text-center"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-foreground-secondary text-4xl">bookmark</span>
              <div>
                <p className="font-editorial text-lg font-bold text-foreground mb-1">
                  {under100Only
                    ? "No matching short movies"
                    : filter === "watched"
                    ? "Nothing watched yet"
                    : filter === "unwatched"
                    ? "All caught up"
                    : "Your Watchlist is empty"}
                </p>
                <p className="text-sm text-foreground-secondary max-w-xs">
                  {under100Only
                    ? "Only movies with a known runtime of 100 min or less appear here."
                    : filter === "all"
                    ? "Movies you save while browsing or matching in a room appear here."
                    : "Switch tabs to see your other movies."}
                </p>
              </div>
              {filter === "all" && (
                <motion.button
                  type="button"
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
                  onClick={() => navigate("/discover")}
                  className="mt-2 h-10 px-5 rounded-full bg-primary hover:bg-primary-hover text-primary-foreground font-semibold text-sm transition-colors shadow-xs cursor-pointer"
                >
                  Browse Movies
                </motion.button>
              )}
            </motion.div>
          )}

          {!loading && filtered.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
              <AnimatePresence mode="popLayout">
                {filtered.map(item => (
                  <motion.div
                    layout={!shouldReduceMotion}
                    key={item.id}
                    initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                    exit={
                      shouldReduceMotion
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.9, y: -8, transition: { duration: 0.2 } }
                    }
                    transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                    className={`flex gap-3.5 rounded-xl border p-3.5 sm:p-4 transition-colors ${
                      item.watched
                        ? "bg-surface/80 border-border/70"
                        : "bg-surface border-border hover:border-primary/40 shadow-xs"
                    }`}
                  >
                    {/* Poster */}
                    <div className="shrink-0 w-16 sm:w-20 aspect-[2/3] rounded-lg overflow-hidden bg-surface-secondary border border-border shadow-xs">
                      {item.poster_url ? (
                        <img
                          src={item.poster_url}
                          alt={item.movie_title}
                          className={`w-full h-full object-cover transition-all ${item.watched ? "grayscale opacity-75" : ""}`}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-foreground-secondary">
                          <span aria-hidden="true" className="material-symbols-outlined text-[20px]">movie</span>
                        </div>
                      )}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                      <div>
                        <h3 className={`font-editorial text-sm sm:text-base font-semibold leading-tight line-clamp-2 mb-1.5 ${
                          item.watched ? "text-foreground-secondary" : "text-foreground"
                        }`}>
                          {item.movie_title}
                        </h3>
                        <div className="flex items-center gap-2 flex-wrap text-xs text-foreground-secondary tabular-nums">
                          {item.rating && (
                            <span className="flex items-center gap-0.5 text-primary font-semibold">
                              <span aria-hidden="true" className="material-symbols-outlined text-[13px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                              {item.rating.toFixed(1)}
                            </span>
                          )}
                          {item.release_year && <span>{item.release_year}</span>}
                          {typeof item.runtime === "number" && item.runtime > 0 && (
                            <span>· {item.runtime} min</span>
                          )}
                          {item.watched && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-secondary text-foreground text-xs font-medium">
                              <span aria-hidden="true" className="material-symbols-outlined text-[12px] text-primary">check_circle</span>
                              Watched
                            </span>
                          )}
                          {!item.watched && item.is_eligible === false && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-secondary text-foreground-secondary text-xs">
                              Unavailable in rooms
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-2 mt-3 flex-wrap">
                        {item.trailer_url && (
                          <a
                            href={item.trailer_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 min-h-11 sm:min-h-9 px-3.5 rounded-xl bg-surface-secondary border border-border text-foreground-secondary hover:text-foreground text-sm font-medium transition-all active:scale-95"
                          >
                            <span aria-hidden="true" className="material-symbols-outlined text-[16px]">play_arrow</span>
                            Trailer
                          </a>
                        )}
                        <ActionButton
                          status={toggleAction.getStatus(item.movie_id)}
                          onClick={() => toggleWatched(item.movie_id, item.watched)}
                          confirmedClassName="ring-1 ring-primary/40"
                          errorClassName="border-error/60 bg-error/10 text-error"
                          className={`flex items-center gap-1.5 min-h-11 sm:min-h-9 px-3.5 rounded-xl text-sm font-semibold transition-colors border cursor-pointer ${
                            item.watched
                              ? "bg-surface-secondary border-border text-foreground hover:bg-surface"
                              : "bg-primary/10 border-primary/30 text-primary hover:bg-primary/20"
                          }`}
                        >
                          <IconTransition
                            iconKey={`${toggleAction.getStatus(item.movie_id)}-${item.watched}`}
                            sizeClassName="size-4"
                          >
                            {toggleAction.getStatus(item.movie_id) === "pending" ? (
                              <span className="size-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                            ) : (
                              <span className="material-symbols-outlined text-[14px]">
                                {toggleAction.getStatus(item.movie_id) === "error"
                                  ? "error_outline"
                                  : item.watched
                                  ? "replay"
                                  : "check_circle"}
                              </span>
                            )}
                          </IconTransition>
                          <span>
                            {toggleAction.getStatus(item.movie_id) === "pending"
                              ? "Saving…"
                              : toggleAction.getStatus(item.movie_id) === "error"
                              ? "Retry"
                              : item.watched
                              ? "Watch Again"
                              : "Mark Watched"}
                          </span>
                        </ActionButton>
                      </div>
                    </div>

                    {/* Remove Button with 44px Touch Target Area */}
                    <ActionButton
                      status={removeAction.getStatus(item.movie_id)}
                      onClick={() => removeItem(item.movie_id)}
                      showConfirmedPulse={false}
                      errorClassName="text-error bg-error/10"
                      className="shrink-0 size-11 flex items-center justify-center text-foreground-secondary hover:text-error hover:bg-surface-secondary transition-colors rounded-full self-start -mr-2 -mt-2 cursor-pointer"
                      ariaLabel="Remove from watchlist"
                    >
                      <IconTransition iconKey={removeAction.getStatus(item.movie_id)} sizeClassName="size-4">
                        {removeAction.getStatus(item.movie_id) === "pending" ? (
                          <span className="size-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <span className="material-symbols-outlined text-[18px]">
                            {removeAction.getStatus(item.movie_id) === "error" ? "error_outline" : "close"}
                          </span>
                        )}
                      </IconTransition>
                    </ActionButton>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}

          {!loading && items.length < totalCount && (
            <div className="mt-5 flex justify-center">
              <button
                type="button"
                onClick={() => fetchWatchlist(items.length, true)}
                disabled={loadingMore}
                className="min-h-11 px-5 rounded-full border border-border bg-surface hover:bg-surface-secondary text-foreground text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
              >
                {loadingMore ? "Loading…" : `Load more (${items.length} of ${totalCount})`}
              </button>
            </div>
          )}
        </main>
      </div>

      {/* Bottom Nav */}
      <BottomNav current="watchlist" />
    </div>
  );
}
