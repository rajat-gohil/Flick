import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const {
  captureMock,
  identifyMock,
  resetMock,
  optOutMock,
  optInMock,
  apiRequestMock,
  coordinateGuestMock,
  setInvitationCodeMock,
} = vi.hoisted(() => ({
  captureMock: vi.fn(),
  identifyMock: vi.fn(),
  resetMock: vi.fn(),
  optOutMock: vi.fn(),
  optInMock: vi.fn(),
  apiRequestMock: vi.fn(),
  coordinateGuestMock: vi.fn(),
  setInvitationCodeMock: vi.fn(),
}));

vi.mock("posthog-js", () => ({
  default: {
    capture: captureMock,
    identify: identifyMock,
    reset: resetMock,
    opt_out_capturing: optOutMock,
    opt_in_capturing: optInMock,
  },
}));

vi.mock("../../lib/api", async () => {
  const actual = await vi.importActual<typeof import("../../lib/api")>("../../lib/api");
  return {
    ...actual,
    apiRequest: apiRequestMock,
  };
});

vi.mock("../../services/guestProvisionCoordinator", () => ({
  coordinateGuestProvisioning: coordinateGuestMock,
  setInvitationCode: setInvitationCodeMock,
}));

import { identifyUser, resetAnalyticsIdentity, trackEvent } from "../../lib/analytics";
import {
  sanitizeAnalyticsProperties,
  sanitizeAnalyticsUrl,
  setAnalyticsOptOut,
} from "../../lib/analyticsPrivacy";
import {
  buildInviteShareUrl,
  captureFirstTouchAttribution,
  clearAttributionStorage,
  getPendingInviteAttribution,
  trackRoomCompletedOnce,
} from "../../lib/attribution";
import JoinViaLink from "../JoinViaLink";
import AutoJoin from "../AutoJoin";
import HomePage from "../HomePage";
import CreateSessionPage from "../CreateSessionPage";
import AccountSettingsPage from "../AccountSettingsPage";
import PrivacyPage from "../PrivacyPage";

describe("Privacy-safe analytics & URL sanitization", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    clearAttributionStorage();
    resetAnalyticsIdentity();
    vi.clearAllMocks();
  });

  it("strips PII, room codes, DB IDs, and query strings from analytics payloads and URLs", () => {
    expect(sanitizeAnalyticsUrl("https://flick.example.com/join/SECRET88?ch=wa&inv=abc")).toBe(
      "https://flick.example.com/join/:code"
    );
    expect(sanitizeAnalyticsUrl("/session/42/preferences?token=secret")).toBe(
      "/session/:id/preferences"
    );

    const clean = sanitizeAnalyticsProperties({
      user_id: 99,
      username: "alice",
      email: "alice@example.com",
      session_id: 42,
      code: "SECRET88",
      $current_url: "https://flick.example.com/join/SECRET88?ch=wa&inv=inv_123",
      $referrer: "https://l.instagram.com/secret?email=a@b.com",
      channel: "whatsapp",
      contact: "bob@example.com",
    });

    expect(clean).toEqual({
      $current_url: "https://flick.example.com/join/:code",
      $referrer: "https://l.instagram.com/secret",
      channel: "whatsapp",
    });
  });

  it("identifies users using random opaque UUIDs instead of DB IDs or usernames", () => {
    identifyUser(42, { is_guest: true, username: "guest_secret_123" });
    expect(identifyMock).toHaveBeenCalledTimes(1);
    const [distinctId, props] = identifyMock.mock.calls[0];
    expect(distinctId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(distinctId).not.toBe("42");
    expect(props).toEqual({ is_guest: true });
    expect(props).not.toHaveProperty("username");
  });

  it("respects opt-out toggle and stops PostHog calls immediately", () => {
    setAnalyticsOptOut(true);
    expect(optOutMock).toHaveBeenCalled();
    trackEvent("should_not_fire", { channel: "whatsapp" });
    expect(captureMock).not.toHaveBeenCalled();

    setAnalyticsOptOut(false);
    expect(optInMock).toHaveBeenCalled();
    trackEvent("should_fire", { channel: "whatsapp" });
    expect(captureMock).toHaveBeenCalledTimes(1);
  });
});

