export function constantTimeEqual(left: string, right: string) {
  const length = Math.max(left.length, right.length);
  let difference = left.length ^ right.length;
  for (let index = 0; index < length; index += 1) {
    difference |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  }
  return difference === 0;
}

export function isBearerAuthorized(request: Request, expectedKey: string) {
  if (expectedKey.length < 32 || expectedKey.length > 1_024) return false;
  const authorization = request.headers.get("authorization") ?? "";
  const prefix = "Bearer ";
  if (!authorization.startsWith(prefix)) return false;
  const supplied = authorization.slice(prefix.length);
  if (supplied.length < 32 || supplied.length > 1_024) return false;
  return constantTimeEqual(supplied, expectedKey);
}
