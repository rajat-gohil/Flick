import { apiRequest } from "./api";
import { registerAttributionSuperProperties, trackEvent } from "./analytics";
import { isAnalyticsOptedOut, sanitizeAnalyticsUrl } from "./analyticsPrivacy";

export type InviteChannel = "whatsapp" | "copy_link" | "web_share" | "copy_code" | "share_pass" | "other";
export type JoinMethod = "invite_link" | "manual_code";

export interface FirstTouchAttribution {
  source: string;
  medium: string;
  campaign: string;
  referrer_domain: string;
  landing_path: string;
  captured_at: number;
  synced?: boolean;
}

export interface PendingInviteAttribution {
  invite_id?: string;
  channel: InviteChannel;
  code: string;
  ts: number;
}

const FIRST_TOUCH_STORAGE_KEY = "flick_first_touch_attr";
const PENDING_INVITE_STORAGE_KEY = "flick_pending_invite_attr";
const COMPLETED_ROOMS_SESSION_KEY = "flick_completed_rooms_tracked";
const OPENED_INVITES_SESSION_KEY = "flick_opened_invites_tracked";
const PENDING_INVITE_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

const CHANNEL_QUERY_MAP: Record<InviteChannel, string> = {
  whatsapp: "wa",
  copy_link: "link",
  web_share: "share",
  copy_code: "code",
  share_pass: "pass",
  other: "other",
};

function safeStorageGet(key: string): string | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, value: string): void {
  try {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors
  }
}

