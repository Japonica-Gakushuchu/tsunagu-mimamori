import {
  CALL_RESULT_DAILY_STATE_KEYS,
  CALL_RESULT_EVENT_VERSION,
  type CallResultInput,
} from "../types/call-result.js";

const REQUEST_TIMEOUT_MS = 5_000;
const MAX_SUMMARY_LENGTH = 2_000;
const MAX_STATE_SUMMARY_LENGTH = 500;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const INPUT_KEYS = new Set([
  "event_version",
  "conversation_id",
  "family_id",
  "person_id",
  "started_at",
  "ended_at",
  "summary",
  "overall_status",
  "daily_state",
  "ai_insight",
  "family_summary",
]);

export type CallResultStoreConfig = {
  supabaseUrl: string;
  supabaseSecretKey: string;
};

export class CallResultValidationError extends Error {
  constructor() {
    super("Call result payload is invalid");
    this.name = "CallResultValidationError";
  }
}

export class CallResultStoreConfigurationError extends Error {
  constructor() {
    super("Call result store is not configured");
    this.name = "CallResultStoreConfigurationError";
  }
}

export class CallResultStoreError extends Error {
  constructor(status: number) {
    super(`Call result persistence failed with HTTP ${status}`);
    this.name = "CallResultStoreError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(value: Record<string, unknown>, allowed: ReadonlySet<string>) {
  return Object.keys(value).every((key) => allowed.has(key));
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

function normalizedTimestamp(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const timestamp = new Date(value);
  return Number.isFinite(timestamp.getTime()) ? timestamp.toISOString() : undefined;
}

function validatedText(value: unknown, maximumLength: number) {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim();
  if (!normalized || [...normalized].length > maximumLength) return undefined;
  return normalized;
}

function parseDailyState(value: unknown): CallResultInput["daily_state"] {
  if (!isRecord(value)) throw new CallResultValidationError();
  const keys = new Set<string>(CALL_RESULT_DAILY_STATE_KEYS);
  if (!hasOnlyKeys(value, keys) || Object.keys(value).length !== keys.size) {
    throw new CallResultValidationError();
  }

  return Object.fromEntries(CALL_RESULT_DAILY_STATE_KEYS.map((key) => {
    const rawSummary = value[key];
    if (rawSummary === null) return [key, null];
    const summary = validatedText(rawSummary, MAX_STATE_SUMMARY_LENGTH);
    if (!summary) throw new CallResultValidationError();
    return [key, summary];
  })) as CallResultInput["daily_state"];
}

export function parseCallResultInput(value: unknown): CallResultInput {
  if (!isRecord(value) || !hasOnlyKeys(value, INPUT_KEYS)) {
    throw new CallResultValidationError();
  }

  const startedAt = normalizedTimestamp(value.started_at);
  const endedAt = normalizedTimestamp(value.ended_at);
  const summary = validatedText(value.summary, MAX_SUMMARY_LENGTH);
  const aiInsight = validatedText(value.ai_insight, MAX_SUMMARY_LENGTH);
  const familySummary = validatedText(value.family_summary, MAX_SUMMARY_LENGTH);
  if (
    value.event_version !== CALL_RESULT_EVENT_VERSION
    || !isUuid(value.conversation_id)
    || !isUuid(value.family_id)
    || !isUuid(value.person_id)
    || !startedAt
    || !endedAt
    || Date.parse(endedAt) < Date.parse(startedAt)
    || !summary
    || !aiInsight
    || !familySummary
    || !["normal", "attention", "review"].includes(String(value.overall_status))
  ) {
    throw new CallResultValidationError();
  }

  return {
    event_version: CALL_RESULT_EVENT_VERSION,
    conversation_id: value.conversation_id,
    family_id: value.family_id,
    person_id: value.person_id,
    started_at: startedAt,
    ended_at: endedAt,
    summary,
    overall_status: value.overall_status as CallResultInput["overall_status"],
    daily_state: parseDailyState(value.daily_state),
    ai_insight: aiInsight,
    family_summary: familySummary,
  };
}

function validatedSupabaseUrl(value: string) {
  try {
    const url = new URL(value.endsWith("/") ? value : `${value}/`);
    if (
      url.protocol !== "https:"
      && url.hostname !== "127.0.0.1"
      && url.hostname !== "localhost"
    ) {
      throw new CallResultStoreConfigurationError();
    }
    return url;
  } catch (error) {
    if (error instanceof CallResultStoreConfigurationError) throw error;
    throw new CallResultStoreConfigurationError();
  }
}

export async function saveCallResult(
  config: CallResultStoreConfig,
  input: CallResultInput,
  options: { fetchImpl?: typeof fetch } = {},
) {
  if (!config.supabaseUrl || !config.supabaseSecretKey) {
    throw new CallResultStoreConfigurationError();
  }

  const url = new URL(
    "rest/v1/rpc/ingest_call_result",
    validatedSupabaseUrl(config.supabaseUrl),
  );
  const body = {
    target_conversation_id: input.conversation_id,
    target_family_id: input.family_id,
    target_person_id: input.person_id,
    target_started_at: input.started_at,
    target_ended_at: input.ended_at,
    target_summary: input.summary,
    target_overall_status: input.overall_status,
    target_meal_status: input.daily_state.meal ?? "",
    target_sleep_status: input.daily_state.sleep ?? "",
    target_outing_status: input.daily_state.outing ?? "",
    target_mood_status: input.daily_state.mood ?? "",
    target_activity_status: input.daily_state.activity ?? "",
    target_physical_condition_status:
      input.daily_state.physical_condition ?? "",
    target_ai_insight: input.ai_insight,
    target_family_summary: input.family_summary,
  };

  const fetchImpl = options.fetchImpl ?? fetch;
  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        apikey: config.supabaseSecretKey,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new CallResultStoreError(0);
  }

  if (response.ok) return;
  if (response.status !== 404) {
    throw new CallResultStoreError(response.status);
  }

  // Vercel can deploy before the additive Supabase migration is applied.
  // Keep the four established Home fields updating through ownership-checked,
  // idempotent REST upserts. The RPC takes over automatically after migration.
  await saveCallResultCompatibility(config, input, fetchImpl);
}

async function saveCallResultCompatibility(
  config: CallResultStoreConfig,
  input: CallResultInput,
  fetchImpl: typeof fetch,
) {
  const baseUrl = validatedSupabaseUrl(config.supabaseUrl);
  const commonHeaders = {
    Accept: "application/json",
    "Content-Type": "application/json",
    apikey: config.supabaseSecretKey,
  };
  const personUrl = new URL("rest/v1/person", baseUrl);
  personUrl.searchParams.set("select", "elderly_user_id");
  personUrl.searchParams.set("id", `eq.${input.person_id}`);
  personUrl.searchParams.set("family_id", `eq.${input.family_id}`);
  personUrl.searchParams.set("limit", "1");

  const personResponse = await safeFetch(fetchImpl, personUrl, {
    headers: commonHeaders,
  });
  if (!personResponse.ok) throw new CallResultStoreError(personResponse.status);
  const people: unknown = await personResponse.json();
  const elderlyUserId = Array.isArray(people)
    && typeof people[0]?.elderly_user_id === "string"
    && isUuid(people[0].elderly_user_id)
    ? people[0].elderly_user_id
    : undefined;
  if (!elderlyUserId) throw new CallResultStoreError(409);

  const ownershipUrl = new URL("rest/v1/conversation", baseUrl);
  ownershipUrl.searchParams.set("select", "elderly_user_id");
  ownershipUrl.searchParams.set("id", `eq.${input.conversation_id}`);
  ownershipUrl.searchParams.set("limit", "1");
  const ownershipResponse = await safeFetch(fetchImpl, ownershipUrl, {
    headers: commonHeaders,
  });
  if (!ownershipResponse.ok) {
    throw new CallResultStoreError(ownershipResponse.status);
  }
  const conversations: unknown = await ownershipResponse.json();
  if (
    Array.isArray(conversations)
    && conversations[0]
    && conversations[0].elderly_user_id !== elderlyUserId
  ) {
    throw new CallResultStoreError(409);
  }

  const conversationUrl = new URL("rest/v1/conversation", baseUrl);
  conversationUrl.searchParams.set("on_conflict", "id");
  const conversationResponse = await safeFetch(fetchImpl, conversationUrl, {
    method: "POST",
    headers: {
      ...commonHeaders,
      Prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify({
      id: input.conversation_id,
      elderly_user_id: elderlyUserId,
      started_at: input.started_at,
      ended_at: input.ended_at,
      summary: input.summary,
    }),
  });
  if (!conversationResponse.ok) {
    throw new CallResultStoreError(conversationResponse.status);
  }

  const dailyStateUrl = new URL("rest/v1/daily_state", baseUrl);
  dailyStateUrl.searchParams.set("on_conflict", "id");
  const dailyStateResponse = await safeFetch(fetchImpl, dailyStateUrl, {
    method: "POST",
    headers: {
      ...commonHeaders,
      Prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify({
      id: input.conversation_id,
      elderly_user_id: elderlyUserId,
      conversation_id: input.conversation_id,
      observed_at: input.ended_at,
      overall_status: input.overall_status,
      meal_status: input.daily_state.meal ?? "",
      sleep_status: input.daily_state.sleep ?? "",
      outing_status: input.daily_state.outing ?? "",
      mood_status: input.daily_state.mood ?? "",
      ai_insight: input.ai_insight,
      family_summary: input.family_summary,
    }),
  });
  if (!dailyStateResponse.ok) {
    throw new CallResultStoreError(dailyStateResponse.status);
  }
}

async function safeFetch(
  fetchImpl: typeof fetch,
  input: URL,
  init: RequestInit,
) {
  try {
    return await fetchImpl(input, {
      ...init,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new CallResultStoreError(0);
  }
}
