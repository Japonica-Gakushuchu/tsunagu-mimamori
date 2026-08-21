"use client";

import { useEffect, useMemo, useState } from "react";
import {
  activeVoiceProviderId,
  fixedVoiceIdentity,
  initialVoicePreference,
  voicePreferenceApproval,
} from "../voice-personality-data";

type RuleKey = "pace" | "tone" | "words" | "empathy";
type VoiceRule = { enabled: boolean; value: string };
type VoiceRules = Record<RuleKey, VoiceRule>;
type SituationId = "daily" | "anxious" | "family";

const ruleMeta: Array<{
  id: RuleKey;
  label: string;
  description: string;
  options: string[];
}> = [
  { id: "pace", label: "話す速さ", description: "聞き取りやすい間を取りながら話します", options: ["ゆっくり", "標準", "少しテンポよく"] },
  { id: "tone", label: "声の質感", description: "固定AIボイスの表情だけを調整します", options: ["やわらかく落ち着いて", "明るく穏やかに", "端的ではっきり"] },
  { id: "words", label: "使う言葉", description: "語彙と一文の長さを家族に合わせます", options: ["短い文・普段の言葉", "丁寧で標準的な言葉", "要点を先に伝える"] },
  { id: "empathy", label: "不安なとき", description: "確認より先に、気持ちを受け止めます", options: ["共感を最初に一言", "共感してからゆっくり確認", "落ち着いて要点を確認"] },
];

const situationMeta: Array<{ id: SituationId; label: string; hint: string }> = [
  { id: "daily", label: "いつもの雑談", hint: "明るすぎず、会話の間を大切にする" },
  { id: "anxious", label: "不安を話したとき", hint: "気持ちを受け止めてから、必要なことだけ確認する" },
  { id: "family", label: "家族の近況を伝えるとき", hint: "伝言のように読まず、会話の流れに自然に入れる" },
];

const previews: Record<SituationId, { before: string; after: string }> = {
  daily: {
    before: "本日の状況について教えてください。",
    after: "和子さん、今日はどんな一日でしたか？ 急がなくて大丈夫ですよ。",
  },
  anxious: {
    before: "転倒リスクについて家族へ通知しますか？",
    after: "それは少し怖かったですね。階段のことだけ、ご家族に伝えてもよいですか？",
  },
  family: {
    before: "俊さんは最近ロボットを製作しています。",
    after: "そういえば俊さん、最近はロボット作りを頑張っているそうですよ。",
  },
};

function SwitchButton({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: () => void;
}) {
  return (
    <button
      className="voice-switch"
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={`${label}を${checked ? "オフ" : "オン"}にする`}
      onClick={onChange}
    >
      <span aria-hidden="true" />
      {checked ? "ON" : "OFF"}
    </button>
  );
}

