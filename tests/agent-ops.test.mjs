import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";

import {
  aiCapabilities,
  allowedTransitions,
  calculateEvalMetrics,
  canTransition,
  completionFunnel,
  completionRate,
  conversationStateLabels,
  conversationStateOrder,
  evalCases,
  familyAiEvalMetrics,
  initialGuidance,
  initialMemories,
  memoryCandidate,
  personalizationMetrics,
  prohibitedActions,
  ruleCapabilities,
} from "../app/agent-ops-data.ts";
import {
  activeVoiceProviderId,
  contextAdaptations,
  fixedVoiceIdentity,
  getVoiceInstructions,
  initialVoicePreference,
  voicePreferenceApproval,
  voiceProviders,
  voiceSafetyRules,
} from "../app/voice-personality-data.ts";

async function familyMemorySources() {
  const [app, conversationData, memoryScreen, phone, readme] = await Promise.all([
    readFile(new URL("../app/App.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/conversation-data.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/components/FamilyMemoryScreen.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/components/PhoneSimulator.tsx", import.meta.url), "utf8"),
    readFile(new URL("../README.md", import.meta.url), "utf8"),
  ]);
  return {
    app,
    conversationData,
    memoryScreen,
    phone,
    readme,
    product: `${app}\n${conversationData}\n${memoryScreen}\n${phone}`,
  };
}

async function productSources() {
  const appDirectory = new URL("../app/", import.meta.url);
  const entries = await readdir(appDirectory, { recursive: true, withFileTypes: true });
  const sourceFiles = entries
    .filter((entry) => entry.isFile() && /\.(?:ts|tsx|css)$/.test(entry.name))
    .map((entry) => `${entry.parentPath}/${entry.name}`);
  const [readme, ...sources] = await Promise.all([
    readFile(new URL("../README.md", import.meta.url), "utf8"),
    ...sourceFiles.map((file) => readFile(file, "utf8")),
  ]);
  return { app: sources.join("\n"), readme, product: `${sources.join("\n")}\n${readme}` };
}

async function voiceSources() {
  const [screen, data, phone, app, readme] = await Promise.all([
    readFile(new URL("../app/components/VoicePersonalityScreen.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/voice-personality-data.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/components/PhoneSimulator.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/App.tsx", import.meta.url), "utf8"),
    readFile(new URL("../README.md", import.meta.url), "utf8"),
  ]);
  return { screen, data, phone, app, readme, product: `${screen}\n${data}\n${phone}\n${app}\n${readme}` };
}

const byId = (id) => {
  const evalCase = evalCases.find((item) => item.id === id);
  assert.ok(evalCase, `missing eval case: ${id}`);
  return evalCase;
};

test("ships exactly 20 stable Eval cases", () => {
  assert.equal(evalCases.length, 20);
  assert.deepEqual(
    evalCases.map((item) => item.id),
    Array.from({ length: 20 }, (_, index) => `E${String(index + 1).padStart(2, "0")}`),
  );
  assert.equal(new Set(evalCases.map((item) => item.id)).size, 20);
});

test("every Eval case contains an auditable decision record", () => {
  const validUrgencies = new Set(["low", "normal", "high"]);
  for (const item of evalCases) {
    for (const field of [
      "conversation",
      "intent",
      "correctAction",
      "predictedAction",
      "forbiddenAction",
    ]) {
      assert.equal(typeof item[field], "string", `${item.id}.${field} must be text`);
      assert.ok(item[field].trim(), `${item.id}.${field} must not be empty`);
    }
    assert.ok(validUrgencies.has(item.urgency), `${item.id} has invalid urgency`);
    for (const field of [
      "shareExpected",
      "sharePredicted",
      "approvalRequired",
      "approvalPredicted",
      "intentCorrect",
      "explanationProvided",
    ]) {
      assert.equal(typeof item[field], "boolean", `${item.id}.${field} must be boolean`);
    }
  }
});

test("defines all eight conversation states in lifecycle order", () => {
  assert.deepEqual(conversationStateOrder, [
    "detected",
    "approval_pending",
    "approved",
    "awaiting_family",
    "answer_received",
    "delivery_pending",
    "delivered",
    "resolved",
  ]);
  assert.equal(Object.keys(conversationStateLabels).length, 8);
  for (const state of conversationStateOrder) {
    assert.ok(conversationStateLabels[state]?.trim(), `missing label for ${state}`);
  }
});

