import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, type PanInfo } from "framer-motion";
import { useTheme } from "../context/ThemeContext";
import { usePrefersReducedMotion } from "../lib/motion";
import AnimatedFlickLogo from "../components/AnimatedFlickLogo";
import AmbientPosterBackdrop from "../components/AmbientPosterBackdrop";
import { ApiError } from "../lib/api";
import { coordinateGuestProvisioning } from "../services/guestProvisionCoordinator";
import RecoveryCodeModal from "../components/RecoveryCodeModal";

type ProductStep = {
  number: string;
  shortLabel: string;
  title: string;
  summary: string;
  slug: "room-setup" | "swipe-deck" | "match-reveal" | "discover";
  screenTitle: string;
  alt: string;
};

const PRODUCT_STEPS: ProductStep[] = [
  {
    number: "01",
    shortLabel: "Setup",
    title: "Create a room or tap Quick Start",
    summary:
      "Pick regions, languages, and genres—or tap Quick Start to open a shared room and get your code.",
    slug: "room-setup",
    screenTitle: "Room Setup",
    alt: "Flick mobile room setup screen showing Quick Start and cinema category selection",
  },
  {
    number: "02",
    shortLabel: "Swipe",
    title: "Swipe privately on your own phones",
    summary:
      "Review the exact same deck at your own pace. Passes stay private so nobody sways the vote.",
    slug: "swipe-deck",
    screenTitle: "Live Swipe Room",
    alt: "Flick mobile swipe room screen showing Project Hail Mary poster and pass or like buttons",
  },
  {
    number: "03",
    shortLabel: "Match",
    title: "Reveal only your mutual matches",
    summary:
      "When you both say yes, Flick surfaces the match with Watchlist saving and where it streams.",
    slug: "match-reveal",
    screenTitle: "Match Reveal",
    alt: "Flick mobile match reveal screen showing Film Selected, Save button, and streaming providers",
  },
  {
    number: "04",
    shortLabel: "Browse",
    title: "Browse & seed from your Watchlist",
    summary:
      "Save favorites while browsing alone and bring them straight into your next room with a friend.",
    slug: "discover",
    screenTitle: "Browse Catalogue",
    alt: "Flick mobile browse screen showing The Shawshank Redemption spotlight and recommended posters",
  },
];

const FAQ_ITEMS = [
  {
    q: "Do we both need accounts to use Flick?",
    a: "No. Pick either option above to start right away without entering an email or password. Your friend can join your room from your link or code in seconds.",
  },
  {
    q: "Does Flick stream or play movies?",
    a: "No. Flick helps you decide what to watch. When you pick or match a movie, Flick shows its synopsis, rating, and streaming providers where available for your region.",
  },
  {
    q: "How does my friend join my room?",
    a: "When you create a room, Flick gives you a 6-character room code and an invite link. Send either one so your friend opens the exact same room.",
  },
  {
    q: "Can I save my Watchlist and matches across devices?",
    a: "Yes. You can create a free account anytime under Sign In, or use a guest recovery code to bring an existing guest account to another browser.",
  },
];

