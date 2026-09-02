export const INTERNAL_FAMILY_CARE_SETTINGS_TIMEOUT_MS = 1_500;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const INPUT_KEYS = new Set(["family_id", "person_id"]);
const CALL_FREQUENCIES = new Set(["毎日", "週5回", "週3回", "週1回"]);
const CALL_TIME_WINDOWS = new Set(["9:00〜11:00", "13:00〜15:00", "17:00〜19:00"]);
const CALL_DURATIONS = new Set([3, 5, 10]);
const NO_ANSWER_ACTIONS = new Set(["10分後に再発信", "その日は再発信しない", "家族へ近況として通知"]);
const SPEAKING_SPEEDS = new Set(["slow", "normal", "fast"]);
const PERSONALITIES = new Set(["family_supporter", "good_listener", "calm_male", "friendly_female"]);
const VOICE_GENDERS = new Set(["female", "male"]);
const SHARE_LEVELS = new Set(["family_share", "ai_only", "confirm_before_share"]);

export type InternalFamilyCareSettingsInput = {
  family_id: string;
  person_id: string;
};

export type InternalFamilyCareSettings = {
  call: {
    frequency: "毎日" | "週5回" | "週3回" | "週1回";
    time_window: "9:00〜11:00" | "13:00〜15:00" | "17:00〜19:00";
    duration_minutes: 3 | 5 | 10;
    no_answer_action: "10分後に再発信" | "その日は再発信しない" | "家族へ近況として通知";
  };
  ai: {
    speaking_speed: "slow" | "normal" | "fast";
    personality: "family_supporter" | "good_listener" | "calm_male" | "friendly_female";
    voice_gender: "female" | "male";
  };
  privacy: {
    general_health: "family_share" | "ai_only" | "confirm_before_share";
    daily_life: "family_share" | "ai_only" | "confirm_before_share";
    personal_worries: "family_share" | "ai_only" | "confirm_before_share";
    family_complaints: "family_share" | "ai_only" | "confirm_before_share";
    money: "family_share" | "ai_only" | "confirm_before_share";
    important_safety: "family_share" | "ai_only" | "confirm_before_share";
  };
};

export class InternalFamilyCareSettingsValidationError extends Error {}
export class InternalFamilyCareSettingsConfigurationError extends Error {}
export class InternalFamilyCareSettingsStoreError extends Error {
  readonly reason: "forbidden" | "unavailable";

  constructor(reason: "forbidden" | "unavailable") {
    super(`Internal family care settings store failed: ${reason}`);
    this.name = "InternalFamilyCareSettingsStoreError";
    this.reason = reason;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

function member<T>(value: unknown, values: ReadonlySet<T>): value is T {
  return values.has(value as T);
}

export function parseInternalFamilyCareSettingsInput(
  value: unknown,
): InternalFamilyCareSettingsInput {
  if (
    !isRecord(value)
    || Object.keys(value).some((key) => !INPUT_KEYS.has(key))
    || !isUuid(value.family_id)
    || !isUuid(value.person_id)
  ) {
    throw new InternalFamilyCareSettingsValidationError();
  }
  return { family_id: value.family_id, person_id: value.person_id };
}

function validateConfig(config: {
  supabaseUrl: string;
  supabaseSecretKey: string;
}): URL {
  if (!config.supabaseUrl || !config.supabaseSecretKey) {
    throw new InternalFamilyCareSettingsConfigurationError();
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
      throw new InternalFamilyCareSettingsConfigurationError();
    }
    return baseUrl;
  } catch (error) {
    if (error instanceof InternalFamilyCareSettingsConfigurationError) throw error;
    throw new InternalFamilyCareSettingsConfigurationError();
  }
}

function parseSettings(value: unknown): InternalFamilyCareSettings {
  if (!Array.isArray(value) || value.length !== 1 || !isRecord(value[0])) {
    throw new InternalFamilyCareSettingsStoreError("unavailable");
  }
  const row = value[0];
  if (
    !member(row.call_frequency, CALL_FREQUENCIES)
    || !member(row.call_time_window, CALL_TIME_WINDOWS)
    || !member(row.call_duration_minutes, CALL_DURATIONS)
    || !member(row.no_answer_action, NO_ANSWER_ACTIONS)
    || !member(row.speaking_speed, SPEAKING_SPEEDS)
    || !member(row.personality, PERSONALITIES)
    || !member(row.voice_gender, VOICE_GENDERS)
    || !member(row.general_health_share_level, SHARE_LEVELS)
    || !member(row.daily_life_share_level, SHARE_LEVELS)
    || !member(row.personal_worries_share_level, SHARE_LEVELS)
    || !member(row.family_complaints_share_level, SHARE_LEVELS)
    || !member(row.money_share_level, SHARE_LEVELS)
    || !member(row.important_safety_share_level, SHARE_LEVELS)
  ) {
    throw new InternalFamilyCareSettingsStoreError("unavailable");
  }

  return {
    call: {
      frequency: row.call_frequency as InternalFamilyCareSettings["call"]["frequency"],
      time_window: row.call_time_window as InternalFamilyCareSettings["call"]["time_window"],
      duration_minutes: row.call_duration_minutes as InternalFamilyCareSettings["call"]["duration_minutes"],
      no_answer_action: row.no_answer_action as InternalFamilyCareSettings["call"]["no_answer_action"],
    },
    ai: {
      speaking_speed: row.speaking_speed as InternalFamilyCareSettings["ai"]["speaking_speed"],
      personality: row.personality as InternalFamilyCareSettings["ai"]["personality"],
      voice_gender: row.voice_gender as InternalFamilyCareSettings["ai"]["voice_gender"],
    },
    privacy: {
      general_health: row.general_health_share_level as InternalFamilyCareSettings["privacy"]["general_health"],
      daily_life: row.daily_life_share_level as InternalFamilyCareSettings["privacy"]["daily_life"],
      personal_worries: row.personal_worries_share_level as InternalFamilyCareSettings["privacy"]["personal_worries"],
      family_complaints: row.family_complaints_share_level as InternalFamilyCareSettings["privacy"]["family_complaints"],
      money: row.money_share_level as InternalFamilyCareSettings["privacy"]["money"],
      important_safety: row.important_safety_share_level as InternalFamilyCareSettings["privacy"]["important_safety"],
    },
  };
}

export async function readInternalFamilyCareSettings(
  config: { supabaseUrl: string; supabaseSecretKey: string },
  input: InternalFamilyCareSettingsInput,
  options: { fetchImpl?: typeof fetch } = {},
): Promise<InternalFamilyCareSettings> {
  const baseUrl = validateConfig(config);
  let response: Response;
  try {
    response = await (options.fetchImpl ?? fetch)(
      new URL("rest/v1/rpc/read_family_care_settings_for_subject", baseUrl),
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
        signal: AbortSignal.timeout(INTERNAL_FAMILY_CARE_SETTINGS_TIMEOUT_MS),
      },
    );
  } catch {
    throw new InternalFamilyCareSettingsStoreError("unavailable");
  }

  if (!response.ok) {
    try {
      const body = await response.json() as { message?: unknown };
      if (body.message === "family_person_not_found") {
        throw new InternalFamilyCareSettingsStoreError("forbidden");
      }
    } catch (error) {
      if (error instanceof InternalFamilyCareSettingsStoreError) throw error;
    }
    throw new InternalFamilyCareSettingsStoreError("unavailable");
  }
  try {
    return parseSettings(await response.json() as unknown);
  } catch (error) {
    if (error instanceof InternalFamilyCareSettingsStoreError) throw error;
    throw new InternalFamilyCareSettingsStoreError("unavailable");
  }
}
