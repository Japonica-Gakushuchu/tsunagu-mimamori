import type {
  FamilyConversationContext,
  FamilyConversationContextResponse,
  FamilyConversationContextUsageMode,
} from "../types/family-conversation-context";

export const FAMILY_CONVERSATION_CONTEXT_LIMIT = 5;
export const FAMILY_CONVERSATION_CONTEXT_MAX_LENGTH = 160;

const REQUEST_TIMEOUT_MS = 5_000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type FamilyConversationContextConfig = {
  supabaseUrl: string;
  supabaseSecretKey: string;
};

export type FamilyConversationContextErrorCode =
  | "family_context_not_configured"
  | "family_account_not_found"
  | "invalid_context_content"
  | "invalid_context_id"
  | "invalid_context_usage_mode"
  | "invalid_context_expiration"
  | "context_limit_reached"
  | "context_not_found"
  | "family_context_unavailable";

export class FamilyConversationContextError extends Error {
  readonly code: FamilyConversationContextErrorCode;
  readonly status: number;

  constructor(code: FamilyConversationContextErrorCode, status: number) {
    super(`Family conversation context failed: ${code}`);
    this.name = "FamilyConversationContextError";
    this.code = code;
    this.status = status;
  }
}

function validateConfig(config: FamilyConversationContextConfig) {
  if (!config.supabaseUrl.trim() || !config.supabaseSecretKey.trim()) {
    throw new FamilyConversationContextError("family_context_not_configured", 503);
  }

  try {
    const url = new URL(config.supabaseUrl);
    if (url.protocol !== "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
      throw new Error("unsupported origin");
    }
  } catch {
    throw new FamilyConversationContextError("family_context_not_configured", 503);
  }
}

function validateAuthUserId(authUserId: string) {
  if (!UUID_PATTERN.test(authUserId)) {
    throw new FamilyConversationContextError("family_account_not_found", 403);
  }
}

function normalizeContent(value: unknown) {
  if (typeof value !== "string") {
    throw new FamilyConversationContextError("invalid_context_content", 400);
  }
  const content = value.trim();
  const length = [...content].length;
  if (length < 1 || length > FAMILY_CONVERSATION_CONTEXT_MAX_LENGTH) {
    throw new FamilyConversationContextError("invalid_context_content", 400);
  }
  return content;
}

function validateContextId(value: unknown) {
  if (typeof value !== "string" || !UUID_PATTERN.test(value)) {
    throw new FamilyConversationContextError("invalid_context_id", 400);
  }
  return value;
}

function strictBody(value: unknown, keys: readonly string[], errorCode: FamilyConversationContextErrorCode) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new FamilyConversationContextError(errorCode, 400);
  }
  const record = value as Record<string, unknown>;
  if (
    Object.keys(record).length !== keys.length
    || keys.some((key) => !(key in record))
  ) {
    throw new FamilyConversationContextError(errorCode, 400);
  }
  return record;
}

function validateUsageMode(value: unknown): FamilyConversationContextUsageMode {
  if (value !== "one_time" && value !== "ongoing") {
    throw new FamilyConversationContextError("invalid_context_usage_mode", 400);
  }
  return value;
}

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/u;
const OFFSET_DATE_TIME_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?(?:Z|[+-](\d{2}):(\d{2}))$/u;

function isValidCalendarDate(year: number, month: number, day: number) {
  const calendarDate = new Date(0);
  calendarDate.setUTCFullYear(year, month - 1, day);
  calendarDate.setUTCHours(0, 0, 0, 0);
  return calendarDate.getUTCFullYear() === year
    && calendarDate.getUTCMonth() === month - 1
    && calendarDate.getUTCDate() === day;
}

