import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const authUserA = "00000000-0000-4000-8000-0000000000a1";
const authUserB = "00000000-0000-4000-8000-0000000000b1";

const managedEnvironmentNames = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
];

function settingsRow(overrides = {}) {
  return {
    call_frequency: "週3回",
    call_time_window: "9:00〜11:00",
    call_duration_minutes: 5,
    no_answer_action: "10分後に再発信",
    speaking_speed: "normal",
    personality: "good_listener",
    voice_gender: "female",
    general_health_share_level: "family_share",
    daily_life_share_level: "family_share",
    personal_worries_share_level: "ai_only",
    family_complaints_share_level: "confirm_before_share",
    money_share_level: "ai_only",
    important_safety_share_level: "confirm_before_share",
    ...overrides,
  };
}

async function apiRequest(method = "GET", token, body) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("family-settings-api-test", `${process.pid}-${Date.now()}-${Math.random()}`);
  const { default: worker } = await import(workerUrl.href);
  const headers = { accept: "application/json" };
  if (token) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) headers["content-type"] = "application/json";
  return worker.fetch(
    new Request("http://localhost/api/family/settings", {
      method,
      headers,
      ...(body === undefined ? {} : { body: typeof body === "string" ? body : JSON.stringify(body) }),
    }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

function restoreEnvironment(saved) {
  for (const name of managedEnvironmentNames) {
    if (saved[name] === undefined) delete process.env[name];
    else process.env[name] = saved[name];
  }
}

function testEnvironment() {
  const originalFetch = globalThis.fetch;
  const saved = Object.fromEntries(managedEnvironmentNames.map((name) => [name, process.env[name]]));
  const rows = new Map([
    [authUserA, settingsRow()],
    [authUserB, settingsRow({ call_frequency: "週1回", personality: "calm_male" })],
  ]);
  const rpcCalls = [];

  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.example";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
  process.env.SUPABASE_URL = "https://supabase.example";
  process.env.SUPABASE_SECRET_KEY = "test-server-secret";
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;

  globalThis.fetch = async (input, init) => {
    const url = input instanceof URL ? input : new URL(String(input));
    const headers = new Headers(init?.headers);
    if (url.pathname === "/auth/v1/user") {
      const authorization = headers.get("authorization");
      if (authorization === "Bearer session-a") return Response.json({ id: authUserA });
      if (authorization === "Bearer session-b") return Response.json({ id: authUserB });
      if (authorization === "Bearer session-unassigned") {
        return Response.json({ id: "00000000-0000-4000-8000-0000000000c1" });
      }
      return Response.json({ error: "invalid_session" }, { status: 401 });
    }

    assert.equal(headers.get("apikey"), "test-server-secret");
    assert.equal(headers.has("authorization"), false);
    assert.equal(init?.method, "POST");
    const body = JSON.parse(String(init?.body));
    rpcCalls.push({ path: url.pathname, body });
    const row = rows.get(body.target_auth_user_id);
    if (!row) return Response.json({ message: "family_account_not_found" }, { status: 400 });

    if (url.pathname.endsWith("/read_family_settings")) return Response.json([row]);
    if (url.pathname.endsWith("/update_family_settings")) {
      const columnByTarget = {
        target_call_frequency: "call_frequency",
        target_call_time_window: "call_time_window",
        target_call_duration_minutes: "call_duration_minutes",
        target_no_answer_action: "no_answer_action",
        target_speaking_speed: "speaking_speed",
        target_personality: "personality",
        target_voice_gender: "voice_gender",
        target_general_health_share_level: "general_health_share_level",
        target_daily_life_share_level: "daily_life_share_level",
        target_personal_worries_share_level: "personal_worries_share_level",
        target_family_complaints_share_level: "family_complaints_share_level",
        target_money_share_level: "money_share_level",
        target_important_safety_share_level: "important_safety_share_level",
      };
      for (const [target, column] of Object.entries(columnByTarget)) {
        if (body[target] !== null) row[column] = body[target];
      }
      return Response.json([row]);
    }
    return Response.json({ message: "unknown_rpc" }, { status: 404 });
  };

  return {
    rows,
    rpcCalls,
    restore() {
      globalThis.fetch = originalFetch;
      restoreEnvironment(saved);
    },
  };
}

test("GET /api/family/settings requires a valid Supabase session", async () => {
  const environment = testEnvironment();
  try {
    const response = await apiRequest();
    assert.equal(response.status, 401);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal((await response.json()).error.code, "authentication_required");
    assert.equal(environment.rpcCalls.length, 0);
  } finally {
    environment.restore();
  }
});

test("GET resolves settings only from the authenticated account", async () => {
  const environment = testEnvironment();
  try {
    const response = await apiRequest("GET", "session-a");
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    const payload = await response.json();
    assert.equal(payload.call.frequency, "週3回");
    assert.equal(payload.ai.personality, "good_listener");
    assert.equal(payload.privacy.length, 6);
    assert.deepEqual(environment.rpcCalls.map((call) => call.body), [
      { target_auth_user_id: authUserA },
    ]);
    assert.ok(environment.rpcCalls.every((call) => (
      !("family_id" in call.body) && !("person_id" in call.body)
    )));
  } finally {
    environment.restore();
  }
});

test("PATCH preserves omitted fields and cannot update another user's settings", async () => {
  const environment = testEnvironment();
  try {
    const response = await apiRequest("PATCH", "session-a", {
      call: { frequency: "毎日" },
      privacy: [{ id: "daily_life", share_level: "confirm_before_share" }],
    });
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(payload.call.frequency, "毎日");
    assert.equal(payload.call.time_window, "9:00〜11:00");
    assert.equal(payload.ai.personality, "good_listener");
    assert.equal(payload.privacy.find((item) => item.id === "daily_life").share_level, "confirm_before_share");

    assert.equal(environment.rows.get(authUserB).call_frequency, "週1回");
    assert.equal(environment.rows.get(authUserB).personality, "calm_male");
    const updateCall = environment.rpcCalls.at(-1);
    assert.equal(updateCall.body.target_auth_user_id, authUserA);
    assert.equal(updateCall.body.target_call_time_window, null);
    assert.equal(updateCall.body.target_personality, null);
    assert.ok(!Object.values(updateCall.body).includes(authUserB));
  } finally {
    environment.restore();
  }
});

test("PATCH rejects unknown scope fields, invalid enums, duplicates and malformed JSON", async () => {
  const environment = testEnvironment();
  try {
    for (const body of [
      { family_id: "00000000-0000-4000-8000-0000000000ff", call: { frequency: "毎日" } },
      { call: { frequency: "毎時間" } },
      { ai: { personality: "arbitrary_prompt" } },
      { privacy: [
        { id: "money", share_level: "family_share" },
        { id: "money", share_level: "ai_only" },
      ] },
      {},
    ]) {
      const response = await apiRequest("PATCH", "session-a", body);
      assert.equal(response.status, 400);
      assert.equal((await response.json()).error.code, "invalid_family_settings");
    }
    const malformed = await apiRequest("PATCH", "session-a", "{");
    assert.equal(malformed.status, 400);
    assert.equal(environment.rpcCalls.length, 0);
  } finally {
    environment.restore();
  }
});

test("unassigned authenticated accounts fail closed for reads and writes", async () => {
  const environment = testEnvironment();
  try {
    const read = await apiRequest("GET", "session-unassigned");
    assert.equal(read.status, 403);
    assert.equal((await read.json()).error.code, "family_account_not_found");
    const write = await apiRequest("PATCH", "session-unassigned", { call: { frequency: "毎日" } });
    assert.equal(write.status, 403);
    assert.equal((await write.json()).error.code, "family_account_not_found");
  } finally {
    environment.restore();
  }
});

test("settings schema is RLS protected and RPCs resolve ownership from auth_user_id", async () => {
  const migration = await readFile(
    new URL("../supabase/migrations/20260902140000_add_family_care_settings.sql", import.meta.url),
    "utf8",
  );
  assert.match(migration, /alter table public\.family_care_settings enable row level security/i);
  assert.match(migration, /revoke all on table public\.family_care_settings[\s\S]*from public, anon, authenticated/i);
  assert.match(migration, /join public\.person person[\s\S]*person\.family_id = account\.family_id/i);
  assert.match(migration, /where account\.auth_user_id = target_auth_user_id/i);
  assert.match(migration, /grant execute on function public\.read_family_settings\(uuid\)[\s\S]*to service_role/i);
  assert.doesNotMatch(migration, /grant .*authenticated/i);
});

test("settings UI loads and saves live API data without a mock fallback", async () => {
  const source = await readFile(
    new URL("../app/components/family/SettingsScreen.tsx", import.meta.url),
    "utf8",
  );
  assert.match(source, /fetch\("\/api\/family\/settings"/);
  assert.match(source, /method:\s*"PATCH"/);
  assert.match(source, /設定を読み込んでいます/);
  assert.match(source, /見守り対象がまだ登録されていません/);
  assert.match(source, /ログイン状態を確認できませんでした/);
  assert.match(source, /設定を保存しました/);
  assert.match(source, /設定を保存できませんでした/);
  assert.match(source, /setSettings\(null\)/);
  assert.doesNotMatch(source, /familySettingsMock/);
  assert.doesNotMatch(source, /family_id|person_id|auth_user_id/);
});
