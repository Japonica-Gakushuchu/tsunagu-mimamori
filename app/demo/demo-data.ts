import type { CareStatus, DailyStateKey } from "../types/family-care";

export type DemoObservation = {
  label: string;
  summary: string;
  source: "self_reported" | "ai_observation";
};

export type DemoReport = {
  status: CareStatus;
  statusLabel: string;
  statusMessage: string;
  summary: string;
  insight: string;
  topics: string[];
  dailyState: Partial<Record<DailyStateKey, DemoObservation>>;
  durationSeconds: number;
};

export type DemoPerson = {
  id: "kazuko" | "yuko" | "toshio";
  name: string;
  fullName: string;
  relation: string;
  age: number;
  birthday: string;
  location: string;
  photo: string;
  canCall: boolean;
  profile: {
    interests: string[];
    favoriteTopics: string[];
    routines: string[];
    sharedMemories: string[];
  };
  report: DemoReport;
};

export const demoPeople: readonly DemoPerson[] = [
  {
    id: "kazuko",
    name: "和子さん",
    fullName: "山田 和子",
    relation: "祖母",
    age: 78,
    birthday: "1948年5月10日",
    location: "千葉県船橋市",
    photo: "/mother-profile.jpg",
    canCall: true,
    profile: {
      interests: ["家庭菜園", "散歩", "料理番組"],
      favoriteTopics: ["庭のトマト", "孫の大学生活", "近所のスーパー"],
      routines: ["午前中に散歩へ出かける", "火曜日はスーパーへ買い物", "夕方に庭へ水をやる"],
      sharedMemories: ["春に孫と一緒にトマトの苗を植えた", "家族で食べた手作り餃子が好き"],
    },
    report: {
      status: "normal",
      statusLabel: "普段通りです",
      statusMessage: "会話から、いつも通りの穏やかな様子が見られました。",
      summary: "昨夜はよく眠れ、朝食もしっかり食べたと話していました。午前中は庭の手入れをして、会話中も明るく落ち着いた様子でした。",
      insight: "食事・睡眠ともに普段通りです。庭のトマトが育ってきたことを楽しそうに話していました。",
      topics: ["朝ごはん", "庭のトマト", "週末の買い物"],
      dailyState: {
        meal: { label: "食事", summary: "朝ごはんをしっかり食べたと話していました", source: "self_reported" },
        sleep: { label: "睡眠", summary: "昨夜はよく眠れたそうです", source: "self_reported" },
        activity: { label: "活動", summary: "午前中に庭の手入れをしたそうです", source: "self_reported" },
        mood: { label: "気分", summary: "明るく落ち着いた様子が感じられました", source: "ai_observation" },
      },
      durationSeconds: 312,
    },
  },
  {
    id: "yuko",
    name: "裕子さん",
    fullName: "佐藤 裕子",
    relation: "母",
    age: 74,
    birthday: "1952年11月3日",
    location: "東京都練馬区",
    photo: "/yuko-profile.png?v=2",
    canCall: false,
    profile: {
      interests: ["編み物", "時代劇", "喫茶店"],
      favoriteTopics: ["昔住んでいた街", "季節の花", "家族の近況"],
      routines: ["昼食後に短い昼寝をする", "木曜日に生協を受け取る"],
      sharedMemories: ["娘と毎年あじさいを見に行っていた"],
    },
    report: {
      status: "attention",
      statusLabel: "少し気になる変化",
      statusMessage: "睡眠と食欲について、普段と少し違う話がありました。",
      summary: "昨夜は寝つきにくく、朝は少し食欲がなかったと話していました。受け答えは落ち着いていました。",
      insight: "睡眠不足と食欲について、次の会話でも自然に確認します。",
      topics: ["睡眠", "朝ごはん", "時代劇"],
      dailyState: {
        meal: { label: "食事", summary: "朝は少し食欲がなかったそうです", source: "self_reported" },
        sleep: { label: "睡眠", summary: "昨夜は寝つきにくかったと話していました", source: "self_reported" },
        mood: { label: "気分", summary: "受け答えは落ち着いていました", source: "ai_observation" },
      },
      durationSeconds: 238,
    },
  },
  {
    id: "toshio",
    name: "敏夫さん",
    fullName: "山田 敏夫",
    relation: "祖父",
    age: 82,
    birthday: "1944年2月18日",
    location: "埼玉県川越市",
    photo: "/toshio-profile.png?v=1",
    canCall: false,
    profile: {
      interests: ["野球中継", "将棋", "歴史番組"],
      favoriteTopics: ["地元球団", "昔の仕事", "孫の部活動"],
      routines: ["朝に新聞を読む", "週末に近所の将棋仲間と会う"],
      sharedMemories: ["孫と初めて野球場へ行ったこと"],
    },
    report: {
      status: "urgent_review",
      statusLabel: "確認推奨",
      statusMessage: "体調について気になる訴えがあり、家族による確認をおすすめします。",
      summary: "体が重く感じることと、立ち上がり時のふらつきについて話していました。",
      insight: "MIMORIAは医療診断を行いません。安全のため、ご家族から直接様子を確認してください。",
      topics: ["体調", "昼食", "ふらつき"],
      dailyState: {
        meal: { label: "食事", summary: "昼食をまだ食べていないと話していました", source: "self_reported" },
        physical_condition: { label: "体調", summary: "立ち上がると少しふらつくそうです", source: "self_reported" },
        mood: { label: "気分", summary: "いつもより口数が少ない様子でした", source: "ai_observation" },
      },
      durationSeconds: 184,
    },
  },
] as const;

export function demoDate(daysAgo: number, now = new Date()): Date {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((item) => item.type === type)?.value ?? 0);
  const date = new Date(Date.UTC(part("year"), part("month") - 1, part("day")));
  date.setUTCDate(date.getUTCDate() - daysAgo);
  return date;
}

export function formatDemoDate(date: Date, withYear = true): string {
  return new Intl.DateTimeFormat("ja-JP", {
    ...(withYear ? { year: "numeric" as const } : {}),
    month: "long",
    day: "numeric",
    timeZone: "Asia/Tokyo",
  }).format(date);
}

export function formatDemoDateTime(date: Date): string {
  return new Intl.DateTimeFormat("ja-JP", {
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Tokyo",
  }).format(date);
}

export function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}分${rest}秒`;
}
