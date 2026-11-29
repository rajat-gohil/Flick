import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { apiRequest } from "../lib/api";
import {
  DURATION,
  EASING,
  backdropVariants,
  backdropVariantsReduced,
  dialogVariants,
  staggerContainer,
  staggerItem,
  usePrefersReducedMotion,
} from "../lib/motion";
import { useAccessibleDialog, useSheetSwipeDismiss } from "../lib/useAccessibleDialog";
import CinemaHeader from "../components/CinemaHeader";
import BottomNav from "../components/BottomNav";
import AmbientPosterBackdrop from "../components/AmbientPosterBackdrop";
import MatchReactionRow, {
  type MatchedMovieLogItem,
  type MatchVerdict,
} from "../components/MatchReactionRow";

type RecentSession = {
  id: number;
  code: string;
  name: string;
  date: string;
  matches: number;
  ended: boolean;
  /** Backend-computed status: "active" | "completed" | "ended_by_host" */
  status?: string;
  /** True when the current user is the session host */
  is_host?: boolean;
  /** "host" | "guest" */
  user_role?: string;
  participants: { initials: string; username: string }[];
};

function AvatarStack({ participants }: { participants: RecentSession["participants"] }) {
  return (
    <div className="flex -space-x-1.5">
      {participants.slice(0, 3).map((p, i) => (
        <div
          key={i}
          className="size-7 rounded-full border border-border bg-surface-secondary flex items-center justify-center text-xs font-bold text-foreground shadow-xs"
        >
          {p.initials}
        </div>
      ))}
      {participants.length > 3 && (
        <div className="size-7 rounded-full border border-border bg-surface-secondary flex items-center justify-center text-xs font-bold text-foreground-secondary">
          +{participants.length - 3}
        </div>
      )}
    </div>
  );
}

