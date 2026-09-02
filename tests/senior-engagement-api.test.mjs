import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const familyA = "00000000-0000-4000-8000-0000000000a2";
const personA = "00000000-0000-4000-8000-0000000000a3";
const personB = "00000000-0000-4000-8000-0000000000b3";
const conversationId = "00000000-0000-4000-8000-000000000012";

const startPayload = {
  event_version: "senior_engagement.call_started.v1",
  conversation_id: conversationId,
  family_id: familyA,
  person_id: personA,
  initiated_by: "user",
  started_at: "2026-09-02T06:00:00.000Z",
  intro_policy_version: "family_supported_ai_v1",
  conversation_policy_version: "senior_conversation_v4",
};

const metricsPayload = {
  event_version: "senior_engagement.call_completed.v1",
  conversation_id: conversationId,
  family_id: familyA,
  person_id: personA,
  started_at: "2026-09-02T06:00:00.000Z",
  ended_at: "2026-09-02T06:04:00.000Z",
  duration_seconds: 240,
  user_turn_count: 12,
  ai_turn_count: 12,
  explicit_goodbye_observed: true,
  ended_after_explicit_goodbye: true,
  abrupt_ending: false,
  repeat_request_count: 1,
  interruption_overlap_count: 2,
  family_context_available_count: 1,
  call_sequence_number: 3,
  initiated_by: "user",
  intro_policy_version: "family_supported_ai_v1",
  conversation_policy_version: "senior_conversation_v4",
  ai_identity_signals: {
    asked_who_are_you: false,
    asked_if_ai: true,
    ai_identity_confusion: false,
    ai_rejection: false,
  },
  engagement_signals: {
    explicit_positive: true,
    explicit_negative: false,
    wants_to_talk_again: true,
    wants_longer_conversation: false,
    conversation_burden: false,
    requested_stop_contact: false,
  },
};

async function workerRequest(path, { method = "POST", authorization = "Bearer test-ingest-key-that-is-at-least-32-chars", body } = {}) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("senior-engagement-test", `${process.pid}-${Date.now()}-${Math.random()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(new Request(`http://localhost${path}`, {
    method,
    headers: {
      accept: "application/json",
      authorization,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }), { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } }, {
    waitUntil() {}, passThroughOnException() {},
  });
}

function restoreEnv(name, value) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

function setupEnvironment(fetchImpl, { browserAuth = false } = {}) {
  const originalFetch = globalThis.fetch;
  const original = {
    url: process.env.SUPABASE_URL,
    secret: process.env.SUPABASE_SECRET_KEY,
    ingest: process.env.OBSERVATION_INGEST_KEY,
    publicUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    publicKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  };
  process.env.SUPABASE_URL = "https://supabase.example";
  process.env.SUPABASE_SECRET_KEY = "server-secret";
  process.env.OBSERVATION_INGEST_KEY = "test-ingest-key-that-is-at-least-32-chars";
  if (browserAuth) {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.example";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "public-key";
  }
  globalThis.fetch = fetchImpl;
  return () => {
    globalThis.fetch = originalFetch;
    restoreEnv("SUPABASE_URL", original.url);
    restoreEnv("SUPABASE_SECRET_KEY", original.secret);
    restoreEnv("OBSERVATION_INGEST_KEY", original.ingest);
    restoreEnv("NEXT_PUBLIC_SUPABASE_URL", original.publicUrl);
    restoreEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", original.publicKey);
  };
}

test("atomically reserves the third call sequence without transcript", async () => {
  let upstream;
  const restore = setupEnvironment(async (input, init) => {
    upstream = { url: new URL(String(input)), init };
    return Response.json([{ accepted: true, call_sequence_number: 3, contact_preference: "active" }]);
  });
  try {
    const response = await workerRequest("/api/internal/senior-engagement-call-start", { body: startPayload });
    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), {
      accepted: true, call_sequence_number: 3, contact_preference: "active",
    });
    assert.equal(upstream.url.pathname, "/rest/v1/rpc/reserve_senior_engagement_call");
    const body = JSON.parse(upstream.init.body);
    assert.equal(body.target_person_id, personA);
    assert.equal("transcript" in body, false);
  } finally {
    restore();
  }
});

