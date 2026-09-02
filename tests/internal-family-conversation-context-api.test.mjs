import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const familyA = "00000000-0000-4000-8000-0000000000a2";
const familyB = "00000000-0000-4000-8000-0000000000b2";
const personA = "00000000-0000-4000-8000-0000000000a3";
const personB = "00000000-0000-4000-8000-0000000000b3";

function context(index, overrides = {}) {
  return {
    id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    content: `家族Aの共有情報${index}`,
    status: "active",
    usage_mode: index % 2 === 0 ? "ongoing" : "one_time",
    expires_at: null,
    last_discussed_at: index === 2 ? "2026-09-01T06:00:00.000Z" : null,
    ...overrides,
  };
}

async function apiRequest({
  authorization = "Bearer test-ingest-key-that-is-at-least-32-chars",
  body = { family_id: familyA, person_id: personA },
} = {}) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set(
    "internal-family-context-api-test",
    `${process.pid}-${Date.now()}-${Math.random()}`,
  );
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(
    new Request("http://localhost/api/internal/family-conversation-context", {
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

test("internal Family Context API returns only the authenticated subject family contexts", async () => {
  let upstream;
  const restore = setupEnvironment(async (input, init) => {
    upstream = { url: new URL(String(input)), init };
    return Response.json(Array.from({ length: 6 }, (_, index) => context(index + 1)));
  });
  try {
    const response = await apiRequest();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    const payload = await response.json();
    assert.equal(payload.items.length, 5);
    assert.equal(payload.items.some((item) => "family_id" in item), false);
    assert.equal(payload.items[1].usage_mode, "ongoing");
    assert.equal(payload.items[1].last_discussed_at, "2026-09-01T06:00:00.000Z");

    assert.equal(
      upstream.url.pathname,
      "/rest/v1/rpc/list_active_family_conversation_context_for_subject",
    );
    assert.equal(upstream.init.method, "POST");
    assert.deepEqual(JSON.parse(upstream.init.body), {
      target_family_id: familyA,
      target_person_id: personA,
    });
    assert.equal(new Headers(upstream.init.headers).get("apikey"), "test-server-secret");
  } finally {
    restore();
  }
});

test("internal Family Context API omits an expired row before returning it to Voice", async () => {
  const restore = setupEnvironment(async () => Response.json([
    context(1, { expires_at: "2000-01-01T00:00:00.000Z" }),
    context(2, { expires_at: "2099-01-01T00:00:00.000Z" }),
  ]));
  try {
    const response = await apiRequest();
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.deepEqual(payload.items.map((item) => item.id), [context(2).id]);
  } finally {
    restore();
  }
});

test("internal Family Context API rejects an invalid server credential", async () => {
  const restore = setupEnvironment(async () => {
    throw new Error("Supabase must not be called");
  });
  try {
    const response = await apiRequest({ authorization: "Bearer wrong-key" });
    assert.equal(response.status, 401);
    assert.equal((await response.json()).error.code, "family_context_unauthorized");
  } finally {
    restore();
  }
});

test("internal Family Context API enforces family and person isolation", async () => {
  const restore = setupEnvironment(async (_input, init) => {
    const body = JSON.parse(init.body);
    if (body.target_family_id === familyA && body.target_person_id === personB) {
      return Response.json({ message: "family_person_not_found" }, { status: 400 });
    }
    return Response.json([]);
  });
  try {
    const response = await apiRequest({
      body: { family_id: familyA, person_id: personB },
    });
    assert.equal(response.status, 403);
    assert.equal((await response.json()).error.code, "family_context_forbidden");

    const familyBResponse = await apiRequest({
      body: { family_id: familyB, person_id: personB },
    });
    assert.equal(familyBResponse.status, 200);
    assert.deepEqual(await familyBResponse.json(), { items: [] });
  } finally {
    restore();
  }
});

test("internal Family Context API rejects client-selected extra fields", async () => {
  const restore = setupEnvironment(async () => {
    throw new Error("Supabase must not be called");
  });
  try {
    const response = await apiRequest({
      body: { family_id: familyA, person_id: personA, content: "do not accept" },
    });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error.code, "family_context_invalid");
  } finally {
    restore();
  }
});

test("internal read migration validates person ownership and never touches public trends", async () => {
  const migration = await readFile(
    new URL(
      "../supabase/migrations/20260902010000_add_internal_family_context_read.sql",
      import.meta.url,
    ),
    "utf8",
  );
  assert.match(migration, /person\.id = target_person_id/i);
  assert.match(migration, /person\.family_id = target_family_id/i);
  assert.match(migration, /context\.family_id = target_family_id/i);
  assert.match(migration, /context\.status = 'active'/i);
  assert.match(migration, /limit 5/i);
  assert.doesNotMatch(migration, /public_trends/i);
});

test("lifecycle migration keeps expiry and recent-discussion filtering in the subject RPC", async () => {
  const migration = await readFile(
    new URL(
      "../supabase/migrations/20260902030000_manage_family_context_lifecycle.sql",
      import.meta.url,
    ),
    "utf8",
  );
  assert.match(
    migration,
    /context\.status = 'active'[\s\S]*context\.expires_at is null or context\.expires_at > now\(\)/i,
  );
  assert.match(
    migration,
    /order by context\.last_discussed_at asc nulls first, context\.created_at desc/i,
  );
  assert.match(migration, /person\.family_id = target_family_id/i);
});

test("person-scope migration never returns a different monitored person's context", async () => {
  const migration = await readFile(
    new URL(
      "../supabase/migrations/20260902110000_scope_family_context_by_person.sql",
      import.meta.url,
    ),
    "utf8",
  );
  assert.match(migration, /add column if not exists person_id uuid/i);
  assert.match(
    migration,
    /list_active_family_conversation_context_for_subject[\s\S]*context\.family_id = target_family_id[\s\S]*context\.person_id = target_person_id/i,
  );
  assert.match(
    migration,
    /context\.status = 'active'[\s\S]*context\.expires_at is null or context\.expires_at > now\(\)/i,
  );
});
