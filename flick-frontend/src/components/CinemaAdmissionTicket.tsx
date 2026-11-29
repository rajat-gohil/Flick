import { AmbientCardBackdrop } from "./AmbientPosterBackdrop";

interface CinemaAdmissionTicketProps {
  onLaunch: () => void;
  onExplore?: () => void;
  className?: string;
}

export default function CinemaAdmissionTicket({
  onLaunch,
  onExplore,
  className = "",
}: CinemaAdmissionTicketProps) {
  return (
    <div
      className={`w-full rounded-2xl border border-border bg-surface text-foreground p-6 sm:p-7 flex flex-col justify-between gap-6 shadow-sm hover:shadow-md hover:border-border/90 transition-all relative overflow-hidden group ${className}`}
    >
      <AmbientCardBackdrop
        src="/card-bg-friend.jpg"
        variant="split"
        objectPosition="object-[76%_28%]"
      />
      <div className="space-y-2 relative z-10">
        <div className="inline-flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/15 mb-1">
          <span aria-hidden="true" className="material-symbols-outlined text-[22px]">
            group
          </span>
        </div>
        <h2 className="font-editorial text-2xl sm:text-[1.75rem] font-semibold tracking-tight leading-snug text-foreground">
          Watch with a friend
        </h2>
        <p className="text-sm text-foreground-secondary leading-relaxed max-w-md">
          Create a room, share the code, and swipe the same movies together to see what you both like.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 relative z-10">
        <button
          type="button"
          data-tour="home-launch-deck"
          onClick={onLaunch}
          className="inline-flex items-center justify-center gap-2 rounded-full min-h-11 px-6 bg-primary hover:bg-primary-hover text-primary-foreground font-semibold text-sm transition-all hover:shadow-sm active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary whitespace-nowrap shadow-xs"
        >
          <span>Start a Room</span>
          <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
            arrow_forward
          </span>
        </button>

        {onExplore && (
          <button
            type="button"
            data-tour="home-explore-catalogue"
            onClick={onExplore}
            className="inline-flex items-center justify-center gap-1.5 rounded-full min-h-11 px-5 border border-border bg-surface-secondary/70 hover:bg-surface-secondary text-foreground font-medium text-sm transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
          >
            <span>Browse Movies</span>
          </button>
        )}
      </div>
    </div>
  );
}