test("stores booleans and call facts without accepting raw transcript or evidence", async () => {
  let upstream;
  const restore = setupEnvironment(async (input, init) => {
    upstream = { url: new URL(String(input)), init };
    return Response.json(3);
  });
  try {
    const response = await workerRequest("/api/internal/senior-engagement-metrics", { body: metricsPayload });
    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), { stored: true, call_sequence_number: 3 });
    assert.equal(upstream.url.pathname, "/rest/v1/rpc/ingest_senior_engagement_call_metrics");
    const body = JSON.parse(upstream.init.body);
    assert.equal(body.target_wants_to_talk_again, true);
    assert.equal(body.target_requested_stop_contact, false);
    assert.equal(JSON.stringify(body).includes("transcript"), false);

    const rejected = await workerRequest("/api/internal/senior-engagement-metrics", {
      body: { ...metricsPayload, transcript: "private raw utterance" },
    });
    assert.equal(rejected.status, 400);
  } finally {
    restore();
  }
});

test("family PoC metrics query is scoped by authenticated family and requested person", async () => {
  const authUserId = "00000000-0000-4000-8000-0000000000a1";
  const rpcBodies = [];
  const restore = setupEnvironment(async (input, init) => {
    const url = new URL(String(input));
    if (url.pathname === "/auth/v1/user") {
      return Response.json({ id: authUserId, email: "family-a@example.test" });
    }
    const body = JSON.parse(init.body);
    rpcBodies.push(body);
    if (body.target_person_id === personB) {
      return Response.json({ message: "family_person_not_found" }, { status: 400 });
    }
    return Response.json({
      person_id: personA,
      contact_preference: "active",
      total_calls: 3,
      first_call_at: "2026-09-01T06:00:00.000Z",
      latest_call_at: "2026-09-02T06:00:00.000Z",
      calls_last_7d: 3,
      calls_last_30d: 3,
      total_duration_seconds: 720,
      average_duration_seconds: 240,
      user_initiated_calls: 1,
      explicit_positive_calls: 2,
      wants_to_talk_again_calls: 1,
      ai_rejection_calls: 0,
      asked_if_ai_calls: 1,
      requested_stop_contact_calls: 0,
      calls: [{
        conversation_id: conversationId,
        started_at: "2026-09-02T06:00:00.000Z",
        duration_seconds: 240,
        user_turn_count: 12,
        ai_turn_count: 12,
        call_sequence_number: 3,
        initiated_by: "user",
        explicit_positive: true,
        wants_to_talk_again: true,
        ai_rejection: false,
        asked_if_ai: true,
        requested_stop_contact: false,
      }],
    });
  }, { browserAuth: true });
  try {
    const ok = await workerRequest(`/api/family/poc-validation?person_id=${personA}`, {
      method: "GET", authorization: "Bearer family-session",
    });
    assert.equal(ok.status, 200);
    assert.equal((await ok.json()).total_calls, 3);
    assert.deepEqual(rpcBodies[0], {
      target_auth_user_id: authUserId,
      target_person_id: personA,
    });

    const forbidden = await workerRequest(`/api/family/poc-validation?person_id=${personB}`, {
      method: "GET", authorization: "Bearer family-session",
    });
    assert.equal(forbidden.status, 403);
  } finally {
    restore();
  }
});

test("migration keeps metrics private, sequence-safe, and opt-out capable", async () => {
  const sql = await readFile(new URL("../supabase/migrations/20260902040000_add_senior_engagement_validation.sql", import.meta.url), "utf8");
  assert.match(sql, /unique \(person_id, call_sequence_number\)/);
  assert.match(sql, /pg_advisory_xact_lock/);
  assert.match(sql, /resolve_family_account\(target_auth_user_id\)/);
  assert.match(sql, /mimoria_contact_preference = 'paused_by_user'/);
  assert.match(sql, /revoke all on table public\.senior_engagement_call_metrics/);
  assert.doesNotMatch(sql, /\btranscript\s+(?:text|jsonb)\b/i);
});
