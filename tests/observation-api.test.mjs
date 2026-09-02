import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const validObservation = {
  event_id: "call-session-1:outing:1",
  event_version: "observation.created.v1",
  family_id: "00000000-0000-4000-8000-000000000010",
  person_id: "00000000-0000-4000-8000-000000000011",
  conversation_id: "00000000-0000-4000-8000-000000000002",
  category: "outing",
  source: "self_reported",
  summary: "午前中に近所へ買い物",
  observed_at: "2026-09-01T03:00:00.000Z",
};

const validCallResult = {
  event_version: "call.result.v1",
  conversation_id: "00000000-0000-4000-8000-000000000102",
  family_id: validObservation.family_id,
  person_id: validObservation.person_id,
  started_at: "2026-09-01T02:55:00.000Z",
  ended_at: "2026-09-01T03:00:00.000Z",
  summary: "昼食と買い物について話しました。",
  overall_status: "normal",
  daily_state: {
    meal: "昼食を普段通り食べたとのこと",
    sleep: null,
    outing: "午前中に買い物へ出かけたとのこと",
    mood: "落ち着いた様子だった",
    activity: null,
    physical_condition: "体調は普段通りとのこと",
  },
  ai_insight: "確認できた範囲では普段通りの様子です。",
  family_summary: "食事と外出について本人から話がありました。",
};

