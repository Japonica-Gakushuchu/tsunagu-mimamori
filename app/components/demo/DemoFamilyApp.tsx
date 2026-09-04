"use client";

import Image from "next/image";
import { useState } from "react";
import type { DailyStateKey } from "../../types/family-care";
import {
  demoDate,
  demoPeople,
  formatDemoDate,
  formatDemoDateTime,
  formatDuration,
  type DemoPerson,
  type DemoReport,
} from "../../demo/demo-data";
import { MimoriaLogo } from "../family/FamilyChrome";
import DemoCallExperience from "./DemoCallExperience";
import DemoRecordsView from "./DemoRecordsView";
import { DemoNavigationIcon, DemoObservationIcon, DemoStatusFace } from "./DemoVisuals";

type DemoView = "home" | "records" | "profile" | "settings" | "call";

const navigation: ReadonlyArray<{ id: Exclude<DemoView, "call">; label: string; icon: "home" | "record" | "profile" | "settings" }> = [
  { id: "home", label: "ホーム", icon: "home" },
  { id: "records", label: "記録", icon: "record" },
  { id: "profile", label: "プロフィール", icon: "profile" },
  { id: "settings", label: "設定", icon: "settings" },
];

const storageKey = "mimoria:judge-demo:kazuko";

function readStoredReport(): DemoReport | null {
  if (typeof window === "undefined") return null;
  try {
    const saved = window.sessionStorage.getItem(storageKey);
    return saved ? JSON.parse(saved) as DemoReport : null;
  } catch {
    window.sessionStorage.removeItem(storageKey);
    return null;
  }
}

function DemoHeader({ onBack }: { onBack?: () => void }) {
  return (
    <header className="demo-detail-header">
      <div className="demo-detail-header-inner">
        {onBack ? (
          <button className="demo-back-button" type="button" onClick={onBack}>
            <span aria-hidden="true">‹</span> 体験する人を選ぶ
          </button>
        ) : <span />}
        <MimoriaLogo />
        <span className="demo-header-label">審査デモ</span>
      </div>
    </header>
  );
}

