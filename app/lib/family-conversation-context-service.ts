import type {
  FamilyConversationContext,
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

function strictBody(value: unknown, key: "content" | "id") {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new FamilyConversationContextError(
      key === "content" ? "invalid_context_content" : "invalid_context_id",
      400,
    );
  }
  const record = value as Record<string, unknown>;
  if (Object.keys(record).length !== 1 || !(key in record)) {
    throw new FamilyConversationContextError(
      key === "content" ? "invalid_context_content" : "invalid_context_id",
      400,
    );
  }
  return record[key];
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
  body: Record<string, string>,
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
    || typeof row.created_at !== "string"
    || typeof row.updated_at !== "string"
  ) {
    throw new FamilyConversationContextError("family_context_unavailable", 503);
  }
  return {
    id: row.id,
    content: row.content,
    status: "active",
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function parseContextRows(value: unknown) {
  if (!Array.isArray(value)) {
    throw new FamilyConversationContextError("family_context_unavailable", 503);
  }
  return value.map(parseContext);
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
  return parseContextRows(value);
}

export async function createFamilyConversationContext(
  config: FamilyConversationContextConfig,
  authUserId: string,
  input: unknown,
  options: { fetchImpl?: typeof fetch } = {},
) {
  validateAuthUserId(authUserId);
  const content = normalizeContent(strictBody(input, "content"));
  const value = await rpc(
    config,
    "create_family_conversation_context",
    { target_auth_user_id: authUserId, target_content: content },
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
  const id = validateContextId(strictBody(input, "id"));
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
