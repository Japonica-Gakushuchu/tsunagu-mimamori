import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const userA = "00000000-0000-4000-8000-000000000020";
const userB = "00000000-0000-4000-8000-000000000021";
const elderlyA = "00000000-0000-4000-8000-000000000001";
const elderlyB = "00000000-0000-4000-8000-000000000002";
const familyA = "00000000-0000-4000-8000-000000000010";
const familyB = "00000000-0000-4000-8000-000000000012";
const personA = "00000000-0000-4000-8000-000000000011";
const personB = "00000000-0000-4000-8000-000000000013";

const managedEnvironmentNames = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
];

const validUpdate = {
  display_name: "お母さん",
  full_name: "山田 和子",
  relationship_label: "母",
  birth_date: "1953-05-10",
  gender_label: "女性",
  phone_number: "090-1234-5678",
  location: "東京都世田谷区",
  interests: ["家庭菜園", "散歩"],
  favorite_topics: ["孫の話"],
  routines: ["午前中に散歩へ出かける"],
  shared_memories: ["家庭菜園が好き"],
};

function profileRow(overrides = {}) {
  return {
    id: personA,
    family_id: familyA,
    elderly_user_id: elderlyA,
    display_name: "お母さん",
    full_name: "山田 和子",
    relationship_label: "母",
    birth_date: "1953-05-10",
    gender_label: "女性",
    phone_number: "090-1234-5678",
    location: "東京都世田谷区",
    interests: ["家庭菜園", "散歩"],
    favorite_topics: ["孫の話"],
    routines: ["午前中に散歩へ出かける"],
    shared_memories: ["家庭菜園が好き"],
    private_memory_count: 3,
    ...overrides,
  };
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

function configureApi() {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.example";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
  process.env.SUPABASE_URL = "https://supabase.example";
  process.env.SUPABASE_SECRET_KEY = "test-server-secret";
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
}

async function apiRequest({ method = "GET", body, token = "valid-session" } = {}) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("family-profile-api-test", `${process.pid}-${Date.now()}-${Math.random()}`);
  const { default: worker } = await import(workerUrl.href);
  const headers = new Headers({ accept: "application/json" });
  if (token) headers.set("authorization", `Bearer ${token}`);
  if (body !== undefined) headers.set("content-type", "application/json");
  return worker.fetch(
    new Request("http://localhost/api/family/profile", {
      method,
      headers,
      ...(body !== undefined ? { body: typeof body === "string" ? body : JSON.stringify(body) } : {}),
    }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

function authAndResolverFetch(onDataRequest) {
  return async (input, init) => {
    const url = input instanceof URL ? input : new URL(String(input));
    if (url.pathname === "/auth/v1/user") {
      assert.equal(new Headers(init?.headers).get("authorization"), "Bearer valid-session");
      return Response.json({ id: userA, email: "family-a@example.com" });
    }
    if (url.pathname === "/rest/v1/rpc/resolve_family_home_target") {
      assert.deepEqual(JSON.parse(String(init?.body)), { target_auth_user_id: userA });
      return Response.json([{ family_id: familyA, person_id: personA, elderly_user_id: elderlyA }]);
    }
    return onDataRequest(url, init);
  };
}

test("GET /api/family/profile requires a valid session", async () => {
  const originalFetch = globalThis.fetch;
  const saved = saveEnvironment();
  configureApi();
  let storeCalls = 0;
  globalThis.fetch = async (input) => {
    const url = input instanceof URL ? input : new URL(String(input));
    if (url.pathname === "/auth/v1/user") return Response.json({ message: "invalid" }, { status: 401 });
    storeCalls += 1;
    throw new Error("profile store must not be queried");
  };
  try {
    const response = await apiRequest({ token: "expired-session" });
    assert.equal(response.status, 401);
    assert.equal(storeCalls, 0);
    assert.equal((await response.json()).error.code, "authentication_required");
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(saved);
  }
});

test("GET /api/family/profile reads only the authenticated user's resolved care target", async () => {
  const originalFetch = globalThis.fetch;
  const saved = saveEnvironment();
  configureApi();
  globalThis.fetch = authAndResolverFetch(async (url, init) => {
    assert.equal(url.pathname, "/rest/v1/person");
    assert.equal(url.searchParams.get("id"), `eq.${personA}`);
    assert.equal(url.searchParams.get("family_id"), `eq.${familyA}`);
    assert.equal(url.searchParams.get("elderly_user_id"), `eq.${elderlyA}`);
    assert.doesNotMatch(url.href, new RegExp(`${personB}|${familyB}|${elderlyB}`));
    assert.doesNotMatch(url.searchParams.get("select") ?? "", /private_memory_content|secret|transcript/);
    assert.equal(new Headers(init?.headers).get("apikey"), "test-server-secret");
    return Response.json([profileRow()]);
  });
  try {
    const response = await apiRequest();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    const payload = await response.json();
    assert.equal(payload.care_recipient.id, personA);
    assert.equal(payload.care_recipient.display_name, "お母さん");
    assert.equal(payload.care_recipient.birthday, "1953年5月10日");
    assert.equal(typeof payload.care_recipient.age, "number");
    assert.deepEqual(payload.shared_memories, ["家庭菜園が好き"]);
    assert.equal(payload.private_memory_count, 3);
    assert.equal("private_memories" in payload, false);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(saved);
  }
});

test("PATCH /api/family/profile derives all ownership IDs on the server", async () => {
  const originalFetch = globalThis.fetch;
  const saved = saveEnvironment();
  configureApi();
  globalThis.fetch = authAndResolverFetch(async (url, init) => {
    assert.equal(url.pathname, "/rest/v1/rpc/update_family_profile");
    assert.equal(init?.method, "POST");
    const body = JSON.parse(String(init?.body));
    assert.equal(body.target_family_id, familyA);
    assert.equal(body.target_person_id, personA);
    assert.equal(body.target_elderly_user_id, elderlyA);
    assert.equal(body.target_display_name, validUpdate.display_name);
    assert.deepEqual(body.target_interests, validUpdate.interests);
    assert.equal("target_auth_user_id" in body, false);
    assert.ok(Object.values(body).every((value) => value !== userB && value !== familyB && value !== personB && value !== elderlyB));
    return Response.json([profileRow({ display_name: body.target_display_name })]);
  });
  try {
    const response = await apiRequest({ method: "PATCH", body: validUpdate });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).care_recipient.display_name, "お母さん");
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(saved);
  }
});

test("profile update rejects client-supplied ownership IDs and unknown fields", async () => {
  const originalFetch = globalThis.fetch;
  const saved = saveEnvironment();
  configureApi();
  let updateCalls = 0;
  globalThis.fetch = authAndResolverFetch(async () => {
    updateCalls += 1;
    throw new Error("invalid input must not reach the profile RPC");
  });
  try {
    const response = await apiRequest({
      method: "PATCH",
      body: { ...validUpdate, family_id: familyB, person_id: personB },
    });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error.code, "family_profile_invalid");
    assert.equal(updateCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(saved);
  }
});

test("profile update rejects malformed dates, phone numbers, lists, and JSON", async () => {
  const originalFetch = globalThis.fetch;
  const saved = saveEnvironment();
  configureApi();
  let updateCalls = 0;
  globalThis.fetch = authAndResolverFetch(async () => {
    updateCalls += 1;
    throw new Error("invalid input must not reach the profile RPC");
  });
  try {
    for (const body of [
      { ...validUpdate, birth_date: "2026-02-31" },
      { ...validUpdate, phone_number: "090-call-me" },
      { ...validUpdate, interests: Array.from({ length: 13 }, (_, index) => `項目${index}`) },
      { ...validUpdate, routines: ["同じ", "同じ"] },
      "{invalid-json",
    ]) {
      const response = await apiRequest({ method: "PATCH", body });
      assert.equal(response.status, 400);
      assert.equal((await response.json()).error.code, "family_profile_invalid");
    }
    assert.equal(updateCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(saved);
  }
});

test("unassigned user cannot read or update any family profile", async () => {
  const originalFetch = globalThis.fetch;
  const saved = saveEnvironment();
  configureApi();
  let dataCalls = 0;
  globalThis.fetch = async (input) => {
    const url = input instanceof URL ? input : new URL(String(input));
    if (url.pathname === "/auth/v1/user") return Response.json({ id: userA });
    if (url.pathname === "/rest/v1/rpc/resolve_family_home_target") {
      return Response.json({ message: "family_account_not_found" }, { status: 400 });
    }
    dataCalls += 1;
    throw new Error("unassigned user must not reach profile data");
  };
  try {
    for (const request of [{}, { method: "PATCH", body: validUpdate }]) {
      const response = await apiRequest(request);
      assert.equal(response.status, 403);
      assert.equal((await response.json()).error.code, "family_account_not_found");
    }
    assert.equal(dataCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(saved);
  }
});

test("profile migration enforces the complete care target and excludes private content", async () => {
  const migration = await readFile(
    new URL("../supabase/migrations/20260902130000_add_family_profile.sql", import.meta.url),
    "utf8",
  );

  assert.match(migration, /where person\.id = target_person_id[\s\S]*person\.family_id = target_family_id[\s\S]*person\.elderly_user_id = target_elderly_user_id/);
  assert.match(migration, /revoke execute on function public\.update_family_profile[\s\S]*from public, anon, authenticated/i);
  assert.match(migration, /grant execute on function public\.update_family_profile[\s\S]*to service_role/);
  assert.match(migration, /shared_memories/);
  assert.match(migration, /private_memory_count/);
  assert.doesNotMatch(migration, /private_memor(?:y|ies)_content/);
});

test("Vercel profile wrapper exposes GET and PATCH only", async () => {
  const wrapper = await readFile(
    new URL("../api/family/profile.ts", import.meta.url),
    "utf8",
  );

  assert.match(wrapper, /import \{ GET, PATCH \} from "\.\.\/\.\.\/app\/api\/family\/profile\/route\.js"/);
  assert.match(wrapper, /request\.method === "GET"/);
  assert.match(wrapper, /return GET\(request\)/);
  assert.match(wrapper, /request\.method === "PATCH"/);
  assert.match(wrapper, /return PATCH\(request\)/);
  assert.match(wrapper, /status: 405/);
  assert.match(wrapper, /Allow: "GET, PATCH"/);
  assert.doesNotMatch(wrapper, /POST|PUT|DELETE/);
});
