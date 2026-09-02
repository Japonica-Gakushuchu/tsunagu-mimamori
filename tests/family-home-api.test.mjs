import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";

const userA = "00000000-0000-4000-8000-000000000020";
const userB = "00000000-0000-4000-8000-000000000021";
const elderlyA = "00000000-0000-4000-8000-000000000001";
const elderlyB = "00000000-0000-4000-8000-000000000002";
const familyA = "00000000-0000-4000-8000-000000000010";
const familyB = "00000000-0000-4000-8000-000000000012";
const personA = "00000000-0000-4000-8000-000000000011";

const managedEnvironmentNames = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "DEMO_ELDERLY_USER_ID",
  "DEMO_FAMILY_ID",
  "ALLOW_LOCAL_DEMO_DATA",
  "VERCEL",
  "NODE_ENV",
];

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

function saveEnvironment() {
  return Object.fromEntries(managedEnvironmentNames.map((name) => [name, process.env[name]]));
}

function restoreEnvironment(saved) {
  for (const name of managedEnvironmentNames) {
    const value = saved[name];
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
}

function configureAuthenticatedApi() {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.example";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
  process.env.SUPABASE_URL = "https://supabase.example";
  process.env.SUPABASE_SECRET_KEY = "test-server-secret";
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
}

function responseForTable(table, elderlyUserId = elderlyA) {
  if (table === "elderly_user") {
    return [{ id: elderlyUserId, name: elderlyUserId === elderlyA ? "お母さん" : "別のご家族" }];
  }
  if (table === "conversation") {
    return [{
      id: "00000000-0000-4000-8000-000000000030",
      started_at: "2026-08-30T03:00:00.000Z",
      ended_at: "2026-08-30T03:05:00.000Z",
      summary: "今日の会話要約",
    }];
  }
  if (table === "daily_state") {
    return [{
      id: "00000000-0000-4000-8000-000000000031",
      conversation_id: "00000000-0000-4000-8000-000000000030",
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
      id: "00000000-0000-4000-8000-000000000032",
      category: "meal",
      window_days: 30,
      observation_count: 3,
      direction: "increased",
    }];
  }
  return [];
}

test("GET /api/family/home requires a valid session when browser auth is configured", async () => {
  const saved = saveEnvironment();
  configureAuthenticatedApi();

  try {
    const response = await apiRequest();
    assert.equal(response.status, 401);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), {
      error: { code: "authentication_required", message: "ログインが必要です。" },
    });
  } finally {
    restoreEnvironment(saved);
  }
});

test("GET /api/family/home resolves the authenticated user's assigned family and person", async () => {
  const originalFetch = globalThis.fetch;
  const saved = saveEnvironment();
  const seenTables = [];
  configureAuthenticatedApi();

  globalThis.fetch = async (input, init) => {
    const url = input instanceof URL ? input : new URL(String(input));
    if (url.pathname === "/auth/v1/user") {
      const headers = new Headers(init?.headers);
      assert.equal(headers.get("authorization"), "Bearer valid-test-session");
      assert.ok(headers.get("apikey"));
      return Response.json({ id: userA, email: "family-a@example.com" });
    }
    if (url.pathname === "/rest/v1/rpc/resolve_family_home_target") {
      assert.equal(init?.method, "POST");
      assert.deepEqual(JSON.parse(String(init?.body)), { target_auth_user_id: userA });
      assert.equal(new Headers(init?.headers).get("apikey"), "test-server-secret");
      return Response.json([{ family_id: familyA, person_id: personA, elderly_user_id: elderlyA }]);
    }

    const table = url.pathname.split("/").at(-1);
    seenTables.push(table);
    const headers = new Headers(init?.headers);
    assert.equal(headers.get("apikey"), "test-server-secret");
    assert.equal(headers.has("authorization"), false);
    if (table === "public_trends") assert.equal(url.searchParams.get("family_id"), `eq.${familyA}`);
    else assert.equal(
      url.searchParams.get(table === "elderly_user" ? "id" : "elderly_user_id"),
      `eq.${elderlyA}`,
    );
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
    assert.equal(payload.care_recipient.id, elderlyA);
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
    restoreEnvironment(saved);
  }
});

test("authenticated user A can never retrieve user B's family or person through demo IDs", async () => {
  const originalFetch = globalThis.fetch;
  const saved = saveEnvironment();
  const dataUrls = [];
  configureAuthenticatedApi();
  process.env.DEMO_ELDERLY_USER_ID = elderlyB;
  process.env.DEMO_FAMILY_ID = familyB;
  process.env.ALLOW_LOCAL_DEMO_DATA = "true";

  globalThis.fetch = async (input, init) => {
    const url = input instanceof URL ? input : new URL(String(input));
    if (url.pathname === "/auth/v1/user") return Response.json({ id: userA });
    if (url.pathname === "/rest/v1/rpc/resolve_family_home_target") {
      const rpcBody = JSON.parse(String(init?.body));
      assert.equal(rpcBody.target_auth_user_id, userA);
      assert.notEqual(rpcBody.target_auth_user_id, userB);
      return Response.json([{ family_id: familyA, person_id: personA, elderly_user_id: elderlyA }]);
    }
    dataUrls.push(url.href);
    return Response.json(responseForTable(url.pathname.split("/").at(-1)));
  };

  try {
    const response = await apiRequest({ authorization: "Bearer user-a-session" });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).care_recipient.id, elderlyA);
    assert.ok(dataUrls.some((url) => url.includes(encodeURIComponent(elderlyA))));
    assert.ok(dataUrls.some((url) => url.includes(encodeURIComponent(familyA))));
    assert.ok(dataUrls.every((url) => !url.includes(elderlyB) && !url.includes(familyB)));
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(saved);
  }
});