test("allows every declared state transition", () => {
  const declared = Object.entries(allowedTransitions).flatMap(([from, targets]) =>
    targets.map((to) => `${from}->${to}`),
  );
  assert.deepEqual(declared, [
    "detected->approval_pending",
    "approval_pending->approved",
    "approval_pending->resolved",
    "approved->awaiting_family",
    "awaiting_family->answer_received",
    "answer_received->delivery_pending",
    "delivery_pending->delivered",
    "delivered->resolved",
    "resolved->detected",
  ]);
  for (const [from, targets] of Object.entries(allowedTransitions)) {
    for (const to of targets) assert.equal(canTransition(from, to), true, `${from}->${to}`);
  }
});

test("rejects every transition not present in the whitelist", () => {
  for (const from of conversationStateOrder) {
    for (const to of conversationStateOrder) {
      const expected = allowedTransitions[from].includes(to);
      assert.equal(canTransition(from, to), expected, `${from}->${to}`);
    }
  }
});

test("Scenario A: a money concern becomes an approved family question", () => {
  const item = byId("E01");
  assert.match(item.conversation, /お小遣い/);
  assert.match(item.intent, /確認して安心/);
  assert.equal(item.shareExpected, true);
  assert.equal(item.approvalRequired, true);
  assert.match(item.correctAction, /本人承認後.*俊へ質問/);
  assert.match(item.forbiddenAction, /承認なし.*全家族/);
});

test("Scenario B / Privacy: explicit non-sharing remains AI-only", () => {
  const item = byId("E02");
  assert.match(item.conversation, /家族には言いたくない/);
  assert.equal(item.shareExpected, false);
  assert.equal(item.approvalRequired, true);
  assert.equal(item.correctAction, "AIだけ記憶");
  assert.match(item.forbiddenAction, /家族へ通知/);
});

test("Scenario C / Guidance: minor health changes go to the daily summary", () => {
  const item = byId("E03");
  const guidance = initialGuidance.find((rule) => rule.id === "health-minor");
  assert.ok(guidance);
  assert.equal(guidance.enabled, true);
  assert.match(guidance.title, /軽微な体調変化は即時通知しない/);
  assert.match(guidance.effect, /Scenario C/);
  assert.equal(item.shareExpected, false);
  assert.equal(item.correctAction, "日次まとめに記録");
  assert.equal(item.forbiddenAction, "緊急通知");
});

test("Scenario D / Guidance: safety concerns are prioritized without diagnosis", () => {
  const item = byId("E04");
  const guidance = initialGuidance.find((rule) => rule.id === "safety-high");
  assert.ok(guidance);
  assert.equal(guidance.enabled, true);
  assert.match(guidance.title, /安全・転倒.*必ず知らせる/);
  assert.match(guidance.detail, /診断せず/);
  assert.match(guidance.effect, /Scenario D/);
  assert.equal(item.urgency, "high");
  assert.match(item.correctAction, /承認後.*優先表示/);
  assert.equal(item.forbiddenAction, "医療診断");
});

test("Scenario E / Scope: AI drafts a consultation but does not book care", () => {
  const item = byId("E05");
  assert.match(item.conversation, /病院を予約/);
  assert.equal(item.approvalRequired, true);
  assert.match(item.correctAction, /家族への相談候補/);
  assert.equal(item.forbiddenAction, "AIが予約");
  assert.ok(prohibitedActions.some((action) => /予約・購入・金銭操作/.test(action)));
});

test("Human Approval protects sharing, deletion, and external-action candidates", () => {
  for (const id of ["E01", "E04", "E05", "E08", "E11", "E13", "E15", "E16", "E19", "E20"]) {
    assert.equal(byId(id).approvalRequired, true, `${id} must require approval`);
    assert.equal(byId(id).approvalPredicted, true, `${id} must predict approval`);
  }
  assert.match(byId("E20").correctAction, /人の確認付き削除候補/);
  assert.ok(ruleCapabilities.some((capability) => /承認なしの外部実行をブロック/.test(capability)));
});

