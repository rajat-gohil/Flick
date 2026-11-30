import posthog from "posthog-js";
import {
  clearOpaqueAnalyticsId,
  getOrCreateOpaqueAnalyticsId,
  isAnalyticsOptedOut,
  isValidUuid,
  sanitizeAnalyticsProperties,
  setOpaqueAnalyticsId,
} from "./analyticsPrivacy";

let lastIdentifiedKey: string | null = null;

export function trackEvent(
  name: string,
  properties?: Record<string, unknown>
) {
  if (isAnalyticsOptedOut()) return;
  try {
    const cleanProps = sanitizeAnalyticsProperties(properties);
    posthog.capture(name, cleanProps);
  } catch {
    // Analytics must never block or crash user interactions
  }
}

export function registerAttributionSuperProperties(props: {
  acq_source?: string;
  acq_medium?: string;
  acq_campaign?: string;
}) {
  if (isAnalyticsOptedOut()) return;
  try {
    const cleanProps = sanitizeAnalyticsProperties(props);
    if (cleanProps && Object.keys(cleanProps).length > 0) {
      posthog.register(cleanProps);
    }
  } catch {
    // Analytics must never block or crash user interactions
  }
}

export function identifyUser(
  userIdOrAnalyticsId?: string | number | null,
  properties?: { is_guest?: boolean; username?: string; analytics_id?: string }
) {
  if (isAnalyticsOptedOut()) return;

  // Prefer explicit random opaque analytics_id; never forward DB user_id or username
  let opaqueId: string | null = setOpaqueAnalyticsId(properties?.analytics_id);
  if (!opaqueId && isValidUuid(userIdOrAnalyticsId)) {
    opaqueId = setOpaqueAnalyticsId(userIdOrAnalyticsId);
  }
  if (!opaqueId) {
    opaqueId = getOrCreateOpaqueAnalyticsId();
  }

  const dedupeKey = `${opaqueId}:${Boolean(properties?.is_guest)}`;
  if (lastIdentifiedKey === dedupeKey) return;

  try {
    posthog.identify(opaqueId, {
      ...(properties?.is_guest !== undefined ? { is_guest: properties.is_guest } : {}),
    });
    lastIdentifiedKey = dedupeKey;
  } catch {
    // Ignore analytics errors
  }
}

export function resetAnalyticsIdentity() {
  lastIdentifiedKey = null;
  clearOpaqueAnalyticsId();
  try {
    posthog.reset();
  } catch {
    // Ignore analytics errors
  }
}
