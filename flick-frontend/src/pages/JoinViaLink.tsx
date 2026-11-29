import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { setInvitationCode, coordinateGuestProvisioning } from "../services/guestProvisionCoordinator";
import {
  notifyInviteOpened,
  parseInviteChannel,
  storePendingInviteAttribution,
} from "../lib/attribution";
import AnimatedFlickLogo from "../components/AnimatedFlickLogo";

export default function JoinViaLink() {
  const { sessionCode } = useParams<{ sessionCode: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retrySeq, setRetrySeq] = useState(0);

  useEffect(() => {
    if (!sessionCode) {
      navigate("/", { replace: true });
      return;
    }

    let active = true;
    const rawChannel = searchParams.get("ch");
    const rawInviteId = searchParams.get("inv");
    const channel = parseInviteChannel(rawChannel);

    setInvitationCode(sessionCode);
    storePendingInviteAttribution({
      inviteId: rawInviteId,
      channel,
      code: sessionCode,
    });
    notifyInviteOpened({
      inviteId: rawInviteId,
      channel,
      code: sessionCode,
    });

    const initJoin = async () => {
      const token = localStorage.getItem("auth_token");
      if (token) {
        // Authenticated user: navigate straight to auto-join
        navigate("/auto-join", { replace: true });
        return;
      }

      // Unauthenticated user: silently provision guest and navigate to auto-join
      try {
        await coordinateGuestProvisioning();
        if (active) {
          navigate("/auto-join", { replace: true });
        }
      } catch (err) {
        console.error("Failed to provision guest for invite link:", err);
        if (active) {
          setError("Couldn't connect. Check your internet and try again.");
          setLoading(false);
        }
      }
    };

    initJoin();
    return () => {
      active = false;
    };
  }, [sessionCode, navigate, retrySeq, searchParams]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    setRetrySeq((s) => s + 1);
  };

  if (!sessionCode) {
    return null;
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground p-6">
        <div className="max-w-md w-full text-center space-y-4">
          <p role="alert" className="text-error text-sm">{error}</p>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleRetry}
              className="min-h-11 px-5 py-2.5 bg-primary hover:bg-primary-hover text-primary-foreground rounded-xl text-sm font-semibold cursor-pointer transition-colors"
            >
              Try Again
            </button>
            <button
              type="button"
              onClick={() => navigate("/", { replace: true })}
              className="min-h-11 px-5 py-2.5 border border-border bg-surface hover:bg-surface-secondary text-foreground rounded-xl text-sm font-semibold cursor-pointer transition-colors"
            >
              Go Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
        <div className="flex flex-col items-center gap-4">
          <AnimatedFlickLogo variant="badge" loop decorative className="size-16 rounded-2xl shadow-sm" />
          <p className="text-xs text-foreground-secondary">Joining room...</p>
        </div>
      </div>
    );
  }

  return null;
}