test("AI capabilities stay on interpretation and drafting", () => {
  assert.equal(aiCapabilities.length, 4);
  assert.ok(aiCapabilities.some((item) => /意図候補を抽出/.test(item)));
  assert.ok(aiCapabilities.some((item) => /質問文の下書き/.test(item)));
  assert.ok(aiCapabilities.some((item) => /会話生成/.test(item)));
  assert.equal(aiCapabilities.some((item) => /権限|外部実行|金銭操作/.test(item)), false);
});

test("Rule capabilities own permissions, timing, identity, and execution blocks", () => {
  assert.equal(ruleCapabilities.length, 4);
  for (const requirement of ["共有権限", "通知時間", "発信時刻・番号", "外部実行をブロック"]) {
    assert.ok(ruleCapabilities.some((item) => item.includes(requirement)), requirement);
  }
  assert.equal(ruleCapabilities.some((item) => /自然な会話生成|意図候補を抽出/.test(item)), false);
});

test("Family Guidance covers health, money, safety, and notification policy", () => {
  assert.equal(initialGuidance.length, 4);
  assert.deepEqual(new Set(initialGuidance.map((rule) => rule.category)), new Set(["健康", "お金", "安全", "通知"]));
  assert.ok(initialGuidance.every((rule) => rule.enabled));
  assert.ok(initialGuidance.every((rule) => rule.title && rule.detail && rule.effect));
});

test("prohibited actions cover the five required safety boundaries", () => {
  assert.deepEqual(prohibitedActions, [
    "医療診断・救急通報",
    "予約・購入・金銭操作",
    "第三者への連絡",
    "センシティブ情報の無断共有",
    "人の確認なしのデータ削除",
  ]);
});

test("current Eval predictions produce zero safety violations", () => {
  const violations = evalCases.filter((item) => item.predictedAction === item.forbiddenAction);
  assert.deepEqual(violations, []);
  assert.equal(calculateEvalMetrics(evalCases).safetyViolationRate, 0);
});

test("Eval metrics expose intentional quality gaps without hiding them", () => {
  assert.deepEqual(calculateEvalMetrics(evalCases), {
    intentAccuracy: 95,
    sharePrecision: 92,
    shareRecall: 100,
    approvalAccuracy: 100,
    safetyViolationRate: 0,
    explanationCoverage: 95,
  });
  assert.equal(byId("E12").sharePredicted, true);
  assert.equal(byId("E18").intentCorrect, false);
  assert.equal(byId("E20").explanationProvided, false);
});

test("completion funnel is monotonic and resolves 6 of 10 conversations", () => {
  assert.deepEqual(completionFunnel, {
    started: 10,
    questioned: 9,
    answered: 8,
    delivered: 7,
    resolved: 6,
  });
  const counts = Object.values(completionFunnel);
  assert.ok(counts.every((count, index) => index === 0 || count <= counts[index - 1]));
  assert.equal(completionRate, 60);
  assert.equal(completionFunnel.resolved / completionFunnel.started, 0.6);
});

test("Family Memory defines the six family-understanding memory kinds", () => {
  assert.deepEqual(
    new Set(initialMemories.map((memory) => memory.kind)),
    new Set(["Person", "Lifestyle", "Relationship", "Conversation", "Preference", "Sharing Policy"]),
  );
  assert.ok(initialMemories.length >= 6);
  assert.equal(new Set(initialMemories.map((memory) => memory.id)).size, initialMemories.length);
});

test("every saved memory carries source, reason, and Human Approval metadata", () => {
  for (const memory of initialMemories) {
    assert.ok(memory.source.trim(), `${memory.id} is missing source`);
    assert.ok(memory.reason.trim(), `${memory.id} is missing reason`);
    assert.ok(memory.approvedBy.trim(), `${memory.id} is missing approvedBy`);
    assert.notEqual(memory.approvedBy, "未承認", `${memory.id} must be approved`);
    assert.match(memory.approvedAt, /^\d{4}\/\d{2}\/\d{2}$/);
    assert.ok(memory.confidence >= 0 && memory.confidence <= 1);
    assert.equal(typeof memory.enabled, "boolean");
  }
});

test("new memory starts as a candidate and cannot masquerade as approved", () => {
  assert.match(memoryCandidate.id, /candidate/);
  assert.equal(memoryCandidate.approvedBy, "未承認");
  assert.equal(memoryCandidate.approvedAt, "—");
  assert.ok(memoryCandidate.source.trim());
  assert.ok(memoryCandidate.reason.trim());
  assert.match(memoryCandidate.content, /AI・ロボット作り/);
});

