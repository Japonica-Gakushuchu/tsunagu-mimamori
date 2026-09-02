import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const authUserA = "00000000-0000-4000-8000-0000000000a1";
const authUserB = "00000000-0000-4000-8000-0000000000b1";
const familyA = "00000000-0000-4000-8000-0000000000a2";
const familyB = "00000000-0000-4000-8000-0000000000b2";
const testNow = Date.now();

function contextId(index) {
  return `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
}

function contextInput(content, overrides = {}) {
  return {
    content,
    usage_mode: "one_time",
    expires_at: null,
    ...overrides,
  };
}

function tokyoDate(value = new Date(testNow)) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  const part = (type) => parts.find((item) => item.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function endOfTokyoDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 14, 59, 59, 999)).toISOString();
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
        .filter((item) => item.family_id === familyId
          && item.status === "active"
          && (item.expires_at === null || Date.parse(item.expires_at) > testNow))
        .sort((left, right) => right.created_at.localeCompare(left.created_at))
        .slice(0, 5)
        .map(publicItem));
    }

    if (url.pathname.endsWith("/list_recent_family_conversation_context_responses")) {
      return Response.json(items
        .filter((item) => item.family_id === familyId
          && item.status === "archived"
          && typeof item.latest_response_summary === "string"
          && typeof item.latest_response_conversation_at === "string")
        .sort((left, right) =>
          right.latest_response_conversation_at.localeCompare(
            left.latest_response_conversation_at,
          ))
        .slice(0, 5)
        .map((item) => ({
          id: item.id,
          content: item.content,
          status: "archived",
          archived_at: item.archived_at,
          latest_response_summary: item.latest_response_summary,
          latest_response_conversation_at:
            item.latest_response_conversation_at,
        })));
    }

    if (url.pathname.endsWith("/create_family_conversation_context")) {
      const activeCount = items.filter(
        (item) => item.family_id === familyId
          && item.status === "active"
          && (item.expires_at === null || Date.parse(item.expires_at) > testNow),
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
        usage_mode: body.target_usage_mode,
        expires_at: body.target_expires_at,
        archived_at: null,
        last_discussed_at: null,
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
          && candidate.family_id === familyId,
      );
      if (!item) return Response.json(false);
      if (item.status === "active") {
        item.status = "archived";
        item.archived_at = new Date(Date.UTC(2026, 8, 2, 2)).toISOString();
        item.updated_at = new Date(Date.UTC(2026, 8, 2, 2)).toISOString();
      }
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
    usage_mode: item.usage_mode,
    expires_at: item.expires_at,
    last_discussed_at: item.last_discussed_at,
    created_at: item.created_at,
    updated_at: item.updated_at,
    latest_response_summary: item.latest_response_summary ?? null,
    latest_response_conversation_at:
      item.latest_response_conversation_at ?? null,
  };
}

function restoreEnv(name, value) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

test("family A can create and reload multiple active contexts", async () => {
  const environment = testEnvironment();
  try {
    const first = await apiRequest(
      "POST",
      "session-a",
      contextInput("今週末、孫の水泳大会があります", {
        expires_at: "2099-09-06",
      }),
    );
    assert.equal(first.status, 201);
    const firstPayload = await first.json();
    assert.equal(firstPayload.item.content, "今週末、孫の水泳大会があります");
    assert.equal(firstPayload.item.usage_mode, "one_time");
    assert.equal(firstPayload.item.expires_at, "2099-09-06T14:59:59.999Z");
    assert.equal("family_id" in firstPayload.item, false);

    const second = await apiRequest(
      "POST",
      "session-a",
      contextInput("来月の日曜日に遊びに行く予定です", {
        usage_mode: "ongoing",
      }),
    );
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
    const created = await apiRequest(
      "POST",
      "session-a",
      contextInput("昨日送った写真について聞いてほしい"),
    );
    const createdId = (await created.json()).item.id;

    const familyBList = await apiRequest("GET", "session-b");
    assert.deepEqual(await familyBList.json(), { items: [], recent_responses: [] });

    const familyBDelete = await apiRequest("DELETE", "session-b", { id: createdId });
    assert.equal(familyBDelete.status, 404);
    assert.equal((await familyBDelete.json()).error.code, "context_not_found");

    const familyAList = await apiRequest("GET", "session-a");
    assert.equal((await familyAList.json()).items.length, 1);
  } finally {
    environment.restore();
  }
});

test("only the owning family sees a saved response summary on its context", async () => {
  const environment = testEnvironment();
  try {
    const created = await apiRequest(
      "POST",
      "session-a",
      contextInput("今週末、孫の水泳大会があります"),
    );
    const createdId = (await created.json()).item.id;
    const stored = environment.items.find((item) => item.id === createdId);
    stored.latest_response_summary = "お孫さんの水泳大会を楽しみにしていました。";
    stored.latest_response_conversation_at = "2026-09-02T06:00:00.000Z";

    const familyAList = await apiRequest("GET", "session-a");
    const familyAItem = (await familyAList.json()).items[0];
    assert.deepEqual(familyAItem.latest_response, {
      summary: "お孫さんの水泳大会を楽しみにしていました。",
      conversation_at: "2026-09-02T06:00:00.000Z",
    });

    const familyBList = await apiRequest("GET", "session-b");
    assert.deepEqual(await familyBList.json(), { items: [], recent_responses: [] });
  } finally {
    environment.restore();
  }
});

test("empty, oversized, and client-selected family input is rejected", async () => {
  const environment = testEnvironment();
  try {
    for (const body of [
      { content: "   " },
      contextInput("あ".repeat(161)),
      { ...contextInput("有効な本文"), family_id: familyB },
    ]) {
      const response = await apiRequest("POST", "session-a", body);
      assert.equal(response.status, 400);
      assert.equal((await response.json()).error.code, "invalid_context_content");
    }
    const invalidMode = await apiRequest(
      "POST",
      "session-a",
      contextInput("有効な本文", { usage_mode: "forever" }),
    );
    assert.equal((await invalidMode.json()).error.code, "invalid_context_usage_mode");
    const invalidExpiration = await apiRequest(
      "POST",
      "session-a",
      contextInput("有効な本文", { expires_at: "2026-02-30" }),
    );
    assert.equal(
      (await invalidExpiration.json()).error.code,
      "invalid_context_expiration",
    );
    const invalidTimestamp = await apiRequest(
      "POST",
      "session-a",
      contextInput("有効な本文", { expires_at: "2026-02-30T12:00:00+09:00" }),
    );
    assert.equal(
      (await invalidTimestamp.json()).error.code,
      "invalid_context_expiration",
    );
    assert.equal(environment.items.length, 0);
  } finally {
    environment.restore();
  }
});

test("expired contexts are omitted while a selected date lasts through its JST day", async () => {
  const environment = testEnvironment();
  try {
    const todayInTokyo = tokyoDate();
    await apiRequest(
      "POST",
      "session-a",
      contextInput("期限切れの話題", { expires_at: "2026-09-01" }),
    );
    const today = await apiRequest(
      "POST",
      "session-a",
      contextInput("今日までの話題", { expires_at: todayInTokyo }),
    );
    assert.equal(
      (await today.json()).item.expires_at,
      endOfTokyoDate(todayInTokyo),
    );

    const list = await apiRequest("GET", "session-a");
    const payload = await list.json();
    assert.deepEqual(payload.items.map((item) => item.content), ["今日までの話題"]);
  } finally {
    environment.restore();
  }
});

test("an archived context disappears from the active list", async () => {
  const environment = testEnvironment();
  try {
    const created = await apiRequest(
      "POST",
      "session-a",
      contextInput("来月遊びに行く予定"),
    );
    const id = (await created.json()).item.id;
    const removed = await apiRequest("DELETE", "session-a", { id });
    assert.equal(removed.status, 204);
    const duplicate = await apiRequest("DELETE", "session-a", { id });
    assert.equal(duplicate.status, 204);

    const list = await apiRequest("GET", "session-a");
    assert.deepEqual(await list.json(), { items: [], recent_responses: [] });
    assert.equal(environment.items[0].status, "archived");
  } finally {
    environment.restore();
  }
});

test("an auto-archived one-time topic remains visible in recent response history", async () => {
  const environment = testEnvironment();
  try {
    const created = await apiRequest(
      "POST",
      "session-a",
      contextInput("今週末、孫の水泳大会があります"),
    );
    const id = (await created.json()).item.id;
    const stored = environment.items.find((item) => item.id === id);
    stored.status = "archived";
    stored.archived_at = "2026-09-02T06:00:01.000Z";
    stored.latest_response_summary = "お孫さんの水泳大会を楽しみにしていました。";
    stored.latest_response_conversation_at = "2026-09-02T06:00:00.000Z";

    const list = await apiRequest("GET", "session-a");
    assert.deepEqual(await list.json(), {
      items: [],
      recent_responses: [{
        id,
        content: "今週末、孫の水泳大会があります",
        status: "archived",
        archived_at: "2026-09-02T06:00:01.000Z",
        latest_response: {
          summary: "お孫さんの水泳大会を楽しみにしていました。",
          conversation_at: "2026-09-02T06:00:00.000Z",
        },
      }],
    });
  } finally {
    environment.restore();
  }
});

test("one family can keep at most five active contexts", async () => {
  const environment = testEnvironment();
  try {
    const expired = await apiRequest(
      "POST",
      "session-a",
      contextInput("期限切れ", { expires_at: "2000-01-01" }),
    );
    assert.equal(expired.status, 201);
    for (let index = 1; index <= 5; index += 1) {
      const response = await apiRequest("POST", "session-a", contextInput(`話題${index}`));
      assert.equal(response.status, 201);
    }
    const sixth = await apiRequest("POST", "session-a", contextInput("話題6"));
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

test("lifecycle migration adds soft archive fields and filters active RPCs by expiry", async () => {
  const migration = await readFile(
    new URL(
      "../supabase/migrations/20260902030000_manage_family_context_lifecycle.sql",
      import.meta.url,
    ),
    "utf8",
  );
  assert.match(migration, /usage_mode text not null default 'one_time'/i);
  assert.match(migration, /usage_mode in \('one_time', 'ongoing'\)/i);
  assert.match(migration, /add column expires_at timestamptz/i);
  assert.match(migration, /add column archived_at timestamptz/i);
  assert.match(migration, /add column last_discussed_at timestamptz/i);
  assert.match(
    migration,
    /family_context\.status = 'active'[\s\S]*family_context\.expires_at is null[\s\S]*family_context\.expires_at > now\(\)/i,
  );
  assert.match(
    migration,
    /context\.family_id = resolved_family_id[\s\S]*context\.status = 'archived'/i,
  );
  assert.doesNotMatch(migration, /delete\s+from\s+public\.family_conversation_context/i);
});

test("family context create, list, archive, and response history use the mapped person", async () => {
  const migration = await readFile(
    new URL(
      "../supabase/migrations/20260902110000_scope_family_context_by_person.sql",
      import.meta.url,
    ),
    "utf8",
  );
  assert.match(migration, /resolve_family_home_target\(target_auth_user_id\)/i);
  assert.match(
    migration,
    /insert into public\.family_conversation_context[\s\S]*family_id,[\s\S]*person_id,/i,
  );
  assert.match(
    migration,
    /list_recent_family_conversation_context_responses[\s\S]*context\.person_id = resolved_person_id/i,
  );
  assert.match(
    migration,
    /archive_family_conversation_context[\s\S]*context\.person_id = resolved_person_id/i,
  );
});
