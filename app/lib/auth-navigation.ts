const PRODUCTION_APP_ORIGIN = "https://tsunagu-mimamori.vercel.app";

export function safeReturnPath(value: string | null | undefined, fallback = "/") {
  if (
    !value
    || !value.startsWith("/")
    || value.startsWith("//")
    || value.includes("\\")
    || Array.from(value).some((character) => character.charCodeAt(0) < 32)
  ) return fallback;
  return value;
}

export function loginPath(returnPath: string) {
  return `/login?next=${encodeURIComponent(safeReturnPath(returnPath))}`;
}

export function oauthCallbackUrl(returnPath: string) {
  const configuredOrigin = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  let origin = PRODUCTION_APP_ORIGIN;

  if (configuredOrigin) {
    try {
      const candidate = new URL(configuredOrigin);
      if (candidate.protocol === "https:") origin = candidate.origin;
    } catch {
      // Keep the trusted production origin when the optional setting is invalid.
    }
  }

  const callbackUrl = new URL("/auth/callback", origin);
  callbackUrl.searchParams.set("next", safeReturnPath(returnPath));
  return callbackUrl.toString();
}