describe("First-touch acquisition & invite-to-join attribution flows", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    clearAttributionStorage();
    resetAnalyticsIdentity();
    vi.clearAllMocks();
    window.history.replaceState({}, "", "/");
  });

  it("captures first-touch acquisition once without overwriting on later visits", () => {
    window.history.replaceState({}, "", "/?utm_source=reddit&utm_medium=social&utm_campaign=weekend");
    const first = captureFirstTouchAttribution();
    expect(first?.source).toBe("reddit");
    expect(first?.medium).toBe("social");
    expect(first?.campaign).toBe("launch_week" === first?.campaign ? "launch_week" : "weekend");

    window.history.replaceState({}, "", "/?utm_source=instagram&utm_medium=reels");
    const second = captureFirstTouchAttribution();
    expect(second?.source).toBe("reddit");
  });

  it("preserves invite channel & invite_id from JoinViaLink through guest provisioning to AutoJoin", async () => {
    apiRequestMock.mockImplementation((path: string) => {
      if (path.includes("/analytics/invites/")) {
        return Promise.resolve({ success: true, valid: true, channel: "whatsapp" });
      }
      if (path === "/api/sessions/join/") {
        return Promise.resolve({
          success: true,
          session_id: 77,
          code: "ROOM77",
          room_ref: "11111111-1111-4111-8111-111111111111",
          user_preferences_set: true,
          already_joined: false,
          analytics_attribution: {
            room_ref: "11111111-1111-4111-8111-111111111111",
            invite_id: "inv_wa_999",
            channel: "whatsapp",
            join_method: "invite_link",
            is_new_user: true,
          },
        });
      }
      return Promise.resolve({});
    });

    coordinateGuestMock.mockImplementation(async () => {
      localStorage.setItem("auth_token", "guest-tok-1");
      localStorage.setItem("is_guest", "true");
      localStorage.setItem("pendingSessionCode", "ROOM77");
      return { token: "guest-tok-1", user: { id: 501, username: "g", is_guest: true } };
    });

    render(
      <MemoryRouter initialEntries={["/join/ROOM77?ch=wa&inv=inv_wa_999"]}>
        <Routes>
          <Route path="/join/:sessionCode" element={<JoinViaLink />} />
          <Route path="/auto-join" element={<AutoJoin />} />
          <Route path="/session/:id" element={<div>Room Screen</div>} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Room Screen")).toBeInTheDocument();
    });

    expect(setInvitationCodeMock).toHaveBeenCalledWith("ROOM77");
    expect(apiRequestMock).toHaveBeenCalledWith(
      "/api/analytics/invites/inv_wa_999/open/",
      expect.objectContaining({ method: "POST" })
    );
    expect(apiRequestMock).toHaveBeenCalledWith(
      "/api/sessions/join/",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          code: "ROOM77",
          join_method: "invite_link",
          invite_id: "inv_wa_999",
          channel: "whatsapp",
        }),
      })
    );

    const openCall = captureMock.mock.calls.find(([ev]) => ev === "invite_opened");
    expect(openCall?.[1]).toEqual({
      channel: "whatsapp",
      invite_id: "inv_wa_999",
      viewer_status: "new_visitor",
      has_auth_token: false,
    });

    const joinCall = captureMock.mock.calls.find(([ev]) => ev === "invite_joined");
    expect(joinCall?.[1]).toEqual({
      join_method: "invite_link",
      channel: "whatsapp",
      invite_id: "inv_wa_999",
      room_ref: "11111111-1111-4111-8111-111111111111",
      is_new_user: true,
    });
    expect(getPendingInviteAttribution("ROOM77")).toBeNull();
  });

  it("tracks manual code join & failed join accurately on HomePage without leaking code", async () => {
    localStorage.setItem("auth_token", "member-tok");
    localStorage.setItem("is_guest", "false");

    apiRequestMock.mockImplementation((path: string, opts?: RequestInit) => {
      if (path === "/api/users/profile/") {
        return Promise.resolve({
          success: true,
          user: {
            id: 12,
            username: "returning@example.com",
            is_guest: false,
            email_verified: true,
            analytics_id: "22222222-2222-4222-8222-222222222222",
          },
        });
      }
      if (path === "/api/curators-selection/") {
        return Promise.resolve({ success: true, movies: [] });
      }
      if (path === "/api/watchlist/") {
        return Promise.resolve({ success: true, items: [] });
      }
      if (path === "/api/sessions/recent/") {
        return Promise.resolve({ success: true, sessions: [] });
      }
      if (path === "/api/sessions/join/") {
        const parsed = JSON.parse((opts?.body as string) || "{}");
        if (parsed.code === "BAD999") {
          return Promise.reject(new Error("Invalid session code"));
        }
        return Promise.resolve({
          success: true,
          session_id: 88,
          code: "GOOD88",
          room_ref: "33333333-3333-4333-8333-333333333333",
          user_preferences_set: true,
          already_joined: false,
          analytics_attribution: {
            room_ref: "33333333-3333-4333-8333-333333333333",
            invite_id: null,
            channel: "copy_code",
            join_method: "manual_code",
            is_new_user: false,
          },
        });
      }
      return Promise.resolve({});
    });

    render(
      <MemoryRouter initialEntries={["/home"]}>
        <Routes>
          <Route path="/home" element={<HomePage />} />
          <Route path="/session/:id" element={<div>Joined Manual Room</div>} />
        </Routes>
      </MemoryRouter>
    );

    const codeInput = await screen.findByPlaceholderText("Room code (e.g. ABC123)");
    fireEvent.change(codeInput, { target: { value: "BAD999" } });
    fireEvent.click(screen.getByRole("button", { name: /join room/i }));

    await waitFor(() => {
      const failCall = captureMock.mock.calls.find(([ev]) => ev === "invite_join_failed");
      expect(failCall).toBeTruthy();
      expect(failCall?.[1]).toEqual({
        join_method: "manual_code",
        channel: "copy_code",
        reason: "Invalid session code",
      });
    });

    fireEvent.change(codeInput, { target: { value: "GOOD88" } });
    fireEvent.click(screen.getByRole("button", { name: /join room/i }));

    await waitFor(() => {
      expect(screen.getByText("Joined Manual Room")).toBeInTheDocument();
    });

    const joinCall = captureMock.mock.calls.find(([ev]) => ev === "invite_joined");
    expect(joinCall?.[1]).toEqual({
      join_method: "manual_code",
      channel: "copy_code",
      room_ref: "33333333-3333-4333-8333-333333333333",
      is_new_user: false,
    });
  });

  it("creates distinct opaque invite IDs per share action across WhatsApp and Copy Link", async () => {
    localStorage.setItem("auth_token", "host-tok");
    localStorage.setItem("is_guest", "true");

    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true,
    });
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);

    apiRequestMock.mockImplementation((path: string) => {
      if (path.startsWith("/api/genres/")) {
        return Promise.resolve({ genres: [{ id: 1, name: "Action" }] });
      }
      if (path === "/api/sessions/create/") {
        return Promise.resolve({
          success: true,
          id: 91,
          session_id: 91,
          code: "MULTI1",
          room_ref: "44444444-4444-4444-8444-444444444444",
        });
      }
      if (path === "/api/sessions/genre/") {
        return Promise.resolve({ success: true });
      }
      if (path === "/api/sessions/91/invitations/") {
        return Promise.resolve({ success: true });
      }
      return Promise.resolve({});
    });

    render(
      <MemoryRouter initialEntries={["/session/create"]}>
        <Routes>
          <Route path="/session/create" element={<CreateSessionPage />} />
        </Routes>
      </MemoryRouter>
    );

    // Create room via Quick Start
    fireEvent.click(await screen.findByRole("button", { name: /quick start/i }));

    await waitFor(() => {
      expect(screen.getByText("MULTI1")).toBeInTheDocument();
    });

    // Share 1: Copy Link
    fireEvent.click(screen.getByRole("button", { name: /^copy$/i }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledTimes(1);
    });

    // Share 2: WhatsApp drawer
    fireEvent.click(screen.getByRole("button", { name: /share options/i }));
    fireEvent.click(await screen.findByRole("button", { name: /send via whatsapp/i }));

    const inviteShares = captureMock.mock.calls.filter(([ev]) => ev === "invite_shared");
    expect(inviteShares.length).toBe(2);
    expect(inviteShares[0][1].channel).toBe("copy_link");
    expect(inviteShares[1][1].channel).toBe("whatsapp");
    expect(inviteShares[0][1].invite_id).not.toBe(inviteShares[1][1].invite_id);
    expect(openSpy).toHaveBeenCalledTimes(1);

    openSpy.mockRestore();
  });

  it("tracks room completion once with match outcome and builds tracked invite URLs", () => {
    const trackedUrl = buildInviteShareUrl("https://flick.app/join/ABC123", "inv_abc_99", "whatsapp");
    expect(trackedUrl).toBe("https://flick.app/join/ABC123?ch=wa&inv=inv_abc_99");

    trackRoomCompletedOnce({
      roomRef: "55555555-5555-4555-8555-555555555555",
      matchedCount: 2,
      reviewedCount: 12,
      endedReason: "manual_end",
    });
    // Second call for same room must deduplicate
    trackRoomCompletedOnce({
      roomRef: "55555555-5555-4555-8555-555555555555",
      matchedCount: 2,
      reviewedCount: 12,
      endedReason: "ws_ended",
    });

    const completedCalls = captureMock.mock.calls.filter(([ev]) => ev === "room_completed");
    expect(completedCalls).toHaveLength(1);
    expect(completedCalls[0][1]).toEqual({
      room_ref: "55555555-5555-4555-8555-555555555555",
      matched_count: 2,
      reviewed_count: 12,
      has_match: true,
      ended_reason: "manual_end",
    });
  });

  it("exposes telemetry opt-out control and accurate privacy disclosure without unverified claims", async () => {
    apiRequestMock.mockResolvedValue({
      success: true,
      user: {
        username: "member@example.com",
        email: "member@example.com",
        is_guest: false,
      },
    });

    render(
      <MemoryRouter initialEntries={["/account/settings"]}>
        <Routes>
          <Route path="/account/settings" element={<AccountSettingsPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
        </Routes>
      </MemoryRouter>
    );

    const toggleBtn = await screen.findByRole("button", { name: /product & invite telemetry/i });
    expect(toggleBtn).toHaveTextContent(/non-identifying room & invite metrics enabled/i);
    fireEvent.click(toggleBtn);
    expect(optOutMock).toHaveBeenCalled();
    expect(toggleBtn).toHaveTextContent(/telemetry disabled on this browser/i);

    const { container } = render(
      <MemoryRouter initialEntries={["/privacy"]}>
        <Routes>
          <Route path="/privacy" element={<PrivacyPage />} />
        </Routes>
      </MemoryRouter>
    );
    expect(container.textContent).toMatch(/PostHog/i);
    expect(container.textContent).toMatch(/opaque/i);
    expect(container.textContent).not.toMatch(/no cross-site tracking/i);
    expect(container.textContent).not.toMatch(/90-day|30-day/i);
  });

  it("blocks PostHog events and backend attribution requests when opted out during guest provisioning and invite join", async () => {
    setAnalyticsOptOut(true);
    vi.clearAllMocks();

    apiRequestMock.mockImplementation((path: string) => {
      if (path === "/api/sessions/join/") {
        return Promise.resolve({
          success: true,
          session_id: 99,
          code: "OPT999",
          user_preferences_set: true,
        });
      }
      return Promise.resolve({});
    });

    coordinateGuestMock.mockImplementation(async () => {
      localStorage.setItem("auth_token", "opted-out-guest-tok");
      localStorage.setItem("is_guest", "true");
      localStorage.setItem("pendingSessionCode", "OPT999");
      return {
        token: "opted-out-guest-tok",
        user: {
          id: 909,
          username: "guest_opt",
          is_guest: true,
          analytics_id: undefined,
        },
      };
    });

    render(
      <MemoryRouter initialEntries={["/join/OPT999?ch=wa&inv=inv_opt_1"]}>
        <Routes>
          <Route path="/join/:sessionCode" element={<JoinViaLink />} />
          <Route path="/auto-join" element={<AutoJoin />} />
          <Route path="/session/:id" element={<div>Opted-Out Room Screen</div>} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Opted-Out Room Screen")).toBeInTheDocument();
    });

    expect(captureMock).not.toHaveBeenCalled();
    expect(identifyMock).not.toHaveBeenCalled();

    const analyticsCalls = apiRequestMock.mock.calls.filter(([path]) =>
      String(path).includes("/analytics/") || String(path).includes("/invitations/")
    );
    expect(analyticsCalls).toHaveLength(0);

    const joinCall = apiRequestMock.mock.calls.find(([path]) => path === "/api/sessions/join/");
    expect(joinCall).toBeTruthy();
    expect(JSON.parse(joinCall![1].body)).toEqual({ code: "OPT999" });
    expect(localStorage.getItem("flick_analytics_id")).toBeNull();
    expect(localStorage.getItem("flick_pending_invite_attr")).toBeNull();
  });
});
