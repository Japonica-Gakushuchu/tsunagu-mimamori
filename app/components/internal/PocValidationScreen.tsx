"use client";

import { useEffect, useState } from "react";

import { getSupabaseBrowserClient } from "../../lib/supabase-browser";
import type { PocValidationSummary } from "../../types/poc-validation";
import { FamilyScreenShell } from "../family/FamilyChrome";

function duration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return minutes > 0 ? `${minutes}分${remainder}秒` : `${remainder}秒`;
}

function dateTime(value: string) {
  return new Intl.DateTimeFormat("ja-JP", {
    month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit",
  }).format(new Date(value));
}

export function PocValidationScreen() {
  const [summary, setSummary] = useState<PocValidationSummary | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const supabase = getSupabaseBrowserClient();
        const { data } = supabase
          ? await supabase.auth.getSession()
          : { data: { session: null } };
        const headers = new Headers({ Accept: "application/json" });
        if (data.session?.access_token) {
          headers.set("Authorization", `Bearer ${data.session.access_token}`);
        }
        const response = await fetch("/api/family/poc-validation", {
          cache: "no-store", headers, signal: controller.signal,
        });
        if (!response.ok) throw new Error("poc validation unavailable");
        setSummary(await response.json() as PocValidationSummary);
      } catch (value) {
        if (value instanceof DOMException && value.name === "AbortError") return;
        setError(true);
      }
    })();
    return () => controller.abort();
  }, []);

  const cards = summary ? [
    ["利用回数", `${summary.total_calls}回`],
    ["合計会話時間", duration(summary.total_duration_seconds)],
    ["平均会話時間", duration(summary.average_duration_seconds)],
    ["直近7日", `${summary.calls_last_7d}回`],
    ["直近30日", `${summary.calls_last_30d}回`],
    ["本人からの発信", `${summary.user_initiated_calls}回`],
    ["明示的なポジティブ反応", `${summary.explicit_positive_calls}回`],
    ["「また話したい」", `${summary.wants_to_talk_again_calls}回`],
    ["AIへの拒否", `${summary.ai_rejection_calls}回`],
    ["AIについて質問", `${summary.asked_if_ai_calls}回`],
    ["Service opt-out", `${summary.requested_stop_contact_calls}回`],
  ] : [];

  return (
    <FamilyScreenShell
      active="records"
      eyebrow="Internal PoC"
      title="MIMORIA PoC Validation"
      description="AIだと理解した上での継続利用を、事実データで確認します。"
    >
      <section className="family-panel poc-validation-panel">
        <p className="poc-privacy-note">会話全文や発言の引用は表示・保存しません。独自の楽しさスコアも算出しません。</p>
        {error ? <p role="alert">検証データを取得できませんでした。</p> : null}
        {!summary && !error ? <p role="status">検証データを読み込んでいます。</p> : null}
        {summary ? (
          <>
            <div className="poc-metric-grid">
              {cards.map(([label, value]) => (
                <article key={label}>
                  <small>{label}</small>
                  <strong>{value}</strong>
                </article>
              ))}
            </div>
            <p className={`poc-contact-preference is-${summary.contact_preference}`}>
              連絡設定: {summary.contact_preference === "active" ? "有効" : "本人の希望により停止"}
            </p>
            <div className="poc-call-list">
              <h2>通話ごとの事実</h2>
              {summary.calls.length === 0 ? <p>完了した通話はまだありません。</p> : summary.calls.map((call) => (
                <article key={call.conversation_id}>
                  <div>
                    <strong>#{call.call_sequence_number} · {dateTime(call.started_at)}</strong>
                    <span>{duration(call.duration_seconds)} · User turns: {call.user_turn_count}</span>
                  </div>
                  <ul>
                    <li>本人発信: {call.initiated_by === "user" ? "Yes" : "No"}</li>
                    <li>また話したい: {call.wants_to_talk_again ? "Yes" : "No"}</li>
                    <li>AI rejection: {call.ai_rejection ? "Yes" : "No"}</li>
                  </ul>
                </article>
              ))}
            </div>
          </>
        ) : null}
      </section>
    </FamilyScreenShell>
  );
}