export function VoicePersonalityScreen() {
  const initialRules: VoiceRules = {
    pace: { enabled: initialVoicePreference.slow, value: "ゆっくり" },
    tone: { enabled: initialVoicePreference.soft, value: "やわらかく落ち着いて" },
    words: { enabled: initialVoicePreference.plainLanguage, value: "短い文・普段の言葉" },
    empathy: { enabled: initialVoicePreference.empathyFirst, value: "共感してからゆっくり確認" },
  };
  const [rules, setRules] = useState<VoiceRules>(initialRules);
  const [approvedRules, setApprovedRules] = useState<VoiceRules>(initialRules);
  const [hasPendingChanges, setHasPendingChanges] = useState(false);
  const [situations, setSituations] = useState<Record<SituationId, { enabled: boolean; instruction: string }>>({
    daily: { enabled: true, instruction: situationMeta[0].hint },
    anxious: { enabled: true, instruction: situationMeta[1].hint },
    family: { enabled: true, instruction: situationMeta[2].hint },
  });
  const [familyStyle, setFamilyStyle] = useState({
    enabled: true,
    address: "和子さん",
    rhythm: "答えを急かさず、相づちを入れてから次の質問へ",
    avoid: "子ども扱いする言葉、病気の断定、家族の予定の詳しい読み上げ",
  });
  const [previewId, setPreviewId] = useState<SituationId>("anxious");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const preview = useMemo(() => {
    const base = previews[previewId];
    if (!situations[previewId].enabled) return { ...base, after: base.before };
    return base;
  }, [previewId, situations]);

  useEffect(() => () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  function updateRule(id: RuleKey, patch: Partial<VoiceRule>) {
    setRules((current) => ({ ...current, [id]: { ...current[id], ...patch } }));
    setHasPendingChanges(true);
    setAnnouncement(`${ruleMeta.find((item) => item.id === id)?.label ?? "話し方"}を変更候補にしました。承認するまで通話には適用されません`);
  }

  function approveVoicePreferences() {
    setApprovedRules(rules);
    setHasPendingChanges(false);
    setAnnouncement("和子さんの承認でVoice Preference Memoryを保存しました");
  }

  function updateSituation(id: SituationId, patch: Partial<{ enabled: boolean; instruction: string }>) {
    setSituations((current) => ({ ...current, [id]: { ...current[id], ...patch } }));
    setAnnouncement(`${situationMeta.find((item) => item.id === id)?.label ?? "状況別の話し方"}を更新しました`);
  }

  function playPreview() {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
      setAnnouncement("このブラウザでは音声読み上げを利用できません。画面の文章でプレビューできます");
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(preview.after);
    utterance.lang = "ja-JP";
    utterance.rate = approvedRules.pace.enabled && approvedRules.pace.value === "ゆっくり" ? 0.82 : approvedRules.pace.value === "少しテンポよく" ? 1.08 : 0.95;
    const japaneseVoice = window.speechSynthesis.getVoices().find((voice) => voice.lang.toLowerCase().startsWith("ja"));
    if (japaneseVoice) utterance.voice = japaneseVoice;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => {
      setIsSpeaking(false);
      setAnnouncement("音声プレビューが終わりました");
    };
    utterance.onerror = () => {
      setIsSpeaking(false);
      setAnnouncement("音声を再生できませんでした。文章プレビューをご確認ください");
    };
    window.speechSynthesis.speak(utterance);
  }

  function stopPreview() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setIsSpeaking(false);
    setAnnouncement("音声プレビューを停止しました");
  }

  return (
    <section className="voice-screen" aria-labelledby="voice-screen-title">
      <header className="voice-heading">
        <div>
          <p className="screen-eyebrow">VOICE PERSONALITY LAYER</p>
          <h1 id="voice-screen-title">誰の声か迷わず、家族らしい話し方に。</h1>
          <p>声の本人性は固定したまま、速さ・言葉・共感の順番を家族が調整できます。</p>
        </div>
        <div className="voice-profile" aria-label={`固定AIボイス、${fixedVoiceIdentity.displayName}`}>
          <span aria-hidden="true">声</span>
          <div><small>固定AIボイス</small><strong>{fixedVoiceIdentity.displayName}</strong><p>家族サポートAI</p></div>
          <b>固定</b>
        </div>
      </header>

      <section className="voice-identity-note" aria-labelledby="voice-identity-title">
        <span aria-hidden="true">✓</span>
        <div>
          <h2 id="voice-identity-title">家族本人の声には似せません</h2>
          <p>本人の明確な許可がない声のクローン、家族になりすます話し方、誤解を招く名乗りは禁止しています。毎回「俊さんが登録した家族サポートAI」と名乗ります。</p>
        </div>
      </section>

      <section className="voice-rules" aria-labelledby="voice-rules-title">
        <div className="section-title-row">
          <div><p className="section-kicker">基本の話し方</p><h2 id="voice-rules-title">AIボイスの会話スタイル</h2></div>
          <span>4つの調整</span>
        </div>
        <div className="voice-rule-grid">
          {ruleMeta.map((item) => {
            const rule = rules[item.id];
            return (
              <article className={`voice-rule-card${rule.enabled ? " is-enabled" : " is-disabled"}`} key={item.id}>
                <header>
                  <div><h3>{item.label}</h3><p>{item.description}</p></div>
                  <SwitchButton checked={rule.enabled} label={item.label} onChange={() => updateRule(item.id, { enabled: !rule.enabled })} />
                </header>
                <label htmlFor={`voice-rule-${item.id}`}>設定</label>
                <select
                  id={`voice-rule-${item.id}`}
                  value={rule.value}
                  disabled={!rule.enabled}
                  onChange={(event) => updateRule(item.id, { value: event.target.value })}
                >
                  {item.options.map((option) => <option key={option}>{option}</option>)}
                </select>
              </article>
            );
          })}
        </div>
        <div className={`voice-approval-panel${hasPendingChanges ? " is-pending" : " is-approved"}`} role="status">
          <div>
            <small>{hasPendingChanges ? "本人の確認待ち" : "Human Approval 済み"}</small>
            <strong>{hasPendingChanges ? "変更はまだ次の電話へ反映されません" : `${voicePreferenceApproval.approvedBy}が承認`}</strong>
            <p>対象：{voicePreferenceApproval.scope}<br />根拠：{voicePreferenceApproval.source}・{voicePreferenceApproval.approvedAt}（いつでも撤回可能）</p>
          </div>
          {hasPendingChanges ? <button className="button primary-button" type="button" onClick={approveVoicePreferences}>本人の承認で保存</button> : null}
        </div>
      </section>

      <section className="voice-situations" aria-labelledby="voice-situations-title">
        <div className="section-title-row">
          <div><p className="section-kicker">状況別の話し方</p><h2 id="voice-situations-title">場面に合わせて、言い方だけを変える</h2></div>
        </div>
        <div className="situation-list">
          {situationMeta.map((item) => {
            const setting = situations[item.id];
            return (
              <article className={`situation-row${setting.enabled ? " is-enabled" : " is-disabled"}`} key={item.id}>
                <div className="situation-title"><strong>{item.label}</strong><small>{item.hint}</small></div>
                <label htmlFor={`situation-${item.id}`}>家族からの指示</label>
                <textarea
                  id={`situation-${item.id}`}
                  rows={2}
                  value={setting.instruction}
                  disabled={!setting.enabled}
                  onChange={(event) => updateSituation(item.id, { instruction: event.target.value })}
                />
                <SwitchButton checked={setting.enabled} label={item.label} onChange={() => updateSituation(item.id, { enabled: !setting.enabled })} />
              </article>
            );
          })}
        </div>
      </section>

      <section className="family-voice-style" aria-labelledby="family-voice-style-title">
        <div className="family-style-heading">
          <div><p className="section-kicker">山田家の会話スタイル</p><h2 id="family-voice-style-title">家族ごとの言い方を、人が管理</h2></div>
          <SwitchButton checked={familyStyle.enabled} label="山田家の会話スタイル" onChange={() => setFamilyStyle((current) => ({ ...current, enabled: !current.enabled }))} />
        </div>
        <div className="family-style-fields">
          <label>呼びかけ<input value={familyStyle.address} disabled={!familyStyle.enabled} onChange={(event) => setFamilyStyle({ ...familyStyle, address: event.target.value })} /></label>
          <label>会話のリズム<textarea rows={2} value={familyStyle.rhythm} disabled={!familyStyle.enabled} onChange={(event) => setFamilyStyle({ ...familyStyle, rhythm: event.target.value })} /></label>
          <label>避ける言い方<textarea rows={2} value={familyStyle.avoid} disabled={!familyStyle.enabled} onChange={(event) => setFamilyStyle({ ...familyStyle, avoid: event.target.value })} /></label>
        </div>
        <p className="family-style-note">家族が編集した設定は、会話内容の判断や医療的な結論を変えません。話す順番と言葉選びだけに適用します。</p>
      </section>

      <section className="voice-preview" aria-labelledby="voice-preview-title">
        <div className="section-title-row">
          <div><p className="section-kicker">適用前後プレビュー</p><h2 id="voice-preview-title">同じ内容を、安心できる言い方へ</h2></div>
          <span>音声は任意</span>
        </div>
        <div className="voice-preview-tabs" role="group" aria-label="プレビューする場面">
          {situationMeta.map((item) => (
            <button type="button" key={item.id} className={previewId === item.id ? "is-selected" : ""} aria-pressed={previewId === item.id} onClick={() => setPreviewId(item.id)}>{item.label}</button>
          ))}
        </div>
        <div className="voice-before-after">
          <article><p>適用前</p><blockquote>「{preview.before}」</blockquote><small>内容だけを直接伝える一般的な表現</small></article>
          <span aria-hidden="true">→</span>
          <article><p>Voice Personality適用後</p><blockquote>「{preview.after}」</blockquote><small>{situations[previewId].enabled ? situations[previewId].instruction : "この場面の設定はオフです"}</small></article>
        </div>
        <div className="voice-player">
          <div><strong>ブラウザ標準の音声で試す</strong><small>端末で利用できる日本語音声による近似デモです。固定AIボイスの本番音声ではありません。</small></div>
          {isSpeaking ? (
            <button className="button secondary-button" type="button" onClick={stopPreview}><span aria-hidden="true">■</span> 停止する</button>
          ) : (
            <button className="button primary-button" type="button" onClick={playPreview}><span aria-hidden="true">▶</span> 音声で聞く</button>
          )}
        </div>
      </section>

      <section className="voice-provider" aria-labelledby="voice-provider-title">
        <span className="provider-mark" aria-hidden="true">API</span>
        <div>
          <p className="section-kicker">VOICE PROVIDER ABSTRACTION</p>
          <h2 id="voice-provider-title">会話ロジックと音声生成を分離</h2>
          <p>会話デモはText-only Mock（{activeVoiceProviderId}）です。利用者が再生ボタンを押した任意プレビューだけBrowser Speechを使い、本番では同じ話し方設定を保ったままElevenLabsなどへ差し替えられます。</p>
        </div>
        <dl>
          <div><dt>このモック</dt><dd>Text-only、任意プレビューのみ端末内再生</dd></div>
          <div><dt>外部送信</dt><dd>なし</dd></div>
          <div><dt>録音・実電話</dt><dd>なし</dd></div>
        </dl>
      </section>

      <p className="voice-safety-note">外部APIキーは使わず、音声の録音・保存・実電話への発信も行いません。音声読み上げに未対応のブラウザでは、文章プレビューをそのまま利用できます。</p>
      <span className="visually-hidden" role="status" aria-live="polite">{announcement}</span>
    </section>
  );
}
