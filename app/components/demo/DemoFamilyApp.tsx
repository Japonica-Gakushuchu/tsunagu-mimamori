"use client";
/* eslint-disable @typescript-eslint/no-unused-vars -- legacy static demo views remain as reference */

import { useMemo, useState } from "react";
import Image from "next/image";
import { FamilyHeader } from "../family/FamilyChrome";

type View = "home" | "records" | "profile" | "settings";
type DemoPerson = { id: string; name: string; fullName: string; relation: string; age: number; location: string; status: "normal" | "attention" | "urgent_review"; statusLabel: string; statusMessage: string; photo: string; meal: string; activity: string; mood: string; summary: string; topics: string[] };
const people: DemoPerson[] = [
  { id: "kazuko", name: "和子さん", fullName: "山田 和子", relation: "祖母", age: 78, location: "千葉県", status: "normal", statusLabel: "普段通りです", statusMessage: "会話から、いつも通りの様子が見られました。", photo: "/mother-profile.jpg", meal: "朝ごはんをしっかり食べたと話していました", activity: "午前中に庭の手入れをしたそうです", mood: "明るく落ち着いた様子が感じられました", summary: "昨夜はよく眠れ、朝食もしっかり食べたと話していました。庭の手入れについて明るく話していました。", topics: ["朝ごはん", "庭の手入れ", "買い物"] },
  { id: "yuko", name: "裕子さん", fullName: "佐藤 裕子", relation: "母", age: 74, location: "東京都", status: "attention", statusLabel: "少し気になる変化", statusMessage: "睡眠と食欲について、普段と少し違う話がありました。", photo: "/yuko-profile.png?v=2", meal: "朝は少し食欲がなかったそうです", activity: "今日は外出せず家で過ごしました", mood: "受け答えは落ち着いていました", summary: "昨夜は寝つきにくく、朝は少し食欲がなかったと話していました。", topics: ["睡眠", "朝ごはん", "テレビ"] },
  { id: "toshio", name: "敏夫さん", fullName: "山田 敏夫", relation: "祖父", age: 82, location: "埼玉県", status: "urgent_review", statusLabel: "確認推奨", statusMessage: "体調について気になる訴えがあり、確認をおすすめします。", photo: "/toshio-profile.png?v=1", meal: "昼食をまだ食べていないと話していました", activity: "立ち上がると少しふらつくそうです", mood: "いつもより口数が少ない様子でした", summary: "体が重く感じることと、立ち上がり時のふらつきについて話していました。", topics: ["体調", "昼食", "ふらつき"] },
];

const WEEKDAY_LABELS = ["日", "月", "火", "水", "木", "金", "土"];
const TOKYO_TIME_ZONE = "Asia/Tokyo";