export function normalizeFamilyContextExpiration(value: unknown): string | null {
  if (value === null) return null;
  if (typeof value !== "string") {
    throw new FamilyConversationContextError("invalid_context_expiration", 400);
  }

  const dateOnly = DATE_ONLY_PATTERN.exec(value);
  if (dateOnly) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]);
    const day = Number(dateOnly[3]);
    if (!isValidCalendarDate(year, month, day)) {
      throw new FamilyConversationContextError("invalid_context_expiration", 400);
    }
    // A date selected in the Japanese Family App remains usable through 23:59:59.999 JST.
    const expiration = new Date(0);
    expiration.setUTCFullYear(year, month - 1, day);
    expiration.setUTCHours(14, 59, 59, 999);
    return expiration.toISOString();
  }

  const dateTime = OFFSET_DATE_TIME_PATTERN.exec(value);
  if (!dateTime) {
    throw new FamilyConversationContextError("invalid_context_expiration", 400);
  }
  const year = Number(dateTime[1]);
  const month = Number(dateTime[2]);
  const day = Number(dateTime[3]);
  const hour = Number(dateTime[4]);
  const minute = Number(dateTime[5]);
  const second = dateTime[6] === undefined ? 0 : Number(dateTime[6]);
  const offsetHour = dateTime[7] === undefined ? 0 : Number(dateTime[7]);
  const offsetMinute = dateTime[8] === undefined ? 0 : Number(dateTime[8]);
  if (
    !isValidCalendarDate(year, month, day)
    || hour > 23
    || minute > 59
    || second > 59
    || offsetHour > 23
    || offsetMinute > 59
  ) {
    throw new FamilyConversationContextError("invalid_context_expiration", 400);
  }
  const timestamp = new Date(value);
  if (!Number.isFinite(timestamp.getTime())) {
    throw new FamilyConversationContextError("invalid_context_expiration", 400);
  }
  return timestamp.toISOString();
}

function rpcUrl(config: FamilyConversationContextConfig, functionName: string) {
  const baseUrl = config.supabaseUrl.endsWith("/")
    ? config.supabaseUrl
    : `${config.supabaseUrl}/`;
  return new URL(`rest/v1/rpc/${functionName}`, baseUrl);
}

async function rpc(
  config: FamilyConversationContextConfig,
  functionName: string,
  body: Record<string, unknown>,
  fetchImpl: typeof fetch,
): Promise<unknown> {
  validateConfig(config);
  let response: Response;
  try {
    response = await fetchImpl(rpcUrl(config, functionName), {
      method: "POST",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        apikey: config.supabaseSecretKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new FamilyConversationContextError("family_context_unavailable", 503);
  }

  if (!response.ok) {
    let knownMessage = "";
    try {
      const value = await response.json() as { message?: unknown };
      knownMessage = typeof value.message === "string" ? value.message : "";
    } catch {
      // The upstream response body is intentionally not retained or exposed.
    }
    if (knownMessage === "family_account_not_found") {
      throw new FamilyConversationContextError("family_account_not_found", 403);
    }
    if (knownMessage === "active_context_limit_reached") {
      throw new FamilyConversationContextError("context_limit_reached", 409);
    }
    if (knownMessage === "invalid_family_conversation_context") {
      throw new FamilyConversationContextError("invalid_context_content", 400);
    }
    throw new FamilyConversationContextError("family_context_unavailable", 503);
  }

  try {
    return await response.json() as unknown;
  } catch {
    throw new FamilyConversationContextError("family_context_unavailable", 503);
  }
}

function parseContext(value: unknown): FamilyConversationContext {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new FamilyConversationContextError("family_context_unavailable", 503);
  }
  const row = value as Record<string, unknown>;
  if (
    typeof row.id !== "string"
    || !UUID_PATTERN.test(row.id)
    || typeof row.content !== "string"
    || row.status !== "active"
    || (row.usage_mode !== "one_time" && row.usage_mode !== "ongoing")
    || typeof row.created_at !== "string"
    || typeof row.updated_at !== "string"
  ) {
    throw new FamilyConversationContextError("family_context_unavailable", 503);
  }
  const expiresAt = row.expires_at;
  const lastDiscussedAt = row.last_discussed_at;
  if (
    (expiresAt !== null
      && (typeof expiresAt !== "string" || !Number.isFinite(Date.parse(expiresAt))))
    || (lastDiscussedAt !== null
      && (typeof lastDiscussedAt !== "string" || !Number.isFinite(Date.parse(lastDiscussedAt))))
  ) {
    throw new FamilyConversationContextError("family_context_unavailable", 503);
  }
  const responseSummary = row.latest_response_summary;
  const responseConversationAt = row.latest_response_conversation_at;
  const responseIsEmpty =
    (responseSummary === null || responseSummary === undefined)
    && (responseConversationAt === null || responseConversationAt === undefined);
  const responseIsValid =
    typeof responseSummary === "string"
    && [...responseSummary.trim()].length >= 1
    && [...responseSummary.trim()].length <= 100
    && typeof responseConversationAt === "string"
    && Number.isFinite(Date.parse(responseConversationAt));
  if (!responseIsEmpty && !responseIsValid) {
    throw new FamilyConversationContextError("family_context_unavailable", 503);
  }
  return {
    id: row.id,
    content: row.content,
    status: "active",
    usage_mode: row.usage_mode,
    expires_at: expiresAt === null ? null : new Date(expiresAt).toISOString(),
    last_discussed_at:
      lastDiscussedAt === null ? null : new Date(lastDiscussedAt).toISOString(),
    created_at: row.created_at,
    updated_at: row.updated_at,
    latest_response: responseIsValid
      ? {
          summary: responseSummary.trim(),
          conversation_at: new Date(responseConversationAt).toISOString(),
        }
      : null,
  };
}

function parseContextRows(value: unknown) {
  if (!Array.isArray(value)) {
    throw new FamilyConversationContextError("family_context_unavailable", 503);
  }
  return value.map(parseContext);
}

function parseRecentResponse(value: unknown): FamilyConversationContextResponse {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new FamilyConversationContextError("family_context_unavailable", 503);
  }
  const row = value as Record<string, unknown>;
  if (
    typeof row.id !== "string"
    || !UUID_PATTERN.test(row.id)
    || typeof row.content !== "string"
    || row.status !== "archived"
    || typeof row.archived_at !== "string"
    || !Number.isFinite(Date.parse(row.archived_at))
    || typeof row.latest_response_summary !== "string"
    || [...row.latest_response_summary.trim()].length < 1
    || [...row.latest_response_summary.trim()].length > 100
    || typeof row.latest_response_conversation_at !== "string"
    || !Number.isFinite(Date.parse(row.latest_response_conversation_at))
  ) {
    throw new FamilyConversationContextError("family_context_unavailable", 503);
  }
  return {
    id: row.id,
    content: row.content,
    status: "archived",
    archived_at: new Date(row.archived_at).toISOString(),
    latest_response: {
      summary: row.latest_response_summary.trim(),
      conversation_at: new Date(row.latest_response_conversation_at).toISOString(),
    },
  };
}