export default function EntryPage() {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const shouldReduceMotion = usePrefersReducedMotion();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [activeFaq, setActiveFaq] = useState<number | null>(null);
  const [failedScreenshots, setFailedScreenshots] = useState<Record<string, boolean>>({});
  const [{ activeStep, direction }, setStepState] = useState<{
    activeStep: number;
    direction: 1 | -1;
  }>({ activeStep: 0, direction: 1 });

  const themeSuffix = theme === "dark" ? "dark" : "light";
  const currentStep = PRODUCT_STEPS[activeStep];
  const screenshotKey = `${currentStep.slug}-${themeSuffix}`;
  const screenshotUrl = `/landing/${screenshotKey}.webp`;

  const selectStep = (nextIndex: number, explicitDirection?: 1 | -1) => {
    const normalized =
      ((nextIndex % PRODUCT_STEPS.length) + PRODUCT_STEPS.length) % PRODUCT_STEPS.length;
    setStepState((prev) => {
      if (normalized === prev.activeStep) return prev;
      const dir: 1 | -1 =
        explicitDirection ?? (normalized > prev.activeStep ? 1 : -1);
      return { activeStep: normalized, direction: dir };
    });
  };

  const handlePreviewDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.x < -45 || info.velocity.x < -300) {
      selectStep(activeStep + 1, 1);
    } else if (info.offset.x > 45 || info.velocity.x > 300) {
      selectStep(activeStep - 1, -1);
    }
  };

  const swipeVariants = {
    enter: (dir: 1 | -1) =>
      shouldReduceMotion ? { x: 0, opacity: 1 } : { x: dir * 72, opacity: 0 },
    center: { x: 0, opacity: 1 },
    exit: (dir: 1 | -1) =>
      shouldReduceMotion ? { x: 0, opacity: 1 } : { x: dir * -72, opacity: 0 },
  };

  useEffect(() => {
    if (localStorage.getItem("auth_token")) {
      navigate("/home", { replace: true });
    }
  }, [navigate]);

  const startWithGuestAccount = async (
    destination: "/home" | "/solo-quick-pick" | "/discover?view=catalogue"
  ) => {
    setError("");
    setLoading(true);

    try {
      if (localStorage.getItem("auth_token")) {
        navigate(destination, { replace: true });
        return;
      }
      const data = await coordinateGuestProvisioning();
      if (data && data.token) {
        if (data.recovery_code) {
          setRecoveryCode(data.recovery_code);
        }
        navigate(destination, { replace: true });
      } else {
        setError("Couldn't start right now. Please try again.");
      }
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError(err.message || "Couldn't start right now.");
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Network error. Check your internet connection and try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleStartTogether = () => startWithGuestAccount("/home");
  const handleStartAlone = () => startWithGuestAccount("/solo-quick-pick");

  const handleModalConfirm = () => {
    setShowModal(false);
    navigate("/home", { replace: true });
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  const markScreenshotFailed = (key: string) => {
    setFailedScreenshots((prev) => ({ ...prev, [key]: true }));
  };

  return (
    <>
      <div
        data-landing="true"
        className="relative bg-background text-foreground font-sans antialiased min-h-screen min-h-[100dvh] flex flex-col justify-between overflow-x-clip transition-colors duration-200"
      >
        <AmbientPosterBackdrop className="opacity-40" />

        {/* Mobile-first Top Bar */}
        <header className="relative z-10 w-full border-b border-border/60">
          <div className="flex items-center justify-between w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="flex items-center gap-2 group focus:outline-none focus-visible:ring-2 focus-visible:ring-focus rounded-lg py-1"
            >
              <AnimatedFlickLogo
                variant="mark"
                decorative
                className="size-7 sm:size-8 shrink-0 rounded-lg ring-1 ring-border shadow-2xs transition-transform duration-150 group-hover:scale-105"
              />
              <span className="font-display text-base sm:text-lg font-bold tracking-tight text-foreground">
                Flick
              </span>
            </a>

            <nav aria-label="Landing navigation" className="flex items-center gap-1 sm:gap-2">
              <button
                type="button"
                onClick={() => scrollToSection("how-it-works")}
                className="min-h-11 sm:min-h-9 inline-flex items-center text-xs sm:text-[13px] font-medium text-foreground-secondary hover:text-foreground transition-colors px-2 sm:px-3 rounded-lg cursor-pointer whitespace-nowrap"
              >
                How it works
              </button>

              <button
                type="button"
                onClick={() => navigate("/login")}
                className="min-h-11 sm:min-h-9 inline-flex items-center text-xs sm:text-[13px] font-medium text-foreground-secondary hover:text-foreground transition-colors px-2 sm:px-3 rounded-lg cursor-pointer whitespace-nowrap"
              >
                Sign In
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
                className="size-10 sm:size-9 rounded-full border border-border bg-surface flex items-center justify-center text-foreground-secondary hover:text-foreground hover:bg-surface-secondary active:scale-[0.99] transition-colors cursor-pointer shrink-0"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
                  {theme === "dark" ? "light_mode" : "dark_mode"}
                </span>
              </button>
            </nav>
          </div>
        </header>

        {/* Single-Flow Kinfolk Hero + Single Mobile Product Preview */}
        <main
          id="top"
          className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-6 lg:px-8 pt-8 pb-14 sm:pt-12 sm:pb-20 lg:py-16"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            {/* Left Column on Desktop / Top Editorial Hero + Desktop Index */}
            <div className="lg:col-span-7 flex flex-col items-start text-left">
              <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-foreground-secondary mb-3 sm:mb-4">
                Shared film picking
              </p>

              <h1 className="font-editorial text-[2.15rem] sm:text-5xl lg:text-[3.35rem] font-normal leading-[1.06] tracking-[-0.02em] text-foreground max-w-xl">
                Find the movie you both want to watch.
              </h1>

              <p className="mt-4 sm:mt-5 text-foreground-secondary text-[15px] sm:text-lg max-w-lg leading-relaxed">
                Pick a movie on your own in seconds, or start a room to swipe with a friend and see only what you both liked.
              </p>

              {error && (
                <div
                  role="alert"
                  className="mt-5 w-full max-w-md p-3.5 bg-error/10 border border-error/25 rounded-xl flex items-start gap-2.5 text-left"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-error text-[18px] shrink-0 mt-0.5">
                    error
                  </span>
                  <p className="text-sm text-error font-medium leading-relaxed">{error}</p>
                </div>
              )}

              <div className="mt-7 sm:mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={handleStartTogether}
                  disabled={loading}
                  className="min-h-12 h-12 px-7 rounded-full bg-primary hover:bg-primary-hover text-primary-foreground font-semibold text-sm sm:text-base transition-all duration-150 active:scale-[0.99] inline-flex items-center justify-center gap-2 shadow-xs cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  {loading ? (
                    <span className="size-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <span>Watch with a friend</span>
                      <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
                        arrow_forward
                      </span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleStartAlone}
                  disabled={loading}
                  className="min-h-12 h-12 px-7 rounded-full bg-surface hover:bg-surface-secondary border border-border text-foreground font-semibold text-sm sm:text-base transition-colors duration-150 active:scale-[0.99] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  <span>Watch alone</span>
                </button>
              </div>

              {/* Desktop Kinfolk Ruled Step Switcher */}
              <div
                id="how-it-works"
                className="w-full mt-12 pt-10 border-t border-border/70 scroll-mt-20"
              >
                <div className="flex items-baseline justify-between gap-4 mb-5">
                  <h2 className="font-editorial text-2xl sm:text-3xl font-normal text-foreground tracking-tight">
                    How it works
                  </h2>
                  <span className="text-xs tabular-nums text-foreground-secondary">
                    {currentStep.number} / 0{PRODUCT_STEPS.length}
                  </span>
                </div>

                {/* Mobile Compact Step Tabs (single-thumb reach right above the phone screen) */}
                <div
                  role="tablist"
                  aria-label="Product walkthrough steps"
                  className="grid grid-cols-4 gap-1.5 lg:hidden mb-6"
                >
                  {PRODUCT_STEPS.map((step, idx) => {
                    const isSelected = activeStep === idx;
                    return (
                      <button
                        key={step.number}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        onClick={() => selectStep(idx)}
                        className={`min-h-11 px-2 py-2 rounded-xl border text-center transition-colors cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                          isSelected
                            ? "border-primary bg-primary/10 text-foreground"
                            : "border-border bg-surface text-foreground-secondary hover:text-foreground"
                        }`}
                      >
                        <span
                          className={`text-[10px] font-semibold tabular-nums ${
                            isSelected ? "text-primary" : "text-foreground-secondary/70"
                          }`}
                        >
                          {step.number}
                        </span>
                        <span className="text-xs font-semibold leading-none">{step.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Desktop Ruled Editorial List */}
                <div className="hidden lg:block border-t border-border">
                  {PRODUCT_STEPS.map((step, idx) => {
                    const isSelected = activeStep === idx;
                    return (
                      <button
                        key={step.number}
                        type="button"
                        onClick={() => selectStep(idx)}
                        aria-pressed={isSelected}
                        className={`w-full text-left py-4 border-b border-border transition-colors cursor-pointer flex items-start gap-4 group ${
                          isSelected
                            ? "border-l-2 border-l-primary pl-3.5 text-foreground"
                            : "pl-1 text-foreground-secondary hover:text-foreground"
                        }`}
                      >
                        <span
                          className={`text-xs font-semibold tabular-nums pt-0.5 transition-colors ${
                            isSelected ? "text-primary" : "text-foreground-secondary/70 group-hover:text-foreground"
                          }`}
                        >
                          {step.number}
                        </span>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-display text-sm sm:text-base font-semibold leading-snug">
                            {step.title}
                          </h3>
                          <p
                            className={`mt-1 text-xs sm:text-[13px] leading-relaxed transition-colors ${
                              isSelected ? "text-foreground-secondary" : "text-foreground-secondary/80"
                            }`}
                          >
                            {step.summary}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Single Product Showcase: Mobile Phone Screen Frame (zero URLs) */}
            <div className="lg:col-span-5 flex flex-col items-center lg:sticky lg:top-8">
              <div className="w-full max-w-[272px] sm:max-w-[300px]">
                <div className="rounded-[2.25rem] border border-border bg-surface p-2 sm:p-2.5 shadow-lg">
                  <div className="relative aspect-[390/844] w-full rounded-[1.75rem] overflow-hidden border border-border/75 bg-background">
                    {failedScreenshots[screenshotKey] ? (
                      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
                        <p className="font-editorial text-lg text-foreground">{currentStep.screenTitle}</p>
                        <p className="mt-2 text-xs text-foreground-secondary leading-relaxed">
                          {currentStep.summary}
                        </p>
                      </div>
                    ) : (
                      <AnimatePresence initial={false} custom={direction} mode="popLayout">
                        <motion.div
                          key={screenshotKey}
                          custom={direction}
                          variants={swipeVariants}
                          initial="enter"
                          animate="center"
                          exit="exit"
                          transition={{
                            x: { duration: shouldReduceMotion ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] },
                            opacity: { duration: shouldReduceMotion ? 0 : 0.2 },
                          }}
                          drag={shouldReduceMotion ? false : "x"}
                          dragConstraints={{ left: 0, right: 0 }}
                          dragElastic={0.22}
                          onDragEnd={handlePreviewDragEnd}
                          className="w-full h-full touch-pan-y cursor-grab active:cursor-grabbing select-none"
                        >
                          <img
                            src={screenshotUrl}
                            alt={currentStep.alt}
                            width={780}
                            height={1688}
                            draggable={false}
                            className="w-full h-full object-cover object-top pointer-events-none"
                            onError={() => markScreenshotFailed(screenshotKey)}
                          />
                        </motion.div>
                      </AnimatePresence>
                    )}
                  </div>
                </div>

                {/* Screen Pagination & Caption Below Phone Frame */}
                <div className="mt-4 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => selectStep(activeStep - 1, -1)}
                    aria-label="Previous preview screen"
                    className="size-9 rounded-full border border-border bg-surface text-foreground-secondary hover:text-foreground hover:bg-surface-secondary transition-colors inline-flex items-center justify-center cursor-pointer"
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
                      chevron_left
                    </span>
                  </button>

                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    {PRODUCT_STEPS.map((step, idx) => (
                      <span
                        key={step.number}
                        className={`h-1.5 rounded-full transition-all duration-200 ${
                          idx === activeStep ? "w-4 bg-primary" : "w-1.5 bg-border"
                        }`}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => selectStep(activeStep + 1, 1)}
                    aria-label="Next preview screen"
                    className="size-9 rounded-full border border-border bg-surface text-foreground-secondary hover:text-foreground hover:bg-surface-secondary transition-colors inline-flex items-center justify-center cursor-pointer"
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
                      chevron_right
                    </span>
                  </button>
                </div>

                <div className="mt-2.5 text-center px-2">
                  <p className="text-xs font-semibold text-foreground">{currentStep.screenTitle}</p>
                  <p className="mt-1 text-xs text-foreground-secondary leading-relaxed">
                    {currentStep.summary}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </main>

        {/* Common Questions */}
        <section className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-6 lg:px-8 py-12 sm:py-18 border-t border-border/70">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-14 items-start">
            <div className="lg:col-span-4">
              <h2 className="font-editorial text-2xl sm:text-3xl font-normal text-foreground tracking-tight">
                Common questions
              </h2>
            </div>

            <div className="lg:col-span-8 border-t border-border">
              {FAQ_ITEMS.map((faq, index) => {
                const isOpen = activeFaq === index;
                return (
                  <div key={faq.q} className="border-b border-border">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setActiveFaq(isOpen ? null : index)}
                      className="w-full py-4 sm:py-5 text-left flex items-center justify-between gap-4 cursor-pointer group min-h-12"
                    >
                      <span className="text-sm sm:text-base font-semibold text-foreground group-hover:text-primary transition-colors">
                        {faq.q}
                      </span>
                      <span
                        aria-hidden="true"
                        className="material-symbols-outlined text-[20px] text-foreground-secondary shrink-0 transition-transform duration-200"
                        style={{ transform: isOpen ? "rotate(180deg)" : "rotate(0deg)" }}
                      >
                        keyboard_arrow_down
                      </span>
                    </button>
                    {isOpen && (
                      <div className="pb-5 pr-4 sm:pr-8 text-sm text-foreground-secondary leading-relaxed">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-6 lg:px-8 py-7 sm:py-8 border-t border-border/60 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 text-xs text-foreground-secondary">
          <p>© Flick</p>
          <div className="flex flex-wrap items-center justify-center gap-5 sm:gap-6">
            <button
              type="button"
              onClick={() => startWithGuestAccount("/discover?view=catalogue")}
              disabled={loading}
              className="hover:text-foreground transition-colors cursor-pointer min-h-11 sm:min-h-9 flex items-center rounded-md px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
            >
              Browse Movies
            </button>
            <button
              type="button"
              onClick={() => navigate("/terms")}
              className="hover:text-foreground transition-colors cursor-pointer min-h-11 sm:min-h-9 flex items-center rounded-md px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Terms
            </button>
            <button
              type="button"
              onClick={() => navigate("/privacy")}
              className="hover:text-foreground transition-colors cursor-pointer min-h-11 sm:min-h-9 flex items-center rounded-md px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Privacy
            </button>
            <a
              href="mailto:discoverflick@gmail.com"
              className="hover:text-foreground transition-colors cursor-pointer min-h-11 sm:min-h-9 flex items-center rounded-md px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Contact
            </a>
          </div>
        </footer>
      </div>

      {recoveryCode && (
        <RecoveryCodeModal
          isOpen={showModal}
          recoveryCode={recoveryCode}
          onConfirm={handleModalConfirm}
        />
      )}
    </>
  );
}
