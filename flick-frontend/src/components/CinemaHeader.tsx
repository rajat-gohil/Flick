import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useTheme } from "../context/ThemeContext";
import { usePrefersReducedMotion } from "../lib/motion";
import { IconTransition } from "./motion/IconTransition";
import type { NavTab } from "./BottomNav";

function inferNavTab(pathname: string): NavTab | undefined {
  if (pathname === "/home" || pathname.startsWith("/solo-quick-pick")) return "home";
  if (
    pathname === "/sessions" ||
    pathname.startsWith("/session") ||
    pathname.startsWith("/history")
  ) {
    return "sessions";
  }
  if (pathname.startsWith("/discover")) return "discover";
  if (pathname.startsWith("/watchlist")) return "watchlist";
  if (
    pathname.startsWith("/profile") ||
    pathname.startsWith("/account-settings") ||
    pathname.startsWith("/notifications-settings") ||
    pathname.startsWith("/convert") ||
    pathname.startsWith("/terms") ||
    pathname.startsWith("/privacy")
  ) {
    return "profile";
  }
  return undefined;
}

interface CinemaHeaderProps {
  current?: NavTab;
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  rightAction?: React.ReactNode;
}

export default function CinemaHeader({
  current,
  title,
  subtitle,
  onBack,
  rightAction,
}: CinemaHeaderProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { theme, toggleTheme, logoIcon } = useTheme();
  const shouldReduceMotion = usePrefersReducedMotion();
  const activeTab = current ?? inferNavTab(location.pathname);

  const navLinks: { id: NavTab; label: string; path: string }[] = [
    { id: "home",      label: "Home",      path: "/home"      },
    { id: "sessions",  label: "Rooms",     path: "/sessions"  },
    { id: "discover",  label: "Browse",    path: "/discover"  },
    { id: "watchlist", label: "Watchlist", path: "/watchlist" },
  ];

  return (
    <header className="sticky top-0 z-30 w-full border-b border-border/55 apple-glass-chrome shadow-[0_1px_0_0_color-mix(in_srgb,var(--foreground)_4%,transparent)] transition-colors">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        
        {/* ── Left: Brand or Mobile Back ── */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 md:flex-1 justify-start">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="flex size-11 sm:size-9 shrink-0 items-center justify-center rounded-full border border-border/80 bg-surface/90 text-foreground-secondary hover:text-foreground hover:bg-surface-secondary active:scale-95 transition-all shadow-2xs cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate("/home")}
            aria-label="Flick Home"
            className={`flex items-center gap-2.5 cursor-pointer select-none group shrink-0 text-left ${onBack ? "hidden md:flex" : "flex"}`}
          >
            <img src={logoIcon} alt="" aria-hidden="true" className="h-7 w-auto transition-transform group-hover:scale-105" />
            <span className="font-editorial text-xl font-bold tracking-tight text-foreground">
              Flick
            </span>
          </button>

          {/* Mobile Title (when onBack is present or custom title provided) */}
          {title && (
            <div className="flex flex-col min-w-0 md:hidden flex-1">
              <h1 className="font-editorial text-base sm:text-lg font-bold text-foreground leading-tight truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs text-foreground-secondary leading-none truncate mt-0.5 max-w-full">
                  {subtitle}
                </p>
              )}
            </div>
          )}
        </div>

        {/* ── Center: Desktop Segmented Nav Track ── */}
        <nav
          aria-label="Desktop Navigation"
          data-tour="nav-desktop"
          className="hidden md:flex isolate items-center justify-center gap-0.5 rounded-full bg-surface-secondary/75 backdrop-blur-md border border-border/60 p-1 shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] shrink-0"
        >
          {navLinks.map((link) => {
            const isActive = activeTab === link.id;
            return (
              <motion.button
                key={link.id}
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => !isActive && navigate(link.path)}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
                className={`relative px-4 py-1.5 rounded-full text-sm font-medium transition-colors cursor-pointer select-none ${
                  isActive
                    ? "text-foreground font-semibold"
                    : "text-foreground-secondary hover:text-foreground"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId={shouldReduceMotion ? undefined : "desktopHeaderActivePill"}
                    initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: "spring", stiffness: 460, damping: 34, mass: 0.75 }}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full apple-glass-pill pointer-events-none z-0"
                  />
                )}
                <span className="relative z-10">{link.label}</span>
              </motion.button>
            );
          })}
        </nav>

        {/* ── Right: Custom Actions & Profile / Theme ── */}
        <div className="flex items-center gap-2 shrink-0 md:flex-1 justify-end">
          {rightAction}

          {/* Theme switcher */}
          <button
            type="button"
            onClick={toggleTheme}
            className="flex size-11 sm:size-9 items-center justify-center rounded-full border border-border/80 bg-surface/90 text-foreground-secondary hover:text-foreground hover:bg-surface-secondary active:scale-95 transition-all shadow-2xs cursor-pointer"
            title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            aria-label="Toggle theme"
          >
            <IconTransition iconKey={theme} sizeClassName="size-[18px]">
              <span className="material-symbols-outlined text-[18px]">
                {theme === "dark" ? "light_mode" : "dark_mode"}
              </span>
            </IconTransition>
          </button>

          {/* Profile Shortcut */}
          <button
            type="button"
            onClick={() => navigate("/profile")}
            aria-current={activeTab === "profile" ? "page" : undefined}
            className={`flex size-11 sm:size-9 items-center justify-center rounded-full border transition-all active:scale-95 shadow-2xs cursor-pointer ${
              activeTab === "profile"
                ? "apple-glass-pill text-primary border-primary/40"
                : "border-border/80 bg-surface/90 text-foreground-secondary hover:text-foreground hover:bg-surface-secondary"
            }`}
            aria-label="Profile"
          >
            <span className="material-symbols-outlined text-[18px]">person</span>
          </button>
        </div>
      </div>
    </header>
  );
}