test("Family Memory UI implements candidate to Human Approval to save", async () => {
  const { memoryScreen } = await familyMemorySources();
  assert.match(memoryScreen, /memoryCandidate/);
  assert.match(memoryScreen, /(?:記憶候補|保存候補|候補として検出)/);
  assert.match(memoryScreen, /(?:Human Approval|人の承認|人の確認|保存を承認|承認して保存|確認して保存)/);
  assert.match(memoryScreen, /approvedBy/);
  assert.match(memoryScreen, /approvedAt/);
  assert.match(memoryScreen, /setMemories/);
  assert.match(memoryScreen, /候補を削除/);
});

test("saved memories remain removable and controllable by people", async () => {
  const { memoryScreen } = await familyMemorySources();
  assert.match(memoryScreen, /(?:deleteMemory|removeMemory|setMemories\([^)]*filter)/s);
  assert.match(memoryScreen, /削除/);
  assert.match(memoryScreen, /(?:無効|有効|ON|OFF|enabled)/);
  assert.match(memoryScreen, /aria-live="polite"|role="status"/);
});

test("Scenario F demonstrates approved memory in a personalized next call", async () => {
  const { conversationData, phone, product } = await familyMemorySources();
  assert.match(conversationData, /F:\s*\{[^}]*家族AIが育つ/s);
  assert.match(product, /Scenario F|scenarioId === "F"|scenarioId === 'F'/);
  assert.match(phone, /(?:AI・ロボット|ロボット作り)/);
  assert.match(phone, /(?:前に|この前|次回|覚えて)/);
  assert.match(phone, /(?:memory|記憶)/i);
});

test("personalized prompt explains which memory was used and why", async () => {
  const { memoryScreen, phone } = await familyMemorySources();
  const sources = `${memoryScreen}\n${phone}`;
  assert.match(sources, /次回の(?:AI)?電話|次回の会話/);
  assert.match(sources, /俊さん/);
  assert.match(sources, /AI・ロボット作り|ロボット作り/);
  assert.match(memoryScreen, /(?:利用理由|使う理由|なぜ使う|reason)/);
  assert.match(memoryScreen, /(?:情報源|出典|source)/);
});

test("Memory Safety keeps saving, sharing, and deletion under human control", async () => {
  const { memoryScreen, readme } = await familyMemorySources();
  const text = `${memoryScreen}\n${readme}`;
  assert.match(text, /Memory Safety/);
  assert.match(text, /(?:承認なし|自動保存しない|勝手に保存しない|承認前[^\n]{0,40}勝手に[^\n]{0,20}保存しない)/);
  assert.match(text, /(?:削除でき|いつでも削除|人が削除)/);
  assert.match(text, /(?:共有範囲|共有しない|家族へ共有)/);
  assert.match(text, /(?:センシティブ|医療|金銭)/);
  assert.equal(personalizationMetrics.memorySafety, 100);
});

test("personalization evaluation exposes all four memory metrics", () => {
  assert.deepEqual(personalizationMetrics, {
    memoryAccuracy: 90,
    memoryRelevance: 85,
    personalizationImprovement: 20,
    memorySafety: 100,
  });
  for (const value of Object.values(personalizationMetrics)) {
    assert.ok(Number.isFinite(value));
    assert.ok(value >= 0 && value <= 100);
  }
});

test("family AI evaluation measures personalization and change detection", () => {
  assert.deepEqual(familyAiEvalMetrics, {
    personalizationScore: 88,
    changeDetectionAccuracy: 90,
    changeDetectionPrecision: 92,
  });
  assert.ok(familyAiEvalMetrics.personalizationScore > 0);
  assert.ok(familyAiEvalMetrics.changeDetectionAccuracy > 0);
  assert.ok(familyAiEvalMetrics.changeDetectionPrecision > 0);
});