async function apiRequest({ authorization = "Bearer test-ingest-key-that-is-at-least-32-chars", body = validObservation } = {}) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("observation-api-test", `${process.pid}-${Date.now()}-${Math.random()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(
    new Request("http://localhost/api/internal/observations", {
      method: "POST",
      headers: {
        accept: "application/json",
        authorization,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

async function familyPersonRequest({
  authorization = "Bearer test-ingest-key-that-is-at-least-32-chars",
  body = {
    family_id: validObservation.family_id,
    family_display_name: "デモ家族",
    person_id: validObservation.person_id,
    person_display_name: "お母さん",
  },
} = {}) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("family-person-api-test", `${process.pid}-${Date.now()}-${Math.random()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(
    new Request("http://localhost/api/internal/family-persons", {
      method: "POST",
      headers: {
        accept: "application/json",
        authorization,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

async function callResultRequest({
  authorization = "Bearer test-ingest-key-that-is-at-least-32-chars",
  body = validCallResult,
} = {}) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("call-result-api-test", `${process.pid}-${Date.now()}-${Math.random()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(
    new Request("http://localhost/api/internal/call-results", {
      method: "POST",
      headers: {
        accept: "application/json",
        authorization,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

function snapshotEnvironment() {
  return {
    url: process.env.SUPABASE_URL,
    secret: process.env.SUPABASE_SECRET_KEY,
    serviceRole: process.env.SUPABASE_SERVICE_ROLE_KEY,
    ingestKey: process.env.OBSERVATION_INGEST_KEY,
  };
}

function restoreEnvironment(snapshot) {
  restoreEnv("SUPABASE_URL", snapshot.url);
  restoreEnv("SUPABASE_SECRET_KEY", snapshot.secret);
  restoreEnv("SUPABASE_SERVICE_ROLE_KEY", snapshot.serviceRole);
  restoreEnv("OBSERVATION_INGEST_KEY", snapshot.ingestKey);
}

test("POST /api/internal/observations stores a structured observation by family and person", async () => {
  const originalFetch = globalThis.fetch;
  const originalEnv = snapshotEnvironment();
  let storedRequest;

  process.env.SUPABASE_URL = "https://supabase.example";
  process.env.SUPABASE_SECRET_KEY = "test-server-secret";
  process.env.OBSERVATION_INGEST_KEY = "test-ingest-key-that-is-at-least-32-chars";
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  globalThis.fetch = async (input, init) => {
    storedRequest = { url: new URL(String(input)), init };
    return new Response(null, { status: 201 });
  };

  try {
    const response = await apiRequest();
    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), { stored: true });

    assert.equal(storedRequest.url.pathname, "/rest/v1/observation");
    assert.equal(storedRequest.url.searchParams.get("on_conflict"), "source_event_id");
    assert.equal(storedRequest.init.method, "POST");
    const headers = new Headers(storedRequest.init.headers);
    assert.equal(headers.get("apikey"), "test-server-secret");
    assert.equal(headers.get("prefer"), "resolution=merge-duplicates,return=minimal");
    assert.equal(headers.has("authorization"), false);

    const storedBody = JSON.parse(storedRequest.init.body);
    assert.equal(storedBody.source_event_id, validObservation.event_id);
    assert.equal(storedBody.family_id, validObservation.family_id);
    assert.equal(storedBody.person_id, validObservation.person_id);
    assert.equal(storedBody.category, "outing");
    assert.equal(storedBody.summary, validObservation.summary);
    assert.equal("transcript" in storedBody, false);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(originalEnv);
  }
});

test("POST /api/internal/observations rejects an invalid ingest credential", async () => {
  const originalFetch = globalThis.fetch;
  const originalEnv = snapshotEnvironment();
  process.env.OBSERVATION_INGEST_KEY = "test-ingest-key-that-is-at-least-32-chars";
  globalThis.fetch = async () => {
    throw new Error("Supabase must not be called");
  };

  try {
    const response = await apiRequest({ authorization: "Bearer wrong-key" });
    assert.equal(response.status, 401);
    assert.equal((await response.json()).error.code, "observation_unauthorized");
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(originalEnv);
  }
});

test("internal APIs fail closed when the configured shared key is too short", async () => {
  const originalFetch = globalThis.fetch;
  const originalEnv = snapshotEnvironment();
  process.env.OBSERVATION_INGEST_KEY = "short-key";
  globalThis.fetch = async () => {
    throw new Error("Supabase must not be called");
  };

  try {
    const response = await apiRequest({ authorization: "Bearer short-key" });
    assert.equal(response.status, 401);
    assert.equal((await response.json()).error.code, "observation_unauthorized");
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(originalEnv);
  }
});

test("POST /api/internal/observations rejects transcript and other unknown fields", async () => {
  const originalFetch = globalThis.fetch;
  const originalEnv = snapshotEnvironment();
  process.env.OBSERVATION_INGEST_KEY = "test-ingest-key-that-is-at-least-32-chars";
  globalThis.fetch = async () => {
    throw new Error("Supabase must not be called");
  };

  try {
    const response = await apiRequest({
      body: { ...validObservation, transcript: "保存してはいけない本文" },
    });
    assert.equal(response.status, 400);
    const payload = await response.json();
    assert.equal(payload.error.code, "observation_invalid");
    assert.doesNotMatch(JSON.stringify(payload), /保存してはいけない本文/);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(originalEnv);
  }
});

test("POST /api/internal/observations rejects cross-contract identifiers before persistence", async () => {
  const originalFetch = globalThis.fetch;
  const originalEnv = snapshotEnvironment();
  process.env.OBSERVATION_INGEST_KEY = "test-ingest-key-that-is-at-least-32-chars";
  globalThis.fetch = async () => {
    throw new Error("Supabase must not be called");
  };

  try {
    const response = await apiRequest({
      body: { ...validObservation, family_id: "not-a-uuid" },
    });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error.code, "observation_invalid");
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(originalEnv);
  }
});

test("POST /api/internal/family-persons provisions a family and person atomically", async () => {
  const originalFetch = globalThis.fetch;
  const originalEnv = snapshotEnvironment();
  let storedRequest;
  process.env.SUPABASE_URL = "https://supabase.example";
  process.env.SUPABASE_SECRET_KEY = "test-server-secret";
  process.env.OBSERVATION_INGEST_KEY = "test-ingest-key-that-is-at-least-32-chars";
  globalThis.fetch = async (input, init) => {
    storedRequest = { url: new URL(String(input)), init };
    return Response.json([{ family_id: validObservation.family_id, person_id: validObservation.person_id }]);
  };

  try {
    const response = await familyPersonRequest();
    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), { stored: true });
    assert.equal(storedRequest.url.pathname, "/rest/v1/rpc/provision_family_person");
    const storedBody = JSON.parse(storedRequest.init.body);
    assert.equal(storedBody.target_family_id, validObservation.family_id);
    assert.equal(storedBody.target_person_id, validObservation.person_id);
    assert.equal(storedBody.target_elderly_user_id, null);
    const headers = new Headers(storedRequest.init.headers);
    assert.equal(headers.get("apikey"), "test-server-secret");
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(originalEnv);
  }
});

test("POST /api/internal/family-persons rejects unknown fields without persistence", async () => {
  const originalFetch = globalThis.fetch;
  const originalEnv = snapshotEnvironment();
  process.env.OBSERVATION_INGEST_KEY = "test-ingest-key-that-is-at-least-32-chars";
  globalThis.fetch = async () => {
    throw new Error("Supabase must not be called");
  };

  try {
    const response = await familyPersonRequest({
      body: {
        family_id: validObservation.family_id,
        family_display_name: "デモ家族",
        person_id: validObservation.person_id,
        person_display_name: "お母さん",
        transcript: "保存しない",
      },
    });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error.code, "family_person_invalid");
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(originalEnv);
  }
});

test("POST /api/internal/family-persons rejects an oversized body before persistence", async () => {
  const originalFetch = globalThis.fetch;
  const originalEnv = snapshotEnvironment();
  process.env.OBSERVATION_INGEST_KEY = "test-ingest-key-that-is-at-least-32-chars";
  globalThis.fetch = async () => {
    throw new Error("Supabase must not be called");
  };

  try {
    const response = await familyPersonRequest({
      body: {
        family_id: validObservation.family_id,
        family_display_name: "あ".repeat(9_000),
        person_id: validObservation.person_id,
        person_display_name: "お母さん",
      },
    });
    assert.equal(response.status, 413);
    assert.equal((await response.json()).error.code, "family_person_payload_too_large");
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(originalEnv);
  }
});

test("POST /api/internal/call-results stores a person-scoped call result atomically", async () => {
  const originalFetch = globalThis.fetch;
  const originalEnv = snapshotEnvironment();
  let storedRequest;
  process.env.SUPABASE_URL = "https://supabase.example";
  process.env.SUPABASE_SECRET_KEY = "test-server-secret";
  process.env.OBSERVATION_INGEST_KEY = "test-ingest-key-that-is-at-least-32-chars";
  globalThis.fetch = async (input, init) => {
    storedRequest = { url: new URL(String(input)), init };
    return new Response(null, { status: 204 });
  };

  try {
    const response = await callResultRequest();
    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), { stored: true });
    assert.equal(storedRequest.url.pathname, "/rest/v1/rpc/ingest_call_result");
    const storedBody = JSON.parse(storedRequest.init.body);
    assert.equal(storedBody.target_conversation_id, validCallResult.conversation_id);
    assert.equal(storedBody.target_family_id, validCallResult.family_id);
    assert.equal(storedBody.target_person_id, validCallResult.person_id);
    assert.equal(storedBody.target_meal_status, validCallResult.daily_state.meal);
    assert.equal(storedBody.target_sleep_status, "");
    assert.equal(storedBody.target_physical_condition_status, validCallResult.daily_state.physical_condition);
    const headers = new Headers(storedRequest.init.headers);
    assert.equal(headers.get("apikey"), "test-server-secret");
    assert.equal(JSON.stringify(storedBody).includes("transcript"), false);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(originalEnv);
  }
});

test("POST /api/internal/call-results remains compatible before the RPC migration", async () => {
  const originalFetch = globalThis.fetch;
  const originalEnv = snapshotEnvironment();
  const requests = [];
  process.env.SUPABASE_URL = "https://supabase.example";
  process.env.SUPABASE_SECRET_KEY = "test-server-secret";
  process.env.OBSERVATION_INGEST_KEY = "test-ingest-key-that-is-at-least-32-chars";
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    requests.push({ url, init });
    if (url.pathname.endsWith("/rpc/ingest_call_result")) {
      return new Response(null, { status: 404 });
    }
    if (url.pathname.endsWith("/person")) {
      return Response.json([{
        elderly_user_id: "00000000-0000-4000-8000-000000000001",
      }]);
    }
    if (url.pathname.endsWith("/conversation") && init?.method !== "POST") {
      return Response.json([]);
    }
    return new Response(null, { status: 201 });
  };

  try {
    const response = await callResultRequest();
    assert.equal(response.status, 201);
    assert.equal(requests.length, 5);
    const conversationWrite = requests.find(
      ({ url, init }) => url.pathname.endsWith("/conversation") && init?.method === "POST",
    );
    const dailyStateWrite = requests.find(
      ({ url, init }) => url.pathname.endsWith("/daily_state") && init?.method === "POST",
    );
    assert.equal(
      JSON.parse(conversationWrite.init.body).elderly_user_id,
      "00000000-0000-4000-8000-000000000001",
    );
    const dailyStateBody = JSON.parse(dailyStateWrite.init.body);
    assert.equal(dailyStateBody.id, validCallResult.conversation_id);
    assert.equal(dailyStateBody.meal_status, validCallResult.daily_state.meal);
    assert.equal("transcript" in dailyStateBody, false);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(originalEnv);
  }
});

test("POST /api/internal/call-results verifies the shared credential before validation", async () => {
  const originalFetch = globalThis.fetch;
  const originalEnv = snapshotEnvironment();
  process.env.OBSERVATION_INGEST_KEY = "test-ingest-key-that-is-at-least-32-chars";
  globalThis.fetch = async () => {
    throw new Error("Supabase must not be called");
  };

  try {
    const response = await callResultRequest({ authorization: "Bearer wrong-key" });
    assert.equal(response.status, 401);
    assert.equal((await response.json()).error.code, "call_result_unauthorized");
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(originalEnv);
  }
});

test("POST /api/internal/call-results rejects transcript and incomplete daily state", async () => {
  const originalFetch = globalThis.fetch;
  const originalEnv = snapshotEnvironment();
  process.env.OBSERVATION_INGEST_KEY = "test-ingest-key-that-is-at-least-32-chars";
  globalThis.fetch = async () => {
    throw new Error("Supabase must not be called");
  };

  try {
    const withTranscript = await callResultRequest({
      body: { ...validCallResult, transcript: "保存してはいけない本文" },
    });
    assert.equal(withTranscript.status, 400);
    assert.equal((await withTranscript.json()).error.code, "call_result_invalid");

    const missingPersonState = await callResultRequest({
      body: {
        ...validCallResult,
        daily_state: { meal: validCallResult.daily_state.meal },
      },
    });
    assert.equal(missingPersonState.status, 400);
    assert.equal((await missingPersonState.json()).error.code, "call_result_invalid");
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(originalEnv);
  }
});

test("observation migration enforces family isolation and refreshes public trends", async () => {
  const migrationUrl = new URL(
    "../supabase/migrations/20260901000000_add_observations_and_public_trends.sql",
    import.meta.url,
  );
  const migration = await readFile(migrationUrl, "utf8");

  assert.match(migration, /create table public\.family\s*\(/i);
  assert.match(migration, /create table public\.person\s*\(/i);
  assert.match(migration, /create table public\.observation\s*\(/i);
  assert.match(migration, /create table public\.public_trends\s*\(/i);
  assert.match(migration, /create or replace function public\.provision_family_person/i);
  assert.match(
    migration,
    /foreign key \(person_id, family_id\)[\s\S]*references public\.person\(id, family_id\)/i,
  );
  assert.match(
    migration,
    /revoke execute on function public\.provision_family_person[\s\S]*from public, anon, authenticated/i,
  );
  assert.match(migration, /alter table public\.observation enable row level security/i);
  assert.match(migration, /alter table public\.public_trends enable row level security/i);
  assert.match(migration, /create trigger observation_validate_conversation_ownership/i);
  assert.match(migration, /conversation does not belong to the supplied family and person/i);
  assert.match(migration, /create trigger observation_refresh_public_trends/i);
  assert.match(migration, /perform public\.refresh_public_trends\(new\.family_id, 30\)/i);
  assert.match(
    migration,
    /revoke execute on function public\.refresh_public_trends\(uuid, integer\)[\s\S]*from public, anon, authenticated/i,
  );

  const publicTrendsDefinition = migration.match(
    /create table public\.public_trends[\s\S]*?\n\);/i,
  )?.[0] ?? "";
  assert.doesNotMatch(publicTrendsDefinition, /summary|transcript|raw_audio/i);
});

test("call result migration validates ownership and updates conversation and daily state together", async () => {
  const migrationUrl = new URL(
    "../supabase/migrations/20260901010000_add_call_result_ingest.sql",
    import.meta.url,
  );
  const migration = await readFile(migrationUrl, "utf8");

  assert.match(migration, /create or replace function public\.ingest_call_result/i);
  assert.match(migration, /person\.family_id = target_family_id/i);
  assert.match(migration, /person is not linked to an elderly user/i);
  assert.match(migration, /conversation belongs to another person/i);
  assert.match(migration, /insert into public\.conversation/i);
  assert.match(migration, /insert into public\.daily_state/i);
  assert.match(migration, /on conflict \(conversation_id\) do update/i);
  assert.match(
    migration,
    /revoke execute on function public\.ingest_call_result[\s\S]*from public, anon, authenticated/i,
  );
});

test("final database hardening fixes search paths and repeats public RPC revokes", async () => {
  const migration = await readFile(
    new URL("../supabase/migrations/20260902160000_harden_function_search_paths.sql", import.meta.url),
    "utf8",
  );
  assert.match(migration, /alter function public\.resolve_family_home_target\(uuid\)[\s\S]*set search_path = pg_catalog, public, pg_temp/i);
  assert.match(migration, /alter function public\.ingest_family_context_interactions[\s\S]*set search_path = pg_catalog, public, pg_temp/i);
  assert.match(migration, /alter function public\.read_family_care_settings_for_subject\(uuid, uuid\)[\s\S]*set search_path = pg_catalog, public, pg_temp/i);
  assert.match(migration, /revoke execute on function public\.get_mimoria_poc_validation\(uuid, uuid\)[\s\S]*from public, anon, authenticated/i);
  assert.match(migration, /revoke execute on function public\.read_family_care_settings_for_subject\(uuid, uuid\)[\s\S]*from public, anon, authenticated/i);
});

function restoreEnv(name, value) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}
