import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import SessionHistoryPage from "../SessionHistoryPage";
import SessionsListPage from "../SessionsListPage";
import * as apiModule from "../../lib/api";

vi.mock("../../lib/api", async () => {
  const actual = await vi.importActual("../../lib/api");
  return {
    ...actual,
    apiRequest: vi.fn(),
  };
});

vi.mock("../../lib/analytics", () => ({
  trackEvent: vi.fn(),
  identifyUser: vi.fn(),
  resetAnalyticsIdentity: vi.fn(),
}));

const historyFixture = [
  {
    session_id: 88,
    session_code: "MNL888",
    partner_username: "Maya",
    genres: ["Thriller", "Drama"],
    match_count: 2,
    swipe_count: 14,
    top_match: {
      match_id: 501,
      movie_id: 11,
      movie_title: "Zodiac",
      poster_url: "https://example.com/zodiac.jpg",
      my_reaction: null,
      partner_reaction: "loved",
    },
    matched_movies: [
      {
        match_id: 501,
        movie_id: 11,
        movie_title: "Zodiac",
        poster_url: "https://example.com/zodiac.jpg",
        rating: 7.7,
        release_year: 2007,
        my_reaction: null,
        partner_reaction: "loved",
      },
      {
        match_id: 502,
        movie_id: 12,
        movie_title: "Se7en",
        poster_url: "https://example.com/se7en.jpg",
        rating: 8.6,
        release_year: 1995,
        my_reaction: "good",
        partner_reaction: null,
      },
    ],
    ended_at: "2026-11-27T21:00:00Z",
    created_at: "2026-11-27T20:00:00Z",
  },
];

describe("Wave 3: Post-Watch Reactions & Movie Night Log", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.setItem("auth_token", "test-token");
  });

  it("renders all matched movies in a room with partner reactions and allows setting, clearing, and rolling back on failure", async () => {
    let callNum = 0;
    vi.mocked(apiModule.apiRequest).mockImplementation((endpoint: string, init?: RequestInit) => {
      if (endpoint === "/api/sessions/history/") {
        return Promise.resolve({ success: true, history: historyFixture });
      }
      if (endpoint === "/api/matches/501/reaction/" && init?.method === "POST") {
        callNum += 1;
        const body = JSON.parse((init.body as string) || "{}");
        if (callNum === 3) {
          return Promise.reject(new Error("Network error"));
        }
        return Promise.resolve({
          success: true,
          match_id: 501,
          my_reaction: body.reaction,
          partner_reaction: "loved",
        });
      }
      return Promise.resolve({});
    });

    render(
      <MemoryRouter initialEntries={["/sessions/history"]}>
        <Routes>
          <Route path="/sessions/history" element={<SessionHistoryPage />} />
        </Routes>
      </MemoryRouter>
    );

    const zodiacGroup = await screen.findByRole("group", { name: /Your reaction for Zodiac/i });
    expect(screen.getAllByText("Zodiac").length).toBeGreaterThan(0);
    expect(screen.getByText("Se7en")).toBeInTheDocument();
    expect(screen.getByText(/Maya: Loved it/i)).toBeInTheDocument();

    const lovedBtn = zodiacGroup.querySelectorAll("button")[0];
    expect(lovedBtn.getAttribute("aria-pressed")).toBe("false");

    // 1. Set "Loved it"
    fireEvent.click(lovedBtn);
    await waitFor(() => {
      expect(lovedBtn.getAttribute("aria-pressed")).toBe("true");
    });

    // 2. Click "Loved it" again to clear
    fireEvent.click(lovedBtn);
    await waitFor(() => {
      expect(lovedBtn.getAttribute("aria-pressed")).toBe("false");
    });

    // 3. Click "Good", which rejects and rolls back cleanly
    const goodBtn = zodiacGroup.querySelectorAll("button")[1];
    fireEvent.click(goodBtn);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/Couldn't save your reaction/i);
    });
    expect(goodBtn.getAttribute("aria-pressed")).toBe("false");
  });

  it("enriches Past Rooms on SessionsListPage with inline reaction buttons that don't hijack navigation", async () => {
    const navigated: string[] = [];
    vi.mocked(apiModule.apiRequest).mockImplementation((endpoint: string, init?: RequestInit) => {
      if (endpoint === "/api/sessions/recent/") {
        return Promise.resolve({
          success: true,
          sessions: [
            {
              id: 88,
              code: "MNL888",
              name: "Thriller Night",
              date: "Nov 27, 2026",
              matches: 2,
              ended: true,
              status: "completed",
              is_host: true,
              user_role: "host",
              participants: [
                { username: "You", initials: "YO" },
                { username: "Maya", initials: "MA" },
              ],
            },
          ],
        });
      }
      if (endpoint === "/api/sessions/history/") {
        return Promise.resolve({ success: true, history: historyFixture });
      }
      if (endpoint === "/api/matches/501/reaction/" && init?.method === "POST") {
        navigated.push("reaction");
        return Promise.resolve({
          success: true,
          match_id: 501,
          my_reaction: "loved",
          partner_reaction: "loved",
        });
      }
      return Promise.resolve({});
    });

    render(
      <MemoryRouter initialEntries={["/sessions?tab=history"]}>
        <Routes>
          <Route path="/sessions" element={<SessionsListPage />} />
          <Route path="/session/:id" element={<div>Room Detail Navigated</div>} />
        </Routes>
      </MemoryRouter>
    );

    const zodiacGroup = await screen.findByRole("group", { name: /Your reaction for Zodiac/i });
    expect(screen.getAllByText("Zodiac").length).toBeGreaterThan(0);
    const lovedBtn = zodiacGroup.querySelectorAll("button")[0];
    fireEvent.click(lovedBtn);

    await waitFor(() => {
      expect(navigated).toEqual(["reaction"]);
    });
    expect(screen.queryByText("Room Detail Navigated")).toBeNull();
  });
});
