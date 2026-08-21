export type ScenarioId = "A" | "B" | "C";
export type ViewId = "home" | "today" | "history" | "phone" | "message" | "settings";
export type Tone = "steady" | "attention" | "neutral";

export type Metric = { icon: string; label: string; value: string; tone?: Tone };
export type Dialogue = { speaker: "ai" | "parent"; text: string };
export type Scenario = {
  id: ScenarioId;
  name: string;
  short: string;
  tone: Tone;
  headline: string;
  callTime: string;
  duration: string;
  summary: string;
  note: string;
  metrics: Metric[];
  changes: string[];
  script: Dialogue[];
  familyReply?: string;
};

export const scenarios: Record<ScenarioId, Scenario> = {
  A: {
    id: "A", name: "いつも通り", short: "元気な一日の会話", tone: "steady", headline: "今日も元気そうです", callTime: "今日 10:03", duration: "4分12秒",
    summary: "今日はスーパーへ買い物に行き、食事・睡眠ともに問題なさそうでした。会話も明るく、普段と大きな変化はありません。",
    note: "受け答えや会話の長さも普段通りでした。現時点では大きな心配はなさそうです。",
    metrics: [
      { icon: "○", label: "体調", value: "普段通り", tone: "steady" }, { icon: "食", label: "食事", value: "昼食・夕食ともに食べた", tone: "steady" },
      { icon: "月", label: "睡眠", value: "昨夜はよく眠れた", tone: "steady" }, { icon: "☺", label: "気分", value: "明るい", tone: "steady" },
      { icon: "歩", label: "外出", value: "あり", tone: "steady" }, { icon: "袋", label: "今日したこと", value: "近所のスーパーへ買い物", tone: "neutral" },
    ],
    changes: ["気になる変化はありません"],
    script: [
      { speaker: "ai", text: "こんにちは、和子さん。今日はどんな一日でした？" }, { speaker: "parent", text: "今日は近所のスーパーまで行ってきたよ" },
      { speaker: "ai", text: "いいですね。外は暑くなかったですか？" }, { speaker: "parent", text: "少し暑かったけど、朝のうちに行ったから大丈夫" },
      { speaker: "ai", text: "それならよかったです。お昼ごはんは何を食べました？" }, { speaker: "parent", text: "おそばを食べたよ。夜は買ってきた魚を焼くつもり" },
      { speaker: "ai", text: "おいしそうですね。昨夜はよく眠れましたか？" }, { speaker: "parent", text: "うん、よく眠れたよ" },
      { speaker: "ai", text: "今日もお話しできてうれしかったです。また電話しますね" }, { speaker: "parent", text: "はい、またね" },
    ],
  },
  B: {
    id: "B", name: "少し気になる", short: "小さな変化に気づく", tone: "attention", headline: "少し気になる変化があります", callTime: "今日 10:03", duration: "2分38秒",
    summary: "昨夜はあまり眠れず、今日は食欲が少なく、少しだるいと話していました。会話は普段より短めでした。",
    note: "受け答えはできていましたが、昨日より会話が短めでした。必要であれば、都合のよいときに直接連絡してみてもよさそうです。",
    metrics: [
      { icon: "△", label: "体調", value: "少しだるい", tone: "attention" }, { icon: "食", label: "食事", value: "朝食を少しだけ", tone: "attention" },
      { icon: "月", label: "睡眠", value: "あまり眠れなかった", tone: "attention" }, { icon: "☺", label: "気分", value: "落ち着いている", tone: "neutral" },
      { icon: "家", label: "外出", value: "今日はしていない", tone: "neutral" }, { icon: "椅", label: "今日したこと", value: "家でゆっくり過ごした", tone: "neutral" },
    ],
    changes: ["昨日より食欲が少ない", "睡眠不足とだるさ", "普段より会話が短い"],
    script: [
      { speaker: "ai", text: "こんにちは、和子さん。今日はどんな一日でした？" }, { speaker: "parent", text: "今日はちょっとだるくて、家でゆっくりしてたよ" },
      { speaker: "ai", text: "そうだったんですね。昨夜は眠れましたか？" }, { speaker: "parent", text: "あまり眠れなかったの" },
      { speaker: "ai", text: "朝ごはんは食べられました？" }, { speaker: "parent", text: "少しだけ。あまり食欲がなくてね" },
      { speaker: "ai", text: "教えてくれてありがとうございます。今日はゆっくり過ごしてくださいね。またお話ししましょう" }, { speaker: "parent", text: "うん、ありがとう" },
    ],
  },
  C: {
    id: "C", name: "家族の近況", short: "AIが親子をつなぐ", tone: "steady", headline: "今日も元気そうです", callTime: "今日 10:03", duration: "4分05秒",
    summary: "庭の花に水をあげ、食事・睡眠ともに普段通りでした。健太さんの近況を伝えると、和子さんから返事がありました。",
    note: "会話の中で健太さんの近況を自然にお伝えしました。和子さんも安心した様子でした。",
    metrics: [
      { icon: "○", label: "体調", value: "普段通り", tone: "steady" }, { icon: "食", label: "食事", value: "いつも通り", tone: "steady" },
      { icon: "月", label: "睡眠", value: "よく眠れた", tone: "steady" }, { icon: "☺", label: "気分", value: "穏やか", tone: "steady" },
      { icon: "庭", label: "外出", value: "庭に出た", tone: "neutral" }, { icon: "花", label: "今日したこと", value: "庭の花に水やり", tone: "neutral" },
    ],
    changes: ["気になる変化はありません"], familyReply: "忙しいなら無理して電話しなくていいよ、とのことでした。",
    script: [
      { speaker: "ai", text: "こんにちは、和子さん。今日はどんな一日でした？" }, { speaker: "parent", text: "午前中は庭の花に水をあげていたよ" },
      { speaker: "ai", text: "穏やかな朝ですね。そういえば健太さん、今日は仕事で少し忙しいそうですが、元気にしているそうですよ" },
      { speaker: "parent", text: "そうなんだ。忙しいなら無理して電話しなくていいよ" }, { speaker: "ai", text: "その気持ちも健太さんに伝えておきますね" },
      { speaker: "parent", text: "お願いね" }, { speaker: "ai", text: "食事や睡眠はいつも通りでしたか？" }, { speaker: "parent", text: "うん、どちらも大丈夫" },
      { speaker: "ai", text: "安心しました。またお電話しますね" },
    ],
  },
};

