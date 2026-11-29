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

describe("Landing / Entry Page: Mobile-First Single Product Preview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it("1. Renders focused editorial hero with two clear choices, concise explanation, and quiet Sign In link without competing links", () => {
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
      screen.getByRole("heading", { name: /Find the movie you both want to watch/i })
    ).not.toBeNull();
    expect(
      screen.getByText(/Pick a movie on your own in seconds, or start a room/i)
    ).not.toBeNull();

    expect(screen.getAllByRole("button", { name: /watch with a friend/i }).length).toBe(1);
    expect(screen.getAllByRole("button", { name: /watch alone/i }).length).toBe(1);
    expect(screen.getAllByRole("button", { name: "Sign In" }).length).toBe(1);

    // Competing links and legacy synthetic deck must not clutter the landing page
    expect(screen.queryByRole("button", { name: /restore key/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /sign up/i })).toBeNull();
    expect(screen.queryByText(/No account needed to start/i)).toBeNull();
    expect(screen.queryByLabelText(/Sample movie card preview/i)).toBeNull();
    expect(screen.queryByText(/flick\.app\//i)).toBeNull();
  });

  it("2. Displays a single mobile-screen product preview that switches cleanly across all 4 steps without URL bars", () => {
    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/"]}>
          <Routes>
            <Route path="/" element={<EntryPage />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>
    );

    expect(screen.getByRole("heading", { name: "How it works" })).not.toBeNull();
    expect(screen.getAllByRole("img").length).toBe(1);

    expect(screen.getByText("Room Setup")).not.toBeNull();
    expect(screen.getByAltText(/Flick mobile room setup screen/i).getAttribute("src")).toMatch(
      /\/landing\/room-setup-(light|dark)\.webp/
    );

    fireEvent.click(screen.getByRole("tab", { name: /Swipe/i }));
    expect(screen.getByText("Live Swipe Room")).not.toBeNull();
    expect(screen.getByAltText(/Flick mobile swipe room screen/i).getAttribute("src")).toMatch(
      /\/landing\/swipe-deck-(light|dark)\.webp/
    );

    fireEvent.click(screen.getByRole("tab", { name: /Match/i }));
    expect(screen.getByText("Match Reveal")).not.toBeNull();
    expect(screen.getByAltText(/Flick mobile match reveal screen/i).getAttribute("src")).toMatch(
      /\/landing\/match-reveal-(light|dark)\.webp/
    );

    fireEvent.click(screen.getByRole("tab", { name: /Browse/i }));
    expect(screen.getByText("Browse Catalogue")).not.toBeNull();
    expect(screen.getByAltText(/Flick mobile browse screen/i).getAttribute("src")).toMatch(
      /\/landing\/discover-(light|dark)\.webp/
    );

    // Desktop ruled list also switches the same single mobile preview
    const desktopStep2 = screen.getByRole("button", { name: /Swipe privately on your own phones/i });
    fireEvent.click(desktopStep2);
    expect(desktopStep2.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("Live Swipe Room")).not.toBeNull();

    // Previous / Next preview screen buttons advance and rewind cleanly
    fireEvent.click(screen.getByRole("button", { name: /Next preview screen/i }));
    expect(screen.getByText("Match Reveal")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Previous preview screen/i }));
    expect(screen.getByText("Live Swipe Room")).not.toBeNull();
  });

  it("3. Answers common questions in FAQ accordion and routes Sign In cleanly to /login", () => {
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

    const faqButton = screen.getByRole("button", { name: /Does Flick stream or play movies/i });
    fireEvent.click(faqButton);
    expect(screen.getByText(/No\. Flick helps you decide what to watch/i)).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Sign In" }));
    expect(screen.getByText("Login Page Target")).not.toBeNull();
  });
});
