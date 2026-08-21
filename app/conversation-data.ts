export type ScenarioId = "A" | "B" | "C" | "D" | "E" | "F";
export type ViewId = "home" | "inbox" | "thread" | "phone" | "message" | "guidance" | "memory" | "voice" | "decision" | "evaluation" | "settings";
export type ResolutionStage = "new" | "waiting" | "answered" | "scheduled" | "completed";

export const scenarioCards = {
  A: { name: "会話を完結", short: "お小遣いの使い道", tone: "resolution" },
  B: { name: "共有しない", short: "AIだけが記憶", tone: "private" },
  C: { name: "家族ルール", short: "軽微な変化はまとめへ", tone: "steady" },
  D: { name: "優先して知らせる", short: "安全・転倒の話", tone: "attention" },
  E: { name: "AIが実行しない", short: "予約は相談候補まで", tone: "scope" },
  F: { name: "家族AIが育つ", short: "記憶を確認して活用", tone: "memory" },
} as const;

export const navItems: { id: ViewId; label: string; icon: string }[] = [
  { id: "home", label: "ホーム", icon: "⌂" },
  { id: "inbox", label: "AIからのお知らせ", icon: "知" },
  { id: "thread", label: "会話の進み具合", icon: "↔" },
  { id: "phone", label: "AI電話", icon: "☎" },
  { id: "message", label: "家族情報", icon: "✎" },
  { id: "guidance", label: "Family Guidance", icon: "指" },
  { id: "memory", label: "Family Memory", icon: "記" },
  { id: "voice", label: "Voice Personality", icon: "声" },
  { id: "decision", label: "AI Insights", icon: "AI" },
  { id: "evaluation", label: "AI品質", icon: "評" },
  { id: "settings", label: "信頼・設定", icon: "鍵" },
];

export const resolutionSteps = [
  { id: "new", label: "和子さんの気がかり", detail: "「俊に渡したお小遣い、何に使ったのかね」", actor: "和子さん" },
  { id: "waiting", label: "AIが意図を整理して質問", detail: "有意義に使えているか、俊さんへ都合のよいときに確認", actor: "つなぐ AI" },
  { id: "answered", label: "俊さんが回答", detail: "ロボットの部品、本、交通費に使っているよ", actor: "山田 俊" },
  { id: "scheduled", label: "次回の電話で伝達予定", detail: "回答を記憶し、自然な会話の中で和子さんへ", actor: "つなぐ AI" },
  { id: "completed", label: "会話が完結", detail: "「それならよかった」— 気がかりが安心に変わりました", actor: "和子さん" },
] as const;

export const stageIndex: Record<ResolutionStage, number> = { new: 0, waiting: 1, answered: 2, scheduled: 3, completed: 4 };

export const inboxTopics = [
  { id: "allowance", person: "和子さん", relationship: "祖母", title: "先日のお小遣いについて", intent: "俊さんがお金を有意義に使えているか知りたい", question: "おばあちゃんが、先日渡したお小遣いが役に立っているか少し気になっているみたいです。最近何に使いましたか？", urgency: "急ぎません", privacy: "家族へ共有することを確認済み" },
  { id: "weekend", person: "和子さん", relationship: "祖母", title: "今週末の予定", intent: "時間が合えば少し話したい", question: "今週末、少し電話できそうな時間はありますか？", urgency: "あとで返信OK", privacy: "この話題だけを共有" },
] as const;

export const healthSummary = {
  base: { headline: "今日も会話できました", detail: "いつもの電話で自然に会話できました。普段と大きな変化はなさそうです。", tone: "steady" },
  C: { headline: "今日も会話できました", detail: "昨夜はあまり眠れなかったと話しました。家族ルールにより緊急通知せず、今日のまとめに含めています。", tone: "steady" },
  D: { headline: "安全に関する話を優先表示", detail: "階段で転びそうになって怖かった、という発言を共有。医療的な判断はしていません。", tone: "attention" },
} as const;

export const familyAiLayers = [
  {
    id: "understanding",
    number: "01",
    label: "Conversation Understanding",
    title: "会話から、暮らしを理解",
    detail: "体調だけでなく、食事・気分・外出・最近の出来事・家族への関心まで、自然な会話の中から捉えます。",
  },
  {
    id: "organization",
    number: "02",
    label: "Information Organization",
    title: "必要なことだけ、分かりやすく整理",
    detail: "今日の要約、普段との違い、共有すべき話題を整理し、家族からの近況も自然な会話へ言い換えます。",
  },
  {
    id: "memory",
    number: "03",
    label: "Family Memory",
    title: "承認された家族像を、次の会話へ",
    detail: "人が保存を認めた好みや関係性だけを使い、話すほどその家庭に合う会話へ育てます。",
  },
] as const;

export const todayUnderstanding = [
  { label: "体調", value: "普段通り", icon: "調" },
  { label: "食事", value: "朝食を食べた", icon: "食" },
  { label: "睡眠", value: "よく眠れた", icon: "眠" },
  { label: "気分", value: "穏やか", icon: "心" },
  { label: "外出", value: "スーパーへ", icon: "外" },
  { label: "最近の出来事", value: "家庭菜園の苗が育った", icon: "話" },
  { label: "家族への関心", value: "俊さんの活動", icon: "家" },
  { label: "気になる変化", value: "大きな変化なし", icon: "比" },
] as const;

export const familyInsights = {
  base: [
    { title: "外出について話す頻度が少し減っています", detail: "今日は買い物へ出かけましたが、最近7日間では外出の話題が1回でした。本人は『暑い日は家にいた』と話しています。", comparison: "過去30日 平均3回 / 週 → 最近7日 1回", tone: "attention" },
    { title: "前に話した趣味が会話のきっかけになりました", detail: "以前話していた家庭菜園について、今日は楽しそうに話していました。", comparison: "Conversation Memoryを参照", tone: "memory" },
    { title: "家族の近況を知ると安心する傾向があります", detail: "和子さんが承認したRelationship Memoryに沿い、俊さんの活動を次回の話題候補にしています。", comparison: "承認済みMemoryを利用", tone: "memory" },
  ],
  C: [
    { title: "睡眠について、いつもと違う話がありました", detail: "昨夜は眠りにくかったとのこと。軽微な変化として緊急通知せず、今日のまとめに含めました。", comparison: "過去7日 6日よく眠れた → 昨夜は眠りにくい", tone: "attention" },
    { title: "食事と日中の過ごし方は普段通りです", detail: "朝食をとり、いつもの時間に活動できたと話していました。", comparison: "普段との大きな差なし", tone: "steady" },
  ],
  D: [
    { title: "安全に関する話題を優先表示しました", detail: "階段で転びそうになり怖かった、という本人の言葉をFamily Guidanceに沿って表示しています。", comparison: "安全の話題：過去7日 0回 → 今日 1回", tone: "attention" },
    { title: "AIは医療的な判断をしていません", detail: "発言と変化を共有し、対応の判断は本人と家族に残しています。", comparison: "本人承認後に共有", tone: "steady" },
  ],
} as const;

export function abstractFamilyMessage(message: string) {
  const value = message.trim();
  if (value.includes("忙しい")) return "今日は仕事で少し忙しいみたいですが、元気にしているそうですよ";
  if (value.includes("週末")) return "今週末は少し時間があり、ゆっくり話せそうですよ";
  if (value.includes("ランニング")) return "最近ランニングを始めて、元気に過ごしているそうですよ";
  if (value.includes("遊び")) return "来月、会いに行くのを楽しみにしているそうですよ";
  return value ? `「${value}」と近況が届いていますよ` : "近況が届いていますよ";
}
