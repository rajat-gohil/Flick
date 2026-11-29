import { useRef, useState } from "react";
import { apiRequest } from "../lib/api";

export type MatchVerdict = "loved" | "good" | "skip";

export type MatchedMovieLogItem = {
  match_id: number;
  movie_id: number;
  movie_title: string;
  poster_url: string | null;
  rating?: number | null;
  release_year?: number | null;
  my_reaction?: MatchVerdict | null;
  partner_reaction?: MatchVerdict | null;
};

const VERDICT_OPTIONS: {
  id: MatchVerdict;
  label: string;
  icon: string;
}[] = [
  { id: "loved", label: "Loved it", icon: "favorite" },
  { id: "good", label: "Good", icon: "thumb_up" },
  { id: "skip", label: "Not for me", icon: "close" },
];

function formatVerdictLabel(verdict: MatchVerdict | null | undefined): string | null {
  if (!verdict) return null;
  return VERDICT_OPTIONS.find((v) => v.id === verdict)?.label ?? null;
}

interface MatchReactionRowProps {
  match: MatchedMovieLogItem;
  partnerName?: string;
  onReactionChange: (
    matchId: number,
    nextMyReaction: MatchVerdict | null,
    nextPartnerReaction?: MatchVerdict | null
  ) => void;
  compact?: boolean;
}

export default function MatchReactionRow({
  match,
  partnerName,
  onReactionChange,
  compact = false,
}: MatchReactionRowProps) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seqRef = useRef(0);

  const handleSelect = async (
    e: React.MouseEvent<HTMLButtonElement>,
    verdict: MatchVerdict
  ) => {
    e.stopPropagation();
    if (saving) return;

    const prevReaction = match.my_reaction ?? null;
    const nextReaction: MatchVerdict | null = prevReaction === verdict ? null : verdict;
    const reqSeq = ++seqRef.current;

    setSaving(true);
    setError(null);
    onReactionChange(match.match_id, nextReaction, match.partner_reaction);

    try {
      const res = await apiRequest(`/api/matches/${match.match_id}/reaction/`, {
        method: "POST",
        body: JSON.stringify({ reaction: nextReaction }),
      });
      if (seqRef.current === reqSeq) {
        onReactionChange(
          match.match_id,
          (res?.my_reaction ?? nextReaction) as MatchVerdict | null,
          (res?.partner_reaction ?? match.partner_reaction ?? null) as MatchVerdict | null
        );
      }
    } catch {
      if (seqRef.current === reqSeq) {
        onReactionChange(match.match_id, prevReaction, match.partner_reaction);
        setError("Couldn't save your reaction. Please try again.");
      }
    } finally {
      if (seqRef.current === reqSeq) {
        setSaving(false);
      }
    }
  };

  const partnerVerdictLabel = formatVerdictLabel(match.partner_reaction);

  return (
    <div
      className="flex flex-col gap-2"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex gap-2.5 items-center">
        <div className="shrink-0 w-10 aspect-[2/3] rounded-md overflow-hidden bg-surface-secondary border border-border">
          {match.poster_url ? (
            <img
              src={match.poster_url}
              alt={match.movie_title}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-foreground-secondary">
              <span aria-hidden="true" className="material-symbols-outlined text-[15px]">movie</span>
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <p className="font-editorial text-sm font-semibold text-foreground truncate">
            {match.movie_title}
          </p>
          <div className="flex items-center gap-1.5 flex-wrap text-xs text-foreground-secondary tabular-nums">
            {match.release_year && <span>{match.release_year}</span>}
            {match.rating != null && (
              <>
                {match.release_year && <span aria-hidden="true">·</span>}
                <span>★ {match.rating.toFixed(1)}</span>
              </>
            )}
            {partnerVerdictLabel && (
              <>
                {(match.release_year || match.rating != null) && <span aria-hidden="true">·</span>}
                <span className="text-primary font-medium truncate">
                  {partnerName ? `${partnerName}: ` : "Friend: "}
                  {partnerVerdictLabel}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      <div
        role="group"
        aria-label={`Your reaction for ${match.movie_title}`}
        className="flex items-center gap-1.5 flex-wrap"
      >
        {VERDICT_OPTIONS.map((opt) => {
          const isActive = match.my_reaction === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={saving}
              aria-pressed={isActive}
              onClick={(e) => handleSelect(e, opt.id)}
              className={`min-h-11 sm:min-h-9 ${
                compact ? "px-2.5 text-xs" : "px-3 text-xs"
              } rounded-full border font-medium transition-colors inline-flex items-center gap-1 cursor-pointer disabled:opacity-60 ${
                isActive
                  ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                  : "bg-surface-secondary/75 border-border text-foreground-secondary hover:text-foreground hover:bg-surface-secondary"
              }`}
            >
              <span
                aria-hidden="true"
                className="material-symbols-outlined text-[14px]"
                style={isActive && opt.id === "loved" ? { fontVariationSettings: "'FILL' 1" } : undefined}
              >
                {opt.icon}
              </span>
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <p role="alert" className="text-xs text-error font-medium">
          {error}
        </p>
      )}
    </div>
  );
}