export async function listFamilyConversationContexts(
  config: FamilyConversationContextConfig,
  authUserId: string,
  options: { fetchImpl?: typeof fetch } = {},
) {
  validateAuthUserId(authUserId);
  const value = await rpc(
    config,
    "list_active_family_conversation_context",
    { target_auth_user_id: authUserId },
    options.fetchImpl ?? fetch,
  );
  const now = Date.now();
  return parseContextRows(value).filter(
    (item) => item.expires_at === null || Date.parse(item.expires_at) > now,
  );
}

export async function listRecentFamilyConversationContextResponses(
  config: FamilyConversationContextConfig,
  authUserId: string,
  options: { fetchImpl?: typeof fetch } = {},
) {
  validateAuthUserId(authUserId);
  const value = await rpc(
    config,
    "list_recent_family_conversation_context_responses",
    { target_auth_user_id: authUserId },
    options.fetchImpl ?? fetch,
  );
  if (!Array.isArray(value)) {
    throw new FamilyConversationContextError("family_context_unavailable", 503);
  }
  return value.map(parseRecentResponse);
}

export async function createFamilyConversationContext(
  config: FamilyConversationContextConfig,
  authUserId: string,
  input: unknown,
  options: { fetchImpl?: typeof fetch } = {},
) {
  validateAuthUserId(authUserId);
  const body = strictBody(
    input,
    ["content", "usage_mode", "expires_at"],
    "invalid_context_content",
  );
  const content = normalizeContent(body.content);
  const usageMode = validateUsageMode(body.usage_mode);
  const expiresAt = normalizeFamilyContextExpiration(body.expires_at);
  const value = await rpc(
    config,
    "create_family_conversation_context",
    {
      target_auth_user_id: authUserId,
      target_content: content,
      target_usage_mode: usageMode,
      target_expires_at: expiresAt,
    },
    options.fetchImpl ?? fetch,
  );
  const rows = parseContextRows(value);
  if (rows.length !== 1) {
    throw new FamilyConversationContextError("family_context_unavailable", 503);
  }
  return rows[0];
}

export async function archiveFamilyConversationContext(
  config: FamilyConversationContextConfig,
  authUserId: string,
  input: unknown,
  options: { fetchImpl?: typeof fetch } = {},
) {
  validateAuthUserId(authUserId);
  const body = strictBody(input, ["id"], "invalid_context_id");
  const id = validateContextId(body.id);
  const value = await rpc(
    config,
    "archive_family_conversation_context",
    { target_auth_user_id: authUserId, target_context_id: id },
    options.fetchImpl ?? fetch,
  );
  if (value !== true) {
    if (value === false) {
      throw new FamilyConversationContextError("context_not_found", 404);
    }
    throw new FamilyConversationContextError("family_context_unavailable", 503);
  }
}
