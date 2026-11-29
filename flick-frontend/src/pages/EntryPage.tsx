import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, type PanInfo } from "framer-motion";
import confetti from "canvas-confetti";
import { useTheme } from "../context/ThemeContext";
import { DURATION, EASING, SPRING, usePrefersReducedMotion } from "../lib/motion";
import AnimatedFlickLogo from "../components/AnimatedFlickLogo";
import AmbientPosterBackdrop from "../components/AmbientPosterBackdrop";
import { IconTransition } from "../components/motion/IconTransition";
import { ApiError } from "../lib/api";
import { coordinateGuestProvisioning } from "../services/guestProvisionCoordinator";
import RecoveryCodeModal from "../components/RecoveryCodeModal";

type DemoMovie = {
  id: number;
  title: string;
  year: number;
  genre: string;
  rating: string;
  runtime: string;
  tagline: string;
  bgImage: string;
  fallbackImage: string;
  accent: string;
};

const DEMO_MOVIES: DemoMovie[] = [
  {
    id: 1,
    title: "Interstellar",
    year: 2014,
    genre: "Sci-Fi · Adventure",
    rating: "8.5",
    runtime: "169m",
    tagline: "Mankind was born on Earth. It was never meant to die here.",
    bgImage: "https://image.tmdb.org/t/p/w780/yQvGrMoipbRoddT0ZR8tPoR7NfX.jpg",
    fallbackImage: "/card-bg-solo.jpg",
    accent: "from-emerald-950/90 via-zinc-950/75 to-black/95",
  },
  {
    id: 2,
    title: "3 Idiots",
    year: 2009,
    genre: "Comedy · Drama",
    rating: "8.0",
    runtime: "170m",
    tagline: "Aal izz well — two friends search for their lost college buddy.",
    bgImage: "https://image.tmdb.org/t/p/w780/66A9MqXOyVFCssoloscw79z8Tew.jpg",
    fallbackImage: "/card-bg-friend.jpg",
    accent: "from-teal-950/90 via-zinc-950/75 to-black/95",
  },
  {
    id: 3,
    title: "Spider-Man: Into the Spider-Verse",
    year: 2018,
    genre: "Animation · Action",
    rating: "8.4",
    runtime: "117m",
    tagline: "Teen Miles Morales becomes the Spider-Man of his universe.",
    bgImage: "https://image.tmdb.org/t/p/w780/iiZZdoQBEYBv6id8su7ImL0oCbD.jpg",
    fallbackImage: "/card-bg-room-code.jpg",
    accent: "from-emerald-900/90 via-zinc-950/75 to-black/95",
  },
];

const ROTATING_WORDS = ["tonight.", "together.", "in 90s."];

const MARQUEE_CHIPS_ROW_1 = [
  "90s Thrillers",
  "Bollywood Comfort",
  "Under 100 min",
  "Mind-Bending Sci-Fi",
  "Date Night Picks",
  "Cult Classics",
];

const MARQUEE_CHIPS_ROW_2 = [
  "Feel-Good Comedies",
  "Late-Night Mystery",
  "Oscar Winners",
  "Hidden Indie Gems",
  "8.0+ IMDb Rated",
  "Weekend Binge",
];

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