export default function SessionsListPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const shouldReduceMotion = usePrefersReducedMotion();
  const tabParam = searchParams.get("tab");
  const [filter, setFilter] = useState<"all" | "active" | "history">(
    tabParam === "history" ? "history" : tabParam === "active" ? "active" : "all"
  );
  const [sessions, setSessions] = useState<RecentSession[]>([]);
  const [historyBySession, setHistoryBySession] = useState<
    Record<number, { partnerName?: string; matches: MatchedMovieLogItem[] }>
  >({});
  const [loading, setLoading] = useState(true);
  const [endingSessionId, setEndingSessionId] = useState<number | null>(null);
  const [confirmEndId, setConfirmEndId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const endModalRef = useRef<HTMLDivElement>(null);
  useAccessibleDialog(
    confirmEndId !== null,
    () => {
      if (endingSessionId === null) setConfirmEndId(null);
    },
    endModalRef
  );

  const endSheetSwipe = useSheetSwipeDismiss(
    () => {
      if (endingSessionId === null) setConfirmEndId(null);
    },
    shouldReduceMotion || endingSessionId !== null
  );

  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab === "history") setFilter("history");
    else if (tab === "active") setFilter("active");
    else if (!tab) setFilter("all");
  }, [searchParams]);

  const fetchSessions = useCallback(async () => {
    try {
      const [recentRes, historyRes] = await Promise.all([
        apiRequest("/api/sessions/recent/"),
        apiRequest("/api/sessions/history/").catch(() => null),
      ]);
      if (Array.isArray(recentRes.sessions)) {
        setSessions(recentRes.sessions);
      }
      if (Array.isArray(historyRes?.history)) {
        const nextMap: Record<number, { partnerName?: string; matches: MatchedMovieLogItem[] }> = {};
        for (const h of historyRes.history) {
          if (typeof h?.session_id === "number" && Array.isArray(h?.matched_movies)) {
            nextMap[h.session_id] = {
              partnerName: h.partner_username || undefined,
              matches: h.matched_movies,
            };
          }
        }
        setHistoryBySession(nextMap);
      }
    } catch {
      // Keep existing sessions if already loaded
    } finally {
      setLoading(false);
    }
  }, []);

  const handleReactionChange = (
    matchId: number,
    nextMyReaction: MatchVerdict | null,
    nextPartnerReaction?: MatchVerdict | null
  ) => {
    setHistoryBySession((prev) => {
      const updated: typeof prev = {};
      for (const [sidStr, entry] of Object.entries(prev)) {
        const sid = Number(sidStr);
        updated[sid] = {
          ...entry,
          matches: entry.matches.map((m) =>
            m.match_id === matchId
              ? {
                  ...m,
                  my_reaction: nextMyReaction,
                  ...(nextPartnerReaction !== undefined
                    ? { partner_reaction: nextPartnerReaction }
                    : {}),
                }
              : m
          ),
        };
      }
      return updated;
    });
  };

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const handleTabChange = (nextTab: "all" | "active" | "history") => {
    setFilter(nextTab);
    const newParams = new URLSearchParams(searchParams);
    if (nextTab === "all") {
      newParams.delete("tab");
    } else {
      newParams.set("tab", nextTab);
    }
    setSearchParams(newParams, { replace: true });
  };

  const handleEndSession = async (sessionId: number) => {
    if (endingSessionId !== null) return;
    setEndingSessionId(sessionId);
    setActionError(null);
    try {
      const res = await apiRequest("/api/sessions/end/", {
        method: "POST",
        body: JSON.stringify({ session_id: sessionId }),
      });
      if (res && res.success === false) {
        throw new Error(res.error || "Couldn't end this room");
      }
      // Optimistically update session status in current view
      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId
            ? { ...s, ended: true, status: "ended_by_host" }
            : s
        )
      );
      setConfirmEndId(null);
      // Re-fetch directory to sync authoritative backend metadata
      try {
        const data = await apiRequest("/api/sessions/recent/");
        if (Array.isArray(data.sessions)) {
          setSessions(
            data.sessions.map((s: RecentSession) =>
              s.id === sessionId
                ? { ...s, ended: true, status: s.status === "completed" ? "completed" : "ended_by_host" }
                : s
            )
          );
        }
      } catch {
        // Optimistic state remains
      }
    } catch (err: unknown) {
      const apiErr = err as { message?: string; error?: string };
      const msg = apiErr?.message || apiErr?.error || "Couldn't end this room. Please try again.";
      setActionError(msg);
      setConfirmEndId(null);
    } finally {
      setEndingSessionId(null);
    }
  };

  const isSessionActive = (s: RecentSession) => {
    if (s.ended) return false;
    if (s.status === "ended_by_host" || s.status === "completed" || s.status === "ended") return false;
    return s.status === "active" || !s.ended;
  };

  const active  = sessions.filter(isSessionActive);
  const history = sessions.filter((s) => !isSessionActive(s));

  return (
    <div className="relative bg-background font-sans text-foreground min-h-screen min-h-[100dvh] flex flex-col antialiased">
      <AmbientPosterBackdrop />

      {/* ── Header ── */}
      <CinemaHeader
        current="sessions"
        title="Rooms"
        subtitle={
          filter === "history"
            ? `${history.length} past room${history.length !== 1 ? "s" : ""}`
            : active.length > 0
            ? `${active.length} active room${active.length !== 1 ? "s" : ""}`
            : undefined
        }
        onBack={() => navigate("/home")}
      />

      <div className="relative z-10 w-full max-w-6xl mx-auto flex-1 flex flex-col px-4 sm:px-6 lg:px-8 py-4 pb-24 md:pb-12">
        <main className="flex-1 overflow-y-auto">

          {/* ── Filter Tabs ── */}
          <div className="flex gap-2 max-w-md mx-auto w-full pt-1 pb-6">
            {([
              { id: "all", label: "All Rooms" },
              { id: "active", label: "Active", count: active.length },
              { id: "history", label: "Past", count: history.length },
            ] as { id: "all" | "active" | "history"; label: string; count?: number }[]).map((t) => (
              <button
                key={t.id}
                onClick={() => handleTabChange(t.id)}
                className={`relative flex-1 min-h-11 sm:min-h-9 rounded-xl text-xs font-semibold transition-colors border overflow-hidden flex items-center justify-center gap-1.5 cursor-pointer ${
                  filter === t.id
                    ? "border-primary text-primary-foreground shadow-xs"
                    : "bg-surface border-border text-foreground-secondary hover:text-foreground"
                }`}
              >
                {filter === t.id && (
                  <motion.span
                    layoutId={shouldReduceMotion ? undefined : "sessionsFilterPill"}
                    className="absolute inset-0 bg-primary rounded-xl -z-0"
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 420, damping: 34, mass: 0.8 }
                    }
                  />
                )}
                <span className="relative z-10">{t.label}</span>
                {t.count !== undefined && !loading && (
                  <span className={`relative z-10 text-xs px-1.5 py-0.2 rounded-full ${
                    filter === t.id ? "bg-primary-foreground/20 text-primary-foreground" : "bg-surface-secondary text-foreground-secondary"
                  }`}>
                    {t.count}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* ── Error Banner ── */}
          {actionError && (
            <div
              data-testid="directory-action-error"
              className="mb-4 p-3.5 rounded-xl bg-error/10 border border-error/30 text-error text-xs flex items-center justify-between gap-3 animate-fade-in"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="material-symbols-outlined text-base shrink-0">error</span>
                <span className="truncate">{actionError}</span>
              </div>
              <button
                type="button"
                onClick={() => setActionError(null)}
                className="text-error hover:text-error/80 shrink-0 size-11 sm:size-9 flex items-center justify-center rounded-lg cursor-pointer"
                aria-label="Dismiss error"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
          )}

          {loading && (
            <div className="flex items-center justify-center py-20">
              <div className="size-7 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          )}

          {!loading && sessions.length === 0 && (
            <motion.div
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: DURATION.standard, ease: EASING.editorial }}
              className="flex flex-col items-center gap-3 py-20 text-center"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-foreground-secondary text-4xl">movie</span>
              <div>
                <h2 className="font-editorial text-lg font-bold mb-1">No rooms yet</h2>
                <p className="text-sm text-foreground-secondary max-w-xs">
                  Create a room and invite a friend to pick movies together.
                </p>
              </div>
              <motion.button
                whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
                onClick={() => navigate("/session/create")}
                className="mt-2 min-h-11 px-6 rounded-full bg-primary hover:bg-primary-hover text-primary-foreground font-semibold text-sm transition-colors shadow-xs flex items-center gap-2 cursor-pointer"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[18px]">add</span>
                Start a Room
              </motion.button>
            </motion.div>
          )}

          {/* ── Active Sessions Section ── */}
          {!loading && (filter === "all" || filter === "active") && active.length > 0 && (
            <section className="mb-8">
              <div className="flex items-center gap-2 mb-3">
                <h2 className="text-sm font-semibold text-foreground">Active Rooms</h2>
              </div>
              <motion.div
                variants={shouldReduceMotion ? undefined : staggerContainer}
                initial="initial"
                animate="animate"
                className="grid grid-cols-1 md:grid-cols-2 gap-3.5"
              >
                {active.map((s) => (
                  <motion.div
                    key={s.id}
                    variants={shouldReduceMotion ? undefined : staggerItem}
                    whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                    transition={{ duration: DURATION.micro, ease: EASING.easeOutCubic }}
                  >
                    <SessionCard
                      session={s}
                      onClick={() => navigate(`/session/${s.id}`)}
                      onEndRoom={() => setConfirmEndId(s.id)}
                      endingId={endingSessionId}
                    />
                  </motion.div>
                ))}
              </motion.div>
            </section>
          )}

          {/* Empty active state when filter is active */}
          {!loading && filter === "active" && active.length === 0 && sessions.length > 0 && (
            <motion.div
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: DURATION.standard, ease: EASING.editorial }}
              className="flex flex-col items-center gap-3 py-16 text-center"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-foreground-secondary text-3xl">play_circle</span>
              <h3 className="font-editorial text-base font-semibold">No active rooms</h3>
              <p className="text-sm text-foreground-secondary max-w-xs">
                You don&apos;t have any active rooms right now.
              </p>
              <motion.button
                type="button"
                whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
                onClick={() => navigate("/session/create")}
                className="mt-2 min-h-11 px-6 rounded-full bg-primary hover:bg-primary-hover text-primary-foreground font-semibold text-sm transition-colors shadow-xs cursor-pointer"
              >
                Start a Room
              </motion.button>
            </motion.div>
          )}

          {/* ── Past Sessions Section ── */}
          {!loading && (filter === "all" || filter === "history") && history.length > 0 && (
            <section>
              <h2 className="text-sm font-semibold text-foreground-secondary mb-3">Past Rooms</h2>
              <motion.div
                variants={shouldReduceMotion ? undefined : staggerContainer}
                initial="initial"
                animate="animate"
                className="grid grid-cols-1 md:grid-cols-2 gap-3.5"
              >
                {history.map((s) => (
                  <motion.div
                    key={s.id}
                    variants={shouldReduceMotion ? undefined : staggerItem}
                    whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                    transition={{ duration: DURATION.micro, ease: EASING.easeOutCubic }}
                  >
                    <SessionCard
                      session={s}
                      onClick={() => navigate(`/session/${s.id}`)}
                      matchedMovies={historyBySession[s.id]?.matches}
                      partnerName={historyBySession[s.id]?.partnerName}
                      onReactionChange={handleReactionChange}
                    />
                  </motion.div>
                ))}
              </motion.div>
            </section>
          )}

          {/* Empty history state when filter is history */}
          {!loading && filter === "history" && history.length === 0 && sessions.length > 0 && (
            <motion.div
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: DURATION.standard, ease: EASING.editorial }}
              className="flex flex-col items-center gap-3 py-16 text-center"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-foreground-secondary text-3xl">history</span>
              <h3 className="font-editorial text-base font-semibold">No past rooms</h3>
              <p className="text-sm text-foreground-secondary max-w-xs">
                Finished rooms will appear here.
              </p>
            </motion.div>
          )}
        </main>
      </div>

      {/* ── Bottom Nav ── */}
      <BottomNav current="sessions" />

      {/* ── End Room Confirmation Modal (accessible to both host and guest) ── */}
      <AnimatePresence>
        {confirmEndId !== null && (
          <motion.div
            data-testid="archive-end-confirm-modal"
            variants={shouldReduceMotion ? backdropVariantsReduced : backdropVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={(e) => {
              if (e.target === e.currentTarget && endingSessionId === null) {
                setConfirmEndId(null);
              }
            }}
          >
            <motion.div
              ref={endModalRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="end-room-dialog-title"
              tabIndex={-1}
              variants={shouldReduceMotion ? undefined : dialogVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              style={endSheetSwipe.dragOffsetY > 0 ? { transform: `translateY(${endSheetSwipe.dragOffsetY}px)` } : undefined}
              className="w-full max-w-sm bg-surface border border-border rounded-t-3xl sm:rounded-2xl shadow-xl p-6 flex flex-col gap-4"
            >
            <div
              {...endSheetSwipe.handleProps}
              className="sm:hidden flex justify-center -mt-2 py-1.5 -mx-6 px-6 touch-none cursor-grab active:cursor-grabbing"
            >
              <div className="w-10 h-1 rounded-full bg-border" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-1.5 text-center">
              <span className="material-symbols-outlined text-rose-500 text-[36px] mx-auto">stop_circle</span>
              <h2 id="end-room-dialog-title" className="font-editorial text-lg font-semibold tracking-tight text-foreground">End this room?</h2>
              <p className="text-sm text-foreground-secondary leading-relaxed">
                Closing this room will end it for both of you. This action can&apos;t be undone.
              </p>
            </div>
            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => handleEndSession(confirmEndId)}
                disabled={endingSessionId !== null}
                data-testid="archive-end-confirm-proceed-btn"
                className="w-full min-h-11 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-60 cursor-pointer"
              >
                {endingSessionId !== null ? (
                  <span className="size-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <span className="material-symbols-outlined text-[16px]">stop_circle</span>
                    End Room
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setConfirmEndId(null)}
                disabled={endingSessionId !== null}
                className="w-full min-h-11 rounded-xl border border-border bg-surface hover:bg-surface-secondary text-foreground font-semibold text-sm active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer"
              >
                Cancel
              </button>
            </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ── Session Card ── */
function SessionCard({
  session,
  onClick,
  onEndRoom,
  endingId,
  matchedMovies,
  partnerName,
  onReactionChange,
}: {
  session: RecentSession;
  onClick: () => void;
  onEndRoom?: () => void;
  endingId?: number | null;
  matchedMovies?: MatchedMovieLogItem[];
  partnerName?: string;
  onReactionChange?: (
    matchId: number,
    nextMyReaction: MatchVerdict | null,
    nextPartnerReaction?: MatchVerdict | null
  ) => void;
}) {
  const isActive = !session.ended && session.status !== "ended_by_host" && session.status !== "ended" && session.status !== "completed";
  const canEnd = isActive && Boolean(onEndRoom);

  const statusLabel = (() => {
    if (isActive) return { label: "Active", cls: "text-primary bg-primary/10 border border-primary/20" };
    if (session.status === "ended_by_host") return { label: "Ended by host", cls: "text-foreground-secondary bg-surface-secondary" };
    if (session.status === "completed") return { label: "Completed", cls: "text-foreground-secondary bg-surface-secondary" };
    return { label: "Ended", cls: "text-foreground-secondary bg-surface-secondary" };
  })();

  return (
    <div className="w-full rounded-xl bg-surface border border-border hover:border-primary/40 shadow-xs overflow-hidden flex flex-col justify-between transition-colors">
      <button
        onClick={onClick}
        className="w-full flex items-center gap-3.5 p-3.5 text-left cursor-pointer"
      >
        {/* Icon */}
        <div className={`size-11 rounded-lg flex items-center justify-center shrink-0 ${
          isActive ? "bg-primary/10 text-primary" : "bg-surface-secondary text-foreground-secondary"
        }`}>
          <span className="material-symbols-outlined text-[22px]"
            style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}>
            {isActive ? "play_circle" : "movie"}
          </span>
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <h3 className="font-editorial text-sm font-semibold text-foreground truncate flex-1">{session.name}</h3>
            <span
              data-testid={`session-status-badge-${session.id}`}
              className={`text-xs font-semibold uppercase tracking-wider px-2 py-0.5 rounded shrink-0 ${statusLabel.cls}`}
            >
              {statusLabel.label}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <AvatarStack participants={session.participants} />
            <span className="text-xs text-foreground-secondary">{session.date}</span>
          </div>
        </div>

        {/* Match count */}
        <div className="flex flex-col items-center shrink-0">
          <div className="flex items-center gap-1 text-primary">
            <span className="material-symbols-outlined text-[13px]" style={{ fontVariationSettings: "'FILL' 1" }}>favorite</span>
            <span className="text-xs font-bold">{session.matches}</span>
          </div>
          <span className="text-xs text-foreground-secondary">
            {session.matches === 1 ? "Match" : "Matches"}
          </span>
        </div>

        <span aria-hidden="true" className="material-symbols-outlined text-foreground-secondary text-[16px] shrink-0">chevron_right</span>
      </button>

      {/* End Room action — visible to both host and guest on active rooms */}
      {canEnd && (
        <div className="border-t border-border/60 px-3.5 py-2.5 flex items-center justify-between bg-surface-secondary/30">
          <div className="flex items-center gap-1.5 text-xs text-foreground-secondary">
            <span>Active Room</span>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEndRoom?.();
            }}
            disabled={endingId === session.id}
            data-testid={`end-room-btn-${session.id}`}
            data-end-btn={`end-screening-btn-${session.id}`}
            aria-label={`End room ${session.name}`}
            className="min-h-11 sm:min-h-9 px-3.5 rounded-lg border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-semibold transition-colors disabled:opacity-50 flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            {endingId === session.id ? (
              <span className="size-3 border border-rose-400 border-t-transparent rounded-full animate-spin" />
            ) : (
              <span className="material-symbols-outlined text-[14px]">stop_circle</span>
            )}
            <span>End Room</span>
          </button>
        </div>
      )}

      {/* Post-watch reactions for Past Rooms with matched movies */}
      {!canEnd && matchedMovies && matchedMovies.length > 0 && onReactionChange && (
        <div className="border-t border-border/60 bg-surface-secondary/25 px-3.5 py-3 space-y-3 divide-y divide-border/50">
          {matchedMovies.map((m, idx) => (
            <div key={m.match_id} className={idx > 0 ? "pt-3" : ""}>
              <MatchReactionRow
                match={m}
                partnerName={partnerName}
                onReactionChange={onReactionChange}
                compact
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
