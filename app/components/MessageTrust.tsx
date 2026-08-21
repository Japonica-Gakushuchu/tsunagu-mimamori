"use client";

import { FormEvent, useState } from "react";
import { abstractFamilyMessage } from "../conversation-data";

export type MessageScreenProps = {
  message: string;
  setMessage: (value: string) => void;
  onTryCall: () => void;
};

const examples = [
  "今日は仕事で少し忙しいけど元気だよ",
  "今週末は時間があるよ",
  "最近ランニングを始めたよ",
  "来月、みんなで遊びに行くよ",
];

export function MessageScreen({ message, setMessage, onTryCall }: MessageScreenProps) {
  const [registeredMessage, setRegisteredMessage] = useState("");
  const [allowedUpdates, setAllowedUpdates] = useState({ robotics: true, enjoying: true });
  const [privateDetails, setPrivateDetails] = useState({ schedule: true, personal: true });
  const trimmedMessage = message.trim();

  function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!trimmedMessage) return;
    setMessage(trimmedMessage);
    setRegisteredMessage(trimmedMessage);
  }

  return (
    <section className="screen message-screen" aria-labelledby="message-screen-title">
      <header className="screen-heading">
        <p className="eyebrow">家族から、家族AIへ</p>
        <h1 id="message-screen-title">AIに伝えておく家族情報</h1>
        <p>和子さんへ伝えてよい近況と、伝えない情報を先に決めます。毎回返信する必要はなく、AIが会話に合うときだけ自然に使います。</p>
      </header>

      <section className="family-information-policy" aria-labelledby="family-information-policy-title">
        <div className="family-info-heading"><div><p className="overline">山田 俊さん</p><h2 id="family-information-policy-title">祖母に伝えてよいこと</h2></div><span>2件をAIが参照</span></div>
        <div className="family-info-columns">
          <fieldset>
            <legend>伝えてよい近況</legend>
            <label aria-label="最近ロボット制作を頑張っていることを伝えてよい"><input type="checkbox" checked={allowedUpdates.robotics} onChange={(event) => setAllowedUpdates({ ...allowedUpdates, robotics: event.target.checked })} /><span><strong>最近ロボット制作を頑張っている</strong><small>趣味や活動の話題として利用</small></span></label>
            <label aria-label="忙しいけれど楽しんでいることを伝えてよい"><input type="checkbox" checked={allowedUpdates.enjoying} onChange={(event) => setAllowedUpdates({ ...allowedUpdates, enjoying: event.target.checked })} /><span><strong>忙しいけれど楽しんでいる</strong><small>予定の詳細は伏せて近況だけ利用</small></span></label>
          </fieldset>
          <fieldset className="private-information">
            <legend>AIが伝えないこと</legend>
            <label aria-label="詳細な予定は伝えない"><input type="checkbox" checked={privateDetails.schedule} onChange={(event) => setPrivateDetails({ ...privateDetails, schedule: event.target.checked })} /><span><strong>詳細な予定</strong><small>会議名、時刻、場所は読み上げない</small></span></label>
            <label aria-label="個人的な情報は伝えない"><input type="checkbox" checked={privateDetails.personal} onChange={(event) => setPrivateDetails({ ...privateDetails, personal: event.target.checked })} /><span><strong>個人的な情報</strong><small>明示的な許可なしに会話へ使わない</small></span></label>
          </fieldset>
        </div>
      </section>

      <div className="message-layout">
        <form className="panel message-form" onSubmit={submitMessage}>
          <label className="field-label" htmlFor="family-update">追加で伝えてよい近況</label>
          <textarea
            id="family-update"
            value={message}
            maxLength={120}
            rows={5}
            placeholder="伝えたい近況を入力してください"
            onChange={(event) => {
              setMessage(event.target.value);
              setRegisteredMessage("");
            }}
          />
          <div className="field-meta">
            <span>AIが会話に合う言葉へ整えて伝えます</span>
            <span aria-label={`${message.length}文字、最大120文字`}>{message.length}/120</span>
          </div>

          <fieldset className="example-fieldset">
            <legend>例文から選ぶ</legend>
            <div className="example-chips">
              {examples.map((example) => (
                <button
                  className="example-chip"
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
          </fieldset>

          <button className="button primary-button" type="submit" disabled={!trimmedMessage}>
            家族情報として登録する
          </button>
        </form>

        <aside className="panel message-preview" aria-labelledby="message-preview-title">
          <span className="preview-mark" aria-hidden="true">AI</span>
          <p className="overline">次回の会話イメージ</p>
          <h2 id="message-preview-title">言葉をそのまま読み上げません</h2>
          <blockquote>
            「そういえば健太さん、{abstractFamilyMessage(trimmedMessage)}」
          </blockquote>
          <p>話題に合うときだけ使い、詳細な予定や許可していない個人情報は伝えません。</p>
        </aside>
      </div>

      <div className="registration-status" role="status" aria-live="polite">
        {registeredMessage ? (
          <div className="panel registered-message">
            <span className="status-check" aria-hidden="true">✓</span>
            <div>
              <strong>AIへ家族情報を登録しました</strong>
              <p>「{registeredMessage}」</p>
              <small>次回以降、会話の流れに合うときだけ自然に利用します。</small>
            </div>
            <button className="button secondary-button" type="button" onClick={onTryCall}>
              次回のAI電話を体験
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}

type SharingScope = "family" | "ai-only" | "private";
type RecordingPolicy = "not-saved" | "seven-days";

export function TrustSettings() {
  const [sharingScope, setSharingScope] = useState<SharingScope>("family");
  const [recordingPolicy, setRecordingPolicy] = useState<RecordingPolicy>("not-saved");
  const [notifications, setNotifications] = useState({
    attention: true,
    unanswered: true,
    completed: false,
  });
  const [updateMessage, setUpdateMessage] = useState("");

  function announce(message: string) {
    setUpdateMessage(message);
  }

  return (
    <section className="screen trust-screen" aria-labelledby="trust-screen-title">
      <header className="screen-heading">
        <p className="eyebrow">安心して会話を預けるために</p>
        <h1 id="trust-screen-title">信頼・設定</h1>
        <p>AIが何を記憶し、誰へ伝え、いつ知らせるかを家族で決められます。</p>
      </header>

      <div className="trust-grid">
        <article className="panel trust-card calendar-trust-card">
          <div className="trust-card-heading">
            <span className="trust-icon calendar-icon" aria-hidden="true">31</span>
            <div>
              <p className="overline">予定の利用</p>
              <h2>Google Calendar 連携済み</h2>
              <p>山田 健太・最終同期 今日 8:02</p>
            </div>
            <span className="connected-badge"><span aria-hidden="true">✓</span> デモ連携中</span>
          </div>
          <div className="abstraction-example">
            <div><small>家族の予定</small><strong>10:00 チームMTG</strong></div>
            <span aria-hidden="true">→</span>
            <div><small>和子さんへ</small><strong>「今日は仕事で少し忙しいみたいですよ」</strong></div>
          </div>
          <p className="trust-note">予定名、参加者、場所などの詳細をそのまま親へ伝えることはありません。</p>
        </article>

        <article className="panel trust-card">
          <div className="trust-card-heading">
            <span className="trust-icon" aria-hidden="true">話</span>
            <div><p className="overline">話題ごとに選択</p><h2>会話の共有範囲</h2></div>
          </div>
          <fieldset className="trust-options">
            <legend>和子さんの話をどこまで共有しますか</legend>
            <label aria-label="家族へ共有" className={sharingScope === "family" ? "trust-option is-selected" : "trust-option"}>
              <input
                type="radio"
                name="sharing-scope"
                checked={sharingScope === "family"}
                onChange={() => { setSharingScope("family"); announce("家族へ共有する設定に変更しました"); }}
              />
              <span><strong>家族へ共有</strong><small>返事や気がかりを家族向けのお知らせへ届けます</small></span>
            </label>
            <label aria-label="AIだけ記憶" className={sharingScope === "ai-only" ? "trust-option is-selected" : "trust-option"}>
              <input
                type="radio"
                name="sharing-scope"
                checked={sharingScope === "ai-only"}
                onChange={() => { setSharingScope("ai-only"); announce("AIだけが記憶する設定に変更しました"); }}
              />
              <span><strong>AIだけ記憶</strong><small>次回の会話には活かしますが、家族には共有しません</small></span>
            </label>
            <label aria-label="共有しない" className={sharingScope === "private" ? "trust-option is-selected" : "trust-option"}>
              <input
                type="radio"
                name="sharing-scope"
                checked={sharingScope === "private"}
                onChange={() => { setSharingScope("private"); announce("共有しない設定に変更しました"); }}
              />
              <span><strong>共有しない</strong><small>家族への共有にも、次回の会話にも利用しません</small></span>
            </label>
          </fieldset>
        </article>

        <article className="panel trust-card">
          <div className="trust-card-heading">
            <span className="trust-icon" aria-hidden="true">録</span>
            <div><p className="overline">音声データ</p><h2>録音の扱い</h2></div>
          </div>
          <fieldset className="trust-options compact-options">
            <legend>通話音声の保存期間</legend>
            <label aria-label="通話音声は保存しない" className={recordingPolicy === "not-saved" ? "trust-option is-selected" : "trust-option"}>
              <input
                type="radio"
                name="recording-policy"
                checked={recordingPolicy === "not-saved"}
                onChange={() => { setRecordingPolicy("not-saved"); announce("通話音声を保存しない設定に変更しました"); }}
              />
              <span><strong>通話音声は保存しない</strong><small>会話から整理した便りだけを残します・おすすめ</small></span>
            </label>
            <label aria-label="確認用に7日間だけ保存" className={recordingPolicy === "seven-days" ? "trust-option is-selected" : "trust-option"}>
              <input
                type="radio"
                name="recording-policy"
                checked={recordingPolicy === "seven-days"}
                onChange={() => { setRecordingPolicy("seven-days"); announce("確認用に7日間保存する設定に変更しました"); }}
              />
              <span><strong>確認用に7日間だけ保存</strong><small>7日後に自動で削除される想定です</small></span>
            </label>
          </fieldset>
        </article>

        <article className="panel trust-card">
          <div className="trust-card-heading">
            <span className="trust-icon" aria-hidden="true">知</span>
            <div><p className="overline">必要なときだけ</p><h2>家族への通知条件</h2></div>
          </div>
          <div className="notification-options">
            <label aria-label="少し気になる変化があったときに通知" className="toggle-row">
              <span><strong>少し気になる変化があった</strong><small>睡眠、食欲、会話の長さなど</small></span>
              <input
                type="checkbox"
                checked={notifications.attention}
                onChange={(event) => {
                  setNotifications({ ...notifications, attention: event.target.checked });
                  announce("気になる変化の通知設定を更新しました");
                }}
              />
            </label>
            <label aria-label="2回続けて電話に出なかったときに通知" className="toggle-row">
              <span><strong>2回続けて電話に出なかった</strong><small>応答がない場合だけ家族へ知らせます</small></span>
              <input
                type="checkbox"
                checked={notifications.unanswered}
                onChange={(event) => {
                  setNotifications({ ...notifications, unanswered: event.target.checked });
                  announce("応答がない場合の通知設定を更新しました");
                }}
              />
            </label>
            <label aria-label="毎日の会話が終わったときに通知" className="toggle-row">
              <span><strong>毎日の会話が終わった</strong><small>変化がない日も通知します</small></span>
              <input
                type="checkbox"
                checked={notifications.completed}
                onChange={(event) => {
                  setNotifications({ ...notifications, completed: event.target.checked });
                  announce("毎日の会話完了通知を更新しました");
                }}
              />
            </label>
          </div>
        </article>
      </div>

      <section className="panel caller-trust" aria-labelledby="caller-trust-title">
        <div>
          <p className="overline">電話に出る前から安心</p>
          <h2 id="caller-trust-title">毎回同じ番号からお電話します</h2>
          <p>発信元「つなぐ便り」・番号 050-••••-2718（デモ）</p>
        </div>
        <div className="trust-registration">
          <span className="status-check" aria-hidden="true">✓</span>
          <span><strong>家族による事前登録済み</strong><small>山田 健太さんが和子さんの同意を確認しました</small></span>
        </div>
      </section>

      <p className="trust-safety-note">本デモは実際の電話発信、録音、カレンダー接続、家族への通知を行いません。医療診断や緊急通報を目的としたサービスではありません。</p>
      <span className="visually-hidden" role="status" aria-live="polite">{updateMessage}</span>
    </section>
  );
}
