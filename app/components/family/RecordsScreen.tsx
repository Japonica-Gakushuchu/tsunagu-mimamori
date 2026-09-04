"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { getSupabaseBrowserClient } from "../../lib/supabase-browser";
import type {
  CareStatus,
  DailyStateObservation,
  FamilyRecordsPayload,
  TrendState,
} from "../../types/family-care";
import { FamilyScreenShell } from "./FamilyChrome";

const TOKYO_TIME_ZONE = "Asia/Tokyo";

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

type RecordsLoadState =
  | "loading"
  | "ready"
  | "unassigned"
  | "authentication_required"
  | "unavailable";

function tokyoDateParts(value: Date) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: TOKYO_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  const part = (type: "year" | "month" | "day") => (
    parts.find((item) => item.type === type)?.value ?? ""
  );
  return { year: part("year"), month: part("month"), day: part("day") };
}

function todayInTokyo() {
  const parts = tokyoDateParts(new Date());
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function shiftMonth(value: string, amount: number) {
  const [year, month] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 + amount, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function daysInMonth(value: string) {
  const [year, month] = value.split("-").map(Number);
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Array.from({ length: count }, (_, index) => {
    const day = index + 1;
    const date = `${value}-${String(day).padStart(2, "0")}`;
    return {
      date,
      day,
      weekday: ["日", "月", "火", "水", "木", "金", "土"][new Date(Date.UTC(year, month - 1, day)).getUTCDay()],
    };
  });
}

function formatRecordDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const weekday = ["日", "月", "火", "水", "木", "金", "土"][date.getUTCDay()];
  return `${month}月${day}日（${weekday}）`;
}

function formatCallTime(value: string) {
  return new Intl.DateTimeFormat("ja-JP", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: TOKYO_TIME_ZONE,
  }).format(new Date(value));
}

function formatNotificationTime(value: string) {
  return new Intl.DateTimeFormat("ja-JP", {
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: TOKYO_TIME_ZONE,
  }).format(new Date(value));
}

function formatDuration(seconds: number) {
  return `${Math.floor(seconds / 60)}分${String(seconds % 60).padStart(2, "0")}秒`;
}

function responseErrorCode(response: Response) {
  return response.json()
    .then((value: unknown) => {
      const body = value as { error?: { code?: unknown } };
      return typeof body?.error?.code === "string" ? body.error.code : "";
    })
    .catch(() => "");
}

