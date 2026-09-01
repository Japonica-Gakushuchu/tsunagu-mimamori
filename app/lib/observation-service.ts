import {
  OBSERVATION_CATEGORIES,
  OBSERVATION_EVENT_VERSION,
  OBSERVATION_SOURCES,
  type ObservationCategory,
  type ObservationInput,
  type ObservationSource,
} from "../types/observation.js";

const REQUEST_TIMEOUT_MS = 5_000;
const MAX_EVENT_ID_LENGTH = 128;
const MAX_SUMMARY_LENGTH = 500;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EVENT_ID_PATTERN = /^[A-Za-z0-9._:-]+$/;
const INPUT_KEYS = new Set([
  "event_id",
  "event_version",
  "family_id",
  "person_id",
  "conversation_id",
  "category",
  "source",
  "summary",
  "numeric_value",
  "observed_at",
]);

export type ObservationStoreConfig = {
  supabaseUrl: string;
  supabaseSecretKey: string;
};

export class ObservationValidationError extends Error {
  constructor() {
    super("Observation payload is invalid");
    this.name = "ObservationValidationError";
  }
}

export class ObservationStoreConfigurationError extends Error {
  constructor() {
    super("Observation store is not configured");
    this.name = "ObservationStoreConfigurationError";
  }
}

export class ObservationStoreError extends Error {
  constructor(status: number) {
    super(`Observation persistence failed with HTTP ${status}`);
    this.name = "ObservationStoreError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

function isCategory(value: unknown): value is ObservationCategory {
  return typeof value === "string"
    && (OBSERVATION_CATEGORIES as readonly string[]).includes(value);
}

function isSource(value: unknown): value is ObservationSource {
  return typeof value === "string"
    && (OBSERVATION_SOURCES as readonly string[]).includes(value);
}

function normalizedTimestamp(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const timestamp = new Date(value);
  if (!Number.isFinite(timestamp.getTime())) return undefined;
  return timestamp.toISOString();
}

export function parseObservationInput(value: unknown): ObservationInput {
  if (!isRecord(value)) throw new ObservationValidationError();
  if (Object.keys(value).some((key) => !INPUT_KEYS.has(key))) {
    throw new ObservationValidationError();
  }

  const eventId = value.event_id;
  const summary = value.summary;
  const observedAt = normalizedTimestamp(value.observed_at);
  const conversationId = value.conversation_id;
  const numericValue = value.numeric_value;

  if (
    typeof eventId !== "string"
    || eventId.length < 1
    || eventId.length > MAX_EVENT_ID_LENGTH
    || !EVENT_ID_PATTERN.test(eventId)
    || value.event_version !== OBSERVATION_EVENT_VERSION
    || !isUuid(value.family_id)
    || !isUuid(value.person_id)
    || (conversationId !== undefined && !isUuid(conversationId))
    || !isCategory(value.category)
    || !isSource(value.source)
    || typeof summary !== "string"
    || summary.trim().length < 1
    || summary.length > MAX_SUMMARY_LENGTH
    || (numericValue !== undefined
      && (typeof numericValue !== "number" || !Number.isFinite(numericValue)))
    || !observedAt
  ) {
    throw new ObservationValidationError();
  }

  return {
    event_id: eventId,
    event_version: OBSERVATION_EVENT_VERSION,
    family_id: value.family_id,
    person_id: value.person_id,
    ...(conversationId ? { conversation_id: conversationId } : {}),
    category: value.category,
    source: value.source,
    summary: summary.trim(),
    ...(numericValue !== undefined ? { numeric_value: numericValue } : {}),
    observed_at: observedAt,
  };
}

function validatedSupabaseUrl(value: string) {
  try {
    const url = new URL(value.endsWith("/") ? value : `${value}/`);
    if (url.protocol !== "https:" && url.hostname !== "127.0.0.1" && url.hostname !== "localhost") {
      throw new ObservationStoreConfigurationError();
    }
    return url;
  } catch (error) {
    if (error instanceof ObservationStoreConfigurationError) throw error;
    throw new ObservationStoreConfigurationError();
  }
}

export async function saveObservation(
  config: ObservationStoreConfig,
  input: ObservationInput,
  options: { fetchImpl?: typeof fetch } = {},
) {
  if (!config.supabaseUrl || !config.supabaseSecretKey) {
    throw new ObservationStoreConfigurationError();
  }

  const url = new URL("rest/v1/observation", validatedSupabaseUrl(config.supabaseUrl));
  url.searchParams.set("on_conflict", "source_event_id");

  const body = {
    source_event_id: input.event_id,
    event_version: input.event_version,
    family_id: input.family_id,
    person_id: input.person_id,
    ...(input.conversation_id ? { conversation_id: input.conversation_id } : {}),
    category: input.category,
    source: input.source,
    summary: input.summary,
    ...(input.numeric_value !== undefined ? { numeric_value: input.numeric_value } : {}),
    observed_at: input.observed_at,
    updated_at: new Date().toISOString(),
  };

  let response: Response;
  try {
    response = await (options.fetchImpl ?? fetch)(url, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal",
        apikey: config.supabaseSecretKey,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new ObservationStoreError(0);
  }

  if (!response.ok) throw new ObservationStoreError(response.status);
}
