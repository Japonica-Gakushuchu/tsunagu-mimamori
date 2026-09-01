const REQUEST_TIMEOUT_MS = 5_000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const INPUT_KEYS = new Set([
  "family_id",
  "family_display_name",
  "person_id",
  "person_display_name",
  "elderly_user_id",
]);

export type FamilyPersonInput = {
  family_id: string;
  family_display_name: string;
  person_id: string;
  person_display_name: string;
  elderly_user_id?: string;
};

export class FamilyPersonValidationError extends Error {}
export class FamilyPersonConfigurationError extends Error {}
export class FamilyPersonStoreError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

function displayName(value: unknown) {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim();
  return normalized.length >= 1 && normalized.length <= 120 ? normalized : undefined;
}

export function parseFamilyPersonInput(value: unknown): FamilyPersonInput {
  if (!isRecord(value) || Object.keys(value).some((key) => !INPUT_KEYS.has(key))) {
    throw new FamilyPersonValidationError();
  }
  const familyDisplayName = displayName(value.family_display_name);
  const personDisplayName = displayName(value.person_display_name);
  if (
    !isUuid(value.family_id)
    || !familyDisplayName
    || !isUuid(value.person_id)
    || !personDisplayName
    || (value.elderly_user_id !== undefined && !isUuid(value.elderly_user_id))
  ) {
    throw new FamilyPersonValidationError();
  }
  return {
    family_id: value.family_id,
    family_display_name: familyDisplayName,
    person_id: value.person_id,
    person_display_name: personDisplayName,
    ...(value.elderly_user_id ? { elderly_user_id: value.elderly_user_id } : {}),
  };
}

export async function provisionFamilyPerson(
  config: { supabaseUrl: string; supabaseSecretKey: string },
  input: FamilyPersonInput,
  options: { fetchImpl?: typeof fetch } = {},
) {
  if (!config.supabaseUrl || !config.supabaseSecretKey) {
    throw new FamilyPersonConfigurationError();
  }
  let baseUrl: URL;
  try {
    baseUrl = new URL(config.supabaseUrl.endsWith("/") ? config.supabaseUrl : `${config.supabaseUrl}/`);
    if (baseUrl.protocol !== "https:" && baseUrl.hostname !== "localhost" && baseUrl.hostname !== "127.0.0.1") {
      throw new FamilyPersonConfigurationError();
    }
  } catch (error) {
    if (error instanceof FamilyPersonConfigurationError) throw error;
    throw new FamilyPersonConfigurationError();
  }

  let result: Response;
  try {
    result = await (options.fetchImpl ?? fetch)(
      new URL("rest/v1/rpc/provision_family_person", baseUrl),
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          apikey: config.supabaseSecretKey,
        },
        body: JSON.stringify({
          target_family_id: input.family_id,
          target_family_display_name: input.family_display_name,
          target_person_id: input.person_id,
          target_person_display_name: input.person_display_name,
          target_elderly_user_id: input.elderly_user_id ?? null,
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      },
    );
  } catch {
    throw new FamilyPersonStoreError();
  }
  if (!result.ok) throw new FamilyPersonStoreError();
}
