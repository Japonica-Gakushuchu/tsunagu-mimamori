import { familyRecordsMock } from "../../data/family-records.mock";
import type { CareStatus, DailyStateObservation, TrendState } from "../../types/family-care";
import { FamilyScreenShell } from "./FamilyChrome";
import { useState } from "react";

const statusLabels: Record<CareStatus, string> = {
  normal: "普段通り",
  attention: "少し気になる変化",
  urgent_review: "確認してほしい変化",
};

const sourceLabels = {
  self_reported: "本人の会話より",
  ai_observation: "AIによる観察",
} as const;

const trendSymbols: Record<TrendState, string> = {
  stable: "→",
  slightly_decreased: "↘",
  increased: "↗",
  insufficient: "–",
};

function formatRecordDate(value: string) {
  const date = new Date(`${value}T12:00:00+09:00`);
  const weekday = ["日", "月", "火", "水", "木", "金", "土"][date.getDay()];
  return `${date.getMonth() + 1}月${date.getDate()}日（${weekday}）`;
}

function formatCallTime(value: string) {
  return new Intl.DateTimeFormat("ja-JP", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Tokyo" }).format(new Date(value));
}

function formatDuration(seconds: number) {
  return `${Math.floor(seconds / 60)}分${String(seconds % 60).padStart(2, "0")}秒`;
}

function RecordObservation({ item }: { item: DailyStateObservation }) {
  return (
    <div className="record-observation">
      <div>
        <strong>{item.label}</strong>
        <span className={`source-tag source-${item.source}`}>{sourceLabels[item.source]}</span>
      </div>
      <p>{item.summary}</p>
    </div>
  );
}

export function RecordsScreen() {
  const data = familyRecordsMock;

 const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDate, setSelectedDate] = useState(new Date());

  return (
    <FamilyScreenShell
      active="records"
      eyebrow="HISTORY"
      title="記録"
      description="その日の会話と、普段からの小さな変化を日付ごとに確認できます。"
    >
      <<section className="calendar-strip" aria-label="今週の選択日">
  <div className="calendar-month">
    <button
      type="button"
      aria-label="前の週"
      onClick={() => setWeekOffset((prev) => prev - 1)}
    >
      ‹
    </button>

    <strong>
      {(() => {
        const today = new Date();
        today.setDate(today.getDate() + weekOffset * 7);

        return `${today.getFullYear()}年${today.getMonth() + 1}月`;
      })()}
    </strong>

    <button
      type="button"
      aria-label="次の週"
      onClick={() => setWeekOffset((prev) => prev + 1)}
    >
      ›
    </button>
  </div>

  <div className="calendar-days">
    {(() => {
      const today = new Date();
      const baseDate = new Date(today);
      baseDate.setDate(today.getDate() + weekOffset * 7);

      const days = [];

      for (let i = -3; i <= 3; i++) {
        const date = new Date(baseDate);
        date.setDate(baseDate.getDate() + i);
        days.push(date);
      }

      return days.map((date) => {
        const isSelected =
          date.toDateString() === selectedDate.toDateString();

        const weekday =
          ["日", "月", "火", "水", "木", "金", "土"][date.getDay()];

        return (
          <button
            type="button"
            key={date.toISOString()}
            className={isSelected ? "is-selected" : ""}
            onClick={() => setSelectedDate(date)}
          >
            <small>{weekday}</small>
            <b>{date.getDate()}</b>
          </button>
        );
      });
    })()}
  </div>
</section>

      <section className="family-panel records-panel" aria-labelledby="daily-records-title">
        <h2 id="daily-records-title" className="visually-hidden">日ごとの記録</h2>

        <div className="records-list">
          {data.records
          .filter((record) => {
    const recordDate = new Date(`${record.date}T12:00:00+09:00`);
    return recordDate.toDateString() === selectedDate.toDateString();
  })
  .map((record) => (
            <details className={`record-detail status-${record.status}`} key={record.id}>
              <summary>
                <span className="record-status-mark" aria-hidden="true"><i /><i /><b /></span>
                <span className="record-summary-copy">
                  <small>{formatRecordDate(record.date)}</small>
                  <strong>{statusLabels[record.status]}</strong>
                  <span>{formatCallTime(record.last_call.called_at)}・{formatDuration(record.last_call.duration_seconds)}の通話</span>
                </span>
                <span className="record-chevron" aria-hidden="true">›</span>
              </summary>
              <div className="record-body">
                <div className="record-date-heading"><strong>{formatRecordDate(record.date)}</strong><span>{record.status_message}</span></div>
                <div className="record-observation-grid">
                  {Object.values(record.daily_state).map((item) => item ? <RecordObservation key={item.label} item={item} /> : null)}
                </div>
                <div className="record-summary-section">
                  <h3>会話要約</h3>
                  <p>{record.conversation_summary}</p>
                  <ul>{record.conversation_topics.map((topic) => <li key={topic}>{topic}</li>)}</ul>
                </div>
                {record.baseline_changes.length > 0 ? (
                  <aside className="record-insight"><strong>AIからの気づき</strong><p>{record.baseline_changes[0].summary}</p><small>{record.baseline_changes[0].comparison_window}</small></aside>
                ) : (
                  <p className="record-no-change">普段と比べて、目立った変化は見られませんでした。</p>
                )}
              </div>
            </details>
          ))}
        </div>

        <details className="long-term-disclosure">
          <summary>
            <span className="long-term-icon" aria-hidden="true">↗</span>
            <span><strong>長期の変化を見る</strong><small>最近7日間の傾向を確認できます</small></span>
            <b aria-hidden="true">›</b>
          </summary>
          <div className="long-term-body">
            <div className="panel-heading-row">
              <div><h2 id="seven-day-title">{data.period_label}の変化</h2></div>
              <small>本人の普段と比較</small>
            </div>
            <div className="trend-grid">
              {data.trends.map((trend) => (
                <article className={`trend-item trend-${trend.state}`} key={trend.category}>
                  <span className="trend-symbol" aria-hidden="true">{trendSymbols[trend.state]}</span>
                  <div><strong>{trend.label}</strong><p>{trend.display}</p><small>{trend.note}</small></div>
                </article>
              ))}
            </div>
          </div>
        </details>
      </section>

      <details id="notifications" className="family-panel notification-panel">
        <summary className="compact-disclosure-summary"><span>お知らせ</span><small>最新3件</small><b aria-hidden="true">›</b></summary>
        <div className="notification-list">
          {data.notifications.map((notification) => (
            <article className={`notification-item notice-${notification.level}`} key={notification.id}>
              <span className="notification-level-mark" aria-hidden="true">{notification.level === "update" ? "近" : notification.level === "attention" ? "変" : "確"}</span>
              <div><span>{notification.label}</span><p>{notification.message}</p><small>{notification.created_at}</small></div>
            </article>
          ))}
        </div>
      </details>
    </FamilyScreenShell>
  );
}
