"use client";

import { useState } from "react";
import { abstractFamilyMessage } from "../mock-data";

export type MessageScreenProps = {
  onTryCall: () => void;
  message: string;
  setMessage: (value: string) => void;
};

const messageExamples = [
  "今日は仕事で少し忙しいけど元気だよ",
  "今週末は時間があるよ",
  "最近ランニングを始めたよ",
];

export function MessageScreen({ onTryCall, message, setMessage }: MessageScreenProps) {
  const [registeredMessage, setRegisteredMessage] = useState("");
  const normalizedMessage = message.trim();

  function registerMessage() {
    if (!normalizedMessage) return;
    setMessage(normalizedMessage);
    setRegisteredMessage(normalizedMessage);
  }

  return (
    <section className="screen screen-message" aria-labelledby="message-title">
      <div className="screen-heading">
        <p className="eyebrow">親子の近況を、会話のきっかけに</p>
        <h1 id="message-title">次の電話で伝えてほしいこと</h1>
        <p>健太さんの近況を登録すると、AIが和子さんとの自然な会話の中でお伝えします。</p>
      </div>

      <div className="content-grid message-grid">
        <article className="panel message-composer">
          <label className="field-label" htmlFor="family-message">和子さんへのひとこと</label>
          <textarea
            id="family-message"
            value={message}
            rows={4}
            maxLength={120}
            placeholder="例：今日は仕事で少し忙しいけど元気だよ"
            onChange={(event) => {
              setMessage(event.target.value);
              setRegisteredMessage("");
            }}
          />
          <div className="field-meta">
            <span>予定の詳細ではなく、伝えたい言葉だけを登録できます</span>
            <span aria-label={`${message.length}文字、最大120文字`}>{message.length}/120</span>
          </div>

          <div className="example-group" aria-labelledby="example-label">
            <p id="example-label">例文から選ぶ</p>
            <div className="chip-list">
              {messageExamples.map((example) => (
                <button
                  className="choice-chip"
                  key={example}
                  type="button"
                  onClick={() => {
                    setMessage(example);
                    setRegisteredMessage("");
                  }}
                >
                  {example}
                </button>
              ))}
            </div>
          </div>

          <button className="primary-button" type="button" disabled={!normalizedMessage} onClick={registerMessage}>
            次回の電話に登録する
          </button>
        </article>

        <aside className="panel delivery-preview" aria-labelledby="delivery-title">
          <span className="panel-icon" aria-hidden="true">伝</span>
          <p className="overline">次回のAI電話</p>
          <h2 id="delivery-title">会話に自然に織り込みます</h2>
          <blockquote>「そういえば健太さん、{abstractFamilyMessage(normalizedMessage)}。」</blockquote>
          <p className="supporting-copy">登録した文章をそのまま読み上げず、会話に合う表現で伝える体験デモです。</p>
        </aside>
      </div>

      <div className="inline-status" role="status" aria-live="polite">
        {registeredMessage ? (
          <div className="registered-message">
            <span className="status-mark" aria-hidden="true">✓</span>
            <div>
              <strong>次回の電話に登録しました</strong>
              <p>「{registeredMessage}」</p>
            </div>
            <button className="secondary-button" type="button" onClick={onTryCall}>電話で伝わる様子を体験</button>
          </div>
        ) : null}
      </div>
    </section>
  );
}

type PrivacyLevel = "shareable" | "ai-only" | "unused";

const privacyOptions: Array<{ value: PrivacyLevel; label: string; description: string }> = [
  { value: "shareable", label: "親に伝えてよい", description: "予定を会話に合う表現へ要約して伝えます" },
  { value: "ai-only", label: "AIの判断材料だけに使う", description: "忙しさなどの判断に使い、親には内容を伝えません" },
  { value: "unused", label: "利用しない", description: "このカレンダーの予定をAIが参照しません" },
];

export function SettingsScreen() {
  const [privacy, setPrivacy] = useState<PrivacyLevel>("ai-only");

  return (
    <section className="screen screen-settings" aria-labelledby="settings-title">
      <div className="screen-heading">
        <p className="eyebrow">つながり方とプライバシー</p>
        <h1 id="settings-title">設定</h1>
        <p>家族の予定をどこまでAIが利用するか、いつでも選べます。</p>
      </div>

      <article className="panel calendar-panel">
        <div className="calendar-heading">
          <span className="calendar-mark" aria-hidden="true">31</span>
          <div>
            <p className="overline">Google Calendar</p>
            <h2>カレンダー連携済み</h2>
            <p>健太さんの予定・最終同期 今日 8:02</p>
          </div>
          <span className="connected-badge"><span aria-hidden="true">✓</span> デモ連携中</span>
        </div>

        <div className="privacy-explanation">
          <strong>予定の詳細をそのまま伝えることはありません</strong>
          <p>「10:00 チームMTG」のような予定は、「今日は仕事で少し忙しいみたいですよ」と抽象化します。</p>
        </div>

        <fieldset className="privacy-options">
          <legend>このカレンダーの利用範囲</legend>
          {privacyOptions.map((option) => (
            <label
              aria-label={option.label}
              className={`privacy-option${privacy === option.value ? " selected" : ""}`}
              htmlFor={`calendar-privacy-${option.value}`}
              key={option.value}
            >
              <input
                id={`calendar-privacy-${option.value}`}
                type="radio"
                name="calendar-privacy"
                value={option.value}
                checked={privacy === option.value}
                onChange={() => setPrivacy(option.value)}
              />
              <span><strong>{option.label}</strong><small>{option.description}</small></span>
            </label>
          ))}
        </fieldset>
      </article>

      <p className="medical-note">このサービスは日常の様子や変化を家族へ届けるもので、医療診断を目的としたものではありません。</p>
    </section>
  );
}
