/**
 * Validates that an external URL uses an explicit http: or https: protocol.
 * Rejects javascript:, data:, relative paths, and malformed URLs to prevent XSS/open-redirect issues.
 */
export function safeExternalUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