function safeStorageRemove(key: string): void {
  try {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

function safeSessionGet(key: string): string | null {
  try {
    if (typeof window === "undefined") return null;
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSessionSet(key: string, value: string): void {
  try {
    if (typeof window === "undefined") return;
    window.sessionStorage.setItem(key, value);
  } catch {
    // Ignore storage errors
  }
}

function cleanToken(val: string | null | undefined, maxLen = 64): string {
  if (!val || typeof val !== "string") return "";
  const trimmed = val.trim();
  if (!trimmed || trimmed.includes("@")) return "";
  return trimmed
    .split("?")[0]
    .split("#")[0]
    .replace(/[^A-Za-z0-9._:/-]+/g, "_")
    .slice(0, maxLen)
    .replace(/^_+|_+$/g, "");
}

export function parseInviteChannel(raw: string | null | undefined): InviteChannel {
  if (!raw || typeof raw !== "string") return "other";
  const normalized = raw.trim().toLowerCase();
  if (normalized === "wa" || normalized === "whatsapp") return "whatsapp";
  if (normalized === "link" || normalized === "copy_link") return "copy_link";
  if (normalized === "share" || normalized === "web_share") return "web_share";
  if (normalized === "code" || normalized === "copy_code") return "copy_code";
  if (normalized === "pass" || normalized === "share_pass") return "share_pass";
  return "other";
}

export function createOpaqueInviteId(): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
  }
  let out = "";
  for (let i = 0; i < 12; i += 1) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

export function buildInviteShareUrl(
  baseInviteUrl: string,
  inviteId: string,
  channel: InviteChannel
): string {
  if (!baseInviteUrl) return "";
  try {
    const url = new URL(
      baseInviteUrl,
      typeof window !== "undefined" ? window.location.origin : "https://flick.app"
    );
    url.searchParams.set("ch", CHANNEL_QUERY_MAP[channel] || "other");
    url.searchParams.set("inv", inviteId);
    return url.toString();
  } catch {
    const sep = baseInviteUrl.includes("?") ? "&" : "?";
    return `${baseInviteUrl}${sep}ch=${encodeURIComponent(CHANNEL_QUERY_MAP[channel] || "other")}&inv=${encodeURIComponent(inviteId)}`;
  }
}

export const buildTrackedInviteUrl = buildInviteShareUrl;

export function captureFirstTouchAttribution(): FirstTouchAttribution | null {
  if (typeof window === "undefined" || isAnalyticsOptedOut()) return null;

  const existingRaw = safeStorageGet(FIRST_TOUCH_STORAGE_KEY);
  if (existingRaw) {
    try {
      const parsed = JSON.parse(existingRaw) as FirstTouchAttribution;
      registerAttributionSuperProperties({
        acq_source: parsed.source,
        acq_medium: parsed.medium,
        ...(parsed.campaign ? { acq_campaign: parsed.campaign } : {}),
      });
      return parsed;
    } catch {
      safeStorageRemove(FIRST_TOUCH_STORAGE_KEY);
    }
  }

  const params = new URLSearchParams(window.location.search || "");
  const pathname = sanitizeAnalyticsUrl(window.location.pathname || "/");
  const isInviteLanding = pathname.startsWith("/join/") || pathname.startsWith("/j/");

  let source = cleanToken(params.get("utm_source") || params.get("ref"), 64);
  let medium = cleanToken(params.get("utm_medium"), 64);
  const campaign = cleanToken(params.get("utm_campaign"), 64);

  let referrerDomain = "";
  try {
    if (document.referrer) {
      const refUrl = new URL(document.referrer);
      if (refUrl.hostname && refUrl.hostname !== window.location.hostname) {
        referrerDomain = cleanToken(refUrl.hostname.toLowerCase(), 120);
      }
    }
  } catch {
    referrerDomain = "";
  }

  if (isInviteLanding && !source) {
    source = "friend_invite";
    medium = parseInviteChannel(params.get("ch"));
  } else if (!source && referrerDomain) {
    source = referrerDomain;
    if (!medium) medium = "referral";
  } else if (!source) {
    source = "direct";
    if (!medium) medium = "none";
  }

  const record: FirstTouchAttribution = {
    source,
    medium,
    campaign,
    referrer_domain: referrerDomain,
    landing_path: pathname || "/",
    captured_at: Date.now(),
    synced: false,
  };

  safeStorageSet(FIRST_TOUCH_STORAGE_KEY, JSON.stringify(record));
  registerAttributionSuperProperties({
    acq_source: record.source,
    acq_medium: record.medium,
    ...(record.campaign ? { acq_campaign: record.campaign } : {}),
  });
  trackEvent("acquisition_first_touch", {
    acq_source: record.source,
    acq_medium: record.medium,
    ...(record.campaign ? { acq_campaign: record.campaign } : {}),
    ...(record.referrer_domain ? { referrer_domain: record.referrer_domain } : {}),
    landing_path: record.landing_path,
  });

  return record;
}

export function getFirstTouchAttribution(): FirstTouchAttribution | null {
  const raw = safeStorageGet(FIRST_TOUCH_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as FirstTouchAttribution;
  } catch {
    return null;
  }
}

export async function syncAcquisitionAttributionIfAuthenticated(): Promise<void> {
  if (typeof window === "undefined" || isAnalyticsOptedOut()) return;
  const token = safeStorageGet("auth_token");
  if (!token) return;

  const attr = getFirstTouchAttribution() || captureFirstTouchAttribution();
  if (!attr || attr.synced) return;

  try {
    await apiRequest("/api/analytics/acquisition/", {
      method: "POST",
      keepalive: true,
      body: JSON.stringify({
        source: attr.source,
        medium: attr.medium,
        campaign: attr.campaign,
        referrer_domain: attr.referrer_domain,
        landing_path: attr.landing_path,
      }),
    });
    safeStorageSet(
      FIRST_TOUCH_STORAGE_KEY,
      JSON.stringify({ ...attr, synced: true })
    );
  } catch {
    // Never block product flows if attribution sync fails
  }
}

export function registerAndTrackInviteShare(params: {
  sessionId: number | string | null;
  roomRef?: string | null;
  channel: InviteChannel;
  inviteId?: string;
}): string {
  const inviteId = params.inviteId || createOpaqueInviteId();
  if (isAnalyticsOptedOut()) return inviteId;

  const acq = getFirstTouchAttribution();
  trackEvent("invite_shared", {
    channel: params.channel,
    invite_id: inviteId,
    ...(params.roomRef ? { room_ref: params.roomRef } : {}),
    ...(acq?.source ? { creator_acq_source: acq.source } : {}),
  });

  if (params.sessionId && safeStorageGet("auth_token")) {
    void apiRequest(`/api/sessions/${params.sessionId}/invitations/`, {
      method: "POST",
      keepalive: true,
      body: JSON.stringify({
        invite_id: inviteId,
        channel: params.channel,
      }),
    }).catch(() => {});
  }

  return inviteId;
}

export function storePendingInviteAttribution(params: {
  inviteId?: string | null;
  channel?: InviteChannel;
  code: string;
}): void {
  if (!params.code || isAnalyticsOptedOut()) return;
  const payload: PendingInviteAttribution = {
    ...(params.inviteId ? { invite_id: cleanToken(params.inviteId, 24) } : {}),
    channel: params.channel || "other",
    code: params.code.trim().toUpperCase(),
    ts: Date.now(),
  };
  safeStorageSet(PENDING_INVITE_STORAGE_KEY, JSON.stringify(payload));
}

export function getPendingInviteAttribution(expectedCode?: string | null): PendingInviteAttribution | null {
  if (isAnalyticsOptedOut()) return null;
  const raw = safeStorageGet(PENDING_INVITE_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as PendingInviteAttribution;
    if (!parsed || Date.now() - parsed.ts > PENDING_INVITE_TTL_MS) {
      safeStorageRemove(PENDING_INVITE_STORAGE_KEY);
      return null;
    }
    if (expectedCode && parsed.code && parsed.code !== expectedCode.trim().toUpperCase()) {
      return null;
    }
    return parsed;
  } catch {
    safeStorageRemove(PENDING_INVITE_STORAGE_KEY);
    return null;
  }
}

export function clearPendingInviteAttribution(): void {
  safeStorageRemove(PENDING_INVITE_STORAGE_KEY);
}

export function notifyInviteOpened(params: {
  inviteId?: string | null;
  channel: InviteChannel;
  code: string;
}): void {
  if (isAnalyticsOptedOut()) return;
  const cleanInviteId = params.inviteId ? cleanToken(params.inviteId, 24) : "";
  const dedupeKey = cleanInviteId || `code:${params.code.trim().toUpperCase()}:${params.channel}`;

  try {
    const existing = safeSessionGet(OPENED_INVITES_SESSION_KEY);
    const openedSet = new Set<string>(existing ? (JSON.parse(existing) as string[]) : []);
    if (openedSet.has(dedupeKey)) return;
    openedSet.add(dedupeKey);
    safeSessionSet(OPENED_INVITES_SESSION_KEY, JSON.stringify(Array.from(openedSet).slice(-50)));
  } catch {
    // Ignore dedupe parse errors
  }

  const hasToken = Boolean(safeStorageGet("auth_token"));
  const isGuest = safeStorageGet("is_guest") === "true";
  const viewerStatus = hasToken ? (isGuest ? "returning_guest" : "existing_member") : "new_visitor";

  trackEvent("invite_opened", {
    channel: params.channel,
    ...(cleanInviteId ? { invite_id: cleanInviteId } : {}),
    viewer_status: viewerStatus,
    has_auth_token: hasToken,
  });

  if (cleanInviteId) {
    void apiRequest(`/api/analytics/invites/${encodeURIComponent(cleanInviteId)}/open/`, {
      method: "POST",
      keepalive: true,
    }).catch(() => {});
  }
}

export function trackRoomCompletedOnce(params: {
  roomRef?: string | null;
  matchedCount: number;
  reviewedCount?: number;
  endedReason: "manual_end" | "ws_ended" | "exhausted";
}): void {
  if (isAnalyticsOptedOut()) return;
  const key = params.roomRef || "current";
  try {
    const existing = safeSessionGet(COMPLETED_ROOMS_SESSION_KEY);
    const tracked = new Set<string>(existing ? (JSON.parse(existing) as string[]) : []);
    if (tracked.has(key)) return;
    tracked.add(key);
    safeSessionSet(COMPLETED_ROOMS_SESSION_KEY, JSON.stringify(Array.from(tracked).slice(-50)));
  } catch {
    // Ignore storage errors
  }

  trackEvent("room_completed", {
    ...(params.roomRef ? { room_ref: params.roomRef } : {}),
    matched_count: params.matchedCount,
    ...(typeof params.reviewedCount === "number" ? { reviewed_count: params.reviewedCount } : {}),
    has_match: params.matchedCount > 0,
    ended_reason: params.endedReason,
  });
}

export function clearAttributionStorage(): void {
  safeStorageRemove(FIRST_TOUCH_STORAGE_KEY);
  safeStorageRemove(PENDING_INVITE_STORAGE_KEY);
  try {
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem(COMPLETED_ROOMS_SESSION_KEY);
      window.sessionStorage.removeItem(OPENED_INVITES_SESSION_KEY);
    }
  } catch {
    // Ignore
  }
}
