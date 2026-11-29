import { useState, useEffect, useCallback } from "react";
import { apiRequest } from "../lib/api";
import { trackEvent } from "../lib/analytics";
import { useActionStatus, usePrefersReducedMotion } from "../lib/motion";
import { ActionButton } from "./motion/ActionButton";
import { IconTransition } from "./motion/IconTransition";
import type { Movie } from "../pages/DiscoverPage";

export type DoubleFeatureResponse = {
  success: boolean;
  source: "personalized" | "daily_editorial";
  is_personalized: boolean;
  confidence?: "HIGH" | "MEDIUM";
  theme: string;
  curator_note: string;
  total_runtime_minutes?: number | null;
  film_1: Movie;
  film_2: Movie;
};

interface CuratorsDoubleFeatureProps {
  onMovieClick: (movie: Movie) => void;
  onScreenDoubleFeature: (movie1: Movie, movie2: Movie) => void;
  watchlistIds: Set<number>;
  onWatchlistUpdated?: (addedIds: number[]) => void;
  className?: string;
}

export default function CuratorsDoubleFeature({
  onMovieClick,
  onScreenDoubleFeature,
  watchlistIds,
  onWatchlistUpdated,
  className = "",
}: CuratorsDoubleFeatureProps) {
  const isReduced = usePrefersReducedMotion();

  const [data, setData] = useState<DoubleFeatureResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [isSavingWatchlist, setIsSavingWatchlist] = useState<boolean>(false);
  const [watchlistSaveSuccess, setWatchlistSaveSuccess] = useState<boolean>(false);
  const [watchlistError, setWatchlistError] = useState<string | null>(null);
  const batchWatchlistAction = useActionStatus({ errorDurationMs: 0 });

  const fetchDoubleFeature = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiRequest("/api/double-feature/");
      if (res && res.success && res.film_1 && res.film_2) {
        setData(res);
      } else {
        setError(res?.error || "Could not load today's double feature.");
      }
    } catch {
      setError("Could not load today's double feature. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDoubleFeature();
  }, [fetchDoubleFeature]);

  const id1 = data?.film_1 ? (data.film_1.id || data.film_1.tmdb_id) : null;
  const id2 = data?.film_2 ? (data.film_2.id || data.film_2.tmdb_id) : null;
  const bothSaved = Boolean(
    id1 && id2 && watchlistIds.has(id1) && watchlistIds.has(id2)
  );

  const handleSaveBothToWatchlist = async () => {
    if (!data?.film_1 || !data?.film_2 || isSavingWatchlist) return;

    const targetId1 = data.film_1.id || data.film_1.tmdb_id;
    const targetId2 = data.film_2.id || data.film_2.tmdb_id;
    if (!targetId1 || !targetId2) return;

    setIsSavingWatchlist(true);
    setWatchlistError(null);
    batchWatchlistAction.setPending();

    try {
      const res = await apiRequest("/api/watchlist/", {
        method: "POST",
        body: JSON.stringify({
          movie_ids: [targetId1, targetId2],
        }),
      });

      if (res && res.success) {
        setWatchlistSaveSuccess(true);
        batchWatchlistAction.setConfirmed();
        if (onWatchlistUpdated) {
          onWatchlistUpdated([targetId1, targetId2]);
        }
        trackEvent("double_feature_watchlist_batch_added", {
          film_1_id: targetId1,
          film_2_id: targetId2,
          theme: data.theme,
          source: data.source,
        });
      } else {
        const msg = res?.error || "Could not save both movies to Watchlist.";
        setWatchlistError(msg);
        batchWatchlistAction.setError(msg);
      }
    } catch {
      const msg = "Couldn't add movies to Watchlist. Please try again.";
      setWatchlistError(msg);
      batchWatchlistAction.setError(msg);
    } finally {
      setIsSavingWatchlist(false);
    }
  };

  const handleScreenDoubleFeature = () => {
    if (!data?.film_1 || !data?.film_2) return;
    trackEvent("double_feature_screen_clicked", {
      theme: data.theme,
      source: data.source,
      film_1_id: data.film_1.id || data.film_1.tmdb_id,
      film_2_id: data.film_2.id || data.film_2.tmdb_id,
    });
    onScreenDoubleFeature(data.film_1, data.film_2);
  };

  if (isLoading) {
    return (
      <div
        data-testid="double-feature-loading"
        className={`rounded-3xl border border-border bg-surface-secondary/50 p-6 sm:p-8 animate-pulse ${className}`}
      >
        <div className="h-5 w-44 bg-foreground/10 rounded mb-5" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-44 bg-foreground/10 rounded-2xl" />
          <div className="h-44 bg-foreground/10 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div
        data-testid="double-feature-error"
        className={`rounded-3xl border border-error/30 bg-error/5 p-6 text-center space-y-3 ${className}`}
      >
        <h3 className="font-editorial text-lg font-semibold text-foreground">
          Double Feature
        </h3>
        <p className="text-sm text-foreground-secondary max-w-md mx-auto">
          {error || "Could not load today's double feature."}
        </p>
        <button
          type="button"
          onClick={fetchDoubleFeature}
          className="inline-flex items-center gap-1.5 px-5 min-h-11 rounded-full bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary-hover active:scale-[0.98] transition-all cursor-pointer"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-[16px]">refresh</span>
          <span>Try Again</span>
        </button>
      </div>
    );
  }

  const { film_1, film_2, theme, curator_note } = data;

  return (
    <section
      aria-labelledby="double-feature-heading"
      data-testid="curators-double-feature"
      className={`rounded-3xl border border-border bg-surface-secondary/55 dark:bg-surface text-foreground shadow-sm p-5 sm:p-8 space-y-6 ${className}`}
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-border/60 pb-5">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-semibold text-primary">
            Double Feature
          </p>
          <h2
            id="double-feature-heading"
            className="font-editorial text-2xl sm:text-3xl font-semibold tracking-tight text-foreground leading-tight"
          >
            {theme}
          </h2>
          {curator_note?.trim() && (
            <p className="text-sm text-foreground-secondary leading-relaxed">
              {curator_note.trim()}
            </p>
          )}
        </div>
      </div>

      <div className="relative grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 items-stretch">
        <FilmCard
          movie={film_1}
          onMovieClick={onMovieClick}
          isReduced={isReduced}
        />

        {/* Centered "&" visual link on desktop */}
        <div
          aria-hidden="true"
          className="hidden md:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 size-9 rounded-full border border-border bg-surface shadow-sm items-center justify-center font-editorial italic text-base text-primary font-semibold pointer-events-none"
        >
          &amp;
        </div>

        <FilmCard
          movie={film_2}
          onMovieClick={onMovieClick}
          isReduced={isReduced}
        />
      </div>

      <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {watchlistError ? (
          <p role="alert" className="text-xs font-medium text-error order-3 sm:order-1">
            {watchlistError}
          </p>
        ) : (
          <span />
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:ml-auto">
          <ActionButton
            type="button"
            status={
              bothSaved || watchlistSaveSuccess
                ? "confirmed"
                : isSavingWatchlist
                ? "pending"
                : batchWatchlistAction.status
            }
            onClick={handleSaveBothToWatchlist}
            disabled={isSavingWatchlist || bothSaved || watchlistSaveSuccess}
            confirmedClassName="border-primary/40 bg-primary/10 text-primary cursor-default"
            errorClassName="border-error/50 bg-error/10 text-error"
            className={`min-h-11 px-5 rounded-full border text-sm font-medium transition-colors inline-flex items-center justify-center gap-2 cursor-pointer ${
              bothSaved || watchlistSaveSuccess
                ? "border-primary/40 bg-primary/10 text-primary cursor-default"
                : "border-border bg-surface text-foreground hover:bg-surface-secondary"
            }`}
          >
            <IconTransition
              iconKey={
                isSavingWatchlist
                  ? "pending"
                  : bothSaved || watchlistSaveSuccess
                  ? "saved"
                  : batchWatchlistAction.status
              }
              sizeClassName="size-4"
            >
              {isSavingWatchlist ? (
                <span className="size-3.5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              ) : (
                <span
                  aria-hidden="true"
                  className={`material-symbols-outlined text-[17px] ${
                    bothSaved || watchlistSaveSuccess ? "text-primary" : ""
                  }`}
                >
                  {bothSaved || watchlistSaveSuccess
                    ? "bookmark_added"
                    : batchWatchlistAction.status === "error"
                    ? "error_outline"
                    : "bookmark_add"}
                </span>
              )}
            </IconTransition>
            <span>
              {isSavingWatchlist
                ? "Saving…"
                : bothSaved || watchlistSaveSuccess
                ? "Both in Watchlist"
                : batchWatchlistAction.status === "error"
                ? "Retry"
                : "Add Both to Watchlist"}
            </span>
          </ActionButton>

          <button
            type="button"
            onClick={handleScreenDoubleFeature}
            className="min-h-11 px-6 rounded-full bg-primary hover:bg-primary-hover text-primary-foreground text-sm font-semibold transition-all active:scale-[0.98] inline-flex items-center justify-center gap-2 cursor-pointer shadow-xs"
          >
            <span>Start a Room with Both</span>
            <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
              arrow_forward
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}

interface FilmCardProps {
  movie: Movie;
  onMovieClick: (m: Movie) => void;
  isReduced: boolean;
}

function FilmCard({ movie, onMovieClick, isReduced }: FilmCardProps) {
  const ratingNum = movie.rating != null ? Number(movie.rating) : null;
  const ratingDisplay = ratingNum != null ? ratingNum.toFixed(1) : null;
  const yearDisplay =
    movie.release_year ||
    (movie.release_date ? new Date(movie.release_date).getFullYear() : null);

  return (
    <article
      onClick={() => onMovieClick(movie)}
      tabIndex={0}
      role="button"
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onMovieClick(movie);
        }
      }}
      aria-label={`View details for ${movie.title}`}
      className="w-full group cursor-pointer rounded-2xl border border-border bg-surface p-4 sm:p-5 flex flex-col justify-between shadow-xs hover:shadow-md hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition-all"
    >
      <div className="flex gap-4 items-start">
        <div className="relative w-24 sm:w-28 shrink-0 aspect-[2/3] rounded-xl overflow-hidden bg-surface-secondary border border-border shadow-sm">
          {movie.poster_url ? (
            <img
              src={movie.poster_url}
              alt={`${movie.title} poster`}
              loading="lazy"
              className={`w-full h-full object-cover transition-transform duration-300 ${
                isReduced ? "" : "group-hover:scale-105"
              }`}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-foreground-secondary">
              <span aria-hidden="true" className="material-symbols-outlined text-xl">movie</span>
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <h3 className="font-editorial text-lg sm:text-xl font-semibold text-foreground leading-tight truncate group-hover:text-primary transition-colors">
            {movie.title}
          </h3>

          <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-foreground-secondary">
            {yearDisplay && <span>{yearDisplay}</span>}
            {ratingDisplay && (
              <>
                {yearDisplay && <span aria-hidden="true">·</span>}
                <span className="inline-flex items-center gap-0.5 font-medium text-foreground">
                  <span aria-hidden="true" className="material-symbols-outlined text-[13px] text-rating" style={{ fontVariationSettings: "'FILL' 1" }}>
                    star
                  </span>
                  <span>{ratingDisplay}</span>
                </span>
              </>
            )}
            {movie.genres && movie.genres.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">{movie.genres.slice(0, 2).join(", ")}</span>
              </>
            )}
          </div>

          {movie.explanation?.reason?.trim() && movie.explanation?.confidence !== "COLD_START" ? (
            <p className="mt-2.5 text-xs sm:text-sm text-primary font-medium line-clamp-2 leading-relaxed">
              {movie.explanation.reason.trim()}
            </p>
          ) : movie.overview ? (
            <p className="mt-2.5 text-xs sm:text-sm text-foreground-secondary line-clamp-3 leading-relaxed">
              {movie.overview}
            </p>
          ) : null}
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-border/50 flex items-center justify-between text-xs">
        <div className="text-foreground-secondary truncate">
          {movie.streaming_providers && movie.streaming_providers.length > 0
            ? movie.streaming_providers[0].name
            : "Check where to watch"}
        </div>

        <span className="inline-flex items-center gap-1 text-primary font-medium group-hover:translate-x-0.5 transition-transform">
          <span>Details</span>
          <span aria-hidden="true" className="material-symbols-outlined text-[14px]">arrow_forward</span>
        </span>
      </div>
    </article>
  );
}
