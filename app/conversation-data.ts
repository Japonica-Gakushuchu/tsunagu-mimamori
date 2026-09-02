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
  { id: "inbox", label: "家族Inbox", icon: "受" },
  { id: "thread", label: "会話の進み具合", icon: "↔" },
  { id: "phone", label: "AI電話", icon: "☎" },
  { id: "message", label: "次に話してほしい", icon: "✎" },
  { id: "guidance", label: "Family Guidance", icon: "指" },
  { id: "memory", label: "Family Memory", icon: "記" },
  { id: "voice", label: "Voice Personality", icon: "声" },
  { id: "decision", label: "AIの判断と範囲", icon: "AI" },
  { id: "evaluation", label: "AI品質", icon: "評" },
  { id: "settings", label: "信頼・設定", icon: "鍵" },
];

export const resolutionSteps = [
  { id: "new", label: "和子さんの気がかり", detail: "「俊に渡したお小遣い、何に使ったのかね」", actor: "和子さん" },
  { id: "waiting", label: "AIが意図を整理して質問", detail: "有意義に使えているか、俊さんへ都合のよいときに確認", actor: "MIMORIA AI" },
  { id: "answered", label: "俊さんが回答", detail: "ロボットの部品、本、交通費に使っているよ", actor: "山田 俊" },
  { id: "scheduled", label: "次回の電話で伝達予定", detail: "回答を記憶し、自然な会話の中で和子さんへ", actor: "MIMORIA AI" },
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

export function abstractFamilyMessage(message: string) {
  const value = message.trim();
  if (value.includes("忙しい")) return "今日は仕事で少し忙しいみたいですが、元気にしているそうですよ";
  if (value.includes("週末")) return "今週末は少し時間があり、ゆっくり話せそうですよ";
  if (value.includes("ランニング")) return "最近ランニングを始めて、元気に過ごしているそうですよ";
  if (value.includes("遊び")) return "来月、会いに行くのを楽しみにしているそうですよ";
  return value ? `「${value}」と近況が届いていますよ` : "近況が届いていますよ";
}
