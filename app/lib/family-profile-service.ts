import type {
  FamilyProfilePayload,
  FamilyProfileUpdateInput,
} from "../types/family-care";
import type { FamilyHomeConfig, FamilyHomeTarget } from "./family-home-service";

const REQUEST_TIMEOUT_MS = 5_000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PHONE_PATTERN = /^[0-9０-９+＋()（）\-‐‑‒–—\s]*$/u;

const INPUT_KEYS = new Set([
  "display_name",
  "full_name",
  "relationship_label",
  "birth_date",
  "gender_label",
  "phone_number",
  "location",
  "interests",
  "favorite_topics",
  "routines",
  "shared_memories",
]);

const PROFILE_SELECT = [
  "id",
  "family_id",
  "elderly_user_id",
  "display_name",
  "full_name",
  "relationship_label",
  "birth_date",
  "gender_label",
  "phone_number",
  "location",
  "interests",
  "favorite_topics",
  "routines",
  "shared_memories",
  "private_memory_count",
].join(",");

type FamilyProfileRow = {
  id: string;
  family_id: string;
  elderly_user_id: string;
  display_name: string;
  full_name: string;
  relationship_label: string;
  birth_date: string | null;
  gender_label: string;
  phone_number: string;
  location: string;
  interests: string[];
  favorite_topics: string[];
  routines: string[];
  shared_memories: string[];
  private_memory_count: number;
};

export class FamilyProfileConfigurationError extends Error {}
export class FamilyProfileNotFoundError extends Error {}
export class FamilyProfileStoreError extends Error {}
export class FamilyProfileValidationError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

function normalizeText(
  value: unknown,
  maxLength: number,
  options: { required?: boolean; phone?: boolean } = {},
) {
  if (
    typeof value !== "string"
    || Array.from(value).some((character) => {
      const codePoint = character.codePointAt(0) ?? 0;
      return codePoint <= 31 || codePoint === 127;
    })
  ) {
    throw new FamilyProfileValidationError();
  }
  const normalized = value.trim();
  if (
    normalized.length > maxLength
    || (options.required && normalized.length === 0)
    || (options.phone && !PHONE_PATTERN.test(normalized))
  ) {
    throw new FamilyProfileValidationError();
  }
  return normalized;
}

function normalizeList(
  value: unknown,
  maxItems: number,
  maxItemLength: number,
) {
  if (!Array.isArray(value) || value.length > maxItems) {
    throw new FamilyProfileValidationError();
  }
  const result = value.map((item) => normalizeText(item, maxItemLength, { required: true }));
  if (new Set(result).size !== result.length) throw new FamilyProfileValidationError();
  return result;
}

function normalizeBirthDate(value: unknown) {
  if (value === null) return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new FamilyProfileValidationError();
  }
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year
    || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day
    || value < "1900-01-01"
    || value > new Date().toISOString().slice(0, 10)
  ) {
    throw new FamilyProfileValidationError();
  }
  return value;
}

export function parseFamilyProfileUpdate(value: unknown): FamilyProfileUpdateInput {
  if (
    !isRecord(value)
    || Object.keys(value).length !== INPUT_KEYS.size
    || Object.keys(value).some((key) => !INPUT_KEYS.has(key))
    || [...INPUT_KEYS].some((key) => !(key in value))
  ) {
    throw new FamilyProfileValidationError();
  }

  return {
    display_name: normalizeText(value.display_name, 120, { required: true }),
    full_name: normalizeText(value.full_name, 120),
    relationship_label: normalizeText(value.relationship_label, 60),
    birth_date: normalizeBirthDate(value.birth_date),
    gender_label: normalizeText(value.gender_label, 40),
    phone_number: normalizeText(value.phone_number, 32, { phone: true }),
    location: normalizeText(value.location, 160),
    interests: normalizeList(value.interests, 12, 50),
    favorite_topics: normalizeList(value.favorite_topics, 12, 50),
    routines: normalizeList(value.routines, 20, 160),
    shared_memories: normalizeList(value.shared_memories, 20, 200),
  };
}

function validateConfig(config: FamilyHomeConfig) {
  if (!config.supabaseUrl || !config.supabaseSecretKey) {
    throw new FamilyProfileConfigurationError();
  }
  try {
    const url = new URL(config.supabaseUrl);
    if (url.protocol !== "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
      throw new FamilyProfileConfigurationError();
    }
  } catch (error) {
    if (error instanceof FamilyProfileConfigurationError) throw error;
    throw new FamilyProfileConfigurationError();
  }
}

function validateTarget(target: FamilyHomeTarget) {
  if (!isUuid(target.familyId) || !isUuid(target.personId) || !isUuid(target.elderlyUserId)) {
    throw new FamilyProfileNotFoundError();
  }
}

function serviceUrl(config: FamilyHomeConfig, path: string) {
  const base = config.supabaseUrl.endsWith("/") ? config.supabaseUrl : `${config.supabaseUrl}/`;
  return new URL(path, base);
}

function serviceHeaders(config: FamilyHomeConfig, json = false) {
  return {
    Accept: "application/json",
    apikey: config.supabaseSecretKey,
    ...(json ? { "Content-Type": "application/json" } : {}),
  };
}

async function upstreamMessage(response: Response) {
  try {
    const value = await response.json() as { message?: unknown };
    return typeof value.message === "string" ? value.message : "";
  } catch {
    return "";
  }
}

function validStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function parseProfileRow(value: unknown, target: FamilyHomeTarget): FamilyProfileRow {
  if (!isRecord(value)) throw new FamilyProfileStoreError();
  const row = value as Partial<FamilyProfileRow>;
  if (
    row.id !== target.personId
    || row.family_id !== target.familyId
    || row.elderly_user_id !== target.elderlyUserId
    || typeof row.display_name !== "string"
    || typeof row.full_name !== "string"
    || typeof row.relationship_label !== "string"
    || (row.birth_date !== null && typeof row.birth_date !== "string")
    || typeof row.gender_label !== "string"
    || typeof row.phone_number !== "string"
    || typeof row.location !== "string"
    || !validStringList(row.interests)
    || !validStringList(row.favorite_topics)
    || !validStringList(row.routines)
    || !validStringList(row.shared_memories)
    || !Number.isSafeInteger(row.private_memory_count)
    || Number(row.private_memory_count) < 0
  ) {
    throw new FamilyProfileStoreError();
  }
  return row as FamilyProfileRow;
}

function ageAtToday(birthDate: string | null) {
  if (!birthDate) return null;
  const [birthYear, birthMonth, birthDay] = birthDate.split("-").map(Number);
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const numberPart = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value);
  const todayYear = numberPart("year");
  const todayMonth = numberPart("month");
  const todayDay = numberPart("day");
  return todayYear - birthYear - (todayMonth < birthMonth || (todayMonth === birthMonth && todayDay < birthDay) ? 1 : 0);
}

function birthdayLabel(birthDate: string | null) {
  if (!birthDate) return "未登録";
  const [year, month, day] = birthDate.split("-").map(Number);
  return `${year}年${month}月${day}日`;
}

function toPayload(row: FamilyProfileRow): FamilyProfilePayload {
  return {
    care_recipient: {
      id: row.id,
      display_name: row.display_name,
      relationship_label: row.relationship_label,
      avatar_initial: Array.from(row.display_name)[0] ?? "人",
      full_name: row.full_name,
      age: ageAtToday(row.birth_date),
      gender_label: row.gender_label,
      phone_number: row.phone_number,
      birthday: birthdayLabel(row.birth_date),
      birth_date: row.birth_date,
      location: row.location,
    },
    interests: row.interests,
    favorite_topics: row.favorite_topics,
    routines: row.routines,
    shared_memories: row.shared_memories,
    private_memory_count: row.private_memory_count,
  };
}

export async function getFamilyProfile(
  config: FamilyHomeConfig,
  target: FamilyHomeTarget,
  options: { fetchImpl?: typeof fetch } = {},
) {
  validateConfig(config);
  validateTarget(target);
  const url = serviceUrl(config, "rest/v1/person");
  url.searchParams.set("select", PROFILE_SELECT);
  url.searchParams.set("id", `eq.${target.personId}`);
  url.searchParams.set("family_id", `eq.${target.familyId}`);
  url.searchParams.set("elderly_user_id", `eq.${target.elderlyUserId}`);
  url.searchParams.set("limit", "1");

  let response: Response;
  try {
    response = await (options.fetchImpl ?? fetch)(url, {
      cache: "no-store",
      headers: serviceHeaders(config),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new FamilyProfileStoreError();
  }
  if (!response.ok) throw new FamilyProfileStoreError();

  let rows: unknown;
  try {
    rows = await response.json();
  } catch {
    throw new FamilyProfileStoreError();
  }
  if (!Array.isArray(rows) || rows.length !== 1) throw new FamilyProfileNotFoundError();
  return toPayload(parseProfileRow(rows[0], target));
}

export async function updateFamilyProfile(
  config: FamilyHomeConfig,
  target: FamilyHomeTarget,
  input: FamilyProfileUpdateInput,
  options: { fetchImpl?: typeof fetch } = {},
) {
  validateConfig(config);
  validateTarget(target);
  const url = serviceUrl(config, "rest/v1/rpc/update_family_profile");

  let response: Response;
  try {
    response = await (options.fetchImpl ?? fetch)(url, {
      method: "POST",
      cache: "no-store",
      headers: serviceHeaders(config, true),
      body: JSON.stringify({
        target_family_id: target.familyId,
        target_person_id: target.personId,
        target_elderly_user_id: target.elderlyUserId,
        target_display_name: input.display_name,
        target_full_name: input.full_name,
        target_relationship_label: input.relationship_label,
        target_birth_date: input.birth_date,
        target_gender_label: input.gender_label,
        target_phone_number: input.phone_number,
        target_location: input.location,
        target_interests: input.interests,
        target_favorite_topics: input.favorite_topics,
        target_routines: input.routines,
        target_shared_memories: input.shared_memories,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new FamilyProfileStoreError();
  }
  if (!response.ok) {
    if (await upstreamMessage(response) === "family_profile_not_found") {
      throw new FamilyProfileNotFoundError();
    }
    throw new FamilyProfileStoreError();
  }

  let rows: unknown;
  try {
    rows = await response.json();
  } catch {
    throw new FamilyProfileStoreError();
  }
  if (!Array.isArray(rows) || rows.length !== 1) throw new FamilyProfileStoreError();
  return toPayload(parseProfileRow(rows[0], target));
}
