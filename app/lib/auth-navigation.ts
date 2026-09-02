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