function isFamilyRecordsPayload(value: unknown): value is FamilyRecordsPayload {
  if (!value || typeof value !== "object") return false;
  const payload = value as Partial<FamilyRecordsPayload>;
  return Array.isArray(payload.records)
    && Array.isArray(payload.trends)
    && Array.isArray(payload.notifications)
    && typeof payload.period_label === "string"
    && typeof payload.range?.from === "string"
    && typeof payload.range?.to === "string"
    && payload.range?.time_zone === TOKYO_TIME_ZONE;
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

function RecordsState({
  state,
  onRetry,
}: {
  state: Exclude<RecordsLoadState, "ready">;
  onRetry: () => void;
}) {
  return (
    <section className="records-data-state" aria-live="polite">
      {state === "loading" ? (
        <><span aria-hidden="true">●</span><h2>記録を読み込んでいます</h2><p>ログイン中のご家族に登録された記録を確認しています。</p></>
      ) : null}
      {state === "unassigned" ? (
        <><span aria-hidden="true">＋</span><h2>見守り対象がまだ登録されていません</h2><p>ご家族と見守り対象の登録について、MIMORIAの管理者へお問い合わせください。</p></>
      ) : null}
      {state === "authentication_required" ? (
        <><span aria-hidden="true">↻</span><h2>ログイン状態を確認できませんでした</h2><p>もう一度Googleアカウントでログインしてください。</p><a href="/login">ログイン画面へ</a></>
      ) : null}
      {state === "unavailable" ? (
        <><span aria-hidden="true">!</span><h2>記録を取得できませんでした</h2><p>家族の記録は表示していません。通信状態を確認して、もう一度お試しください。</p><button type="button" onClick={onRetry}>再読み込み</button></>
      ) : null}
    </section>
  );
}

export function RecordsScreen() {
  const initialToday = useMemo(() => todayInTokyo(), []);
  const [selectedMonth, setSelectedMonth] = useState(initialToday.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(initialToday);
  const [data, setData] = useState<FamilyRecordsPayload | null>(null);
  const [loadState, setLoadState] = useState<RecordsLoadState>("loading");
  const [retryNonce, setRetryNonce] = useState(0);
  const activeAuthUserId = useRef<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const supabase = getSupabaseBrowserClient();

    async function loadRecords() {
      let requestedAuthUserId: string | null = null;
      try {
        const { data: sessionData } = supabase
          ? await supabase.auth.getSession()
          : { data: { session: null } };
        const session = sessionData.session;
        const authUserId = session?.user.id ?? null;
        requestedAuthUserId = authUserId;
        if (!authUserId || !session?.access_token) {
          activeAuthUserId.current = null;
          setData(null);
          setLoadState("authentication_required");
          return;
        }
        activeAuthUserId.current = authUserId;

        const response = await fetch(`/api/family/records?month=${encodeURIComponent(selectedMonth)}`, {
          cache: "no-store",
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          signal: controller.signal,
        });
        if (!response.ok) {
          const code = await responseErrorCode(response);
          if (activeAuthUserId.current !== authUserId) return;
          setData(null);
          if (response.status === 403 && code === "family_account_not_found") {
            setLoadState("unassigned");
          } else if (response.status === 401) {
            setLoadState("authentication_required");
          } else {
            setLoadState("unavailable");
          }
          return;
        }

        const payload: unknown = await response.json();
        if (!isFamilyRecordsPayload(payload)) throw new Error("Invalid family records response");
        if (activeAuthUserId.current !== authUserId) return;
        setData(payload);
        setLoadState("ready");
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        if (requestedAuthUserId && activeAuthUserId.current !== requestedAuthUserId) return;
        setData(null);
        setLoadState("unavailable");
      }
    }

    void loadRecords();
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void loadRecords();
    };
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    const authListener = supabase?.auth.onAuthStateChange((_event, session) => {
      const nextAuthUserId = session?.user.id ?? null;
      if (nextAuthUserId === activeAuthUserId.current) return;
      activeAuthUserId.current = nextAuthUserId;
      setData(null);
      setLoadState(nextAuthUserId ? "loading" : "authentication_required");
    });

    return () => {
      controller.abort();
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      authListener?.data.subscription.unsubscribe();
    };
  }, [retryNonce, selectedMonth]);

  const calendarDays = useMemo(() => daysInMonth(selectedMonth), [selectedMonth]);
  const datesWithRecords = useMemo(
    () => new Set(data?.records.map((record) => record.date) ?? []),
    [data],
  );
  const today = initialToday;
  const [year, month] = selectedMonth.split("-").map(Number);
  const selectedRecords = useMemo(
    () => data?.records.filter((record) => record.date === selectedDate) ?? [],
    [data, selectedDate],
  );

  function selectMonth(amount: number) {
    const nextMonth = shiftMonth(selectedMonth, amount);
    setSelectedMonth(nextMonth);
    setSelectedDate(nextMonth === today.slice(0, 7) ? today : `${nextMonth}-01`);
    setData(null);
    setLoadState("loading");
  }

  function selectCalendarDate(date: string) {
    setSelectedDate(date);
  }

  return (
    <FamilyScreenShell
      active="records"
      eyebrow="HISTORY"
      title="記録"
      description="その日の会話と、普段からの小さな変化を日付ごとに確認できます。"
    >
      <section className="calendar-strip" aria-label="表示する月と日付">
        <div className="calendar-month">
          <button type="button" aria-label="前の月" onClick={() => selectMonth(-1)}>‹</button>
          <strong>{year}年{month}月</strong>
          <button type="button" aria-label="次の月" onClick={() => selectMonth(1)}>›</button>
        </div>
        <div className="calendar-days calendar-days-month">
          {calendarDays.map((date) => (
            <button
              type="button"
              key={date.date}
              className={`${selectedDate === date.date ? "is-selected" : ""} ${datesWithRecords.has(date.date) ? "has-record" : ""}`.trim()}
              aria-label={`${formatRecordDate(date.date)}${datesWithRecords.has(date.date) ? "、記録あり" : "、記録なし"}`}
              aria-pressed={selectedDate === date.date}
              onClick={() => selectCalendarDate(date.date)}
            >
              <small>{date.weekday}</small>
              <b>{date.day}</b>
            </button>
          ))}
        </div>
      </section>

      {loadState !== "ready" ? (
        <RecordsState
          state={loadState}
          onRetry={() => {
            setLoadState("loading");
            setRetryNonce((value) => value + 1);
          }}
        />
      ) : null}

      {loadState === "ready" && data ? (
        <>
          <section className="family-panel records-panel" aria-labelledby="daily-records-title">
            <h2 id="daily-records-title" className="visually-hidden">日ごとの記録</h2>
            {selectedRecords.length === 0 ? (
              <div className="records-empty-state" role="status">
                <span aria-hidden="true">○</span>
                <h2>{formatRecordDate(selectedDate)}の記録はありません</h2>
                <p>記録のある日はカレンダー上の印で確認できます。</p>
              </div>
            ) : (
              <div className="records-list">
                {selectedRecords.map((record, index) => (
                  <details
                    className={`record-detail status-${record.status}`}
                    key={record.id}
                    data-record-date={record.date}
                    open={index === 0 ? true : undefined}
                  >
                    <summary>
                      <span className={`status-face status-face-sm status-${record.status}`} aria-hidden="true">
                        <i className="status-eye status-eye-left" />
                        <i className="status-eye status-eye-right" />
                        <i className="status-mouth" />
                      </span>
                      <span className="record-summary-copy">
                        <small>{record.date === today ? "今日 " : ""}{formatRecordDate(record.date)}</small>
                        <strong>{statusLabels[record.status]}</strong>
                        <span>{record.last_call ? `${formatCallTime(record.last_call.called_at)}・${formatDuration(record.last_call.duration_seconds)}の通話` : "会話から共有された観察記録"}</span>
                      </span>
                      <span className="record-chevron" aria-hidden="true">›</span>
                    </summary>
                    <div className="record-body">
                      <div className="record-date-heading"><strong>{formatRecordDate(record.date)}</strong><span>{record.status_message}</span></div>
                      {Object.keys(record.daily_state).length > 0 ? (
                        <div className="record-observation-grid">
                          {Object.values(record.daily_state).map((item) => item ? <RecordObservation key={`${item.label}-${item.observed_at ?? item.summary}`} item={item} /> : null)}
                        </div>
                      ) : null}
                      <div className="record-summary-section">
                        <h3>会話要約</h3>
                        <p>{record.conversation_summary}</p>
                        {record.conversation_topics.length > 0 ? <ul>{record.conversation_topics.map((topic) => <li key={topic}>{topic}</li>)}</ul> : null}
                      </div>
                      {record.baseline_changes.length > 0 ? (
                        <aside className="record-insight"><strong>AIからの気づき</strong><p>{record.baseline_changes[0].summary}</p><small>{record.baseline_changes[0].comparison_window}</small></aside>
                      ) : (
                        <p className="record-no-change">普段と比べて、目立った変化は記録されていません。</p>
                      )}
                    </div>
                  </details>
                ))}
              </div>
            )}

            <details className="long-term-disclosure">
              <summary>
                <span className="long-term-icon" aria-hidden="true">↗</span>
                <span><strong>期間の変化を見る</strong><small>{data.period_label}の記録頻度を確認できます</small></span>
                <b aria-hidden="true">›</b>
              </summary>
              <div className="long-term-body">
                <div className="panel-heading-row">
                  <div><h2 id="period-trends-title">{data.period_label}の変化</h2></div>
                  <small>選択期間の前半と後半を比較</small>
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

          {data.notifications.length > 0 ? (
            <details id="notifications" className="family-panel notification-panel">
              <summary className="compact-disclosure-summary"><span>お知らせ</span><small>最新{data.notifications.length}件</small><b aria-hidden="true">›</b></summary>
              <div className="notification-list">
                {data.notifications.map((notification) => (
                  <article className={`notification-item notice-${notification.level}`} key={notification.id}>
                    <span className="notification-level-mark" aria-hidden="true">{notification.level === "update" ? "近" : notification.level === "attention" ? "変" : "確"}</span>
                    <div><span>{notification.label}</span><p>{notification.message}</p><small>{formatNotificationTime(notification.created_at)}</small></div>
                  </article>
                ))}
              </div>
            </details>
          ) : null}
        </>
      ) : null}
    </FamilyScreenShell>
  );
}
