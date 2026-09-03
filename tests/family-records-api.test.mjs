import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const userA = "00000000-0000-4000-8000-000000000020";
const elderlyA = "00000000-0000-4000-8000-000000000001";
const elderlyB = "00000000-0000-4000-8000-000000000002";
const familyA = "00000000-0000-4000-8000-000000000010";
const familyB = "00000000-0000-4000-8000-000000000012";
const personA = "00000000-0000-4000-8000-000000000011";
const personB = "00000000-0000-4000-8000-000000000013";
const conversationOne = "00000000-0000-4000-8000-000000000030";
const conversationTwo = "00000000-0000-4000-8000-000000000031";

const managedEnvironmentNames = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "DEMO_ELDERLY_USER_ID",
  "DEMO_FAMILY_ID",
];

async function apiRequest(path = "/api/family/records?month=2026-09", headers = {}) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("family-records-api-test", `${process.pid}-${Date.now()}-${Math.random()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(
    new Request(`http://localhost${path}`, { headers: { accept: "application/json", ...headers } }),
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

function configureApi() {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.example";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
  process.env.SUPABASE_URL = "https://supabase.example";
  process.env.SUPABASE_SECRET_KEY = "test-server-secret";
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
}

function tableName(url) {
  return url.pathname.split("/").at(-1);
}

function dailyStateRows() {
  return [
    {
      id: "00000000-0000-4000-8000-000000000040",
      conversation_id: conversationTwo,
      observed_at: "2026-09-30T14:30:00.000Z",
      overall_status: "attention",
      meal_status: "食欲は少なめ",
      sleep_status: "よく眠れた",
      outing_status: "",
      mood_status: "落ち着いた様子",
      activity_status: "",
      physical_condition_status: "身体が少し重いとのこと",
      ai_insight: "普段より食事量が少ない話がありました。",
      family_summary: "食事について少し確認してください。",
    },
    {
      id: "00000000-0000-4000-8000-000000000041",
      conversation_id: conversationOne,
      observed_at: "2026-08-31T15:30:00.000Z",
      overall_status: "normal",
      meal_status: "朝食を食べた",
      sleep_status: "",
      outing_status: "買い物に行った",
      mood_status: "明るい様子",
      activity_status: "買い物をした",
      physical_condition_status: "普段通り",
      ai_insight: "普段通りの会話でした。",
      family_summary: "大きな変化はありません。",
    },
  ];
}

function observationRows() {
  return [
    {
      id: "00000000-0000-4000-8000-000000000050",
      conversation_id: conversationTwo,
      category: "meal",
      source: "self_reported",
      summary: "昼食は少しだけ食べた",
      observed_at: "2026-09-30T14:30:00.000Z",
    },
    {
      id: "00000000-0000-4000-8000-000000000051",
      conversation_id: conversationTwo,
      category: "conversation_topic",
      source: "self_reported",
      summary: "昼ごはん",
      observed_at: "2026-09-30T14:30:00.000Z",
    },
    {
      id: "00000000-0000-4000-8000-000000000052",
      conversation_id: conversationOne,
      category: "meal",
      source: "self_reported",
      summary: "朝食をしっかり食べた",
      observed_at: "2026-08-31T15:30:00.000Z",
    },
    {
      id: "00000000-0000-4000-8000-000000000053",
      conversation_id: null,
      category: "outing",
      source: "self_reported",
      summary: "午後に近所を散歩した",
      observed_at: "2026-09-14T03:00:00.000Z",
    },
  ];
}

function conversationRows() {
  return [
    {
      id: conversationOne,
      started_at: "2026-08-31T15:25:00.000Z",
      ended_at: "2026-08-31T15:30:00.000Z",
      summary: "買い物と朝食について話しました。",
    },
    {
      id: conversationTwo,
      started_at: "2026-09-30T14:24:00.000Z",
      ended_at: "2026-09-30T14:30:00.000Z",
      summary: "昼食と体調について話しました。",
    },
  ];
}

test("GET /api/family/records requires a valid browser session", async () => {
  const saved = saveEnvironment();
  configureApi();
  try {
    const response = await apiRequest();
    assert.equal(response.status, 401);
    assert.equal((await response.json()).error.code, "authentication_required");
  } finally {
    restoreEnvironment(saved);
  }
});

test("GET /api/family/records scopes every query to the authenticated care target", async () => {
  const originalFetch = globalThis.fetch;
  const saved = saveEnvironment();
  configureApi();
  const dataUrls = [];

  globalThis.fetch = async (input, init) => {
    const url = input instanceof URL ? input : new URL(String(input));
    if (url.pathname === "/auth/v1/user") {
      assert.equal(new Headers(init?.headers).get("authorization"), "Bearer session-a");
      return Response.json({ id: userA });
    }
    if (url.pathname === "/rest/v1/rpc/resolve_family_home_target") {
      assert.deepEqual(JSON.parse(String(init?.body)), { target_auth_user_id: userA });
      return Response.json([{ family_id: familyA, person_id: personA, elderly_user_id: elderlyA }]);
    }

    dataUrls.push(url);
    assert.equal(new Headers(init?.headers).get("apikey"), "test-server-secret");
    const table = tableName(url);
    if (table === "daily_state") {
      assert.equal(url.searchParams.get("elderly_user_id"), `eq.${elderlyA}`);
      assert.equal(
        url.searchParams.get("and"),
        "(observed_at.gte.2026-08-31T15:00:00.000Z,observed_at.lt.2026-09-30T15:00:00.000Z)",
      );
      return Response.json(dailyStateRows());
    }
    if (table === "observation") {
      assert.equal(url.searchParams.get("family_id"), `eq.${familyA}`);
      assert.equal(url.searchParams.get("person_id"), `eq.${personA}`);
      assert.equal(
        url.searchParams.get("and"),
        "(observed_at.gte.2026-08-31T15:00:00.000Z,observed_at.lt.2026-09-30T15:00:00.000Z)",
      );
      return Response.json(observationRows());
    }
    if (table === "conversation") {
      assert.equal(url.searchParams.get("elderly_user_id"), `eq.${elderlyA}`);
      assert.match(url.searchParams.get("id"), /^in\.\(/);
      return Response.json(conversationRows());
    }
    throw new Error(`unexpected request: ${url}`);
  };

  try {
    const response = await apiRequest("/api/family/records?month=2026-09", {
      authorization: "Bearer session-a",
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    const payload = await response.json();
    assert.deepEqual(payload.range, {
      from: "2026-09-01",
      to: "2026-09-30",
      time_zone: "Asia/Tokyo",
    });
    assert.deepEqual(payload.records.map((record) => record.date), ["2026-09-30", "2026-09-14", "2026-09-01"]);
    assert.equal(payload.records[0].daily_state.meal.summary, "昼食は少しだけ食べた");
    assert.equal(payload.records[0].conversation_summary, "昼食と体調について話しました。");
    assert.deepEqual(payload.records[0].conversation_topics, ["昼ごはん"]);
    assert.equal(payload.records[0].last_call.duration_seconds, 360);
    assert.equal(payload.records[1].daily_state.outing.summary, "午後に近所を散歩した");
    assert.equal(payload.records[1].last_call, null);
    assert.ok(dataUrls.every((url) => !url.href.includes(elderlyB) && !url.href.includes(familyB) && !url.href.includes(personB)));
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(saved);
  }
});

test("user A cannot redirect the records API to user B with query or demo IDs", async () => {
  const originalFetch = globalThis.fetch;
  const saved = saveEnvironment();
  configureApi();
  process.env.DEMO_ELDERLY_USER_ID = elderlyB;
  process.env.DEMO_FAMILY_ID = familyB;
  const queriedUrls = [];

  globalThis.fetch = async (input, init) => {
    const url = input instanceof URL ? input : new URL(String(input));
    if (url.pathname === "/auth/v1/user") return Response.json({ id: userA });
    if (url.pathname === "/rest/v1/rpc/resolve_family_home_target") {
      assert.deepEqual(JSON.parse(String(init?.body)), { target_auth_user_id: userA });
      return Response.json([{ family_id: familyA, person_id: personA, elderly_user_id: elderlyA }]);
    }
    queriedUrls.push(url.href);
    if (tableName(url) === "daily_state") return Response.json([]);
    if (tableName(url) === "observation") return Response.json([]);
    throw new Error(`unexpected request: ${url}`);
  };

  try {
    const response = await apiRequest(
      `/api/family/records?month=2026-09&family_id=${familyB}&person_id=${personB}&elderly_user_id=${elderlyB}`,
      { authorization: "Bearer session-a" },
    );
    assert.equal(response.status, 200);
    assert.ok(queriedUrls.some((url) => url.includes(encodeURIComponent(elderlyA))));
    assert.ok(queriedUrls.some((url) => url.includes(encodeURIComponent(personA))));
    assert.ok(queriedUrls.every((url) => !url.includes(elderlyB) && !url.includes(familyB) && !url.includes(personB)));
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(saved);
  }
});

test("GET /api/family/records rejects invalid and oversized date ranges before data access", async () => {
  const originalFetch = globalThis.fetch;
  const saved = saveEnvironment();
  configureApi();
  let resolverCalls = 0;
  globalThis.fetch = async (input) => {
    const url = input instanceof URL ? input : new URL(String(input));
    if (url.pathname === "/auth/v1/user") return Response.json({ id: userA });
    resolverCalls += 1;
    throw new Error(`data access was not expected: ${url}`);
  };

  try {
    for (const query of [
      "month=2026-13",
      "month=2026-09&from=2026-09-01&to=2026-09-30",
      "from=2026-02-30&to=2026-03-01",
      "from=2026-09-02&to=2026-09-01",
      "from=2026-01-01&to=2026-05-01",
      "month=2026-09&month=2026-10",
    ]) {
      const response = await apiRequest(`/api/family/records?${query}`, {
        authorization: "Bearer session-a",
      });
      assert.equal(response.status, 400, query);
      assert.equal((await response.json()).error.code, "invalid_date_range");
    }
    assert.equal(resolverCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(saved);
  }
});

test("GET /api/family/records accepts an inclusive Tokyo date range", async () => {
  const originalFetch = globalThis.fetch;
  const saved = saveEnvironment();
  configureApi();

  globalThis.fetch = async (input, init) => {
    const url = input instanceof URL ? input : new URL(String(input));
    if (url.pathname === "/auth/v1/user") return Response.json({ id: userA });
    if (url.pathname === "/rest/v1/rpc/resolve_family_home_target") {
      return Response.json([{ family_id: familyA, person_id: personA, elderly_user_id: elderlyA }]);
    }
    if (tableName(url) === "daily_state" || tableName(url) === "observation") {
      assert.equal(
        url.searchParams.get("and"),
        "(observed_at.gte.2026-09-01T15:00:00.000Z,observed_at.lt.2026-09-03T15:00:00.000Z)",
      );
      return Response.json([]);
    }
    throw new Error(`unexpected request: ${url} ${init?.method ?? "GET"}`);
  };

  try {
    const response = await apiRequest("/api/family/records?from=2026-09-02&to=2026-09-03", {
      authorization: "Bearer session-a",
    });
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).range, {
      from: "2026-09-02",
      to: "2026-09-03",
      time_zone: "Asia/Tokyo",
    });
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(saved);
  }
});

test("GET /api/family/records fails closed when the account has no target", async () => {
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
    return Response.json([]);
  };

  try {
    const response = await apiRequest("/api/family/records?month=2026-09", {
      authorization: "Bearer session-a",
    });
    assert.equal(response.status, 403);
    assert.equal((await response.json()).error.code, "family_account_not_found");
    assert.equal(dataCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(saved);
  }
});

test("GET /api/family/records returns a safe error when Supabase data is unavailable", async () => {
  const originalFetch = globalThis.fetch;
  const saved = saveEnvironment();
  configureApi();
  globalThis.fetch = async (input) => {
    const url = input instanceof URL ? input : new URL(String(input));
    if (url.pathname === "/auth/v1/user") return Response.json({ id: userA });
    if (url.pathname === "/rest/v1/rpc/resolve_family_home_target") {
      return Response.json([{ family_id: familyA, person_id: personA, elderly_user_id: elderlyA }]);
    }
    throw new Error("connection unavailable");
  };

  try {
    const response = await apiRequest("/api/family/records?month=2026-09", {
      authorization: "Bearer session-a",
    });
    assert.equal(response.status, 503);
    const payload = await response.json();
    assert.equal(payload.error.code, "family_records_unavailable");
    assert.doesNotMatch(JSON.stringify(payload), /test-server-secret/);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment(saved);
  }
});

test("records UI fetches live data and contains no production mock fallback", async () => {
  const [screen, route, service] = await Promise.all([
    readFile(new URL("../app/components/family/RecordsScreen.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/api/family/records/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/family-records-service.ts", import.meta.url), "utf8"),
  ]);
  assert.match(screen, /fetch\(`\/api\/family\/records\?month=/);
  assert.match(screen, /Authorization: `Bearer \$\{session\.access_token\}`/);
  assert.match(screen, /記録を読み込んでいます/);
  assert.match(screen, /見守り対象がまだ登録されていません/);
  assert.match(screen, /記録はありません/);
  assert.match(screen, /data\?\.records\.filter\(\(record\) => record\.date === selectedDate\)/);
  assert.match(screen, /家族の記録は表示していません/);
  assert.doesNotMatch(screen, /familyRecordsMock/);
  assert.match(route, /resolveFamilyHomeTarget/);
  assert.match(service, /person_id: `eq\.\$\{scope\.personId\}`/);
  assert.match(service, /elderly_user_id: `eq\.\$\{scope\.elderlyUserId\}`/);
  assert.doesNotMatch(`${screen}\n${route}\n${service}`, /DEMO_(?:FAMILY|ELDERLY)/);
});

test("Vercel records wrapper exposes GET only", async () => {
  const wrapper = await readFile(
    new URL("../api/family/records.ts", import.meta.url),
    "utf8",
  );

  assert.match(wrapper, /import \{ GET \} from "\.\.\/\.\.\/app\/api\/family\/records\/route\.js"/);
  assert.match(wrapper, /request\.method !== "GET"/);
  assert.match(wrapper, /status: 405/);
  assert.match(wrapper, /Allow: "GET"/);
  assert.match(wrapper, /return GET\(request\)/);
  assert.doesNotMatch(wrapper, /PATCH|POST|PUT|DELETE/);
});