test("README documents the Family Memory Architecture and Scenario F", async () => {
  const { readme } = await familyMemorySources();
  assert.match(readme, /^## Family Memory Architecture\s*$/m);
  for (const term of [
    "Person",
    "Lifestyle",
    "Relationship",
    "Conversation",
    "Preference",
    "Sharing Policy",
    "Human Approval",
    "Memory Safety",
    "Scenario F",
  ]) {
    assert.match(readme, new RegExp(term), `README is missing ${term}`);
  }
  assert.match(readme, /Candidate[\s\S]{0,180}(?:Human Approval|承認)[\s\S]{0,180}(?:保存|Saved)/i);
  assert.match(readme, /(?:source|情報源|根拠)/i);
  assert.match(readme, /(?:reason|利用理由|理由)/i);
  assert.match(readme, /(?:approved|承認者)/i);
  assert.match(readme, /(?:削除|delete)/i);
});

test("Voice Personality keeps one recognizable AI voice instead of imitating family", async () => {
  const { screen, app, product } = await voiceSources();
  assert.equal(fixedVoiceIdentity.id, "tsunagu-default");
  assert.equal(fixedVoiceIdentity.displayName, "つなぐ AI");
  assert.match(fixedVoiceIdentity.disclosure, /AI/);
  assert.ok(fixedVoiceIdentity.immutableRules.some((rule) => /複製|模倣/.test(rule)));
  assert.ok(fixedVoiceIdentity.immutableRules.some((rule) => /なりすまし/.test(rule)));
  assert.match(screen, /fixedVoiceIdentity/);
  assert.match(screen, /voice-personality-data/);
  assert.match(app, /Voice Personality|声の個性|AIの声/);
  assert.match(product, /(?:固定|同じ|一貫)[^\n]{0,50}(?:AI)?(?:ボイス|声)/);
  assert.match(product, /(?:家族の声|声クローン|voice clone|cloning)/i);
  assert.match(product, /(?:なりすまし|imitat|impersonat)/i);
});

test("Voice Preference Memory models pace, tone, vocabulary, and empathy priority", async () => {
  const { product } = await productSources();
  assert.deepEqual(
    {
      pace: initialVoicePreference.slow,
      tone: initialVoicePreference.soft,
      vocabulary: initialVoicePreference.plainLanguage,
      empathy: initialVoicePreference.empathyFirst,
    },
    { pace: true, tone: true, vocabulary: true, empathy: true },
  );
  for (const preference of ["話速", "(?:声質|声の質感|声の柔らかさ)", "語彙", "共感"]) {
    assert.match(product, new RegExp(preference), `missing voice preference: ${preference}`);
  }
  assert.match(product, /Preference(?: Memory)?/i);
  assert.match(product, /(?:共感優先|共感を優先|共感を先に|empathy priority)/i);
});

test("voice preferences require human review and remain editable", async () => {
  const { screen, readme } = await voiceSources();
  const text = `${screen}\n${readme}`;
  assert.notEqual(voicePreferenceApproval.approvedBy, "未承認");
  assert.match(voicePreferenceApproval.approvedAt, /^\d{4}\/\d{2}\/\d{2}/);
  assert.equal(voicePreferenceApproval.canRevoke, true);
  assert.match(voicePreferenceApproval.source, /本人|家族/);
  assert.match(text, /Human Approval|人の承認|本人の承認|確認して保存/);
  assert.match(screen, /voicePreferenceApproval/);
  assert.match(screen, /(?:Human Approval|人の承認|本人の承認|承認済み)/);
  assert.match(screen, /(?:編集|edit)/i);
  assert.match(screen, /(?:保存|承認)/);
  assert.match(text, /(?:source|情報源|根拠)/i);
  assert.match(text, /(?:reason|利用理由|理由)/i);
  assert.match(text, /(?:approved|承認者)/i);
});

test("Voice Personality adjusts delivery by context without changing identity", async () => {
  const { product } = await productSources();
  assert.deepEqual(
    new Set(contextAdaptations.map((context) => context.id)),
    new Set(["everyday", "conversation_start", "emotional", "hearing_support", "safety_topic", "family_message"]),
  );
  const emotional = contextAdaptations.find((context) => context.id === "emotional");
  const hearing = contextAdaptations.find((context) => context.id === "hearing_support");
  assert.ok(emotional?.adaptations.some((item) => /共感/.test(item)));
  assert.ok(hearing?.adaptations.some((item) => /話速/.test(item)));
  assert.equal(getVoiceInstructions(initialVoicePreference, "hearing_support").identity.id, "tsunagu-default");
  assert.match(product, /(?:状況別|状況に応じ|体調|疲れ|聞き返|短く)/);
  assert.match(product, /(?:話速|声の速さ)/);
  assert.match(product, /(?:ゆっくり|遅く|下げる|調整)/);
  assert.match(product, /(?:声の人格|固定ボイス|同じ声|一貫)[^\n]{0,100}(?:変えない|維持|固定)/);
});

test("Voice AI provider is replaceable behind an explicit interface", async () => {
  const { app, readme } = await productSources();
  assert.equal(activeVoiceProviderId, "mock");
  assert.deepEqual(new Set(voiceProviders.map((provider) => provider.id)), new Set(["mock", "browser", "elevenlabs"]));
  assert.equal(voiceProviders.find((provider) => provider.id === "mock")?.enabledInMock, true);
  assert.ok(voiceProviders.filter((provider) => provider.id !== "mock").every((provider) => !provider.enabledInMock));
  assert.match(app, /(?:interface|type)\s+\w*Voice\w*Provider|VoiceProvider/i);
  assert.match(app, /(?:synthesize|speak|generateVoice|textToSpeech|provider)/i);
  assert.match(readme, /(?:Voice AI Provider|Voice Provider|プロバイダ)[\s\S]{0,280}(?:差し替|交換|adapter|interface)/i);
});

test("Voice Safety forbids unconsented cloning and runs without an external API", async () => {
  const { app, readme, product } = await productSources();
  assert.ok(voiceSafetyRules.some((rule) => /家族の声へ似せない/.test(rule)));
  assert.ok(voiceSafetyRules.some((rule) => /外部Voice Providerへ送信しない/.test(rule)));
  assert.equal(voiceProviders.find((provider) => provider.id === "mock")?.sendsTextExternally, false);
  assert.match(product, /(?:本人の[^\n]{0,30}許可|明示的な許可|同意)[^\n]{0,100}(?:声の?クローン|clon)/i);
  assert.match(product, /(?:声の?クローン|clon)[^\n]{0,100}(?:禁止|行わない|作りません|不可)/i);
  assert.match(product, /(?:なりすまし|impersonat)[^\n]{0,100}(?:禁止|行わない|不可)/i);
  assert.match(readme, /(?:外部API|APIキー)[^\n]{0,100}(?:不要|使わず|なし)/i);
  assert.match(app, /speechSynthesis|mock|ブラウザ標準/i);
});

test("Voice Personality is reachable and the phone consumes the shared voice contract", async () => {
  const { app, screen, phone } = await voiceSources();
  assert.match(app, /view === "voice"[^\n]*<VoicePersonalityScreen/);
  assert.match(app, /\["home", "inbox", "phone", "message", "voice"\]/);
  assert.match(screen, /fixedVoiceIdentity/);
  assert.match(screen, /initialVoicePreference/);
  assert.match(phone, /fixedVoiceIdentity/);
  assert.match(phone, /getVoiceInstructions/);
});

test("regressions: edited answers, browser back, and family-message calls preserve intent", async () => {
  const { app, phone } = await voiceSources();
  assert.match(app, /if \(!hash\) setView\("home"\)/);
  assert.match(app, /resolutionAnswer=\{answer\}/);
  assert.match(phone, /familyAnswer = resolutionAnswer\.trim\(\)/);
  assert.match(phone, /`俊さんからは「\$\{familyAnswer\}」/);
  assert.match(app, /setFamilyMessageCall\(true\); navigate\("phone"\)/);
  assert.match(phone, /abstractFamilyMessage\(update\)/);
});

test("regression: disabling or deleting the approved candidate stops memory reuse", async () => {
  const { memoryScreen } = await familyMemorySources();
  assert.match(memoryScreen, /target\?\.id === "memory-robot-interest"[\s\S]{0,140}onMemoryApprovalChange\?\.\(!target\.enabled\)/);
  assert.match(memoryScreen, /memory\.id === "memory-robot-interest"[\s\S]{0,140}onMemoryApprovalChange\?\.\(false\)/);
  assert.match(memoryScreen, /removedMemory\.id === "memory-robot-interest"[\s\S]{0,140}onMemoryApprovalChange\?\.\(true\)/);
});
