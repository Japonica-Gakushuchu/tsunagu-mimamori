export const INTERNAL_FAMILY_CONTEXT_LIMIT = 5;
export const INTERNAL_FAMILY_CONTEXT_MAX_LENGTH = 160;

const REQUEST_TIMEOUT_MS = 5_000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const INPUT_KEYS = new Set(["family_id", "person_id"]);

export type InternalFamilyConversationContext = {
  id: string;
  content: string;
  status: "active";
  usage_mode: "one_time" | "ongoing";
  expires_at: string | null;
  last_discussed_at: string | null;
};

export type InternalFamilyConversationContextInput = {
  family_id: string;
  person_id: string;
};

export class InternalFamilyContextValidationError extends Error {}
export class InternalFamilyContextConfigurationError extends Error {}
export class InternalFamilyContextStoreError extends Error {
  readonly reason: "forbidden" | "unavailable";

  constructor(reason: "forbidden" | "unavailable") {
    super(`Internal family context store failed: ${reason}`);
    this.name = "InternalFamilyContextStoreError";
    this.reason = reason;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

export function parseInternalFamilyContextInput(
  value: unknown,
): InternalFamilyConversationContextInput {
  if (
    !isRecord(value)
    || Object.keys(value).some((key) => !INPUT_KEYS.has(key))
    || !isUuid(value.family_id)
    || !isUuid(value.person_id)
  ) {
    throw new InternalFamilyContextValidationError();
  }
  return { family_id: value.family_id, person_id: value.person_id };
}

function validateConfig(config: {
  supabaseUrl: string;
  supabaseSecretKey: string;
}): URL {
  if (!config.supabaseUrl || !config.supabaseSecretKey) {
    throw new InternalFamilyContextConfigurationError();
  }
  try {
    const baseUrl = new URL(
      config.supabaseUrl.endsWith("/")
        ? config.supabaseUrl
        : `${config.supabaseUrl}/`,
    );
    if (
      baseUrl.protocol !== "https:"
      && baseUrl.hostname !== "localhost"
      && baseUrl.hostname !== "127.0.0.1"
    ) {
      throw new InternalFamilyContextConfigurationError();
    }
    return baseUrl;
  } catch (error) {
    if (error instanceof InternalFamilyContextConfigurationError) throw error;
    throw new InternalFamilyContextConfigurationError();
  }
}

function parseContext(value: unknown): InternalFamilyConversationContext {
  if (!isRecord(value)) throw new InternalFamilyContextStoreError("unavailable");
  const content = typeof value.content === "string" ? value.content.trim() : "";
  const usageMode = value.usage_mode ?? "one_time";
  const expiresAt = nullableTimestamp(value.expires_at ?? null);
  const lastDiscussedAt = nullableTimestamp(value.last_discussed_at ?? null);
  if (
    !isUuid(value.id)
    || value.status !== "active"
    || (usageMode !== "one_time" && usageMode !== "ongoing")
    || [...content].length < 1
    || [...content].length > INTERNAL_FAMILY_CONTEXT_MAX_LENGTH
    || expiresAt === undefined
    || lastDiscussedAt === undefined
  ) {
    throw new InternalFamilyContextStoreError("unavailable");
  }
  return {
    id: value.id,
    content,
    status: "active",
    usage_mode: usageMode,
    expires_at: expiresAt,
    last_discussed_at: lastDiscussedAt,
  };
}

function nullableTimestamp(value: unknown): string | null | undefined {
  if (value === null) return null;
  if (typeof value !== "string") return undefined;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : undefined;
}

export async function listInternalFamilyConversationContexts(
  config: { supabaseUrl: string; supabaseSecretKey: string },
  input: InternalFamilyConversationContextInput,
  options: { fetchImpl?: typeof fetch; now?: Date } = {},
): Promise<InternalFamilyConversationContext[]> {
  const baseUrl = validateConfig(config);
  let response: Response;
  try {
    response = await (options.fetchImpl ?? fetch)(
      new URL(
        "rest/v1/rpc/list_active_family_conversation_context_for_subject",
        baseUrl,
      ),
      {
        method: "POST",
        cache: "no-store",
        headers: {
          Accept: "application/json",
          apikey: config.supabaseSecretKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          target_family_id: input.family_id,
          target_person_id: input.person_id,
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      },
    );
  } catch {
    throw new InternalFamilyContextStoreError("unavailable");
  }

  if (!response.ok) {
    try {
      const body = await response.json() as { message?: unknown };
      if (body.message === "family_person_not_found") {
        throw new InternalFamilyContextStoreError("forbidden");
      }
    } catch (error) {
      if (error instanceof InternalFamilyContextStoreError) throw error;
    }
    throw new InternalFamilyContextStoreError("unavailable");
  }

  let value: unknown;
  try {
    value = await response.json() as unknown;
  } catch {
    throw new InternalFamilyContextStoreError("unavailable");
  }
  if (!Array.isArray(value)) {
    throw new InternalFamilyContextStoreError("unavailable");
  }
  const now = (options.now ?? new Date()).getTime();
  return value
    .map(parseContext)
    .filter((item) => item.expires_at === null || Date.parse(item.expires_at) > now)
    .slice(0, INTERNAL_FAMILY_CONTEXT_LIMIT);
}
