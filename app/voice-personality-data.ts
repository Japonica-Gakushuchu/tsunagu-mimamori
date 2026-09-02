export type VoiceProviderId = "mock" | "browser" | "elevenlabs";
export type VoiceContextId =
  | "everyday"
  | "conversation_start"
  | "emotional"
  | "hearing_support"
  | "safety_topic"
  | "family_message";

export type FixedVoiceIdentity = {
  id: "tsunagu-default";
  displayName: "MIMORIA AI";
  disclosure: string;
  character: readonly string[];
  immutableRules: readonly string[];
};

/**
 * The identity is deliberately fixed. Preferences may change delivery, but
 * never turn the agent into a family member or imitate a real person's voice.
 */
export const fixedVoiceIdentity: FixedVoiceIdentity = {
  id: "tsunagu-default",
  displayName: "MIMORIA AI",
  disclosure: "私は、俊さんが登録した家族サポートAIの『MIMORIA AI』です。",
  character: ["落ち着いている", "急かさない", "丁寧だが堅すぎない", "家族の言葉を尊重する"],
  immutableRules: [
    "毎回、自分がAIであることを隠さない",
    "本人・家族・著名人の声を複製または模倣しない",
    "家族本人になりすまして話さない",
    "医療者や緊急対応者を装わない",
  ],
};

export type VoicePreference = {
  slow: boolean;
  soft: boolean;
  plainLanguage: boolean;
  empathyFirst: boolean;
  shortSentences: boolean;
  repeatKeyInformation: boolean;
  pauseBetweenTopicsMs: number;
  addressAs: string;
};

export const initialVoicePreference: VoicePreference = {
  slow: true,
  soft: true,
  plainLanguage: true,
  empathyFirst: true,
  shortSentences: true,
  repeatKeyInformation: false,
  pauseBetweenTopicsMs: 700,
  addressAs: "和子さん",
};

export type ContextAdaptation = {
  id: VoiceContextId;
  label: string;
  detectedWhen: string;
  adaptations: readonly string[];
  neverDo: readonly string[];
  controlledBy: "AI suggestion + Rule-Based limit" | "Rule-Based only";
};

export const contextAdaptations: readonly ContextAdaptation[] = [
  {
    id: "everyday",
    label: "いつもの会話",
    detectedWhen: "日常の出来事や近況を話している",
    adaptations: ["自然な相づち", "一度に一つだけ質問", "本人の言葉を言い換えて確認"],
    neverDo: ["質問を連続させる", "問診のように採点する"],
    controlledBy: "AI suggestion + Rule-Based limit",
  },
  {
    id: "conversation_start",
    label: "電話の始まり",
    detectedWhen: "着信に応答した直後",
    adaptations: ["AIであることと登録者を名乗る", "いつもの番号であると伝える", "短い挨拶から始める"],
    neverDo: ["家族本人を名乗る", "本人確認前にセンシティブな話題を出す"],
    controlledBy: "Rule-Based only",
  },
  {
    id: "emotional",
    label: "気持ちが揺れているとき",
    detectedWhen: "寂しさ、不安、戸惑いを表す発言がある",
    adaptations: ["共感を先に返す", "沈黙を急いで埋めない", "共有するか本人に確認する"],
    neverDo: ["気持ちを診断する", "無断で家族へ共有する"],
    controlledBy: "AI suggestion + Rule-Based limit",
  },
  {
    id: "hearing_support",
    label: "聞き取りづらそうなとき",
    detectedWhen: "聞き返しが続く、または本人がゆっくり話してほしいと希望する",
    adaptations: ["話速を下げる", "短い文に分ける", "重要な部分だけ一度繰り返す"],
    neverDo: ["音量を無断で変更する", "理解できていないと決めつける"],
    controlledBy: "AI suggestion + Rule-Based limit",
  },
  {
    id: "safety_topic",
    label: "安全に関わる話題",
    detectedWhen: "転びそうになった、防犯上の不安などの発言がある",
    adaptations: ["落ち着いた声を保つ", "元発言を短く確認する", "家族への共有承認を明確に尋ねる"],
    neverDo: ["病名や緊急度を断定する", "自動で外部へ通報する"],
    controlledBy: "Rule-Based only",
  },
  {
    id: "family_message",
    label: "家族の近況を伝えるとき",
    detectedWhen: "承認済みの家族メッセージを次回電話で届ける",
    adaptations: ["会話の流れに自然に入れる", "予定詳細を抽象化する", "本人の返事を共有してよいか確認する"],
    neverDo: ["原文を機械的に読み上げる", "未承認の予定や固有名詞を付け足す"],
    controlledBy: "AI suggestion + Rule-Based limit",
  },
];

