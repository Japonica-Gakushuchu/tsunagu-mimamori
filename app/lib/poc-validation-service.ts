import type {
  PocValidationCall,
  PocValidationSummary,
} from "../types/poc-validation.js";

const REQUEST_TIMEOUT_MS = 5_000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class PocValidationError extends Error {
  readonly code: "not_configured" | "forbidden" | "unavailable";
  constructor(code: PocValidationError["code"]) {
    super(`PoC validation failed: ${code}`);
    this.name = "PocValidationError";
    this.code = code;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function integer(value: unknown): number | undefined {
  return Number.isInteger(value) && Number(value) >= 0 ? Number(value) : undefined;
}

function nullableTimestamp(value: unknown): string | null | undefined {
  if (value === null) return null;
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) return undefined;
  return new Date(value).toISOString();
}

function parseCall(value: unknown): PocValidationCall {
  if (!isRecord(value)) throw new PocValidationError("unavailable");
  const startedAt = nullableTimestamp(value.started_at);
  const duration = integer(value.duration_seconds);
  const userTurns = integer(value.user_turn_count);
  const aiTurns = integer(value.ai_turn_count);
  const sequence = integer(value.call_sequence_number);
  if (
    typeof value.conversation_id !== "string"
    || !UUID_PATTERN.test(value.conversation_id)
    || !startedAt
    || duration === undefined
    || userTurns === undefined
    || aiTurns === undefined
    || sequence === undefined
    || sequence < 1
    || (value.initiated_by !== "mimoria" && value.initiated_by !== "user")
    || typeof value.explicit_positive !== "boolean"
    || typeof value.wants_to_talk_again !== "boolean"
    || typeof value.ai_rejection !== "boolean"
    || typeof value.asked_if_ai !== "boolean"
    || typeof value.requested_stop_contact !== "boolean"
  ) throw new PocValidationError("unavailable");
  return {
    conversation_id: value.conversation_id,
    started_at: startedAt,
    duration_seconds: duration,
    user_turn_count: userTurns,
    ai_turn_count: aiTurns,
    call_sequence_number: sequence,
    initiated_by: value.initiated_by,
    explicit_positive: value.explicit_positive,
    wants_to_talk_again: value.wants_to_talk_again,
    ai_rejection: value.ai_rejection,
    asked_if_ai: value.asked_if_ai,
    requested_stop_contact: value.requested_stop_contact,
  };
}

function parseSummary(value: unknown): PocValidationSummary {
  if (!isRecord(value) || !Array.isArray(value.calls)) {
    throw new PocValidationError("unavailable");
  }
  const firstCallAt = nullableTimestamp(value.first_call_at);
  const latestCallAt = nullableTimestamp(value.latest_call_at);
  const numberKeys = [
    "total_calls", "calls_last_7d", "calls_last_30d", "total_duration_seconds",
    "average_duration_seconds", "user_initiated_calls", "explicit_positive_calls",
    "wants_to_talk_again_calls", "ai_rejection_calls", "asked_if_ai_calls",
    "requested_stop_contact_calls",
  ] as const;
  const numbers = Object.fromEntries(numberKeys.map((key) => [key, integer(value[key])])) as Record<typeof numberKeys[number], number | undefined>;
  if (
    typeof value.person_id !== "string"
    || !UUID_PATTERN.test(value.person_id)
    || (value.contact_preference !== "active" && value.contact_preference !== "paused_by_user")
    || firstCallAt === undefined
    || latestCallAt === undefined
    || Object.values(numbers).some((item) => item === undefined)
  ) throw new PocValidationError("unavailable");
  return {
    person_id: value.person_id,
    contact_preference: value.contact_preference,
    total_calls: numbers.total_calls!,
    first_call_at: firstCallAt,
    latest_call_at: latestCallAt,
    calls_last_7d: numbers.calls_last_7d!,
    calls_last_30d: numbers.calls_last_30d!,
    total_duration_seconds: numbers.total_duration_seconds!,
    average_duration_seconds: numbers.average_duration_seconds!,
    user_initiated_calls: numbers.user_initiated_calls!,
    explicit_positive_calls: numbers.explicit_positive_calls!,
    wants_to_talk_again_calls: numbers.wants_to_talk_again_calls!,
    ai_rejection_calls: numbers.ai_rejection_calls!,
    asked_if_ai_calls: numbers.asked_if_ai_calls!,
    requested_stop_contact_calls: numbers.requested_stop_contact_calls!,
    calls: value.calls.map(parseCall),
  };
}

export async function getPocValidation(
  config: { supabaseUrl: string; supabaseSecretKey: string },
  authUserId: string,
  personId: string | null,
  options: { fetchImpl?: typeof fetch } = {},
): Promise<PocValidationSummary> {
  if (
    !config.supabaseUrl
    || !config.supabaseSecretKey
    || !UUID_PATTERN.test(authUserId)
    || (personId !== null && !UUID_PATTERN.test(personId))
  ) throw new PocValidationError("not_configured");
  let url: URL;
  try {
    url = new URL("rest/v1/rpc/get_mimoria_poc_validation", config.supabaseUrl.endsWith("/")
      ? config.supabaseUrl
      : `${config.supabaseUrl}/`);
    if (url.protocol !== "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
      throw new PocValidationError("not_configured");
    }
  } catch {
    throw new PocValidationError("not_configured");
  }
  let response: Response;
  try {
    response = await (options.fetchImpl ?? fetch)(url, {
      method: "POST",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        apikey: config.supabaseSecretKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        target_auth_user_id: authUserId,
        target_person_id: personId,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new PocValidationError("unavailable");
  }
  if (!response.ok) {
    try {
      const body = await response.json() as { message?: unknown };
      if (body.message === "family_account_not_found" || body.message === "family_person_not_found") {
        throw new PocValidationError("forbidden");
      }
    } catch (error) {
      if (error instanceof PocValidationError) throw error;
    }
    throw new PocValidationError("unavailable");
  }
  try {
    return parseSummary(await response.json() as unknown);
  } catch (error) {
    if (error instanceof PocValidationError) throw error;
    throw new PocValidationError("unavailable");
  }
}
