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

function Records({ person }: { person: DemoPerson }) {
  const today = useMemo(() => todayInTokyo(), []);
  const [weekStart, setWeekStart] = useState(() => addDays(today, -today.getUTCDay()));
  const [selectedDate, setSelectedDate] = useState(today);
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, index) => addDays(weekStart, index)), [weekStart]);
  const recordTimes = useMemo(() => [today.getTime(), addDays(today, -2).getTime()], [today]);

  function shiftWeek(amount: number) {
    setWeekStart((current) => addDays(current, amount * 7));
    setSelectedDate((current) => addDays(current, amount * 7));
  }

  const isToday = selectedDate.getTime() === today.getTime();
  const hasRecord = recordTimes.includes(selectedDate.getTime());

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
        <div className="records-list"><details className={`record-detail status-${person.status}`} open><summary><span className={`status-face status-face-sm status-${person.status}`} aria-hidden="true"><i className="status-eye status-eye-left" /><i className="status-eye status-eye-right" /><i className="status-mouth" /></span><span className="record-summary-copy"><small>{isToday ? "今日 " : ""}{formatRecordDate(selectedDate)}</small><strong>{person.statusLabel}</strong><span>09:00・5分12秒の通話</span></span><span className="record-chevron">›</span></summary><div className="record-body"><div className="record-date-heading"><strong>{formatRecordDate(selectedDate)}</strong><span>{person.statusMessage}</span></div><div className="record-observation-grid"><article><strong>食事</strong><p>朝食について話していました</p></article><article><strong>活動</strong><p>日中の過ごし方を話していました</p></article><article><strong>気分</strong><p>{person.status === "normal" ? "明るく落ち着いた様子" : "普段と少し違う様子"}</p></article></div><div className="record-summary-section"><h3>会話要約</h3><p>{person.statusMessage} 家族に共有できる内容だけを表示しています。</p><ul><li>食事</li><li>睡眠</li><li>今日の予定</li></ul></div><aside className="record-insight"><strong>AIからの気づき</strong><p>{person.statusMessage}</p><small>直近2回と普段の会話を比較</small></aside></div></details></div>
      ) : (
        <div className="records-empty-state" role="status"><span aria-hidden="true">○</span><h2>{formatRecordDate(selectedDate)}の記録はありません</h2><p>記録のある日はカレンダー上の印で確認できます。</p></div>
      )}
    </section>
    <details id="notifications" className="family-panel notification-panel"><summary className="compact-disclosure-summary"><span>お知らせ</span><small>最新2件</small><b>›</b></summary><div className="notification-list"><article className="notification-item notice-update"><span className="notification-level-mark">近</span><div><span>{person.name}の今日の近況</span><p>{person.statusMessage}</p><small>今日 9:08</small></div></article></div></details>
  </>;
}
function Profile() { return <><header className="family-page-heading"><h1>プロフィール</h1><p>見守り対象の基本情報と、会話に活かす内容を確認できます。</p></header><section className="family-panel profile-hero"><Image className="demo-profile-photo demo-profile-photo-large" src="/mother-profile.jpg" alt="和子さんのプロフィール写真" width={120} height={120} unoptimized /><h2>山田 和子さん</h2><p>祖母・78歳 千葉県</p></section><section className="family-panel profile-info-panel"><div className="panel-heading-row"><h2>基本情報</h2></div><dl className="profile-info-list"><div><dt>氏名</dt><dd>山田 和子</dd></div><div><dt>電話番号</dt><dd>090-1234-5678</dd></div><div><dt>生年月日</dt><dd>1948年5月10日</dd></div><div><dt>居住地</dt><dd>千葉県</dd></div></dl></section><section className="family-panel interests-panel"><div className="panel-heading-row"><h2>好きなこと・話題</h2></div><div className="interest-group"><ul><li>家庭菜園</li><li>演歌</li><li>散歩</li><li>孫の話</li><li>料理番組</li></ul></div></section><section className="family-panel routine-panel"><div className="panel-heading-row"><h2>普段の生活</h2></div><ul className="routine-list"><li>✓ 火曜日はスーパーへ買い物</li><li>✓ 午前中に散歩へ出かける</li><li>✓ 家庭菜園の話をよくする</li></ul></section><section className="family-panel memory-panel"><div className="panel-heading-row"><h2>家族に共有するMemory</h2></div><ul><li>家庭菜園が好き</li><li>孫の大学生活を気にしている</li></ul></section><p className="demo-settings-note">デモではプロフィールの変更・保存はできません。</p></>; }
function Settings() { return <><header className="family-page-heading"><h1>設定</h1><p>和子さんへの電話や、家族への共有方法を設定できます。</p></header><section className="family-panel settings-panel"><details open><summary><span className="settings-title-line"><h2>電話の設定</h2><b>⌃</b></span><span className="settings-preview">週3回・午前9:00〜11:00・1回5分</span></summary><div className="settings-expanded"><div className="settings-row"><span>電話の頻度</span><select disabled defaultValue="週3回" aria-label="電話の頻度"><option>毎日</option><option>週3回</option><option>週1回</option></select></div><div className="settings-row"><span>電話の時間帯</span><select disabled defaultValue="9:00〜11:00" aria-label="電話の時間帯"><option>9:00〜11:00</option><option>13:00〜15:00</option></select></div><div className="settings-row"><span>1回の会話目安</span><select disabled defaultValue="5分" aria-label="1回の会話目安"><option>3分</option><option>5分</option><option>10分</option></select></div></div></details></section><section className="family-panel settings-panel"><details open><summary><span className="settings-title-line"><h2>AIの設定</h2><b>⌃</b></span><span className="settings-preview">家族公認サポーター・親しみやすい女性</span></summary><div className="settings-expanded"><div className="settings-row"><span>話し方</span><p>家族公認サポーター</p></div><div className="settings-row"><span>声</span><p>親しみやすい女性・ゆっくり</p></div></div></details></section><section className="family-panel settings-panel"><details open><summary><span className="settings-title-line"><h2>プライバシー設定</h2><b>⌃</b></span><span className="settings-preview">家族共有の範囲を確認</span></summary><div className="settings-expanded"><p>食事・睡眠・外出などの話題は家族へ共有します。本人が話したくない内容は共有しません。</p></div></details></section><p className="demo-settings-note">デモでは設定の変更・保存はできません。</p></>; }