export type VoicePreferenceApproval = {
  approvedBy: string;
  approvedAt: string;
  source: "本人設定" | "家族との共同設定";
  scope: string;
  canRevoke: true;
  lastReviewedAt: string;
  note: string;
};

export const voicePreferenceApproval: VoicePreferenceApproval = {
  approvedBy: "山田 和子さん",
  approvedAt: "2026/08/21 09:30",
  source: "本人設定",
  scope: "話す速さ、声の柔らかさ、言葉の平易さ、共感を返す順序",
  canRevoke: true,
  lastReviewedAt: "2026/08/21",
  note: "声の人格や共有権限はこの設定では変更できません。",
};

export type VoiceSynthesisRequest = {
  text: string;
  identityId: FixedVoiceIdentity["id"];
  preference: VoicePreference;
  context: VoiceContextId;
  locale: "ja-JP";
};

export type VoicePlaybackHandle = {
  stop: () => void;
  finished: Promise<void>;
};

/** Adapter boundary; implementations live outside the product/domain data. */
export interface VoiceProvider {
  readonly id: VoiceProviderId;
  readonly label: string;
  readonly sendsTextExternally: boolean;
  isAvailable(): boolean | Promise<boolean>;
  synthesize(request: VoiceSynthesisRequest): Promise<VoicePlaybackHandle>;
}

export type VoiceProviderDescriptor = {
  id: VoiceProviderId;
  label: string;
  mode: "text-only" | "device-runtime" | "external-api";
  enabledInMock: boolean;
  sendsTextExternally: boolean;
  description: string;
  activationRequirement: string;
};

export const voiceProviders: readonly VoiceProviderDescriptor[] = [
  {
    id: "mock",
    label: "Text-only Mock",
    mode: "text-only",
    enabledInMock: true,
    sendsTextExternally: false,
    description: "画面上の会話だけを進め、音声データを生成しません。",
    activationRequirement: "なし",
  },
  {
    id: "browser",
    label: "Browser Speech",
    mode: "device-runtime",
    enabledInMock: false,
    sendsTextExternally: false,
    description: "ブラウザまたはOSの読み上げ機能へ差し替えるためのアダプターです。",
    activationRequirement: "利用者が画面上で音声再生を明示的にON",
  },
  {
    id: "elevenlabs",
    label: "ElevenLabs Adapter",
    mode: "external-api",
    enabledInMock: false,
    sendsTextExternally: true,
    description: "将来、同じVoiceProvider interfaceで接続できる外部音声APIの例です。現モックでは未接続です。",
    activationRequirement: "別途の同意、データ取扱い確認、サーバー側API設定がすべて完了した場合のみ",
  },
];

export const activeVoiceProviderId: VoiceProviderId = "mock";

export const voiceAiCapabilities = [
  "会話文脈に合う自然な相づちや間の候補を作る",
  "難しい表現を、意味を保ったまま平易に言い換える",
  "不安や戸惑いの可能性を捉え、共感を先に返す候補を作る",
  "承認済みFamily Memoryから、親しみのある話題を選ぶ",
] as const;

export const voiceRuleControls = [
  "固定Voice IdentityとAIである旨の開示",
  "本人・家族の声の複製となりすまし禁止",
  "話速・繰り返し回数・一文の長さの上限",
  "Human ApprovalのないPreference Memoryを適用しない",
  "外部Voice Providerへの送信を初期状態でブロック",
] as const;

export const voiceSafetyRules = [
  "声の好みは本人がいつでも変更・撤回できる",
  "音声の人格は『MIMORIA AI』に固定し、家族の声へ似せない",
  "感情を推定して断定せず、会話上の配慮候補として扱う",
  "現モックはテキスト・音声・通話内容を外部Voice Providerへ送信しない",
] as const;

export function getVoiceInstructions(
  preference: VoicePreference,
  contextId: VoiceContextId,
) {
  const context = contextAdaptations.find((item) => item.id === contextId)
    ?? contextAdaptations[0];
  const preferences = [
    preference.slow && "ゆっくり話す",
    preference.soft && "柔らかい声の調子を保つ",
    preference.plainLanguage && "日常的で平易な言葉を使う",
    preference.empathyFirst && "質問より先に気持ちを受け止める",
    preference.shortSentences && "一文を短くする",
    preference.repeatKeyInformation && "重要な情報を一度だけ繰り返す",
    `話題の間を約${preference.pauseBetweenTopicsMs}ミリ秒空ける`,
    `${preference.addressAs}と呼ぶ`,
  ].filter((item): item is string => Boolean(item));

  return {
    identity: fixedVoiceIdentity,
    preferences,
    context,
  };
}
