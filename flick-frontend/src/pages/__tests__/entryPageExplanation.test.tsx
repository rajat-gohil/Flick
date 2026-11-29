import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ThemeProvider } from "../../context/ThemeContext";
import EntryPage from "../EntryPage";

vi.mock("../../lib/analytics", () => ({
  trackEvent: vi.fn(),
}));

vi.mock("../../lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../lib/api")>();
  return {
    ...actual,
    provisionGuest: vi.fn(),
  };
});

vi.mock("canvas-confetti", () => ({
  default: vi.fn(),
}));

describe("Landing / Entry Page: Playful Hero, Interactive Swipe Demo & Walkthrough", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it("1. Renders punchy hero copy, vibe teaser, two clear CTAs, and inline room-code join pill", () => {
    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/"]}>
          <Routes>
            <Route path="/" element={<EntryPage />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>
    );

    expect(
      screen.getByRole("heading", { name: /Stop arguing\./i })
    ).not.toBeNull();
    expect(
      screen.getByText(/No more 45-minute Netflix scrolling/i)
    ).not.toBeNull();
    expect(
      screen.getByText(/Pick a movie on your own in seconds, or start a room/i)
    ).not.toBeNull();

    expect(screen.getAllByRole("button", { name: /watch with a friend/i }).length).toBe(1);
    expect(screen.getAllByRole("button", { name: /watch alone/i }).length).toBe(1);
    expect(screen.getAllByRole("button", { name: "Sign In" }).length).toBe(1);

    fireEvent.click(screen.getByRole("button", { name: /Have a room code\? Join/i }));
    expect(screen.getByLabelText("Room code")).not.toBeNull();
  });

  it("2. Runs the interactive 3-card mini swipe demo and triggers It's a Match on 2nd like", async () => {
    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/"]}>
          <Routes>
            <Route path="/" element={<EntryPage />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>
    );

    expect(screen.getByText("Interstellar")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Like demo movie/i }));

    expect(await screen.findByText("3 Idiots")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Like demo movie/i }));

    expect(await screen.findByText(/It's a Match!/i)).not.toBeNull();
    expect(
      screen.getByRole("button", { name: /Ready to do this for real\? Watch with a friend/i })
    ).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Replay demo/i }));
    expect(await screen.findByText("Interstellar")).not.toBeNull();
  });

  it("3. Switches How it works steps, answers FAQ accordion, and routes Sign In to /login", () => {
    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/"]}>
          <Routes>
            <Route path="/" element={<EntryPage />} />
            <Route path="/login" element={<div>Login Page Target</div>} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>
    );

    expect(screen.getByRole("heading", { name: "How it works" })).not.toBeNull();
    expect(screen.getByText(/Create a room or tap Quick Start/i)).not.toBeNull();
    expect(screen.getByText(/Swipe privately on your own phones/i)).not.toBeNull();
    expect(screen.getByText(/Reveal only your mutual matches/i)).not.toBeNull();
    expect(screen.getByText(/Browse & seed from your Watchlist/i)).not.toBeNull();

    const faqButton = screen.getByRole("button", { name: /Does Flick stream or play movies/i });
    fireEvent.click(faqButton);
    expect(screen.getByText(/No\. Flick helps you decide what to watch/i)).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Sign In" }));
    expect(screen.getByText("Login Page Target")).not.toBeNull();
  });
});
