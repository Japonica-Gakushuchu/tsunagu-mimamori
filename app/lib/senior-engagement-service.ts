const REQUEST_TIMEOUT_MS = 5_000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const START_KEYS = new Set([
  "event_version", "conversation_id", "family_id", "person_id",
  "initiated_by", "started_at", "intro_policy_version",
  "conversation_policy_version",
]);
const METRICS_KEYS = new Set([
  "event_version", "conversation_id", "family_id", "person_id", "started_at",
  "ended_at", "duration_seconds", "user_turn_count", "ai_turn_count",
  "explicit_goodbye_observed", "ended_after_explicit_goodbye", "abrupt_ending",
  "repeat_request_count", "interruption_overlap_count",
  "family_context_available_count", "call_sequence_number", "initiated_by",
  "intro_policy_version", "conversation_policy_version", "ai_identity_signals",
  "engagement_signals",
]);
const IDENTITY_KEYS = new Set([
  "asked_who_are_you", "asked_if_ai", "ai_identity_confusion", "ai_rejection",
]);
const ENGAGEMENT_KEYS = new Set([
  "explicit_positive", "explicit_negative", "wants_to_talk_again",
  "wants_longer_conversation", "conversation_burden", "requested_stop_contact",
]);

type SignalRecord = Record<string, boolean>;

export type SeniorEngagementCallStartInput = {
  event_version: "senior_engagement.call_started.v1";
  conversation_id: string;
  family_id: string;
  person_id: string;
  initiated_by: "mimoria" | "user";
  started_at: string;
  intro_policy_version: string;
  conversation_policy_version: string;
};

export type SeniorEngagementMetricsInput = {
  event_version: "senior_engagement.call_completed.v1";
  conversation_id: string;
  family_id: string;
  person_id: string;
  started_at: string;
  ended_at: string;
  duration_seconds: number;
  user_turn_count: number;
  ai_turn_count: number;
  explicit_goodbye_observed: boolean;
  ended_after_explicit_goodbye: boolean;
  abrupt_ending: boolean;
  repeat_request_count: number;
  interruption_overlap_count: number;
  family_context_available_count: number;
  call_sequence_number: number;
  initiated_by: "mimoria" | "user";
  intro_policy_version: string;
  conversation_policy_version: string;
  ai_identity_signals: SignalRecord;
  engagement_signals: SignalRecord;
};