function DemoLanding({ onSelect }: { onSelect: (person: DemoPerson) => void }) {
  return (
    <div className="demo-judge-app">
      <DemoHeader />
      <main className="demo-landing-main">
        <section className="demo-intro">
          <span className="demo-eyebrow">MIMORIA EXPERIENCE</span>
          <h1>家族を、そっと近くに感じる見守り</h1>
          <p>MIMORIAとの自然な会話から届く、ご家族のいつもの様子と小さな変化をご覧ください。</p>
        </section>

        <section aria-labelledby="demo-person-heading">
          <div className="demo-section-title">
            <div>
              <span>DEMO FAMILY</span>
              <h2 id="demo-person-heading">体験する方を選んでください</h2>
            </div>
            <p>すべて仮データです</p>
          </div>
          <div className="demo-person-grid">
            {demoPeople.map((person) => (
              <article className={`demo-person-card demo-person-${person.report.status}`} key={person.id}>
                <div className="demo-person-photo-wrap">
                  <Image src={person.photo} alt={`${person.name}のプロフィール写真`} fill sizes="(max-width: 720px) 100vw, 280px" unoptimized />
                  <span className={`demo-person-status status-${person.report.status}`}>{person.report.statusLabel}</span>
                </div>
                <div className="demo-person-card-body">
                  <p>{person.relation}・{person.age}歳</p>
                  <h3>{person.name}</h3>
                  <span>{person.fullName}・{person.location}</span>
                  <p className="demo-person-summary">{person.report.statusMessage}</p>
                  {person.canCall ? (
                    <div className="demo-call-available"><span aria-hidden="true">●</span> MIMORIAとの会話を体験できます</div>
                  ) : null}
                  <button type="button" onClick={() => onSelect(person)}>
                    この人の情報を見る <span aria-hidden="true">→</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        <aside className="demo-privacy-note">
          <span aria-hidden="true">⌾</span>
          <div><strong>安心してお試しください</strong><p>この体験で表示・入力される情報は、デモ終了後にデータベースへ保存されません。</p></div>
        </aside>
      </main>
    </div>
  );
}

function DemoHome({ person, report, hasFreshReport, onCall }: { person: DemoPerson; report: DemoReport; hasFreshReport: boolean; onCall: () => void }) {
  const observations = Object.entries(report.dailyState) as Array<[DailyStateKey, NonNullable<DemoReport["dailyState"][DailyStateKey]>]>;
  const reportDate = hasFreshReport ? new Date() : demoDate(2);

  return (
    <>
      {person.canCall ? (
        <section className="demo-call-entry">
          <div>
            <span className="demo-live-dot" aria-hidden="true" />
            <div><strong>MIMORIAとの会話を体験</strong><p>和子さんになって、MIMORIAとお話しください</p></div>
          </div>
          <button type="button" onClick={onCall}>MIMORIAとの会話を試す <span aria-hidden="true">→</span></button>
        </section>
      ) : null}

      <section className="person-status-card">
        <div className="person-summary">
          <Image className="demo-profile-photo" src={person.photo} alt={`${person.name}のプロフィール写真`} width={76} height={76} priority unoptimized />
          <div><p className="relationship-label">見守り中</p><h1>{person.name}</h1><p>{person.fullName}・{person.relation}・{person.age}歳</p></div>
        </div>
        <div className={`overall-status-panel status-${report.status}`}>
          <DemoStatusFace report={report} />
          <div className="status-copy">
            <span>{hasFreshReport ? "今回の会話で更新" : `${formatDemoDate(reportDate, false)}時点の様子`}</span>
            <h2>{report.statusLabel}</h2>
            <p>{report.statusMessage}</p>
          </div>
        </div>
      </section>
      {!hasFreshReport ? <div className="demo-data-boundary"><span>{formatDemoDate(reportDate)}までのデモデータ</span></div> : null}

      <section className="home-section highlight-card">
        <div className="section-heading"><div><span className="section-kicker">LAST CONVERSATION</span><h2>{hasFreshReport ? "今回のハイライト" : "前回のハイライト"}</h2></div><span className="call-duration">会話 {formatDuration(report.durationSeconds)}</span></div>
        <div className="highlight-list">
          {observations.map(([key, item]) => (
            <article className="highlight-row" key={key}>
              <DemoObservationIcon itemKey={key} />
              <div className="highlight-copy"><div className="highlight-heading"><h3>{item.label}</h3><span className="source-tag">{item.source === "self_reported" ? "本人の発言" : "MIMORIAが感じた様子"}</span></div><p>{item.summary}</p></div>
              <span className="row-arrow" aria-hidden="true">›</span>
            </article>
          ))}
        </div>
        <section className="ai-insight-card"><div className="ai-insight-heading"><span className="sparkle-icon" aria-hidden="true"><i>✦</i></span><h2>MIMORIAからの気づき</h2></div><p>{report.insight}</p><small>会話内容と、普段の様子をもとにしています</small></section>
        <details className="conversation-summary-card">
          <summary><span className="document-icon" aria-hidden="true"><i /><b /><b /></span><span><strong>会話のまとめ</strong><small>{formatDemoDateTime(reportDate)}・{formatDuration(report.durationSeconds)}</small></span><span className="summary-arrow">›</span></summary>
          <div className="conversation-summary-body"><h3>ご家族に共有する内容</h3><p>{report.summary}</p><h3>話したこと</h3><ul className="topic-list">{report.topics.map((topic) => <li key={topic}>{topic}</li>)}</ul><p className="privacy-note">会話の全文ではなく、ご家族に共有できる要点だけを表示しています。</p></div>
        </details>
      </section>
    </>
  );
}

function DemoProfile({ person }: { person: DemoPerson }) {
  return (
    <>
      <header className="family-page-heading"><span className="demo-page-kicker">PROFILE</span><h1>{person.name}について</h1><p>MIMORIAが自然にお話しするために、ご家族から教えていただく情報です。</p></header>
      <section className="family-panel profile-hero"><Image className="demo-profile-photo demo-profile-photo-large" src={person.photo} alt={`${person.name}のプロフィール写真`} width={120} height={120} unoptimized /><h2>{person.fullName}さん</h2><p>{person.relation}・{person.age}歳・{person.location}</p></section>
      <section className="family-panel profile-info-panel"><div className="panel-heading-row"><h2>基本情報</h2><span className="demo-view-only">閲覧のみ</span></div><dl className="profile-info-list"><div><dt>氏名</dt><dd>{person.fullName}</dd></div><div><dt>生年月日</dt><dd>{person.birthday}</dd></div><div><dt>居住地</dt><dd>{person.location}</dd></div></dl></section>
      <ProfileList title="好きなこと" items={person.profile.interests} />
      <ProfileList title="よく話す話題" items={person.profile.favoriteTopics} />
      <ProfileList title="普段の暮らし" items={person.profile.routines} ordered />
      <ProfileList title="家族との思い出" items={person.profile.sharedMemories} ordered />
      <p className="demo-settings-note">展示デモのため、プロフィールの変更内容は保存されません。</p>
    </>
  );
}

function ProfileList({ title, items, ordered = false }: { title: string; items: string[]; ordered?: boolean }) {
  return <section className={`family-panel ${ordered ? "demo-profile-list" : "interests-panel"}`}><div className="panel-heading-row"><h2>{title}</h2></div><ul>{items.map((item) => <li key={item}>{ordered ? <span aria-hidden="true">✓</span> : null}{item}</li>)}</ul></section>;
}

function DemoSettings({ person }: { person: DemoPerson }) {
  return <section className="demo-settings-stack" aria-label="設定">
    <details className="family-panel settings-panel settings-card settings-card-phone" open>
      <summary className="settings-card-summary"><span className="settings-section-icon settings-section-icon-phone" aria-hidden="true">☎</span><span className="settings-section-copy"><h2>電話の設定</h2><p>MIMORIAからの電話のタイミングや時間を設定できます。</p></span><b className="settings-card-chevron" aria-hidden="true">⌄</b></summary>
      <div className="settings-expanded"><div className="current-call-setting"><span className="current-setting-icon" aria-hidden="true">▣</span><span><strong>現在の設定</strong><small>週3回・午前9:00〜11:00・1回5分</small></span><span className="settings-edit-hint" aria-hidden="true">✎ 編集する</span></div><div className="settings-row settings-readonly-row"><span>▥ 電話の頻度</span><strong>週3回</strong><b>›</b></div><div className="settings-row settings-readonly-row"><span>◷ 電話の時間帯</span><strong>午前9:00〜11:00</strong><b>›</b></div><div className="settings-row settings-readonly-row"><span>◯ 1回の会話目安</span><strong>5分</strong><b>›</b></div></div>
    </details>
    <details className="family-panel settings-panel settings-card settings-card-talk"><summary className="settings-card-summary"><span className="settings-section-icon settings-section-icon-talk" aria-hidden="true">•••</span><span className="settings-section-copy"><h2>MIMORIAの話し方</h2><p>{person.name}に合わせた話し方や話題の設定です。</p></span><b className="settings-card-chevron" aria-hidden="true">⌄</b></summary><div className="settings-expanded"><p>家族公認サポーター・親しみやすい女性・ゆっくり</p></div></details>
    <details className="family-panel settings-panel settings-card settings-card-sharing"><summary className="settings-card-summary"><span className="settings-section-icon settings-section-icon-sharing" aria-hidden="true">♟</span><span className="settings-section-copy"><h2>共有の設定</h2><p>家族や関係者との共有範囲を設定できます。</p></span><b className="settings-card-chevron" aria-hidden="true">⌄</b></summary><div className="settings-expanded"><p>食事・睡眠・外出などの話題を、ご本人の希望に沿って家族へ共有します。</p></div></details>
    <details className="family-panel settings-panel settings-card settings-card-history"><summary className="settings-card-summary"><span className="settings-section-icon settings-section-icon-history" aria-hidden="true">▤</span><span className="settings-section-copy"><h2>データ・履歴の管理</h2><p>これまでの会話データの確認や管理ができます。</p></span><b className="settings-card-chevron" aria-hidden="true">⌄</b></summary><div className="settings-expanded"><p>体験デモでは会話データの変更・削除はできません。</p></div></details>
  </section>;
}

function DemoNavigation({ view, onChange }: { view: DemoView; onChange: (view: DemoView) => void }) {
  return (
    <nav className="family-bottom-nav demo-bottom-nav" aria-label="デモメニュー"><div className="family-bottom-nav-inner">
      {navigation.map((item) => <button key={item.id} type="button" className={view === item.id ? "is-active" : ""} onClick={() => onChange(item.id)}><DemoNavigationIcon icon={item.icon} /><small>{item.label}</small></button>)}
    </div></nav>
  );
}

export default function DemoFamilyApp() {
  const [selectedId, setSelectedId] = useState<DemoPerson["id"] | null>(null);
  const [view, setView] = useState<DemoView>("home");
  const [latestReport, setLatestReport] = useState<DemoReport | null>(() => readStoredReport());
  const person = demoPeople.find((item) => item.id === selectedId) ?? null;

  if (!person) {
    return <DemoLanding onSelect={(next) => { setSelectedId(next.id); setLatestReport(next.id === "kazuko" ? readStoredReport() : null); setView("home"); }} />;
  }

  const report = latestReport && person.id === "kazuko" ? latestReport : person.report;
  const resetDemoReport = () => {
    window.sessionStorage.removeItem(storageKey);
    setLatestReport(null);
    setView("home");
  };

  return (
    <div className="family-home-app demo-family-app demo-judge-shell">
      <DemoHeader onBack={() => { setSelectedId(null); setView("home"); }} />
      <div className="demo-mode-strip">
        <span>体験デモ</span>
        <p>{person.name}の家族画面を表示しています。データベースへの保存は行いません。</p>
        {latestReport && person.id === "kazuko" ? (
          <button type="button" onClick={resetDemoReport}>今回のログを消去</button>
        ) : null}
      </div>
      <main className="family-home-main demo-family-main">
        {view === "home" ? <DemoHome person={person} report={report} hasFreshReport={Boolean(latestReport)} onCall={() => setView("call")} /> : null}
        {view === "records" ? <DemoRecordsView person={person} report={report} hasFreshReport={Boolean(latestReport)} /> : null}
        {view === "profile" ? <DemoProfile person={person} /> : null}
        {view === "settings" ? <DemoSettings person={person} /> : null}
        {view === "call" ? (
          <DemoCallExperience<DemoReport>
            person={person}
            onCancel={() => setView("home")}
            onComplete={(nextReport) => {
              setLatestReport(nextReport);
              window.sessionStorage.setItem(storageKey, JSON.stringify(nextReport));
              setView("home");
            }}
          />
        ) : null}
      </main>
      {view !== "call" ? <DemoNavigation view={view} onChange={setView} /> : null}
    </div>
  );
}
