"use client";

import { useMemo, useState } from "react";
import {
  demoDate,
  formatDemoDate,
  formatDuration,
  type DemoPerson,
  type DemoReport,
} from "../../demo/demo-data";
import { DemoStatusFace } from "./DemoVisuals";

const TOKYO_TIME_ZONE = "Asia/Tokyo";
const WEEKDAY_LABELS = ["日", "月", "火", "水", "木", "金", "土"] as const;

type DemoRecordEntry = {
  date: Date;
  report: DemoReport;
  title: string;
};

function calendarDate(date: Date): Date {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: TOKYO_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((item) => item.type === type)?.value ?? 0);
  return new Date(Date.UTC(part("year"), part("month") - 1, part("day")));
}

function addCalendarDays(date: Date, amount: number): Date {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + amount);
  return next;
}

function dateKey(date: Date): string {
  const normalized = calendarDate(date);
  return [
    normalized.getUTCFullYear(),
    String(normalized.getUTCMonth() + 1).padStart(2, "0"),
    String(normalized.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

function RecordCard({ entry }: { entry: DemoRecordEntry }) {
  return (
    <article className={`demo-record-card status-${entry.report.status}`}>
      <div className="demo-record-date"><span>{formatDemoDate(entry.date)}</span><small>{entry.title}</small></div>
      <div className="demo-record-main"><DemoStatusFace report={entry.report} small /><div><span>{entry.report.statusLabel}</span><h2>{entry.report.summary}</h2><p>{formatDuration(entry.report.durationSeconds)}の会話・{entry.report.topics.join("、")}</p></div></div>
      <details><summary>記録の詳細を見る <span>＋</span></summary><div className="demo-record-detail"><p>{entry.report.insight}</p>{Object.entries(entry.report.dailyState).map(([key, item]) => item ? <div key={key}><strong>{item.label}</strong><span>{item.summary}</span></div> : null)}</div></details>
    </article>
  );
}

export default function DemoRecordsView({
  person,
  report,
  hasFreshReport,
}: {
  person: DemoPerson;
  report: DemoReport;
  hasFreshReport: boolean;
}) {
  const records = useMemo<DemoRecordEntry[]>(() => hasFreshReport ? [
    { report, date: demoDate(0), title: "コールデモで更新" },
    { report: person.report, date: demoDate(2), title: "前回の記録" },
  ] : [
    { report: person.report, date: demoDate(2), title: "前回の記録" },
  ], [hasFreshReport, person.report, report]);
  const initialDate = useMemo(() => calendarDate(records[0].date), [records]);
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [weekStart, setWeekStart] = useState(() => addCalendarDays(initialDate, -initialDate.getUTCDay()));
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, index) => addCalendarDays(weekStart, index)), [weekStart]);
  const recordsByDate = useMemo(() => new Map(records.map((entry) => [dateKey(entry.date), entry])), [records]);
  const selectedRecord = recordsByDate.get(dateKey(selectedDate));

  function shiftWeek(amount: number) {
    setWeekStart((current) => addCalendarDays(current, amount * 7));
    setSelectedDate((current) => addCalendarDays(current, amount * 7));
  }

  return (
    <>
      <header className="family-page-heading"><span className="demo-page-kicker">CONVERSATION HISTORY</span><h1>会話の記録</h1><p>{person.name}との会話から共有された、日々の様子です。</p></header>
      <section className="calendar-strip" aria-label="表示する週と日付">
        <div className="calendar-month">
          <button type="button" aria-label="前の週" onClick={() => shiftWeek(-1)}>‹</button>
          <strong>{selectedDate.getUTCFullYear()}年{selectedDate.getUTCMonth() + 1}月</strong>
          <button type="button" aria-label="次の週" onClick={() => shiftWeek(1)}>›</button>
        </div>
        <div className="calendar-days calendar-days-month">
          {weekDays.map((date) => {
            const key = dateKey(date);
            const selected = key === dateKey(selectedDate);
            return <button type="button" key={key} className={`${selected ? "is-selected" : ""} ${recordsByDate.has(key) ? "has-record" : ""}`.trim()} aria-pressed={selected} onClick={() => setSelectedDate(date)}><small>{WEEKDAY_LABELS[date.getUTCDay()]}</small><b>{date.getUTCDate()}</b></button>;
          })}
        </div>
      </section>
      {selectedRecord ? (
        <section className="demo-record-timeline"><RecordCard entry={selectedRecord} /></section>
      ) : (
        <section className="records-empty-state" role="status"><span aria-hidden="true">—</span><h2>{formatDemoDate(selectedDate)}の記録はありません</h2><p>記録のある日は、カレンダー上の緑の印から確認できます。</p></section>
      )}
    </>
  );
}