export class SeniorEngagementValidationError extends Error {}
export class SeniorEngagementConfigurationError extends Error {}
export class SeniorEngagementStoreError extends Error {
  readonly reason: "invalid_reference" | "unavailable";
  constructor(reason: SeniorEngagementStoreError["reason"]) {
    super(`Senior engagement store failed: ${reason}`);
    this.name = "SeniorEngagementStoreError";
    this.reason = reason;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function onlyKeys(value: Record<string, unknown>, keys: ReadonlySet<string>) {
  return Object.keys(value).length === keys.size
    && Object.keys(value).every((key) => keys.has(key));
}

function uuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

function timestamp(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : undefined;
}

function version(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim();
  return [...normalized].length >= 1 && [...normalized].length <= 64
    ? normalized
    : undefined;
}

function nonnegativeInteger(value: unknown, maximum = Number.MAX_SAFE_INTEGER) {
  return Number.isInteger(value) && Number(value) >= 0 && Number(value) <= maximum
    ? Number(value)
    : undefined;
}

function parseSignals(value: unknown, keys: ReadonlySet<string>): SignalRecord {
  if (!isRecord(value) || !onlyKeys(value, keys)) {
    throw new SeniorEngagementValidationError();
  }
  const output: SignalRecord = {};
  for (const key of keys) {
    if (typeof value[key] !== "boolean") {
      throw new SeniorEngagementValidationError();
    }
    output[key] = value[key];
  }
  return output;
}

export function parseSeniorEngagementCallStart(
  value: unknown,
): SeniorEngagementCallStartInput {
  if (!isRecord(value) || !onlyKeys(value, START_KEYS)) {
    throw new SeniorEngagementValidationError();
  }
  const startedAt = timestamp(value.started_at);
  const introVersion = version(value.intro_policy_version);
  const conversationVersion = version(value.conversation_policy_version);
  if (
    value.event_version !== "senior_engagement.call_started.v1"
    || !uuid(value.conversation_id)
    || !uuid(value.family_id)
    || !uuid(value.person_id)
    || (value.initiated_by !== "mimoria" && value.initiated_by !== "user")
    || !startedAt
    || !introVersion
    || !conversationVersion
  ) {
    throw new SeniorEngagementValidationError();
  }
  return {
    event_version: "senior_engagement.call_started.v1",
    conversation_id: value.conversation_id,
    family_id: value.family_id,
    person_id: value.person_id,
    initiated_by: value.initiated_by,
    started_at: startedAt,
    intro_policy_version: introVersion,
    conversation_policy_version: conversationVersion,
  };
}

export function parseSeniorEngagementMetrics(
  value: unknown,
): SeniorEngagementMetricsInput {
  if (!isRecord(value) || !onlyKeys(value, METRICS_KEYS)) {
    throw new SeniorEngagementValidationError();
  }
  const startedAt = timestamp(value.started_at);
  const endedAt = timestamp(value.ended_at);
  const duration = nonnegativeInteger(value.duration_seconds);
  const userTurns = nonnegativeInteger(value.user_turn_count);
  const aiTurns = nonnegativeInteger(value.ai_turn_count);
  const repeats = nonnegativeInteger(value.repeat_request_count);
  const interruptions = nonnegativeInteger(value.interruption_overlap_count);
  const familyContextCount = nonnegativeInteger(value.family_context_available_count, 5);
  const sequence = nonnegativeInteger(value.call_sequence_number);
  const introVersion = version(value.intro_policy_version);
  const conversationVersion = version(value.conversation_policy_version);
  const booleanKeys = [
    "explicit_goodbye_observed", "ended_after_explicit_goodbye", "abrupt_ending",
  ] as const;
  if (
    value.event_version !== "senior_engagement.call_completed.v1"
    || !uuid(value.conversation_id)
    || !uuid(value.family_id)
    || !uuid(value.person_id)
    || !startedAt
    || !endedAt
    || Date.parse(endedAt) < Date.parse(startedAt)
    || duration === undefined
    || duration !== Math.floor((Date.parse(endedAt) - Date.parse(startedAt)) / 1_000)
    || userTurns === undefined
    || aiTurns === undefined
    || repeats === undefined
    || interruptions === undefined
    || familyContextCount === undefined
    || sequence === undefined
    || sequence < 1
    || (value.initiated_by !== "mimoria" && value.initiated_by !== "user")
    || !introVersion
    || !conversationVersion
    || booleanKeys.some((key) => typeof value[key] !== "boolean")
    || (value.ended_after_explicit_goodbye === true
      && value.explicit_goodbye_observed !== true)
  ) {
    throw new SeniorEngagementValidationError();
  }
  return {
    event_version: "senior_engagement.call_completed.v1",
    conversation_id: value.conversation_id,
    family_id: value.family_id,
    person_id: value.person_id,
    started_at: startedAt,
    ended_at: endedAt,
    duration_seconds: duration,
    user_turn_count: userTurns,
    ai_turn_count: aiTurns,
    explicit_goodbye_observed: value.explicit_goodbye_observed as boolean,
    ended_after_explicit_goodbye: value.ended_after_explicit_goodbye as boolean,
    abrupt_ending: value.abrupt_ending as boolean,
    repeat_request_count: repeats,
    interruption_overlap_count: interruptions,
    family_context_available_count: familyContextCount,
    call_sequence_number: sequence,
    initiated_by: value.initiated_by,
    intro_policy_version: introVersion,
    conversation_policy_version: conversationVersion,
    ai_identity_signals: parseSignals(value.ai_identity_signals, IDENTITY_KEYS),
    engagement_signals: parseSignals(value.engagement_signals, ENGAGEMENT_KEYS),
  };
}

function baseUrl(config: { supabaseUrl: string; supabaseSecretKey: string }) {
  if (!config.supabaseUrl || !config.supabaseSecretKey) {
    throw new SeniorEngagementConfigurationError();
  }
  try {
    const value = new URL(config.supabaseUrl.endsWith("/")
      ? config.supabaseUrl
      : `${config.supabaseUrl}/`);
    if (value.protocol !== "https:" && value.hostname !== "localhost" && value.hostname !== "127.0.0.1") {
      throw new SeniorEngagementConfigurationError();
    }
    return value;
  } catch (error) {
    if (error instanceof SeniorEngagementConfigurationError) throw error;
    throw new SeniorEngagementConfigurationError();
  }
}

async function rpc(
  config: { supabaseUrl: string; supabaseSecretKey: string },
  functionName: string,
  body: Record<string, unknown>,
  fetchImpl: typeof fetch,
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetchImpl(
      new URL(`rest/v1/rpc/${functionName}`, baseUrl(config)),
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          apikey: config.supabaseSecretKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      },
    );
  } catch {
    throw new SeniorEngagementStoreError("unavailable");
  }
  if (!response.ok) {
    try {
      const responseBody = await response.json() as { message?: unknown };
      if (
        responseBody.message === "family_person_not_found"
        || responseBody.message === "senior_engagement_conversation_not_owned"
      ) {
        throw new SeniorEngagementStoreError("invalid_reference");
      }
    } catch (error) {
      if (error instanceof SeniorEngagementStoreError) throw error;
    }
    throw new SeniorEngagementStoreError("unavailable");
  }
  try {
    return await response.json() as unknown;
  } catch {
    throw new SeniorEngagementStoreError("unavailable");
  }
}

