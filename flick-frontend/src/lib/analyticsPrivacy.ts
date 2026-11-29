import posthog from "posthog-js";

export const OPT_OUT_STORAGE_KEY = "flick_analytics_opt_out";
export const OPAQUE_ANALYTICS_ID_KEY = "flick_analytics_id";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const FORBIDDEN_ANALYTICS_KEYS = new Set([
  "user_id",
  "username",
  "email",
  "display_name",
  "guest_uuid",
  "password",
  "token",
  "auth_token",
  "recovery_code",
  "code",
  "session_code",
  "session_id",
  "invite_url",
  "url",
]);

const URL_ANALYTICS_KEYS = new Set([
  "$current_url",
  "$pathname",
  "$referrer",
  "$referring_domain",
  "landing_path",
]);

function safeLocalGet(key: string): string | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeLocalSet(key: string, value: string): void {
  try {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors
  }
}

function safeLocalRemove(key: string): void {
  try {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

function generateRandomUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function isAnalyticsOptedOut(): boolean {
  return safeLocalGet(OPT_OUT_STORAGE_KEY) === "true";
}

export function setAnalyticsOptOut(optedOut: boolean): void {
  if (optedOut) {
    safeLocalSet(OPT_OUT_STORAGE_KEY, "true");
    safeLocalRemove(OPAQUE_ANALYTICS_ID_KEY);
    try {
      posthog.opt_out_capturing();
      posthog.reset();
    } catch {
      // Ignore analytics errors
    }
  } else {
    safeLocalRemove(OPT_OUT_STORAGE_KEY);
    try {
      posthog.opt_in_capturing();
    } catch {
      // Ignore analytics errors
    }
  }
}

export function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value.trim());
}

export function setOpaqueAnalyticsId(analyticsId: string | null | undefined): string | null {
  if (isAnalyticsOptedOut() || !isValidUuid(analyticsId)) return null;
  const trimmed = analyticsId.trim();
  safeLocalSet(OPAQUE_ANALYTICS_ID_KEY, trimmed);
  return trimmed;
}

export function getOrCreateOpaqueAnalyticsId(): string {
  if (isAnalyticsOptedOut()) return "";
  const existing = safeLocalGet(OPAQUE_ANALYTICS_ID_KEY);
  if (isValidUuid(existing)) {
    return existing.trim();
  }
  const fresh = generateRandomUuid();
  safeLocalSet(OPAQUE_ANALYTICS_ID_KEY, fresh);
  return fresh;
}

export function clearOpaqueAnalyticsId(): void {
  safeLocalRemove(OPAQUE_ANALYTICS_ID_KEY);
}

export function sanitizeAnalyticsUrl(rawUrl: string): string {
  if (!rawUrl || typeof rawUrl !== "string") return "";
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";

  const redactPath = (path: string): string => {
    let cleaned = path
      .replace(/(\/join\/)[A-Za-z0-9_-]+/gi, "$1:code")
      .replace(/(\/j\/)[A-Za-z0-9_-]+/gi, "$1:code")
      .replace(/(\/session\/)\d+/gi, "$1:id")
      .replace(/(\/reset-password\/)[^/?#]+/gi, "$1:token")
      .replace(/(\/verify-email\/)[^/?#]+/gi, "$1:token");
    if (cleaned.includes("@")) {
      cleaned = cleaned.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, ":redacted");
    }
    return cleaned;
  };

  try {
    const parsed = new URL(
      trimmed,
      typeof window !== "undefined" ? window.location.origin : "https://flick.app"
    );
    const hasOrigin = /^[a-z]+:\/\//i.test(trimmed);
    const sanitizedPath = redactPath(parsed.pathname);
    return hasOrigin ? `${parsed.origin}${sanitizedPath}` : sanitizedPath;
  } catch {
    return redactPath(trimmed.split("?")[0].split("#")[0]);
  }
}

export function sanitizeAnalyticsProperties(
  properties?: Record<string, unknown>
): Record<string, unknown> | undefined {
  if (!properties || typeof properties !== "object") return properties;

  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(properties)) {
    const lowerKey = key.toLowerCase();
    if (FORBIDDEN_ANALYTICS_KEYS.has(lowerKey)) {
      continue;
    }

    if (typeof value === "string") {
      if (URL_ANALYTICS_KEYS.has(key)) {
        if (key === "$referring_domain") {
          try {
            const parsed = new URL(value.includes("://") ? value : `https://${value}`);
            sanitized[key] = parsed.hostname;
          } catch {
            sanitized[key] = value.split("/")[0].split("?")[0];
          }
        } else {
          const cleanUrl = sanitizeAnalyticsUrl(value);
          if (cleanUrl && !cleanUrl.includes("@")) {
            sanitized[key] = cleanUrl;
          }
        }
        continue;
      }
      if (value.includes("@")) {
        continue;
      }
      sanitized[key] = value;
      continue;
    }

    if (Array.isArray(value)) {
      sanitized[key] = value.filter(
        (item) => typeof item !== "string" || !item.includes("@")
      );
      continue;
    }

    if (value && typeof value === "object") {
      sanitized[key] = sanitizeAnalyticsProperties(value as Record<string, unknown>);
      continue;
    }

    sanitized[key] = value;
  }

  return sanitized;
}
