"use client";

import { useState, type FormEvent } from "react";
import { familySettingsMock } from "../../data/family-settings.mock";
import type { PrivacyShareLevel } from "../../types/family-care";
import { AccountSettings } from "../auth/AccountSettings";
import { FamilyScreenShell } from "./FamilyChrome";

const shareLabels: Record<PrivacyShareLevel, string> = {
  family_share: "家族共有OK",
  ai_only: "AIのみ",
  confirm_before_share: "本人確認後に共有",
};

const personalities = [
  { value: "family_supporter", label: "家族公認サポーター", icon: "家" },
  { value: "good_listener", label: "聞き上手", icon: "聴" },
  { value: "calm_male", label: "落ち着いた男性", icon: "穏" },
  { value: "friendly_female", label: "親しみやすい女性", icon: "親" },
] as const;

export function SettingsScreen() {
  const data = familySettingsMock;
  const [saved, setSaved] = useState(false);

  function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2600);
  }

  return (
    <FamilyScreenShell
      active="settings"
      eyebrow="SETTINGS"
      title="設定"
      description="電話のかけ方、AIの話し方、家族へ共有する範囲を本人に合わせて調整できます。"
    >
      <form className="settings-form" onSubmit={saveSettings}>
        <details className="family-panel settings-panel">
          <summary>
            <span className="settings-title-line"><h2 id="call-settings-title">電話の設定</h2><b aria-hidden="true">⌃</b></span>
            <span className="settings-preview">
              <span className="preview-row"><i aria-hidden="true">☎</i><strong>電話の頻度</strong><em>{data.call.frequency}</em><b>›</b></span>
              <span className="preview-row"><i aria-hidden="true">◷</i><strong>電話の時間帯</strong><em>{data.call.time_window}</em><b>›</b></span>
              <span className="preview-row"><i aria-hidden="true">◴</i><strong>1回の会話時間の目安</strong><em>3〜5分</em><b>›</b></span>
              <span className="preview-row"><i aria-hidden="true">↻</i><strong>出なかったときの動作</strong><em>{data.call.no_answer_action}</em><b>›</b></span>
            </span>
          </summary>
          <div className="settings-expanded">
            <div className="settings-row"><label htmlFor="frequency">電話の頻度</label><select id="frequency" name="frequency" defaultValue={data.call.frequency}><option>毎日</option><option>週5回</option><option>週3回</option><option>週1回</option></select></div>
            <div className="settings-row"><label htmlFor="time-window">電話の時間帯</label><select id="time-window" name="time-window" defaultValue={data.call.time_window}><option>9:00〜11:00</option><option>13:00〜15:00</option><option>17:00〜19:00</option></select></div>
            <div className="settings-row"><label htmlFor="duration">1回の会話目安</label><select id="duration" name="duration" defaultValue={String(data.call.duration_minutes)}><option value="3">3分</option><option value="5">5分</option><option value="10">10分</option></select></div>
            <div className="settings-row"><label htmlFor="no-answer">出なかったとき</label><select id="no-answer" name="no-answer" defaultValue={data.call.no_answer_action}><option>10分後に再発信</option><option>その日は再発信しない</option><option>家族へ近況として通知</option></select></div>
          </div>
        </details>

        <details className="family-panel settings-panel">
          <summary>
            <span className="settings-title-line"><h2 id="ai-settings-title">AIの設定</h2><b aria-hidden="true">⌃</b></span>
            <span className="settings-preview">
              <span className="preview-row"><i aria-hidden="true">♬</i><strong>話す速度</strong><em>ふつう</em><b>›</b></span>
              <span className="preview-row"><i aria-hidden="true">◉</i><strong>会話スタイル / 人格</strong><em>聞き上手</em><b>›</b></span>
              <span className="preview-row"><i aria-hidden="true">◖</i><strong>AIの声</strong><em>親しみやすい女性</em><b>›</b></span>
            </span>
          </summary>
          <div className="settings-expanded ai-settings-expanded">
            <fieldset className="segmented-fieldset"><legend>話す速度</legend><div>{(["slow", "normal", "fast"] as const).map((value) => <label key={value}><input type="radio" name="speed" value={value} defaultChecked={data.ai.speaking_speed === value} /><span>{{ slow: "ゆっくり", normal: "ふつう", fast: "はやめ" }[value]}</span></label>)}</div></fieldset>
            <fieldset className="personality-fieldset"><legend>会話スタイル / 人格</legend><div>{personalities.map((item) => <label key={item.value}><input aria-label={item.label} type="radio" name="personality" value={item.value} defaultChecked={data.ai.personality === item.value} /><span><b aria-hidden="true">{item.icon}</b><strong>{item.label}</strong></span></label>)}</div></fieldset>
            <fieldset className="segmented-fieldset voice-fieldset"><legend>AIの声</legend><div>{(["female", "male"] as const).map((value) => <label key={value}><input type="radio" name="voice" value={value} defaultChecked={data.ai.voice_gender === value} /><span>{value === "female" ? "女性の声" : "男性の声"}</span></label>)}</div></fieldset>
          </div>
        </details>

        <details className="family-panel settings-panel privacy-settings-panel">
          <summary>
            <span className="settings-title-line"><h2 id="privacy-settings-title">プライバシー設定</h2><b aria-hidden="true">⌃</b></span>
            <span className="settings-preview">
              {data.privacy.map((category) => <span className="preview-row" key={category.id}><i className="privacy-topic-icon" aria-hidden="true" /><strong>{category.label}</strong><em>{shareLabels[category.share_level]}</em><b>›</b></span>)}
            </span>
          </summary>
          <div className="settings-expanded">
            <p className="settings-intro">話題ごとに、家族への共有範囲を設定できます。</p>
            <div className="privacy-setting-list">
              {data.privacy.map((category) => (
                <fieldset className="privacy-category" key={category.id}>
                  <legend><strong>{category.label}</strong><small>{category.description}</small></legend>
                  <div>
                    {(Object.keys(shareLabels) as PrivacyShareLevel[]).map((level) => (
                      <label key={level}><input type="radio" name={`privacy-${category.id}`} value={level} defaultChecked={category.share_level === level} /><span>{shareLabels[level]}</span></label>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
          </div>
        </details>

        <div className="save-settings-bar visually-hidden">
          <p className={saved ? "is-visible" : ""} role="status" aria-live="polite">設定を保存しました</p>
          <button type="submit">変更を保存</button>
        </div>
      </form>
      <AccountSettings />
    </FamilyScreenShell>
  );
}