export async function reserveSeniorEngagementCall(
  config: { supabaseUrl: string; supabaseSecretKey: string },
  input: SeniorEngagementCallStartInput,
  options: { fetchImpl?: typeof fetch } = {},
) {
  const value = await rpc(config, "reserve_senior_engagement_call", {
    target_conversation_id: input.conversation_id,
    target_family_id: input.family_id,
    target_person_id: input.person_id,
    target_initiated_by: input.initiated_by,
    target_started_at: input.started_at,
    target_intro_policy_version: input.intro_policy_version,
    target_conversation_policy_version: input.conversation_policy_version,
  }, options.fetchImpl ?? fetch);
  const row = Array.isArray(value) ? value[0] : undefined;
  if (
    !isRecord(row)
    || typeof row.accepted !== "boolean"
    || !Number.isInteger(row.call_sequence_number)
    || Number(row.call_sequence_number) < 1
    || (row.contact_preference !== "active" && row.contact_preference !== "paused_by_user")
  ) {
    throw new SeniorEngagementStoreError("unavailable");
  }
  return {
    accepted: row.accepted,
    call_sequence_number: Number(row.call_sequence_number),
    contact_preference: row.contact_preference,
  };
}

export async function saveSeniorEngagementMetrics(
  config: { supabaseUrl: string; supabaseSecretKey: string },
  input: SeniorEngagementMetricsInput,
  options: { fetchImpl?: typeof fetch } = {},
) {
  const identity = input.ai_identity_signals;
  const engagement = input.engagement_signals;
  const value = await rpc(config, "ingest_senior_engagement_call_metrics", {
    target_conversation_id: input.conversation_id,
    target_family_id: input.family_id,
    target_person_id: input.person_id,
    target_started_at: input.started_at,
    target_ended_at: input.ended_at,
    target_duration_seconds: input.duration_seconds,
    target_user_turn_count: input.user_turn_count,
    target_ai_turn_count: input.ai_turn_count,
    target_explicit_goodbye_observed: input.explicit_goodbye_observed,
    target_ended_after_explicit_goodbye: input.ended_after_explicit_goodbye,
    target_abrupt_ending: input.abrupt_ending,
    target_repeat_request_count: input.repeat_request_count,
    target_interruption_overlap_count: input.interruption_overlap_count,
    target_family_context_available_count: input.family_context_available_count,
    target_call_sequence_number: input.call_sequence_number,
    target_initiated_by: input.initiated_by,
    target_intro_policy_version: input.intro_policy_version,
    target_conversation_policy_version: input.conversation_policy_version,
    target_asked_who_are_you: identity.asked_who_are_you,
    target_asked_if_ai: identity.asked_if_ai,
    target_ai_identity_confusion: identity.ai_identity_confusion,
    target_ai_rejection: identity.ai_rejection,
    target_explicit_positive: engagement.explicit_positive,
    target_explicit_negative: engagement.explicit_negative,
    target_wants_to_talk_again: engagement.wants_to_talk_again,
    target_wants_longer_conversation: engagement.wants_longer_conversation,
    target_conversation_burden: engagement.conversation_burden,
    target_requested_stop_contact: engagement.requested_stop_contact,
  }, options.fetchImpl ?? fetch);
  if (!Number.isInteger(value) || Number(value) < 1) {
    throw new SeniorEngagementStoreError("unavailable");
  }
  return Number(value);
}
