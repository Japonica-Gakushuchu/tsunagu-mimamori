import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const authUserA = "00000000-0000-4000-8000-0000000000a1";
const authUserB = "00000000-0000-4000-8000-0000000000b1";
const familyA = "00000000-0000-4000-8000-0000000000a2";
const familyB = "00000000-0000-4000-8000-0000000000b2";

function contextId(index) {
  return `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
}

async function apiRequest(method, token, body) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set(
    "family-conversation-context-api-test",
    `${process.pid}-${Date.now()}-${Math.random()}`,
  );
  const { default: worker } = await import(workerUrl.href);
  const headers = { accept: "application/json" };
  if (token) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) headers["content-type"] = "application/json";
  return worker.fetch(
    new Request("http://localhost/api/family/conversation-context", {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

function testEnvironment() {
  const originalFetch = globalThis.fetch;
  const originalEnv = {
    publicUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    publicKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    serverUrl: process.env.SUPABASE_URL,
    serverSecret: process.env.SUPABASE_SECRET_KEY,
  };
  const accounts = new Map([
    [authUserA, familyA],
    [authUserB, familyB],
  ]);
  const items = [];
  let sequence = 1;

  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.example";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
  process.env.SUPABASE_URL = "https://supabase.example";
  process.env.SUPABASE_SECRET_KEY = "test-server-secret";

  globalThis.fetch = async (input, init) => {
    const url = input instanceof URL ? input : new URL(String(input));
    if (url.pathname === "/auth/v1/user") {
      const authorization = new Headers(init?.headers).get("authorization");
      const id = authorization === "Bearer session-a"
        ? authUserA
        : authorization === "Bearer session-b"
          ? authUserB
          : null;
      return id
        ? Response.json({ id, email: "family@example.com" })
        : Response.json({ error: "invalid_session" }, { status: 401 });
    }

    assert.equal(new Headers(init?.headers).get("apikey"), "test-server-secret");
    assert.equal(new Headers(init?.headers).has("authorization"), false);
    const body = JSON.parse(String(init?.body));
    const familyId = accounts.get(body.target_auth_user_id);
    if (!familyId) {
      return Response.json({ message: "family_account_not_found" }, { status: 400 });
    }

    if (url.pathname.endsWith("/list_active_family_conversation_context")) {
      return Response.json(items
        .filter((item) => item.family_id === familyId && item.status === "active")
        .sort((left, right) => right.created_at.localeCompare(left.created_at))
        .slice(0, 5)
        .map(publicItem));
    }

    if (url.pathname.endsWith("/create_family_conversation_context")) {
      const activeCount = items.filter(
        (item) => item.family_id === familyId && item.status === "active",
      ).length;
      if (activeCount >= 5) {
        return Response.json({ message: "active_context_limit_reached" }, { status: 400 });
      }
      const timestamp = new Date(Date.UTC(2026, 8, 2, 1, 0, sequence)).toISOString();
      const item = {
        id: contextId(sequence),
        family_id: familyId,
        content: body.target_content,
        status: "active",
        created_at: timestamp,
        updated_at: timestamp,
      };
      sequence += 1;
      items.push(item);
      return Response.json([publicItem(item)]);
    }

    if (url.pathname.endsWith("/archive_family_conversation_context")) {
      const item = items.find(
        (candidate) => candidate.id === body.target_context_id
          && candidate.family_id === familyId
          && candidate.status === "active",
      );
      if (!item) return Response.json(false);
      item.status = "archived";
      item.updated_at = new Date(Date.UTC(2026, 8, 2, 2)).toISOString();
      return Response.json(true);
    }

    return Response.json({ message: "unknown_rpc" }, { status: 404 });
  };

  return {
    items,
    restore() {
      globalThis.fetch = originalFetch;
      restoreEnv("NEXT_PUBLIC_SUPABASE_URL", originalEnv.publicUrl);
      restoreEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", originalEnv.publicKey);
      restoreEnv("SUPABASE_URL", originalEnv.serverUrl);
      restoreEnv("SUPABASE_SECRET_KEY", originalEnv.serverSecret);
    },
  };
}

function publicItem(item) {
  return {
    id: item.id,
    content: item.content,
    status: "active",
    created_at: item.created_at,
    updated_at: item.updated_at,
  };
}

function restoreEnv(name, value) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

test("family A can create and reload multiple active contexts", async () => {
  const environment = testEnvironment();
  try {
    const first = await apiRequest("POST", "session-a", {
      content: "今週末、孫の水泳大会があります",
    });
    assert.equal(first.status, 201);
    const firstPayload = await first.json();
    assert.equal(firstPayload.item.content, "今週末、孫の水泳大会があります");
    assert.equal("family_id" in firstPayload.item, false);

    const second = await apiRequest("POST", "session-a", {
      content: "来月の日曜日に遊びに行く予定です",
    });
    assert.equal(second.status, 201);

    const list = await apiRequest("GET", "session-a");
    assert.equal(list.status, 200);
    assert.equal(list.headers.get("cache-control"), "private, no-store");
    const payload = await list.json();
    assert.equal(payload.items.length, 2);
    assert.deepEqual(
      new Set(payload.items.map((item) => item.content)),
      new Set([
        "今週末、孫の水泳大会があります",
        "来月の日曜日に遊びに行く予定です",
      ]),
    );
    assert.equal(payload.items.some((item) => "family_id" in item), false);
  } finally {
    environment.restore();
  }
});

test("family B cannot read or archive family A context", async () => {
  const environment = testEnvironment();
  try {
    const created = await apiRequest("POST", "session-a", {
      content: "昨日送った写真について聞いてほしい",
    });
    const createdId = (await created.json()).item.id;

    const familyBList = await apiRequest("GET", "session-b");
    assert.deepEqual(await familyBList.json(), { items: [] });

    const familyBDelete = await apiRequest("DELETE", "session-b", { id: createdId });
    assert.equal(familyBDelete.status, 404);
    assert.equal((await familyBDelete.json()).error.code, "context_not_found");

    const familyAList = await apiRequest("GET", "session-a");
    assert.equal((await familyAList.json()).items.length, 1);
  } finally {
    environment.restore();
  }
});

test("empty, oversized, and client-selected family input is rejected", async () => {
  const environment = testEnvironment();
  try {
    for (const body of [
      { content: "   " },
      { content: "あ".repeat(161) },
      { content: "有効な本文", family_id: familyB },
    ]) {
      const response = await apiRequest("POST", "session-a", body);
      assert.equal(response.status, 400);
      assert.equal((await response.json()).error.code, "invalid_context_content");
    }
    assert.equal(environment.items.length, 0);
  } finally {
    environment.restore();
  }
});

test("an archived context disappears from the active list", async () => {
  const environment = testEnvironment();
  try {
    const created = await apiRequest("POST", "session-a", { content: "来月遊びに行く予定" });
    const id = (await created.json()).item.id;
    const removed = await apiRequest("DELETE", "session-a", { id });
    assert.equal(removed.status, 204);

    const list = await apiRequest("GET", "session-a");
    assert.deepEqual(await list.json(), { items: [] });
    assert.equal(environment.items[0].status, "archived");
  } finally {
    environment.restore();
  }
});

test("one family can keep at most five active contexts", async () => {
  const environment = testEnvironment();
  try {
    for (let index = 1; index <= 5; index += 1) {
      const response = await apiRequest("POST", "session-a", { content: `話題${index}` });
      assert.equal(response.status, 201);
    }
    const sixth = await apiRequest("POST", "session-a", { content: "話題6" });
    assert.equal(sixth.status, 409);
    assert.equal((await sixth.json()).error.code, "context_limit_reached");
  } finally {
    environment.restore();
  }
});

test("conversation context API requires a valid authenticated session", async () => {
  const environment = testEnvironment();
  try {
    const response = await apiRequest("GET", null);
    assert.equal(response.status, 401);
    assert.equal((await response.json()).error.code, "authentication_required");
  } finally {
    environment.restore();
  }
});

test("migration keeps private context tenant-scoped and out of public trends", async () => {
  const migration = await readFile(
    new URL("../supabase/migrations/20260902000000_add_family_conversation_context.sql", import.meta.url),
    "utf8",
  );
  assert.match(migration, /create table public\.family_account/i);
  assert.match(migration, /auth_user_id uuid primary key references auth\.users\(id\)/i);
  assert.match(migration, /create table public\.family_conversation_context/i);
  assert.match(migration, /char_length\(btrim\(content\)\) between 1 and 160/i);
  assert.match(migration, /alter table public\.family_conversation_context enable row level security/i);
  assert.match(migration, /context\.family_id = resolved_family_id/i);
  assert.match(migration, /where \(select count\(\*\) from auth\.users\) = 1[\s\S]*and \(select count\(\*\) from public\.family\) = 1/i);
  assert.match(migration, /revoke all on table public\.family_conversation_context[\s\S]*from public, anon, authenticated/i);
  assert.doesNotMatch(migration, /insert into public\.public_trends/i);
  assert.doesNotMatch(migration, /observation_refresh_public_trends/i);
});