test("GET /api/family/home fails closed when the authenticated account is unassigned", async () => {
  const originalFetch = globalThis.fetch;
  const saved = saveEnvironment();
  let dataQueryCount = 0;
  configureAuthenticatedApi();

  globalThis.fetch = async (input) => {
    const url = input instanceof URL ? input : new URL(String(input));
    if (url.pathname === "/auth/v1/user") return Response.json({ id: userA });
    if (url.pathname === "/rest/v1/rpc/resolve_family_home_target") {
      return Response.json({ message: "family_account_not_found" }, { status: 400 });
    }
    dataQueryCount += 1;
    return Response.json(responseForTable(url.pathname.split("/").at(-1)));
  };

  try {
    const response = await apiRequest({ authorization: "Bearer unassigned-session" });
    assert.equal(response.status, 403);
    assert.equal(dataQueryCount, 0);
    assert.deepEqual(await response.json(), {
      error: {
        code: "family_account_not_found",
        message: "見守り対象がまだ登録されていません。管理者へお問い合わせください。",
      },
    });
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(saved);
  }
});

test("production never falls back to fixed demo IDs when authentication is not configured", async () => {
  const originalFetch = globalThis.fetch;
  const saved = saveEnvironment();
  for (const name of managedEnvironmentNames) delete process.env[name];
  process.env.SUPABASE_URL = "https://supabase.example";
  process.env.SUPABASE_SECRET_KEY = "test-server-secret";
  process.env.DEMO_ELDERLY_USER_ID = elderlyA;
  process.env.DEMO_FAMILY_ID = familyA;
  process.env.ALLOW_LOCAL_DEMO_DATA = "true";
  process.env.VERCEL = "1";
  let fetchCount = 0;
  globalThis.fetch = async () => {
    fetchCount += 1;
    throw new Error("must not fetch demo data");
  };

  try {
    const response = await apiRequest();
    assert.equal(response.status, 503);
    assert.equal((await response.json()).error.code, "authentication_not_configured");
    assert.equal(fetchCount, 0);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(saved);
  }
});

test("production rejects an insecure Supabase authentication origin before fetching", async () => {
  const originalFetch = globalThis.fetch;
  const saved = saveEnvironment();
  configureAuthenticatedApi();
  process.env.NODE_ENV = "production";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1";
  let fetchCount = 0;
  globalThis.fetch = async () => {
    fetchCount += 1;
    throw new Error("must not call an insecure auth origin");
  };

  try {
    const response = await apiRequest({ authorization: "Bearer attacker-token" });
    assert.equal(response.status, 503);
    assert.equal((await response.json()).error.code, "authentication_not_configured");
    assert.equal(fetchCount, 0);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(saved);
  }
});

test("GET /api/family/home returns a safe error when Supabase is unavailable", async () => {
  const originalFetch = globalThis.fetch;
  const saved = saveEnvironment();
  configureAuthenticatedApi();
  globalThis.fetch = async (input) => {
    const url = input instanceof URL ? input : new URL(String(input));
    if (url.pathname === "/auth/v1/user") return Response.json({ id: userA });
    throw new Error("connection unavailable");
  };

  try {
    const response = await apiRequest({ authorization: "Bearer valid-test-session" });
    assert.equal(response.status, 503);
    const payload = await response.json();
    assert.equal(payload.error.code, "family_home_unavailable");
    assert.doesNotMatch(JSON.stringify(payload), /test-server-secret/);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(saved);
  }
});

test("family account migration validates the complete account ownership chain", async () => {
  const migration = await readFile(
    new URL("../supabase/migrations/20260902100000_add_family_account_care_target.sql", import.meta.url),
    "utf8",
  );
  assert.match(migration, /add column person_id uuid/i);
  assert.match(migration, /foreign key \(person_id, family_id\)[\s\S]*references public\.person \(id, family_id\)/i);
  assert.match(migration, /having count\(\*\) = 1/i);
  assert.match(migration, /join public\.elderly_user elderly_user/i);
  assert.match(migration, /where account\.auth_user_id = target_auth_user_id/i);
  assert.match(migration, /message = 'family_account_not_found'/i);
  assert.match(migration, /grant execute on function public\.resolve_family_home_target\(uuid\)[\s\S]*to service_role/i);
  assert.match(migration, /revoke execute on function public\.resolve_family_home_target\(uuid\)[\s\S]*from public, anon, authenticated/i);
});

test("server-side Supabase environment names are absent from the frontend bundle", async () => {
  const files = await filesRecursively(new URL("../dist/client/", import.meta.url));
  const bundle = (await Promise.all(files.map((file) => readFile(file, "utf8")))).join("\n");
  assert.doesNotMatch(bundle, /SUPABASE_(?:SECRET_KEY|SERVICE_ROLE_KEY)/);
});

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
