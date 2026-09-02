const REQUEST_TIMEOUT_MS = 5_000;
const MAX_SUMMARY_CHARACTERS = 100;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const INPUT_KEYS = new Set([
  "event_version",
  "conversation_id",
  "family_id",
  "person_id",
  "conversation_at",
  "interactions",
]);
const INTERACTION_KEYS = new Set([
  "context_id",
  "discussed",
  "user_response_observed",
  "user_declined_topic",
  "family_shareable",
  "summary",
]);

export const FAMILY_CONTEXT_INTERACTIONS_EVENT_VERSION =
  "family_context.interactions.v1" as const;

export type FamilyContextInteractionInput = {
  event_version: typeof FAMILY_CONTEXT_INTERACTIONS_EVENT_VERSION;
  conversation_id: string;
  family_id: string;
  person_id: string;
  conversation_at: string;
  interactions: Array<{
    context_id: string;
    discussed: true;
    user_response_observed: true;
    user_declined_topic: boolean;
    family_shareable: true;
    summary: string;
  }>;
};

export class FamilyContextInteractionValidationError extends Error {}
export class FamilyContextInteractionConfigurationError extends Error {}
export class FamilyContextInteractionStoreError extends Error {
  readonly reason: "invalid_reference" | "unavailable";

  constructor(reason: "invalid_reference" | "unavailable") {
    super(`Family context interaction store failed: ${reason}`);
    this.name = "FamilyContextInteractionStoreError";
    this.reason = reason;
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

function timestamp(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : undefined;
}

export function parseFamilyContextInteractionInput(
  value: unknown,
): FamilyContextInteractionInput {
  if (!isRecord(value) || !hasOnlyKeys(value, INPUT_KEYS)) {
    throw new FamilyContextInteractionValidationError();
  }
  const conversationAt = timestamp(value.conversation_at);
  if (
    value.event_version !== FAMILY_CONTEXT_INTERACTIONS_EVENT_VERSION
    || !isUuid(value.conversation_id)
    || !isUuid(value.family_id)
    || !isUuid(value.person_id)
    || !conversationAt
    || !Array.isArray(value.interactions)
    || value.interactions.length < 1
    || value.interactions.length > 5
  ) {
    throw new FamilyContextInteractionValidationError();
  }

  const seenContextIds = new Set<string>();
  const interactions = value.interactions.map((candidate) => {
    if (!isRecord(candidate) || !hasOnlyKeys(candidate, INTERACTION_KEYS)) {
      throw new FamilyContextInteractionValidationError();
    }
    const summary = typeof candidate.summary === "string"
      ? candidate.summary.trim()
      : "";
    if (
      !isUuid(candidate.context_id)
      || seenContextIds.has(candidate.context_id)
      || candidate.discussed !== true
      || candidate.user_response_observed !== true
      || (
        candidate.user_declined_topic !== undefined
        && typeof candidate.user_declined_topic !== "boolean"
      )
      || candidate.family_shareable !== true
      || [...summary].length < 1
      || [...summary].length > MAX_SUMMARY_CHARACTERS
    ) {
      throw new FamilyContextInteractionValidationError();
    }
    seenContextIds.add(candidate.context_id);
    return {
      context_id: candidate.context_id,
      discussed: true as const,
      user_response_observed: true as const,
      user_declined_topic: candidate.user_declined_topic === true,
      family_shareable: true as const,
      summary,
    };
  });

  return {
    event_version: FAMILY_CONTEXT_INTERACTIONS_EVENT_VERSION,
    conversation_id: value.conversation_id,
    family_id: value.family_id,
    person_id: value.person_id,
    conversation_at: conversationAt,
    interactions,
  };
}

function validatedSupabaseUrl(config: {
  supabaseUrl: string;
  supabaseSecretKey: string;
}): URL {
  if (!config.supabaseUrl || !config.supabaseSecretKey) {
    throw new FamilyContextInteractionConfigurationError();
  }
  try {
    const url = new URL(
      config.supabaseUrl.endsWith("/")
        ? config.supabaseUrl
        : `${config.supabaseUrl}/`,
    );
    if (
      url.protocol !== "https:"
      && url.hostname !== "localhost"
      && url.hostname !== "127.0.0.1"
    ) {
      throw new FamilyContextInteractionConfigurationError();
    }
    return url;
  } catch (error) {
    if (error instanceof FamilyContextInteractionConfigurationError) throw error;
    throw new FamilyContextInteractionConfigurationError();
  }
}

export async function saveFamilyContextInteractions(
  config: { supabaseUrl: string; supabaseSecretKey: string },
  input: FamilyContextInteractionInput,
  options: { fetchImpl?: typeof fetch } = {},
): Promise<number> {
  const url = new URL(
    "rest/v1/rpc/ingest_family_context_interactions",
    validatedSupabaseUrl(config),
  );
  let response: Response;
  try {
    response = await (options.fetchImpl ?? fetch)(url, {
      method: "POST",
      headers: {
        Accept: "application/json",
        apikey: config.supabaseSecretKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        target_family_id: input.family_id,
        target_person_id: input.person_id,
        target_conversation_id: input.conversation_id,
        target_conversation_at: input.conversation_at,
        target_interactions: input.interactions,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new FamilyContextInteractionStoreError("unavailable");
  }

  if (!response.ok) {
    try {
      const body = await response.json() as { message?: unknown };
      if (
        body.message === "family_context_not_owned"
        || body.message === "family_context_conversation_not_owned"
      ) {
        throw new FamilyContextInteractionStoreError("invalid_reference");
      }
    } catch (error) {
      if (error instanceof FamilyContextInteractionStoreError) throw error;
    }
    throw new FamilyContextInteractionStoreError("unavailable");
  }

  let stored: unknown;
  try {
    stored = await response.json() as unknown;
  } catch {
    throw new FamilyContextInteractionStoreError("unavailable");
  }
  if (stored !== input.interactions.length) {
    throw new FamilyContextInteractionStoreError("unavailable");
  }
  return stored;
}
