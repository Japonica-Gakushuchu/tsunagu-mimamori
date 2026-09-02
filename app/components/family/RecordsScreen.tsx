"use client";

import { useMemo, useState } from "react";

import { familyRecordsMock } from "../../data/family-records.mock";
import type { CareStatus, DailyRecord, DailyStateObservation, TrendState } from "../../types/family-care";
import { FamilyScreenShell } from "./FamilyChrome";

const statusLabels: Record<CareStatus, string> = {
  normal: "普段通り",
  attention: "少し気になる変化",
  urgent_review: "確認してほしい変化",
};
const sourceLabels = { self_reported: "本人の会話より", ai_observation: "AIによる観察" } as const;
const trendSymbols: Record<TrendState, string> = { stable: "→", slightly_decreased: "↘", increased: "↗", insufficient: "―" };
const weekdayLabels = ["日", "月", "火", "水", "木", "金", "土"];

function dateFromKey(value: string): Date {
  return new Date(`${value}T12:00:00+09:00`);
}

function dateKey(value: Date): string {
  return [value.getFullYear(), String(value.getMonth() + 1).padStart(2, "0"), String(value.getDate()).padStart(2, "0")].join("-");
}

function formatRecordDate(value: string): string {
  const date = dateFromKey(value);
  return `${date.getMonth() + 1}月${date.getDate()}日（${weekdayLabels[date.getDay()]}）`;
}

function formatCallTime(value: string): string {
  return new Intl.DateTimeFormat("ja-JP", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Tokyo" }).format(new Date(value));
}

function formatDuration(seconds: number): string {
  return `${Math.floor(seconds / 60)}分${String(seconds % 60).padStart(2, "0")}秒`;
}

function RecordObservation({ item }: { item: DailyStateObservation }) {
  return <div className="record-observation"><div><strong>{item.label}</strong><span className={`source-tag source-${item.source}`}>{sourceLabels[item.source]}</span></div><p>{item.summary}</p></div>;
}

function SelectedRecord({ record }: { record: DailyRecord }) {
  return (
    <article className={`selected-record status-${record.status}`} aria-labelledby="selected-record-title">
      <header className="selected-record-header">
        <span className="record-status-mark" aria-hidden="true"><i /><i /><b /></span>
        <div><small>{formatRecordDate(record.date)}</small><h2 id="selected-record-title">{statusLabels[record.status]}</h2><p>{formatCallTime(record.last_call.called_at)}・{formatDuration(record.last_call.duration_seconds)}の通話</p></div>
        <span className="selected-record-status">{record.status_message}</span>
      </header>
      <div className="record-observation-grid">{Object.values(record.daily_state).map((item) => item ? <RecordObservation key={item.label} item={item} /> : null)}</div>
      <section className="record-summary-section" aria-labelledby="conversation-summary-title">
        <h3 id="conversation-summary-title">会話要約</h3><p>{record.conversation_summary}</p>
        <ul>{record.conversation_topics.map((topic) => <li key={topic}>{topic}</li>)}</ul>
      </section>
      {record.baseline_changes.length > 0 ? <aside className="record-insight"><strong>AIからの気づき</strong><p>{record.baseline_changes[0].summary}</p><small>{record.baseline_changes[0].comparison_window}</small></aside> : <p className="record-no-change">普段と比べて、目立った変化は見られませんでした。</p>}
    </article>
  );
}

export function RecordsScreen() {
  const data = familyRecordsMock;
  const [selectedDate, setSelectedDate] = useState(() => dateFromKey(data.records[0]?.date ?? dateKey(new Date())));
  const visibleDays = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const date = new Date(selectedDate);
    date.setDate(selectedDate.getDate() + index - 3);
    return date;
  }), [selectedDate]);
  const selectedRecord = data.records.find((record) => record.date === dateKey(selectedDate));
  const moveWeek = (amount: number) => setSelectedDate((current) => {
    const next = new Date(current);
    next.setDate(current.getDate() + amount * 7);
    return next;
  });

  return (
    <FamilyScreenShell active="records" eyebrow="HISTORY" title="記録" description="選択した日の会話と、普段からの小さな変化を確認できます。">
      <section className="calendar-strip" aria-label="1週間の日付選択">
        <div className="calendar-month"><button type="button" aria-label="前の週" onClick={() => moveWeek(-1)}>‹</button><strong>{selectedDate.getFullYear()}年{selectedDate.getMonth() + 1}月</strong><button type="button" aria-label="次の週" onClick={() => moveWeek(1)}>›</button></div>
        <div className="calendar-days">{visibleDays.map((date) => {
          const key = dateKey(date);
          const isSelected = key === dateKey(selectedDate);
          const hasRecord = data.records.some((record) => record.date === key);
          return <button type="button" key={key} className={isSelected ? "is-selected" : ""} aria-pressed={isSelected} aria-label={`${formatRecordDate(key)}${hasRecord ? "、記録あり" : "、記録なし"}`} onClick={() => setSelectedDate(date)}><small>{weekdayLabels[date.getDay()]}</small><b>{date.getDate()}</b><i className={hasRecord ? "has-record" : ""} aria-hidden="true" /></button>;
        })}</div>
      </section>

      <section className="family-panel selected-record-panel" aria-live="polite">
        <h2 className="visually-hidden">日ごとの記録</h2>
        <p className="visually-hidden">表示状態: 普段通り、少し気になる変化、確認してほしい変化</p>
        {selectedRecord ? <SelectedRecord record={selectedRecord} /> : <div className="record-empty-state"><strong>{formatRecordDate(dateKey(selectedDate))}</strong><p>この日の通話記録はありません。</p><small>記録のある日には、日付の下に点が表示されます。</small></div>}
      </section>

      <section className="family-panel records-panel" aria-labelledby="seven-day-title">
        <details className="long-term-disclosure" open><summary><span className="long-term-icon" aria-hidden="true">↗</span><span><strong id="seven-day-title">1週間の一覧</strong><small>{data.period_label}の変化・本人の普段と比較</small></span><b aria-hidden="true">›</b></summary><div className="long-term-body"><div className="trend-grid">{data.trends.map((trend) => <article className={`trend-item trend-${trend.state}`} key={trend.category}><span className="trend-symbol" aria-hidden="true">{trendSymbols[trend.state]}</span><div><strong>{trend.label}</strong><p>{trend.display}</p><small>{trend.note}</small></div></article>)}</div></div></details>
      </section>

      <details id="notifications" className="family-panel notification-panel"><summary className="compact-disclosure-summary"><span>お知らせ</span><small>最新3件</small><b aria-hidden="true">›</b></summary><div className="notification-list">{data.notifications.map((notification) => <article className={`notification-item notice-${notification.level}`} key={notification.id}><span className="notification-level-mark" aria-hidden="true">{notification.level === "update" ? "近" : notification.level === "attention" ? "変" : "確"}</span><div><span>{notification.label}</span><p>{notification.message}</p><small>{notification.created_at}</small></div></article>)}</div></details>
    </FamilyScreenShell>
  );
}