const VIBE_TEASERS = [
  {
    id: "cozy",
    label: "Cozy Comedy",
    icon: "sentiment_satisfied",
    line: "Feel-good laughs for a low-effort night in.",
  },
  {
    id: "thriller",
    label: "Late-Night Thriller",
    icon: "bolt",
    line: "Edge-of-your-seat twists you'll talk about after.",
  },
  {
    id: "bollywood",
    label: "Bollywood Hit",
    icon: "movie_filter",
    line: "Crowd-pleasing Hindi & regional cinema picks.",
  },
  {
    id: "quick",
    label: "Under 90 min",
    icon: "schedule",
    line: "Tight, punchy films when it's already past 10 PM.",
  },
] as const;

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
  const [selectedVibe, setSelectedVibe] = useState<string>(VIBE_TEASERS[0].id);
  const [wordIndex, setWordIndex] = useState(0);
  const [showJoinInput, setShowJoinInput] = useState(false);
  const [roomCodeInput, setRoomCodeInput] = useState("");
  const [demoIndex, setDemoIndex] = useState(0);
  const [demoLikes, setDemoLikes] = useState(0);
  const [demoSwipeDir, setDemoSwipeDir] = useState<1 | -1>(1);
  const [demoMatchedMovie, setDemoMatchedMovie] = useState<DemoMovie | null>(null);
  const [activeStep, setActiveStep] = useState<number>(0);

  useEffect(() => {
    if (shouldReduceMotion) return;
    const timer = window.setInterval(() => {
      setWordIndex((prev) => (prev + 1) % ROTATING_WORDS.length);
    }, 2600);
    return () => window.clearInterval(timer);
  }, [shouldReduceMotion]);

  const handleDemoSwipe = (liked: boolean) => {
    const currentDemo = DEMO_MOVIES[demoIndex];
    if (!currentDemo || demoMatchedMovie) return;
    setDemoSwipeDir(liked ? 1 : -1);

    const nextLikes = liked ? demoLikes + 1 : demoLikes;
    if (liked) {
      setDemoLikes(nextLikes);
    }

    // Trigger celebratory match on 2nd swipe right (or on final card if liked)
    if (liked && (nextLikes >= 2 || demoIndex === DEMO_MOVIES.length - 1)) {
      setDemoMatchedMovie(currentDemo);
      if (!shouldReduceMotion) {
        try {
          void confetti({
            particleCount: 55,
            spread: 65,
            origin: { y: 0.6 },
          });
        } catch {
          // Ignore canvas-confetti errors in headless/test environments
        }
      }
      return;
    }

    if (demoIndex + 1 < DEMO_MOVIES.length) {
      setDemoIndex((prev) => prev + 1);
    } else {
      setDemoIndex(0);
      setDemoLikes(0);
    }
  };

  const resetDemo = () => {
    setDemoMatchedMovie(null);
    setDemoIndex(0);
    setDemoLikes(0);
  };

  const handleDemoDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.x > 65 || info.velocity.x > 350) {
      handleDemoSwipe(true);
    } else if (info.offset.x < -65 || info.velocity.x < -350) {
      handleDemoSwipe(false);
    }
  };

  const handleJoinWithCode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = roomCodeInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (cleaned.length >= 4) {
      navigate(`/join/${cleaned}`);
    }
  };

  const currentStep = PRODUCT_STEPS[activeStep];
  const currentVibe = VIBE_TEASERS.find((v) => v.id === selectedVibe) ?? VIBE_TEASERS[0];

  const selectStep = (nextIndex: number) => {
    const normalized =
      ((nextIndex % PRODUCT_STEPS.length) + PRODUCT_STEPS.length) % PRODUCT_STEPS.length;
    setActiveStep(normalized);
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

  return (
    <>
      <div
        data-landing="true"
        className="relative bg-background text-foreground font-sans antialiased min-h-screen min-h-[100dvh] flex flex-col justify-between overflow-x-clip transition-colors duration-200"
      >
        <AmbientPosterBackdrop className="opacity-45" />

        {/* Subtle Floating Cinema Chip Marquee */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-16 h-64 overflow-hidden opacity-45 dark:opacity-35 select-none z-0 -rotate-2"
        >
          <motion.div
            animate={shouldReduceMotion ? undefined : { x: ["0%", "-50%"] }}
            transition={{ duration: 36, repeat: Infinity, ease: "linear" }}
            className="flex gap-3 w-max mb-3"
          >
            {[...MARQUEE_CHIPS_ROW_1, ...MARQUEE_CHIPS_ROW_1].map((chip, idx) => (
              <span
                key={`r1-${idx}`}
                className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-surface/55 backdrop-blur-sm border border-border/50 text-foreground-secondary whitespace-nowrap"
              >
                {chip}
              </span>
            ))}
          </motion.div>
          <motion.div
            animate={shouldReduceMotion ? undefined : { x: ["-50%", "0%"] }}
            transition={{ duration: 42, repeat: Infinity, ease: "linear" }}
            className="flex gap-3 w-max"
          >
            {[...MARQUEE_CHIPS_ROW_2, ...MARQUEE_CHIPS_ROW_2].map((chip, idx) => (
              <span
                key={`r2-${idx}`}
                className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-surface/45 backdrop-blur-sm border border-border/40 text-foreground-secondary whitespace-nowrap"
              >
                {chip}
              </span>
            ))}
          </motion.div>
        </div>

        {/* Mobile-first Liquid Glass Top Bar */}
        <header className="sticky top-0 z-30 w-full border-b border-border/55 apple-glass-chrome shadow-[0_1px_0_0_color-mix(in_srgb,var(--foreground)_4%,transparent)] transition-colors">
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
              <motion.button
                type="button"
                whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
                onClick={() => scrollToSection("how-it-works")}
                className="min-h-11 sm:min-h-9 inline-flex items-center text-xs sm:text-[13px] font-medium text-foreground-secondary hover:text-foreground transition-colors px-2.5 sm:px-3 rounded-full hover:bg-surface-secondary/70 cursor-pointer whitespace-nowrap"
              >
                How it works
              </motion.button>

              <motion.button
                type="button"
                whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
                onClick={() => navigate("/login")}
                className="min-h-11 sm:min-h-9 inline-flex items-center text-xs sm:text-[13px] font-medium text-foreground-secondary hover:text-foreground transition-colors px-2.5 sm:px-3 rounded-full hover:bg-surface-secondary/70 cursor-pointer whitespace-nowrap"
              >
                Sign In
              </motion.button>

              <motion.button
                type="button"
                whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}
                onClick={toggleTheme}
                aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
                className="size-11 sm:size-9 rounded-full border border-border/80 bg-surface/90 flex items-center justify-center text-foreground-secondary hover:text-foreground hover:bg-surface-secondary transition-colors cursor-pointer shrink-0 shadow-2xs"
              >
                <IconTransition iconKey={theme} sizeClassName="size-[18px]">
                  <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
                    {theme === "dark" ? "light_mode" : "dark_mode"}
                  </span>
                </IconTransition>
              </motion.button>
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
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: DURATION.standard, ease: EASING.editorial }}
              className="lg:col-span-7 flex flex-col items-start text-left"
            >
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/25 text-xs font-semibold text-primary mb-4">
                <span aria-hidden="true" className="size-2 rounded-full bg-primary animate-pulse" />
                <span>No more 45-minute Netflix scrolling</span>
              </div>

              <h1 className="font-editorial text-[2.35rem] sm:text-5xl lg:text-[3.55rem] font-normal leading-[1.06] tracking-[-0.02em] text-foreground max-w-xl">
                Stop arguing.
                <span className="block mt-1">
                  Swipe &amp; watch{" "}
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={ROTATING_WORDS[wordIndex]}
                      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
                      transition={{ duration: DURATION.micro, ease: EASING.easeOutCubic }}
                      className="inline-block text-primary italic"
                    >
                      {ROTATING_WORDS[wordIndex]}
                    </motion.span>
                  </AnimatePresence>
                </span>
              </h1>

              <p className="mt-4 sm:mt-5 text-foreground-secondary text-[15px] sm:text-lg max-w-lg leading-relaxed">
                Pick a movie on your own in seconds, or start a room to swipe with a friend and see only what you both liked.
              </p>

              {/* Interactive Tonight's Vibe Teaser */}
              <div className="mt-5 w-full max-w-lg">
                <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Tonight's vibe preview">
                  {VIBE_TEASERS.map((vibe) => {
                    const active = selectedVibe === vibe.id;
                    return (
                      <motion.button
                        key={vibe.id}
                        type="button"
                        aria-pressed={active}
                        whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
                        onClick={() => setSelectedVibe(vibe.id)}
                        className={`relative min-h-11 sm:min-h-8 px-3 rounded-full text-xs font-medium border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                          active
                            ? "apple-glass-pill text-foreground font-semibold"
                            : "bg-surface/70 border-border/80 text-foreground-secondary hover:text-foreground hover:bg-surface-secondary"
                        }`}
                      >
                        <span aria-hidden="true" className={`material-symbols-outlined text-[15px] ${active ? "text-primary" : ""}`}>
                          {vibe.icon}
                        </span>
                        <span>{vibe.label}</span>
                      </motion.button>
                    );
                  })}
                </div>
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentVibe.id}
                    initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                    transition={{ duration: DURATION.micro, ease: EASING.easeOutCubic }}
                    className="mt-2"
                  >
                    <p className="text-xs text-foreground-secondary/90">{currentVibe.line}</p>
                  </motion.div>
                </AnimatePresence>
              </div>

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

              <div className="mt-6 sm:mt-7 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
                <motion.button
                  type="button"
                  whileHover={shouldReduceMotion ? undefined : { y: -1 }}
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
                  transition={{ duration: DURATION.micro, ease: EASING.easeOutCubic }}
                  onClick={handleStartTogether}
                  disabled={loading}
                  className="min-h-12 h-12 px-7 rounded-full bg-primary hover:bg-primary-hover text-primary-foreground font-semibold text-sm sm:text-base transition-colors inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-60 whitespace-nowrap group"
                >
                  {loading ? (
                    <span className="size-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <span>Watch with a friend</span>
                      <span aria-hidden="true" className="material-symbols-outlined text-[18px] transition-transform duration-150 group-hover:translate-x-0.5">
                        arrow_forward
                      </span>
                    </>
                  )}
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={shouldReduceMotion ? undefined : { y: -1 }}
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
                  transition={{ duration: DURATION.micro, ease: EASING.easeOutCubic }}
                  onClick={handleStartAlone}
                  disabled={loading}
                  className="min-h-12 h-12 px-7 rounded-full bg-surface/85 backdrop-blur-md hover:bg-surface-secondary border border-border text-foreground font-semibold text-sm sm:text-base transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap shadow-2xs"
                >
                  <span>Watch alone</span>
                </motion.button>
              </div>

              {/* Inline Room Code Pill */}
              <div className="mt-3.5 w-full max-w-sm">
                {!showJoinInput ? (
                  <button
                    type="button"
                    onClick={() => setShowJoinInput(true)}
                    className="min-h-11 sm:min-h-9 px-3.5 rounded-full border border-border/75 bg-surface/65 backdrop-blur-sm hover:bg-surface-secondary text-xs font-medium text-foreground-secondary hover:text-foreground transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[15px] text-primary">
                      confirmation_number
                    </span>
                    <span>Have a room code? Join</span>
                    <span aria-hidden="true" className="material-symbols-outlined text-[14px]">
                      arrow_forward
                    </span>
                  </button>
                ) : (
                  <form onSubmit={handleJoinWithCode} className="flex items-center gap-2">
                    <input
                      type="text"
                      aria-label="Room code"
                      value={roomCodeInput}
                      onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                      placeholder="Enter 6-char code"
                      maxLength={8}
                      className="h-11 flex-1 min-w-0 rounded-full border border-border bg-surface px-4 text-sm font-semibold tracking-wider uppercase text-foreground placeholder:text-foreground-secondary/65 placeholder:normal-case placeholder:tracking-normal focus-visible:outline-2 focus-visible:outline-focus"
                    />
                    <button
                      type="submit"
                      disabled={roomCodeInput.trim().length < 4}
                      className="h-11 px-5 rounded-full bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-semibold disabled:opacity-50 cursor-pointer shrink-0"
                    >
                      Join
                    </button>
                  </form>
                )}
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
                      <motion.button
                        key={step.number}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
                        onClick={() => selectStep(idx)}
                        className={`relative min-h-11 px-2 py-2 rounded-xl border text-center transition-colors cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                          isSelected
                            ? "border-primary/40 text-foreground"
                            : "border-border bg-surface text-foreground-secondary hover:text-foreground"
                        }`}
                      >
                        {isSelected && (
                          <motion.span
                            layoutId={shouldReduceMotion ? undefined : "entryMobileStepPill"}
                            transition={SPRING.snappy}
                            aria-hidden="true"
                            className="absolute inset-0 rounded-xl apple-glass-pill pointer-events-none z-0"
                          />
                        )}
                        <span
                          className={`relative z-10 text-[10px] font-semibold tabular-nums ${
                            isSelected ? "text-primary" : "text-foreground-secondary/70"
                          }`}
                        >
                          {step.number}
                        </span>
                        <span className="relative z-10 text-xs font-semibold leading-none">{step.shortLabel}</span>
                      </motion.button>
                    );
                  })}
                </div>

                {/* Desktop Interactive Step Cards */}
                <div className="hidden lg:flex flex-col gap-2">
                  {PRODUCT_STEPS.map((step, idx) => {
                    const isSelected = activeStep === idx;
                    return (
                      <motion.button
                        key={step.number}
                        type="button"
                        onClick={() => selectStep(idx)}
                        aria-pressed={isSelected}
                        whileHover={shouldReduceMotion ? undefined : { x: 3 }}
                        whileTap={shouldReduceMotion ? undefined : { scale: 0.99 }}
                        transition={{ duration: DURATION.micro, ease: EASING.easeOutCubic }}
                        className={`relative w-full text-left p-4 rounded-2xl border transition-colors cursor-pointer flex items-start gap-4 group ${
                          isSelected
                            ? "border-primary/35 text-foreground shadow-xs"
                            : "border-transparent hover:border-border/70 hover:bg-surface/60 text-foreground-secondary hover:text-foreground"
                        }`}
                      >
                        {isSelected && (
                          <motion.span
                            layoutId={shouldReduceMotion ? undefined : "entryDesktopStepPill"}
                            transition={SPRING.snappy}
                            aria-hidden="true"
                            className="absolute inset-0 rounded-2xl apple-glass-pill pointer-events-none z-0"
                          />
                        )}
                        <span
                          className={`relative z-10 text-xs font-semibold tabular-nums pt-0.5 transition-colors ${
                            isSelected ? "text-primary" : "text-foreground-secondary/70 group-hover:text-foreground"
                          }`}
                        >
                          {step.number}
                        </span>
                        <div className="relative z-10 min-w-0 flex-1">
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
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            </motion.div>

            {/* Interactive 3-Card Mini Swipe-Demo Inside Apple Phone Frame */}
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: DURATION.gentle, delay: 0.08, ease: EASING.editorial }}
              className="lg:col-span-5 flex flex-col items-center lg:sticky lg:top-24"
            >
              <div className="relative w-full max-w-[292px] sm:max-w-[316px]">
                {/* Ambient emerald aura behind device */}
                <div
                  aria-hidden="true"
                  className="absolute -inset-6 rounded-[3rem] bg-primary/14 blur-2xl pointer-events-none -z-10"
                />

                <div className="rounded-[2.4rem] border border-border/90 bg-surface/95 p-2 sm:p-2.5 shadow-xl ring-1 ring-white/10">
                  <div className="relative aspect-[390/760] w-full rounded-[1.85rem] overflow-hidden border border-border/75 bg-[#0B0E0C] flex flex-col justify-between p-3.5 pt-8 pb-5 text-white">
                    {/* Subtle Dynamic Island bezel pill */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-30 h-4 w-20 rounded-full bg-black border border-white/10 shadow-xs"
                    />

                    {/* Demo Header Bar */}
                    <div className="relative z-20 flex items-center justify-between px-1">
                      <span className="text-[11px] font-semibold uppercase tracking-widest text-emerald-300/90">
                        Try Swiping
                      </span>
                      <span className="text-[11px] tabular-nums text-white/70">
                        {demoMatchedMovie ? "Matched!" : `${demoIndex + 1} / ${DEMO_MOVIES.length}`}
                      </span>
                    </div>

                    {/* Card Stack or Match Celebration */}
                    <div className="relative flex-1 my-3">
                      <AnimatePresence mode="wait">
                        {demoMatchedMovie ? (
                          <motion.div
                            key="demo-match"
                            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0 }}
                            transition={SPRING.celebration}
                            className="absolute inset-0 rounded-2xl border border-emerald-400/40 bg-gradient-to-b from-emerald-950/95 via-[#0B100C] to-black p-4 flex flex-col items-center justify-center text-center shadow-lg"
                          >
                            <div className="size-12 rounded-full bg-primary/20 border border-primary/40 flex items-center justify-center mb-3 text-emerald-300">
                              <span className="material-symbols-outlined text-[24px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                                favorite
                              </span>
                            </div>
                            <span className="px-2.5 py-0.5 rounded-full bg-primary/20 border border-primary/35 text-[10px] font-bold uppercase tracking-widest text-emerald-300 mb-2">
                              It&apos;s a Match!
                            </span>
                            <h3 className="font-editorial text-xl font-semibold text-white leading-tight">
                              {demoMatchedMovie.title}
                            </h3>
                            <p className="mt-1 text-xs text-white/70">
                              {demoMatchedMovie.year} · {demoMatchedMovie.genre}
                            </p>
                            <button
                              type="button"
                              onClick={handleStartTogether}
                              disabled={loading}
                              className="mt-4 w-full min-h-11 px-3 rounded-full bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1 shadow-sm"
                            >
                              <span>Ready to do this for real? Watch with a friend</span>
                              <span aria-hidden="true" className="material-symbols-outlined text-[15px]">
                                arrow_forward
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={resetDemo}
                              className="mt-2 min-h-9 px-3 text-[11px] font-medium text-white/65 hover:text-white transition-colors cursor-pointer"
                            >
                              Replay demo
                            </button>
                          </motion.div>
                        ) : (
                          <motion.div
                            key={DEMO_MOVIES[demoIndex].id}
                            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={
                              shouldReduceMotion
                                ? { opacity: 0 }
                                : { opacity: 0, x: demoSwipeDir * 180, rotate: demoSwipeDir * 10, transition: { duration: 0.2 } }
                            }
                            transition={SPRING.tactile}
                            drag={shouldReduceMotion ? false : "x"}
                            dragConstraints={{ left: 0, right: 0 }}
                            dragElastic={0.45}
                            onDragEnd={handleDemoDragEnd}
                            aria-label={`Demo movie card: ${DEMO_MOVIES[demoIndex].title}`}
                            className="absolute inset-0 rounded-2xl overflow-hidden border border-white/15 shadow-lg cursor-grab active:cursor-grabbing select-none touch-pan-y flex flex-col justify-end"
                          >
                            <img
                              src={DEMO_MOVIES[demoIndex].bgImage}
                              alt={DEMO_MOVIES[demoIndex].title}
                              draggable={false}
                              onError={(e) => {
                                const img = e.currentTarget;
                                const fb = DEMO_MOVIES[demoIndex].fallbackImage;
                                if (!img.src.endsWith(fb)) img.src = fb;
                              }}
                              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                            />
                            <div
                              aria-hidden="true"
                              className={`absolute inset-0 bg-gradient-to-t ${DEMO_MOVIES[demoIndex].accent}`}
                            />
                            <div className="relative z-10 p-4 text-left">
                              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300 mb-1">
                                <span className="material-symbols-outlined text-[14px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                                  star
                                </span>
                                <span>{DEMO_MOVIES[demoIndex].rating}</span>
                                <span className="text-white/50">·</span>
                                <span className="text-white/80">{DEMO_MOVIES[demoIndex].year}</span>
                                <span className="text-white/50">·</span>
                                <span className="text-white/80">{DEMO_MOVIES[demoIndex].runtime}</span>
                              </div>
                              <h3 className="font-editorial text-xl font-semibold text-white leading-tight">
                                {DEMO_MOVIES[demoIndex].title}
                              </h3>
                              <p className="text-[11px] font-medium text-emerald-200/80 mt-0.5">
                                {DEMO_MOVIES[demoIndex].genre}
                              </p>
                              <p className="text-xs text-white/75 mt-2 line-clamp-2 leading-relaxed">
                                {DEMO_MOVIES[demoIndex].tagline}
                              </p>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Tactile Pass / Like Controls */}
                    {!demoMatchedMovie && (
                      <div className="relative z-20 flex items-center justify-center gap-4">
                        <motion.button
                          type="button"
                          whileTap={shouldReduceMotion ? undefined : { scale: 0.9 }}
                          onClick={() => handleDemoSwipe(false)}
                          aria-label="Pass demo movie"
                          className="size-12 rounded-full border border-white/20 bg-white/10 hover:bg-rose-500/25 hover:border-rose-400/50 text-white flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <span aria-hidden="true" className="material-symbols-outlined text-[22px]">
                            close
                          </span>
                        </motion.button>
                        <motion.button
                          type="button"
                          whileTap={shouldReduceMotion ? undefined : { scale: 0.9 }}
                          onClick={() => handleDemoSwipe(true)}
                          aria-label="Like demo movie"
                          className="size-12 rounded-full border border-emerald-400/40 bg-primary hover:bg-primary-hover text-primary-foreground flex items-center justify-center transition-colors cursor-pointer shadow-md"
                        >
                          <span aria-hidden="true" className="material-symbols-outlined text-[22px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                            favorite
                          </span>
                        </motion.button>
                      </div>
                    )}

                    {/* Home indicator bar */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 z-30 h-1 w-24 rounded-full bg-white/25"
                    />
                  </div>
                </div>

                <p className="mt-3 text-center text-xs text-foreground-secondary">
                  Drag a card or tap ♥ twice to see a live match
                </p>
              </div>
            </motion.div>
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
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                          transition={{ duration: DURATION.micro, ease: EASING.easeOutCubic }}
                          className="overflow-hidden"
                        >
                          <div className="pb-5 pr-4 sm:pr-8 text-sm text-foreground-secondary leading-relaxed">
                            {faq.a}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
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
