import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";

const demoElderlyUserId = "00000000-0000-4000-8000-000000000001";
const demoFamilyId = "00000000-0000-4000-8000-000000000010";

async function apiRequest(headers = { accept: "application/json" }) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("family-home-api-test", `${process.pid}-${Date.now()}-${Math.random()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(
    new Request("http://localhost/api/family/home", { headers }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("GET /api/family/home requires a valid session when browser auth is configured", async () => {
  const originalUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const originalKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.example";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";

  try {
    const response = await apiRequest();
    assert.equal(response.status, 401);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), {
      error: { code: "authentication_required", message: "ログインが必要です。" },
    });
  } finally {
    restoreEnv("NEXT_PUBLIC_SUPABASE_URL", originalUrl);
    restoreEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", originalKey);
  }
});

function responseForTable(table) {
  if (table === "elderly_user") {
    return [{ id: demoElderlyUserId, name: "お母さん" }];
  }
  if (table === "conversation") {
    return [{
      id: "00000000-0000-4000-8000-000000000002",
      started_at: "2026-08-30T03:00:00.000Z",
      ended_at: "2026-08-30T03:05:00.000Z",
      summary: "今日の会話要約",
    }];
  }
  if (table === "daily_state") {
    return [{
      id: "00000000-0000-4000-8000-000000000003",
      conversation_id: "00000000-0000-4000-8000-000000000002",
      observed_at: new Date().toISOString(),
      overall_status: "normal",
      meal_status: "朝食・昼食ともに普段通り",
      sleep_status: "昨夜はよく眠れたとのこと",
      outing_status: "午前中に近所へ買い物",
      mood_status: "落ち着いていて会話も普段通り",
      activity_status: "午後に庭の手入れをしたとのこと",
      physical_condition_status: "体調は普段通りとのこと",
      ai_insight: "今日は普段通りの様子です。",
      family_summary: "大きな変化はありませんでした。",
    }];
  }
  if (table === "public_trends") {
    return [{
      id: "00000000-0000-4000-8000-000000000004",
      category: "meal",
      window_days: 30,
      observation_count: 3,
      direction: "increased",
    }];
  }
  return [];
}

test("GET /api/family/home returns the Supabase-backed family payload", async () => {
  const originalFetch = globalThis.fetch;
  const originalEnv = {
    url: process.env.SUPABASE_URL,
    secret: process.env.SUPABASE_SECRET_KEY,
    serviceRole: process.env.SUPABASE_SERVICE_ROLE_KEY,
    elderlyUserId: process.env.DEMO_ELDERLY_USER_ID,
    familyId: process.env.DEMO_FAMILY_ID,
  };
  const seenTables = [];

  process.env.SUPABASE_URL = "https://supabase.example";
  process.env.SUPABASE_SECRET_KEY = "test-server-secret";
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.DEMO_ELDERLY_USER_ID = demoElderlyUserId;
  process.env.DEMO_FAMILY_ID = demoFamilyId;
  globalThis.fetch = async (input, init) => {
    const url = input instanceof URL ? input : new URL(String(input));
    if (url.pathname === "/auth/v1/user") {
      const headers = new Headers(init?.headers);
      assert.equal(headers.get("authorization"), "Bearer valid-test-session");
      assert.ok(headers.get("apikey"));
      return Response.json({ id: "00000000-0000-4000-8000-000000000020", email: "family@example.com" });
    }
    const table = url.pathname.split("/").at(-1);
    seenTables.push(table);
    const headers = new Headers(init?.headers);
    assert.equal(headers.get("apikey"), "test-server-secret");
    assert.equal(headers.has("authorization"), false);
    return Response.json(responseForTable(table), { status: 200 });
  };

  try {
    const response = await apiRequest({
      accept: "application/json",
      authorization: "Bearer valid-test-session",
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    const payload = await response.json();
    assert.equal(payload.care_recipient.display_name, "お母さん");
    assert.equal(payload.last_call.called_at, "2026-08-30T03:00:00.000Z");
    assert.equal(payload.last_call.duration_seconds, 300);
    assert.equal(payload.status, "normal");
    assert.equal(payload.daily_state.meal.summary, "朝食・昼食ともに普段通り");
    assert.equal(payload.daily_state.outing.summary, "午前中に近所へ買い物");
    assert.equal(payload.daily_state.sleep.summary, "昨夜はよく眠れたとのこと");
    assert.equal(payload.daily_state.mood.summary, "落ち着いていて会話も普段通り");
    assert.equal(payload.daily_state.activity.summary, "午後に庭の手入れをしたとのこと");
    assert.equal(payload.daily_state.physical_condition.summary, "体調は普段通りとのこと");
    assert.equal(payload.ai_insight, "今日は普段通りの様子です。");
    assert.equal(payload.conversation_summary, "今日の会話要約");
    assert.match(payload.baseline_changes.at(-1).summary, /記録回数が増えています/);
    assert.deepEqual(new Set(seenTables), new Set(["elderly_user", "conversation", "daily_state", "public_trends"]));
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv("SUPABASE_URL", originalEnv.url);
    restoreEnv("SUPABASE_SECRET_KEY", originalEnv.secret);
    restoreEnv("SUPABASE_SERVICE_ROLE_KEY", originalEnv.serviceRole);
    restoreEnv("DEMO_ELDERLY_USER_ID", originalEnv.elderlyUserId);
    restoreEnv("DEMO_FAMILY_ID", originalEnv.familyId);
  }
});

test("GET /api/family/home returns a safe error when Supabase is unavailable", async () => {
  const originalFetch = globalThis.fetch;
  process.env.SUPABASE_URL = "https://supabase.example";
  process.env.SUPABASE_SECRET_KEY = "test-server-secret";
  process.env.DEMO_ELDERLY_USER_ID = demoElderlyUserId;
  process.env.DEMO_FAMILY_ID = demoFamilyId;
  globalThis.fetch = async (input) => {
    const url = input instanceof URL ? input : new URL(String(input));
    if (url.pathname === "/auth/v1/user") {
      return Response.json({ id: "00000000-0000-4000-8000-000000000020", email: "family@example.com" });
    }
    throw new Error("connection unavailable");
  };

  try {
    const response = await apiRequest({
      accept: "application/json",
      authorization: "Bearer valid-test-session",
    });
    assert.equal(response.status, 503);
    const payload = await response.json();
    assert.equal(payload.error.code, "family_home_unavailable");
    assert.doesNotMatch(JSON.stringify(payload), /test-server-secret/);
  } finally {
    globalThis.fetch = originalFetch;
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SECRET_KEY;
    delete process.env.DEMO_ELDERLY_USER_ID;
    delete process.env.DEMO_FAMILY_ID;
  }
});

test("server-side Supabase environment names are absent from the frontend bundle", async () => {
  const files = await filesRecursively(new URL("../dist/client/", import.meta.url));
  const bundle = (await Promise.all(files.map((file) => readFile(file, "utf8")))).join("\n");
  assert.doesNotMatch(bundle, /SUPABASE_(?:SECRET_KEY|SERVICE_ROLE_KEY)/);
});

function restoreEnv(name, value) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

async function filesRecursively(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(async (entry) => {
    const url = new URL(entry.name, directory);
    if (entry.isDirectory()) {
      if (!url.pathname.endsWith("/")) url.pathname += "/";
      return filesRecursively(url);
    }
    return entry.isFile() && /\.(?:html|js|css)$/.test(entry.name) ? [url] : [];
  }));
  return nested.flat();
}
