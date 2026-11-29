import React from "react";
import { AmbientCardBackdrop } from "./AmbientPosterBackdrop";
import { ActionButton } from "./motion/ActionButton";

interface CinemaSalonPassProps {
  joinCode: string;
  setJoinCode: (code: string) => void;
  onJoin: () => void;
  loading: boolean;
  error?: string | null;
  className?: string;
}

export default function CinemaSalonPass({
  joinCode,
  setJoinCode,
  onJoin,
  loading,
  error,
  className = "",
}: CinemaSalonPassProps) {
  const cleanLength = joinCode.trim().length;
  const isReady = cleanLength > 0 && !loading;

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const sanitized = raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    setJoinCode(sanitized);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !loading && cleanLength > 0) {
      e.preventDefault();
      onJoin();
    }
  };

  return (
    <div
      data-tour="home-join-code"
      className={`relative overflow-hidden group w-full rounded-2xl border border-border bg-surface-secondary/75 p-4 sm:px-6 sm:py-5 flex flex-col gap-3 shadow-2xs ${className}`}
    >
      <AmbientCardBackdrop
        src="/card-bg-room-code.jpg"
        variant="wide"
        objectPosition="object-[18%_48%]"
      />
      <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="size-10 rounded-xl bg-surface border border-border/80 flex items-center justify-center text-primary shrink-0 shadow-2xs">
            <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
              meeting_room
            </span>
          </div>
          <div className="min-w-0">
            <h2 className="font-editorial text-lg sm:text-xl font-semibold text-foreground tracking-tight leading-snug">
              Join with a room code
            </h2>
            <p className="text-xs sm:text-sm text-foreground-secondary leading-snug">
              Enter the 6-character code from a friend.
            </p>
          </div>
        </div>

        <div
          className={`flex w-full md:w-auto md:min-w-[320px] items-center rounded-full border bg-surface transition-all overflow-hidden shadow-2xs ${
            error
              ? "border-error/60 ring-2 ring-error/15"
              : "border-border focus-within:ring-2 focus-within:ring-primary/30 focus-within:border-primary"
          }`}
        >
          <input
            id="salon-passcode-input"
            type="text"
            value={joinCode}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder="Room code (e.g. ABC123)"
            maxLength={6}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            autoCapitalize="characters"
            aria-label="Enter 6-character room code"
            aria-invalid={!!error}
            className="flex-1 min-w-0 bg-transparent text-foreground placeholder:text-foreground-secondary/50 pl-5 pr-2 text-sm font-mono font-semibold tracking-wider uppercase focus:outline-none min-h-11 h-11"
          />

          {cleanLength > 0 && !loading && (
            <button
              type="button"
              onClick={() => setJoinCode("")}
              aria-label="Clear room code"
              className="relative flex size-8 items-center justify-center rounded-full text-foreground-secondary hover:text-foreground hover:bg-surface-secondary/80 transition-colors cursor-pointer mr-1 shrink-0 before:content-[''] before:absolute before:-inset-1.5"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[16px]">
                close
              </span>
            </button>
          )}

          {cleanLength > 0 && (
            <span
              aria-hidden="true"
              className={`text-[11px] font-mono tabular-nums pr-2.5 shrink-0 ${
                cleanLength === 6 ? "text-primary font-semibold" : "text-foreground-secondary"
              }`}
            >
              {cleanLength}/6
            </span>
          )}

          <ActionButton
            type="button"
            status={loading ? "pending" : error ? "error" : "idle"}
            onClick={onJoin}
            disabled={!isReady}
            ariaLabel="Join room"
            className="flex items-center justify-center gap-1.5 px-5 bg-primary hover:bg-primary-hover text-primary-foreground disabled:opacity-40 transition-colors font-semibold text-sm min-h-11 cursor-pointer disabled:cursor-not-allowed shrink-0"
            pendingContent={
              <span className="inline-flex items-center gap-1.5">
                <span className="size-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                <span>Joining…</span>
              </span>
            }
          >
            <span>Join</span>
            <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
              arrow_forward
            </span>
          </ActionButton>
        </div>
      </div>

      {error && (
        <div
          className="relative z-10 px-3.5 py-2.5 bg-error/10 border border-error/25 rounded-xl flex items-center justify-center gap-2"
          role="alert"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-error shrink-0">
            error_outline
          </span>
          <p className="text-xs text-error font-medium">{error}</p>
        </div>
      )}
    </div>
  );
}