function todayInTokyo() {
  const parts = new Intl.DateTimeFormat("en", { timeZone: TOKYO_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (type: string) => Number(parts.find((item) => item.type === type)?.value ?? 0);
  return new Date(Date.UTC(part("year"), part("month") - 1, part("day")));
}

function addDays(date: Date, amount: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + amount);
  return next;
}

function formatRecordDate(date: Date) {
  return `${date.getUTCFullYear()}年${date.getUTCMonth() + 1}月${date.getUTCDate()}日`;
}

const nav: Array<{ id: View; label: string }> = [
  { id: "home", label: "ホーム" },
  { id: "records", label: "記録" },
  { id: "profile", label: "プロフィール" },
  { id: "settings", label: "設定" },
];

export default function DemoFamilyApp() {
  const [view, setView] = useState<View>("home");
  const [personId, setPersonId] = useState("kazuko");
  const person = people.find((item) => item.id === personId) ?? people[0];
  return (
    <div className="family-home-app demo-family-app">
      <FamilyHeader />
      <div className="demo-family-notice"><strong>体験デモ</strong><span>3人の見守り対象を切り替えて確認できます／すべて仮データ</span><a href="/login">本番のログインへ</a></div>
      <div className="demo-person-switcher" aria-label="デモ対象者"><span>見守り対象を選択</span>{people.map((item) => <button type="button" key={item.id} className={`${item.id === person.id ? "is-selected" : ""} demo-status-${item.status}`} onClick={() => { setPersonId(item.id); setView("home"); }}><Image src={item.photo} alt="" width={34} height={34} unoptimized /><strong>{item.name}</strong><small>{item.statusLabel}</small></button>)}</div>
      <main className="family-home-main demo-family-main">
        {view === "home" ? <Home person={person} onProfile={() => setView("profile")} /> : null}
        {view === "records" ? <Records person={person} /> : null}
        {view === "profile" ? <DemoProfile person={person} /> : null}
        {view === "settings" ? <DemoSettings person={person} /> : null}
      </main>
      <nav className="family-bottom-nav" aria-label="デモメニュー">
        <div className="family-bottom-nav-inner">
          {nav.map((item) => <button key={item.id} type="button" className={view === item.id ? "is-active" : ""} onClick={() => setView(item.id)}>{item.label}</button>)}
        </div>
      </nav>
    </div>
  );
}

function Home({ person, onProfile }: { person: DemoPerson; onProfile: () => void }) { return <>
  <section className="person-status-card"><div className="person-summary"><Image className="demo-profile-photo" src={person.photo} alt={`${person.name}のプロフィール写真`} width={76} height={76} priority unoptimized /><div><p className="relationship-label">見守り中</p><h1>{person.name}</h1><p>{person.fullName}・{person.relation}・{person.age}歳</p></div></div>
    <div className={`overall-status-panel status-${person.status}`}><span className={`status-face status-${person.status}`}><i className="status-eye status-eye-left"/><i className="status-eye status-eye-right"/><i className="status-mouth"/></span><div className="status-copy"><span>今日の様子</span><h2>{person.statusLabel}</h2><p>{person.statusMessage}</p></div></div>
  </section>
  <section className="home-section"><div className="section-heading"><h2>今日のハイライト</h2><span className="call-duration">会話 5分12秒</span></div><div className="demo-highlights"><p><b>食事</b> {person.meal}</p><p><b>活動</b> {person.activity}</p><p><b>気分</b> {person.mood}</p></div></section>
  <section className="ai-insight-card"><div className="ai-insight-heading"><span className="sparkle-icon">✦</span><h2>AIからの気づき</h2></div><p>{person.statusMessage}</p></section>
  <section className="home-section"><h2>会話の要約</h2><p>{person.summary} 家族に共有できる内容だけを表示しています。</p></section>
</>; }

function DemoProfile({ person }: { person: DemoPerson }) { return <><header className="family-page-heading"><h1>プロフィール</h1><p>見守り対象の基本情報と、会話に活かす内容を確認できます。</p></header><section className="family-panel profile-hero"><Image className="demo-profile-photo demo-profile-photo-large" src={person.photo} alt={`${person.name}のプロフィール写真`} width={120} height={120} unoptimized /><h2>{person.fullName}さん</h2><p>{person.relation}・{person.age}歳 {person.location}</p></section><section className="family-panel profile-info-panel"><div className="panel-heading-row"><h2>基本情報</h2></div><dl className="profile-info-list"><div><dt>氏名</dt><dd>{person.fullName}</dd></div><div><dt>電話番号</dt><dd>090-1234-5678</dd></div><div><dt>居住地</dt><dd>{person.location}</dd></div></dl></section><section className="family-panel interests-panel"><div className="panel-heading-row"><h2>好きなこと・話題</h2></div><div className="interest-group"><ul>{person.topics.map((topic) => <li key={topic}>{topic}</li>)}</ul></div></section><p className="demo-settings-note">デモではプロフィールの変更・保存はできません。</p></>; }

function DemoSettings({ person }: { person: DemoPerson }) { return <><header className="family-page-heading"><h1>設定</h1><p>{person.name}への電話や、家族への共有方法を設定できます。</p></header><section className="family-panel settings-panel"><details open><summary><span className="settings-title-line"><h2>電話の設定</h2><b>⌃</b></span><span className="settings-preview">週3回・午前9:00〜11:00・1回5分</span></summary><div className="settings-expanded"><div className="settings-row"><span>電話の頻度</span><select disabled defaultValue="週3回" aria-label="電話の頻度"><option>週3回</option></select></div><div className="settings-row"><span>電話の時間帯</span><select disabled defaultValue="9:00〜11:00" aria-label="電話の時間帯"><option>9:00〜11:00</option></select></div></div></details></section><section className="family-panel settings-panel"><details open><summary><span className="settings-title-line"><h2>AIの設定</h2><b>⌃</b></span><span className="settings-preview">家族公認サポーター</span></summary><div className="settings-expanded"><p>{person.name}に合わせた会話内容を分析し、家族に共有します。</p></div></details></section><p className="demo-settings-note">デモでは設定の変更・保存はできません。</p></>; }

type RecordEntry = { status: DemoPerson["status"]; statusLabel: string; statusMessage: string; time: string; meal: string; activity: string; moodNote: string; summary: string };

const AUGUST_YEAR = 2026;
const AUGUST_MONTH_INDEX = 7; // August, 0-indexed

const augustRecords: Record<string, Record<number, RecordEntry>> = {
  kazuko: {
    3: { status: "normal", statusLabel: "普段通りです", statusMessage: "会話から、いつも通りの様子が見られました。", time: "09:02・4分48秒の通話", meal: "朝ごはんに焼き魚と味噌汁をしっかり食べたそうです", activity: "涼しい時間を選んで庭の水やりをしたと話していました", moodNote: "声の調子も落ち着いていて、いつも通りの様子でした", summary: "朝食をしっかり摂り、庭の水やりを日課にしていると話していました。声の調子も普段通りでした。" },
    5: { status: "normal", statusLabel: "普段通りです", statusMessage: "会話から、いつも通りの様子が見られました。", time: "09:00・5分15秒の通話", meal: "パンと果物の朝ごはんだったそうです", activity: "午前中に近所のスーパーへ買い物に出かけたと話していました", moodNote: "買い物の話を楽しそうにしていました", summary: "買い物に出かけたことを楽しそうに話していました。体調について気になる話はありませんでした。" },
    7: { status: "normal", statusLabel: "普段通りです", statusMessage: "会話から、いつも通りの様子が見られました。", time: "09:03・4分52秒の通話", meal: "朝ごはんはしっかり食べたと話していました", activity: "夕方に近所を散歩したそうです", moodNote: "落ち着いた様子で、笑い声も聞かれました", summary: "散歩に出かけたことを話し、笑い声も聞かれました。普段通りの様子です。" },
    10: { status: "normal", statusLabel: "普段通りです", statusMessage: "会話から、いつも通りの様子が見られました。", time: "09:01・5分06秒の通話", meal: "朝ごはんに卵料理を食べたそうです", activity: "庭の野菜の様子を見て回ったと話していました", moodNote: "野菜の生長を嬉しそうに話していました", summary: "庭の野菜が育っている様子を嬉しそうに話していました。体調に変わりはないとのことでした。" },
    12: { status: "normal", statusLabel: "普段通りです", statusMessage: "会話から、いつも通りの様子が見られました。", time: "09:00・4分40秒の通話", meal: "朝ごはんをしっかり食べたと話していました", activity: "テレビで演歌番組を見たと話していました", moodNote: "歌の話を楽しそうにしていました", summary: "好きな演歌番組を見たことを楽しそうに話していました。体調に変わりはありませんでした。" },
    14: { status: "normal", statusLabel: "普段通りです", statusMessage: "会話から、いつも通りの様子が見られました。", time: "09:02・5分30秒の通話", meal: "朝ごはんはいつも通りだったそうです", activity: "孫から電話があったことを嬉しそうに話していました", moodNote: "声が明るく、笑顔が想像できる様子でした", summary: "孫からの電話が嬉しかったと話していました。体調について気になる様子はありませんでした。" },
    17: { status: "normal", statusLabel: "普段通りです", statusMessage: "会話から、いつも通りの様子が見られました。", time: "09:01・4分55秒の通話", meal: "朝ごはんをしっかり食べたそうです", activity: "涼しい時間に庭の手入れをしたと話していました", moodNote: "落ち着いた様子でした", summary: "庭の手入れをしたことを話していました。体調に変わりはありませんでした。" },
    19: { status: "attention", statusLabel: "少し気になる変化", statusMessage: "暑さの影響か、いつもより食欲が少なく、少し疲れた様子が見られました。", time: "09:04・5分10秒の通話", meal: "暑さのせいか、朝ごはんはいつもより少なめだったそうです", activity: "日中は外出を控えて家で過ごしたと話していました", moodNote: "「今日は暑いから」と少し疲れた様子の声でした", summary: "暑さで食欲が少し落ち、外出も控えたと話していました。普段より少し疲れた様子でした。" },
    21: { status: "normal", statusLabel: "普段通りです", statusMessage: "会話から、いつも通りの様子が見られました。", time: "09:00・4分58秒の通話", meal: "朝ごはんはしっかり食べたと話していました", activity: "涼しくなった夕方に散歩に出かけたそうです", moodNote: "体調も落ち着いた様子でした", summary: "涼しくなってきたので散歩に出かけたと話していました。食欲も戻り、いつも通りの様子でした。" },
    24: { status: "normal", statusLabel: "普段通りです", statusMessage: "会話から、いつも通りの様子が見られました。", time: "09:02・5分02秒の通話", meal: "朝ごはんに果物を添えて食べたそうです", activity: "庭の草取りをしたと話していました", moodNote: "いつも通り落ち着いた様子でした", summary: "庭の草取りをしたことを話していました。体調に変わりはありませんでした。" },
    26: { status: "normal", statusLabel: "普段通りです", statusMessage: "会話から、いつも通りの様子が見られました。", time: "09:01・4分45秒の通話", meal: "朝ごはんをしっかり食べたそうです", activity: "来週の買い物リストを考えていたと話していました", moodNote: "落ち着いた声でした", summary: "買い物の予定を考えていると話していました。体調に変わりはありませんでした。" },
    28: { status: "normal", statusLabel: "普段通りです", statusMessage: "会話から、いつも通りの様子が見られました。", time: "09:03・5分00秒の通話", meal: "朝ごはんはいつも通りだったそうです", activity: "夕方に近所を散歩したと話していました", moodNote: "声も明るく、いつも通りの様子でした", summary: "散歩に出かけたことを話していました。体調に変わりはありませんでした。" },
    31: { status: "normal", statusLabel: "普段通りです", statusMessage: "会話から、いつも通りの様子が見られました。", time: "09:00・4分50秒の通話", meal: "朝ごはんをしっかり食べたそうです", activity: "来月の庭の計画を楽しそうに話していました", moodNote: "落ち着いた、いつも通りの様子でした", summary: "庭の今後の計画を楽しそうに話していました。体調に変わりはありませんでした。" },
  },
  yuko: {
    3: { status: "attention", statusLabel: "少し気になる変化", statusMessage: "睡眠と食欲について、普段と少し違う話がありました。", time: "09:05・4分30秒の通話", meal: "朝は少し食欲がなかったそうです", activity: "今日は外出せず家で過ごしたと話していました", moodNote: "受け答えは落ち着いていましたが、声に張りが少なめでした", summary: "朝の食欲が少なめで、家で静かに過ごしたと話していました。受け答えは落ち着いていました。" },
    5: { status: "normal", statusLabel: "普段通りです", statusMessage: "会話から、いつも通りの様子が見られました。", time: "09:00・5分08秒の通話", meal: "朝ごはんはしっかり食べたそうです", activity: "テレビの朝の情報番組を見たと話していました", moodNote: "声も明るく、いつも通りの様子でした", summary: "朝食をしっかり摂り、テレビの話を楽しそうにしていました。体調も落ち着いていました。" },
    7: { status: "attention", statusLabel: "少し気になる変化", statusMessage: "睡眠と食欲について、普段と少し違う話がありました。", time: "09:04・4分42秒の通話", meal: "昨夜は寝つきにくかったと話していました", activity: "日中は横になって過ごすことが多かったそうです", moodNote: "受け答えはいつも通りでしたが、少し疲れた様子でした", summary: "寝つきにくい夜が続いていると話していました。日中は横になって過ごすことが多いとのことでした。" },
    10: { status: "attention", statusLabel: "少し気になる変化", statusMessage: "睡眠と食欲について、普段と少し違う話がありました。", time: "09:02・5分00秒の通話", meal: "朝は少し食が進まなかったそうです", activity: "買い物には行かず、家で過ごしたと話していました", moodNote: "声のトーンはいつも通り落ち着いていました", summary: "食欲が少し戻らない様子ですが、受け答えは落ち着いていました。" },
    12: { status: "normal", statusLabel: "普段通りです", statusMessage: "会話から、いつも通りの様子が見られました。", time: "09:00・4分55秒の通話", meal: "朝ごはんをしっかり食べたそうです", activity: "久しぶりに近所を散歩したと話していました", moodNote: "声も明るく、笑い声も聞かれました", summary: "散歩に出かけたことを楽しそうに話していました。食欲も戻ってきたようです。" },
    14: { status: "attention", statusLabel: "少し気になる変化", statusMessage: "睡眠と食欲について、普段と少し違う話がありました。", time: "09:03・4分38秒の通話", meal: "朝は食欲が控えめだったそうです", activity: "テレビを見て静かに過ごしたと話していました", moodNote: "受け答えは落ち着いていましたが、声に少し元気がありませんでした", summary: "食欲がまた少し控えめで、静かに過ごしたと話していました。" },
    17: { status: "attention", statusLabel: "少し気になる変化", statusMessage: "睡眠と食欲について、普段と少し違う話がありました。", time: "09:05・5分12秒の通話", meal: "昨夜も寝つきにくかったそうです", activity: "日中は外出せず休んでいたと話していました", moodNote: "声はいつも通り落ち着いていました", summary: "睡眠が浅い日が続いているようです。日中は無理をせず休んでいるとのことでした。" },
    19: { status: "attention", statusLabel: "少し気になる変化", statusMessage: "睡眠と食欲について、普段と少し違う話がありました。", time: "09:01・4分50秒の通話", meal: "朝は少し食欲がなかったそうです", activity: "今日も家で静かに過ごしたと話していました", moodNote: "受け答えは落ち着いていました", summary: "食欲の低下がしばらく続いているようです。体調について引き続き注意して見ていきます。" },
    21: { status: "attention", statusLabel: "少し気になる変化", statusMessage: "睡眠と食欲について、普段と少し違う話がありました。", time: "09:02・4分46秒の通話", meal: "朝ごはんは少しだけ食べたそうです", activity: "テレビの再放送を見て過ごしたと話していました", moodNote: "声のトーンは落ち着いていました", summary: "食欲は少しずつ戻ってきているようですが、まだ本調子ではない様子です。" },
    24: { status: "attention", statusLabel: "少し気になる変化", statusMessage: "少しずつ普段の様子に近づいてきています。", time: "09:00・5分05秒の通話", meal: "朝ごはんはしっかり食べられたそうです", activity: "近所を少し散歩したと話していました", moodNote: "声も少し明るくなってきました", summary: "食欲が戻ってきており、少し散歩もできたと話していました。回復傾向が見られます。" },
    26: { status: "normal", statusLabel: "普段通りです", statusMessage: "会話から、いつも通りの様子が見られました。", time: "09:01・4分59秒の通話", meal: "朝ごはんをしっかり食べたそうです", activity: "友人と電話で話したと嬉しそうにしていました", moodNote: "声も明るく、いつも通りの様子でした", summary: "友人との電話を楽しそうに話していました。体調もすっかり落ち着いた様子です。" },
    28: { status: "attention", statusLabel: "少し気になる変化", statusMessage: "睡眠と食欲について、普段と少し違う話がありました。", time: "09:03・4分40秒の通話", meal: "朝は少し食欲が控えめだったそうです", activity: "日中は家でゆっくり過ごしたと話していました", moodNote: "受け答えは落ち着いていました", summary: "食欲に多少の波がありますが、受け答えは落ち着いています。" },
    31: { status: "attention", statusLabel: "少し気になる変化", statusMessage: "睡眠と食欲について、普段と少し違う話がありました。", time: "09:04・4分48秒の通話", meal: "朝は少し食が進まなかったそうです", activity: "今日は外出せず家で過ごしたと話していました", moodNote: "声のトーンはいつも通りでした", summary: "睡眠と食欲について、普段と少し違う様子がまだ見られます。引き続き注意して見ていきます。" },
  },
  toshio: {
    3: { status: "normal", statusLabel: "普段通りです", statusMessage: "会話から、いつも通りの様子が見られました。", time: "09:06・4分20秒の通話", meal: "昼食はうどんを食べたそうです", activity: "午前中に軽い体操をしたと話していました", moodNote: "声も張りがあり、いつも通りの様子でした", summary: "軽い体操をしたことを話していました。体調について気になる様子はありませんでした。" },
    5: { status: "normal", statusLabel: "普段通りです", statusMessage: "会話から、いつも通りの様子が見られました。", time: "09:02・4分35秒の通話", meal: "昼食はしっかり食べたそうです", activity: "縁側で日向ぼっこをしたと話していました", moodNote: "落ち着いた声でした", summary: "縁側でゆっくり過ごしたと話していました。体調に変わりはありませんでした。" },
    7: { status: "attention", statusLabel: "少し気になる変化", statusMessage: "立ち上がる際に軽いふらつきがあったと話していました。", time: "09:05・4分50秒の通話", meal: "昼食を少し残したそうです", activity: "立ち上がるときに軽くふらつくことがあったと話していました", moodNote: "受け答えは落ち着いていました", summary: "立ち上がる際に軽いふらつきがあったと話していました。念のため様子を見ています。" },
    10: { status: "normal", statusLabel: "普段通りです", statusMessage: "会話から、いつも通りの様子が見られました。", time: "09:01・4分15秒の通話", meal: "昼食はいつも通り食べたそうです", activity: "特にふらつきの話はありませんでした", moodNote: "声も落ち着いていました", summary: "体調は落ち着いており、ふらつきの話も出ませんでした。" },
    12: { status: "attention", statusLabel: "少し気になる変化", statusMessage: "昼食をあまり食べていないと話していました。", time: "09:03・4分40秒の通話", meal: "昼食を少し残したと話していました", activity: "午後は横になって休んだそうです", moodNote: "声はいつも通りでした", summary: "昼食の量が少し減り、午後は休んで過ごしたと話していました。" },
    14: { status: "attention", statusLabel: "少し気になる変化", statusMessage: "昼食をまだ食べていないと話していました。", time: "09:04・4分58秒の通話", meal: "昼食をまだ食べていないと話していました", activity: "立ち上がると少しふらつくそうです", moodNote: "いつもより口数が少ない様子でした", summary: "昼食が遅れがちで、立ち上がる際のふらつきも続いています。" },
    17: { status: "attention", statusLabel: "少し気になる変化", statusMessage: "立ち上がる際のふらつきが続いています。", time: "09:02・4分44秒の通話", meal: "昼食は軽めに済ませたそうです", activity: "今日も立ち上がる時に少しふらついたと話していました", moodNote: "声のトーンはいつも通りでした", summary: "ふらつきが数日続いています。引き続き注意して見ていきます。" },
    19: { status: "attention", statusLabel: "少し気になる変化", statusMessage: "体が重く感じると話していました。", time: "09:05・4分36秒の通話", meal: "昼食はあまり食が進まなかったそうです", activity: "日中はほとんど椅子に座って過ごしたと話していました", moodNote: "いつもより口数が少なめでした", summary: "食欲の低下とふらつきが続いており、少し心配な様子です。" },
    21: { status: "attention", statusLabel: "少し気になる変化", statusMessage: "立ち上がると強めのふらつきを感じると話していました。", time: "09:03・4分52秒の通話", meal: "昼食はほとんど食べていないそうです", activity: "立ち上がると強めのふらつきを感じると話していました", moodNote: "声にも疲れが感じられました", summary: "ふらつきが強くなってきているようです。体調について引き続き注意が必要です。" },
    24: { status: "urgent_review", statusLabel: "確認推奨", statusMessage: "体が重く感じることと、立ち上がり時の強いふらつきについて話していました。", time: "09:06・5分20秒の通話", meal: "昼食をほとんど食べられなかったそうです", activity: "立ち上がる際に大きくふらついたと話していました", moodNote: "いつもより口数が少なく、声にも元気がありませんでした", summary: "ふらつきが強く、食欲もかなり落ちています。確認をおすすめします。" },
    26: { status: "attention", statusLabel: "少し気になる変化", statusMessage: "立ち上がる際のふらつきは、少し落ち着いてきたようです。", time: "09:02・4分48秒の通話", meal: "昼食は少しずつ食べられるようになってきたそうです", activity: "短い時間ですが椅子から立ち上がる練習をしたと話していました", moodNote: "声には少し元気が戻ってきました", summary: "食欲、ふらつきともに少し落ち着いてきた様子です。引き続き注意して見ていきます。" },
    28: { status: "urgent_review", statusLabel: "確認推奨", statusMessage: "体が重く感じることと、立ち上がり時のふらつきについて話していました。", time: "09:05・5分08秒の通話", meal: "昼食をほとんど食べられなかったそうです", activity: "立ち上がる際に大きくふらついたと話していました", moodNote: "いつもより口数が少なく、声も沈みがちでした", summary: "昼食を食べられず、立ち上がる際のふらつきも強い状態が続いています。確認をおすすめします。" },
    31: { status: "urgent_review", statusLabel: "確認推奨", statusMessage: "体が重く感じることと、立ち上がり時のふらつきについて話していました。", time: "09:00・5分12秒の通話", meal: "昼食をまだ食べていないと話していました", activity: "立ち上がると少しふらつくそうです", moodNote: "いつもより口数が少ない様子でした", summary: "体が重く感じることと、立ち上がり時のふらつきについて話していました。" },
  },
};

function augustRecordFor(person: DemoPerson, date: Date): RecordEntry | null {
  if (date.getUTCFullYear() !== AUGUST_YEAR || date.getUTCMonth() !== AUGUST_MONTH_INDEX) return null;
  return augustRecords[person.id]?.[date.getUTCDate()] ?? null;
}

function Records({ person }: { person: DemoPerson }) {
  const today = useMemo(() => todayInTokyo(), []);
  const [weekStart, setWeekStart] = useState(() => addDays(today, -today.getUTCDay()));
  const [selectedDate, setSelectedDate] = useState(today);
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, index) => addDays(weekStart, index)), [weekStart]);
  const augustTimes = useMemo(() => Object.keys(augustRecords[person.id] ?? {}).map((day) => Date.UTC(AUGUST_YEAR, AUGUST_MONTH_INDEX, Number(day))), [person.id]);
  const recordTimes = useMemo(() => [today.getTime(), addDays(today, -2).getTime(), ...augustTimes], [today, augustTimes]);

  function shiftWeek(amount: number) {
    setWeekStart((current) => addDays(current, amount * 7));
    setSelectedDate((current) => addDays(current, amount * 7));
  }

  const isToday = selectedDate.getTime() === today.getTime();
  const hasRecord = recordTimes.includes(selectedDate.getTime());
  const entry = augustRecordFor(person, selectedDate);
  const displayStatus = entry?.status ?? person.status;

  return <>
    <header className="family-page-heading"><h1>記録</h1><p>{person.name}の会話と、普段からの小さな変化を確認できます。</p></header>
    <section className="calendar-strip" aria-label="表示する週と日付">
      <div className="calendar-month">
        <button type="button" aria-label="前の週" onClick={() => shiftWeek(-1)}>‹</button>
        <strong>{selectedDate.getUTCFullYear()}年{selectedDate.getUTCMonth() + 1}月</strong>
        <button type="button" aria-label="次の週" onClick={() => shiftWeek(1)}>›</button>
      </div>
      <div className="calendar-days calendar-days-month">
        {weekDays.map((date) => {
          const time = date.getTime();
          const selected = time === selectedDate.getTime();
          const recorded = recordTimes.includes(time);
          return <button type="button" key={time} className={`${selected ? "is-selected" : ""} ${recorded ? "has-record" : ""}`.trim()} aria-pressed={selected} onClick={() => setSelectedDate(date)}><small>{WEEKDAY_LABELS[date.getUTCDay()]}</small><b>{date.getUTCDate()}</b></button>;
        })}
      </div>
    </section>
    <section className="family-panel records-panel">
      {hasRecord ? (
        <div className="records-list"><details className={`record-detail status-${displayStatus}`} open><summary><span className={`status-face status-face-sm status-${displayStatus}`} aria-hidden="true"><i className="status-eye status-eye-left" /><i className="status-eye status-eye-right" /><i className="status-mouth" /></span><span className="record-summary-copy"><small>{isToday ? "今日 " : ""}{formatRecordDate(selectedDate)}</small><strong>{entry?.statusLabel ?? person.statusLabel}</strong><span>{entry?.time ?? "09:00・5分12秒の通話"}</span></span><span className="record-chevron">›</span></summary><div className="record-body"><div className="record-date-heading"><strong>{formatRecordDate(selectedDate)}</strong><span>{entry?.statusMessage ?? person.statusMessage}</span></div><div className="record-observation-grid"><article><strong>食事</strong><p>{entry?.meal ?? "朝食について話していました"}</p></article><article><strong>活動</strong><p>{entry?.activity ?? "日中の過ごし方を話していました"}</p></article><article><strong>気分</strong><p>{entry?.moodNote ?? (displayStatus === "normal" ? "明るく落ち着いた様子" : "普段と少し違う様子")}</p></article></div><div className="record-summary-section"><h3>会話要約</h3><p>{entry?.summary ?? person.statusMessage} 家族に共有できる内容だけを表示しています。</p><ul><li>食事</li><li>睡眠</li><li>今日の予定</li></ul></div><aside className="record-insight"><strong>AIからの気づき</strong><p>{entry?.statusMessage ?? person.statusMessage}</p><small>直近2回と普段の会話を比較</small></aside></div></details></div>
      ) : (
        <div className="records-empty-state" role="status"><span aria-hidden="true">○</span><h2>{formatRecordDate(selectedDate)}の記録はありません</h2><p>記録のある日はカレンダー上の印で確認できます。</p></div>
      )}
    </section>
    <details id="notifications" className="family-panel notification-panel"><summary className="compact-disclosure-summary"><span>お知らせ</span><small>最新2件</small><b>›</b></summary><div className="notification-list"><article className="notification-item notice-update"><span className="notification-level-mark">近</span><div><span>{person.name}の今日の近況</span><p>{person.statusMessage}</p><small>今日 9:08</small></div></article></div></details>
  </>;
}
function Profile() { return <><header className="family-page-heading"><h1>プロフィール</h1><p>見守り対象の基本情報と、会話に活かす内容を確認できます。</p></header><section className="family-panel profile-hero"><Image className="demo-profile-photo demo-profile-photo-large" src="/mother-profile.jpg" alt="和子さんのプロフィール写真" width={120} height={120} unoptimized /><h2>山田 和子さん</h2><p>祖母・78歳 千葉県</p></section><section className="family-panel profile-info-panel"><div className="panel-heading-row"><h2>基本情報</h2></div><dl className="profile-info-list"><div><dt>氏名</dt><dd>山田 和子</dd></div><div><dt>電話番号</dt><dd>090-1234-5678</dd></div><div><dt>生年月日</dt><dd>1948年5月10日</dd></div><div><dt>居住地</dt><dd>千葉県</dd></div></dl></section><section className="family-panel interests-panel"><div className="panel-heading-row"><h2>好きなこと・話題</h2></div><div className="interest-group"><ul><li>家庭菜園</li><li>演歌</li><li>散歩</li><li>孫の話</li><li>料理番組</li></ul></div></section><section className="family-panel routine-panel"><div className="panel-heading-row"><h2>普段の生活</h2></div><ul className="routine-list"><li>✓ 火曜日はスーパーへ買い物</li><li>✓ 午前中に散歩へ出かける</li><li>✓ 家庭菜園の話をよくする</li></ul></section><section className="family-panel memory-panel"><div className="panel-heading-row"><h2>家族に共有するMemory</h2></div><ul><li>家庭菜園が好き</li><li>孫の大学生活を気にしている</li></ul></section><p className="demo-settings-note">デモではプロフィールの変更・保存はできません。</p></>; }
function Settings() { return <><header className="family-page-heading"><h1>設定</h1><p>和子さんへの電話や、家族への共有方法を設定できます。</p></header><section className="family-panel settings-panel"><details open><summary><span className="settings-title-line"><h2>電話の設定</h2><b>⌃</b></span><span className="settings-preview">週3回・午前9:00〜11:00・1回5分</span></summary><div className="settings-expanded"><div className="settings-row"><span>電話の頻度</span><select disabled defaultValue="週3回" aria-label="電話の頻度"><option>毎日</option><option>週3回</option><option>週1回</option></select></div><div className="settings-row"><span>電話の時間帯</span><select disabled defaultValue="9:00〜11:00" aria-label="電話の時間帯"><option>9:00〜11:00</option><option>13:00〜15:00</option></select></div><div className="settings-row"><span>1回の会話目安</span><select disabled defaultValue="5分" aria-label="1回の会話目安"><option>3分</option><option>5分</option><option>10分</option></select></div></div></details></section><section className="family-panel settings-panel"><details open><summary><span className="settings-title-line"><h2>AIの設定</h2><b>⌃</b></span><span className="settings-preview">家族公認サポーター・親しみやすい女性</span></summary><div className="settings-expanded"><div className="settings-row"><span>話し方</span><p>家族公認サポーター</p></div><div className="settings-row"><span>声</span><p>親しみやすい女性・ゆっくり</p></div></div></details></section><section className="family-panel settings-panel"><details open><summary><span className="settings-title-line"><h2>プライバシー設定</h2><b>⌃</b></span><span className="settings-preview">家族共有の範囲を確認</span></summary><div className="settings-expanded"><p>食事・睡眠・外出などの話題は家族へ共有します。本人が話したくない内容は共有しません。</p></div></details></section><p className="demo-settings-note">デモでは設定の変更・保存はできません。</p></>; }