export const history = [
  ["8/21", "金", "steady", "元気そう", "スーパーへ買い物"], ["8/20", "木", "steady", "元気そう", "家で読書"],
  ["8/19", "水", "attention", "少し疲れ気味", "暑さで外出を控えた"], ["8/18", "火", "steady", "元気そう", "友人と電話"],
  ["8/17", "月", "steady", "元気そう", "散歩と庭の手入れ"], ["8/16", "日", "steady", "元気そう", "買い物、食事も普段通り"],
  ["8/15", "土", "steady", "元気そう", "テレビで野球観戦"],
] as const;

export const navItems: { id: ViewId; label: string; icon: string }[] = [
  { id: "home", label: "ホーム", icon: "⌂" }, { id: "today", label: "今日の詳細", icon: "☀" }, { id: "history", label: "7日間", icon: "▤" },
  { id: "phone", label: "AI電話", icon: "☎" }, { id: "message", label: "親へ伝える", icon: "✎" }, { id: "settings", label: "設定", icon: "⚙" },
];

export function abstractFamilyMessage(message: string) {
  const value = message.trim();
  if (value.includes("忙しい")) return "今日は仕事で少し忙しいそうですが、元気にしているそうですよ";
  if (value.includes("週末") && value.includes("時間")) return "今週末は時間があり、ゆっくり話せそうですよ";
  if (value.includes("ランニング")) return "最近ランニングを始めて、元気に過ごしているそうですよ";
  return value ? `「${value}」と近況が届いていますよ` : "近況が届いていますよ";
}
