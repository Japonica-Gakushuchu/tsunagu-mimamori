import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const familyId = "00000000-0000-4000-8000-000000000010";
const personId = "00000000-0000-4000-8000-000000000011";
const conversationId = "00000000-0000-4000-8000-000000000012";
const contextId = "00000000-0000-4000-8000-000000000013";

const validPayload = {
  event_version: "family_context.interactions.v1",
  conversation_id: conversationId,
  family_id: familyId,
  person_id: personId,
  conversation_at: "2026-09-02T06:00:00.000Z",
  interactions: [{
    context_id: contextId,
    discussed: true,
    user_response_observed: true,
    user_declined_topic: false,
    family_shareable: true,
    summary: "お孫さんの水泳大会を楽しみにしていました。",
  }],
};

async function apiRequest({
  authorization = "Bearer test-ingest-key-that-is-at-least-32-chars",
  body = validPayload,
} = {}) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set(
    "family-context-interaction-test",
    `${process.pid}-${Date.now()}-${Math.random()}`,
  );
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(
    new Request("http://localhost/api/internal/family-context-interactions", {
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

function restoreEnv(name, value) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

function setupEnvironment(fetchImpl) {
  const originalFetch = globalThis.fetch;
  const original = {
    url: process.env.SUPABASE_URL,
    secret: process.env.SUPABASE_SECRET_KEY,
    role: process.env.SUPABASE_SERVICE_ROLE_KEY,
    ingestKey: process.env.OBSERVATION_INGEST_KEY,
  };
  process.env.SUPABASE_URL = "https://supabase.example";
  process.env.SUPABASE_SECRET_KEY = "test-server-secret";
  process.env.OBSERVATION_INGEST_KEY = "test-ingest-key-that-is-at-least-32-chars";
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  globalThis.fetch = fetchImpl;
  return () => {
    globalThis.fetch = originalFetch;
    restoreEnv("SUPABASE_URL", original.url);
    restoreEnv("SUPABASE_SECRET_KEY", original.secret);
    restoreEnv("SUPABASE_SERVICE_ROLE_KEY", original.role);
    restoreEnv("OBSERVATION_INGEST_KEY", original.ingestKey);
  };
}

test("stores one validated private interaction without Transcript evidence", async () => {
  let upstream;
  const restore = setupEnvironment(async (input, init) => {
    upstream = { url: new URL(String(input)), init };
    return Response.json(1);
  });
  try {
    const response = await apiRequest();
    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), { stored: 1 });
    assert.equal(
      upstream.url.pathname,
      "/rest/v1/rpc/ingest_family_context_interactions",
    );
    const body = JSON.parse(upstream.init.body);
    assert.equal(body.target_family_id, familyId);
    assert.equal(body.target_person_id, personId);
    assert.equal(body.target_conversation_id, conversationId);
    assert.deepEqual(body.target_interactions, validPayload.interactions);
    assert.doesNotMatch(JSON.stringify(body), /transcript|evidence|full_user_utterance/i);
    assert.equal(new Headers(upstream.init.headers).get("apikey"), "test-server-secret");
  } finally {
    restore();
  }
});

test("rejects invalid credentials and raw Transcript fields before persistence", async () => {
  const restore = setupEnvironment(async () => {
    throw new Error("Supabase must not be called");
  });
  try {
    const unauthorized = await apiRequest({ authorization: "Bearer wrong-key" });
    assert.equal(unauthorized.status, 401);

    const rawTranscript = await apiRequest({
      body: { ...validPayload, transcript: "保存してはいけない全文" },
    });
    assert.equal(rawTranscript.status, 400);

    const nonShareable = await apiRequest({
      body: {
        ...validPayload,
        interactions: [{ ...validPayload.interactions[0], family_shareable: false }],
      },
    });
    assert.equal(nonShareable.status, 400);

    const ambiguousDecline = await apiRequest({
      body: {
        ...validPayload,
        interactions: [{
          ...validPayload.interactions[0],
          user_declined_topic: "maybe",
        }],
      },
    });
    assert.equal(ambiguousDecline.status, 400);

    const llmSelectedArchive = await apiRequest({
      body: {
        ...validPayload,
        interactions: [{ ...validPayload.interactions[0], archive: true }],
      },
    });
    assert.equal(llmSelectedArchive.status, 400);
  } finally {
    restore();
  }
});

test("accepts an explicit decline flag while retaining the private interaction", async () => {
  let upstream;
  const restore = setupEnvironment(async (_input, init) => {
    upstream = JSON.parse(init.body);
    return Response.json(1);
  });
  try {
    const response = await apiRequest({
      body: {
        ...validPayload,
        interactions: [{
          ...validPayload.interactions[0],
          user_declined_topic: true,
          summary: "本人はこの話題について話すことを希望しませんでした。",
        }],
      },
    });
    assert.equal(response.status, 201);
    assert.equal(upstream.target_interactions[0].user_declined_topic, true);
  } finally {
    restore();
  }
});

test("returns a safe conflict for a context or conversation outside the family", async () => {
  const restore = setupEnvironment(async () =>
    Response.json({ message: "family_context_not_owned" }, { status: 400 })
  );
  try {
    const response = await apiRequest();
    assert.equal(response.status, 409);
    assert.equal(
      (await response.json()).error.code,
      "family_context_interaction_invalid_reference",
    );
  } finally {
    restore();
  }
});

test("migration enforces isolation, idempotency, and exclusion from public trends", async () => {
  const migration = await readFile(
    new URL(
      "../supabase/migrations/20260902020000_add_family_context_interactions.sql",
      import.meta.url,
    ),
    "utf8",
  );

  assert.match(migration, /create table public\.family_context_interactions/i);
  assert.match(migration, /char_length\(btrim\(summary\)\) between 1 and 100/i);
  assert.match(migration, /unique \(conversation_id, context_id\)/i);
  assert.match(
    migration,
    /foreign key \(family_id, context_id\)[\s\S]*references public\.family_conversation_context\(family_id, id\)/i,
  );
  assert.match(
    migration,
    /person\.id = target_person_id[\s\S]*person\.family_id = target_family_id/i,
  );
  assert.match(migration, /conversation\.id = target_conversation_id/i);
  assert.match(migration, /on conflict \(conversation_id, context_id\) do update/i);
  assert.match(migration, /alter table public\.family_context_interactions enable row level security/i);
  assert.match(
    migration,
    /revoke all on table public\.family_context_interactions[\s\S]*from public, anon, authenticated/i,
  );
  assert.doesNotMatch(migration, /insert into public\.public_trends/i);
  assert.doesNotMatch(migration, /refresh_public_trends/i);
  assert.doesNotMatch(migration, /raw_transcript|evidence_text|full_user_utterance/i);
});

test("lifecycle interaction migration stores first, updates recency, and archives only one-time topics", async () => {
  const migration = await readFile(
    new URL(
      "../supabase/migrations/20260902030000_manage_family_context_lifecycle.sql",
      import.meta.url,
    ),
    "utf8",
  );
  const insertAt = migration.indexOf("insert into public.family_context_interactions");
  const lifecycleUpdateAt = migration.indexOf("update public.family_conversation_context context", insertAt);
  assert.ok(insertAt >= 0 && lifecycleUpdateAt > insertAt);
  assert.match(migration, /on conflict \(conversation_id, context_id\) do update/i);
  assert.match(migration, /user_declined_topic boolean not null default false/i);
  assert.match(migration, /last_discussed_at = case[\s\S]*target_conversation_at/i);
  assert.match(
    migration,
    /context\.usage_mode = 'one_time'[\s\S]*interaction_discussed[\s\S]*interaction_user_response_observed[\s\S]*or interaction_user_declined_topic[\s\S]*then 'archived'/i,
  );
  assert.match(migration, /archived_at = case[\s\S]*coalesce\(context\.archived_at, now\(\)\)/i);
  assert.doesNotMatch(migration, /context\.usage_mode = 'ongoing'[\s\S]*then 'archived'/i);
  assert.doesNotMatch(migration, /interaction\s*->>\s*'archive'/i);
});

test("person-scope migration rejects archived, expired, and cross-person interaction references", async () => {
  const migration = await readFile(
    new URL(
      "../supabase/migrations/20260902110000_scope_family_context_by_person.sql",
      import.meta.url,
    ),
    "utf8",
  );
  assert.match(
    migration,
    /context\.family_id = new\.family_id[\s\S]*context\.person_id = new\.person_id/i,
  );
  assert.match(
    migration,
    /context\.status = 'active'[\s\S]*context\.expires_at is null or context\.expires_at > now\(\)/i,
  );
  assert.match(
    migration,
    /existing\.conversation_id = new\.conversation_id[\s\S]*existing\.context_id = new\.context_id/i,
  );
});
