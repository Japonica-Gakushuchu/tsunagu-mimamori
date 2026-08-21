import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", { headers: { accept: "text/html" } }),
    {
      ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) },
    },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

async function productSources() {
  const [app, conversations, trust, screens] = await Promise.all([
    readFile(new URL("../app/App.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/conversation-data.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/components/MessageTrust.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/components/ResolutionScreens.tsx", import.meta.url), "utf8"),
  ]);
  return { app, conversations, trust, screens, all: `${app}\n${conversations}\n${trust}\n${screens}` };
}

test("server-renders the conversation-bridging product", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<html[^>]*lang="ja"/i);
  assert.match(html, /<title>[^<]*つなぐ便り[^<]*<\/title>/i);
  assert.match(html, /電話に出るだけ|いつもの電話/);
  assert.match(html, /AIからのお知らせ/);
  assert.match(html, /山田 和子/);
});

test("makes reassurance and the growing family AI visible in the first dashboard", async () => {
  const response = await render();
  const html = await response.text();

  assert.match(html, /今日がわかる。[\s\S]{0,80}話すほど、家族らしくなる/);
  assert.match(html, /今日のお母さんの様子/);
  assert.match(html, /今日 10:03/);
  assert.match(html, /5分20秒/);
  assert.match(html, /AIコメント/);
  for (const layer of ["Conversation Understanding", "Information Organization", "Family Memory"]) {
    assert.match(html, new RegExp(layer), `missing family AI layer: ${layer}`);
  }
  for (const signal of ["体調", "食事", "睡眠", "気分", "外出", "最近の出来事", "家族への関心", "気になる変化"]) {
    assert.match(html, new RegExp(signal), `missing understood signal: ${signal}`);
  }
  assert.match(html, /AIからの気づき/);
  assert.match(html, /過去30日[\s\S]{0,120}最近7日/);
  assert.match(html, /メッセージアプリとの違い/);
});

test("exposes the conversation loop and AI operations surfaces", async () => {
  const response = await render();
  const html = await response.text();

  for (const label of [
    "ホーム",
    "AIからのお知らせ",
    "会話の進み具合",
    "AI電話",
    "家族情報",
    "Family Guidance",
    "Family Memory",
    "AI Insights",
    "AI品質",
    "信頼・設定",
  ]) {
    assert.match(html, new RegExp(label), `missing core experience: ${label}`);
  }
});

test("keeps family updates low-effort and exposes sharing boundaries", async () => {
  const { all, trust } = await productSources();

  for (const copy of [
    "基本的に返信は不要です",
    "今日も元気に会話できました",
    "AI Memory更新",
    "AIに伝えておく家族情報",
    "祖母に伝えてよいこと",
    "詳細な予定",
    "個人的な情報",
  ]) {
    assert.match(all, new RegExp(copy), `missing low-effort family update: ${copy}`);
  }
  assert.match(trust, /明示的な許可なしに会話へ使わない/);
});

test("supports all six demo scenarios and a complete conversation loop", async () => {
  const response = await render();
  const html = await response.text();
  const { conversations } = await productSources();

  for (const scenario of ["会話を完結", "共有しない", "家族ルール", "優先して知らせる", "AIが実行しない", "家族AIが育つ"]) {
    assert.match(html, new RegExp(scenario), `missing demo scenario: ${scenario}`);
  }

  for (const stage of [
    "和子さんの気がかり",
    "AIが意図を整理して質問",
    "俊さんが回答",
    "次回の電話で伝達予定",
    "会話が完結",
  ]) {
    assert.match(conversations, new RegExp(stage), `missing timeline stage: ${stage}`);
  }
  assert.match(conversations, /家族へ共有することを確認済み/);
  assert.match(conversations, /急ぎません/);
});

test("makes trust controls and privacy boundaries explicit", async () => {
  const { trust } = await productSources();

  for (const requirement of [
    "Google Calendar 連携済み",
    "詳細をそのまま親へ伝えることはありません",
    "家族へ共有",
    "AIだけ記憶",
    "共有しない",
    "通話音声は保存しない",
    "確認用に7日間だけ保存",
    "2回続けて電話に出なかった",
    "毎回同じ番号からお電話します",
    "家族による事前登録済み",
  ]) {
    assert.match(trust, new RegExp(requirement), `missing trust requirement: ${requirement}`);
  }
  assert.match(trust, /type="radio"/);
  assert.match(trust, /type="checkbox"/);
  assert.match(trust, /aria-live="polite"/);
});

test("states mock and non-medical limits without unsafe claims", async () => {
  const response = await render();
  const html = await response.text();
  const { all } = await productSources();

  assert.match(all, /実際の電話発信|実際の電話/);
  assert.match(`${html}\n${all}`, /医療診断/);
  assert.match(all, /緊急通報/);
  assert.doesNotMatch(all, /AIの精度[^\n]{0,30}(?:9[0-9]|100)%/i);
  assert.doesNotMatch(all, /異常なし/);
  assert.doesNotMatch(all, /病院へ行くべき/);
});
