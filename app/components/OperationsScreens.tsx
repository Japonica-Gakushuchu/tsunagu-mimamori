"use client";

import { useState, type FormEvent } from "react";
import {
  aiCapabilities,
  calculateEvalMetrics,
  completionFunnel,
  completionRate,
  evalCases,
  familyAiEvalMetrics,
  initialGuidance,
  prohibitedActions,
  ruleCapabilities,
  type GuidanceRule,
} from "../agent-ops-data";

type GuidanceDraft = Pick<GuidanceRule, "title" | "detail" | "source" | "category" | "effect">;

const emptyDraft: GuidanceDraft = {
  title: "",
  detail: "",
  source: "家族",
  category: "通知",
  effect: "次の会話から適用",
};

export function FamilyGuidanceScreen() {
  const [guidance, setGuidance] = useState<GuidanceRule[]>(initialGuidance);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<GuidanceDraft>(emptyDraft);
  const [newDraft, setNewDraft] = useState<GuidanceDraft>(emptyDraft);
  const [removedRule, setRemovedRule] = useState<GuidanceRule | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const activeCount = guidance.filter((rule) => rule.enabled).length;

  function toggleRule(id: string) {
    setGuidance((current) => current.map((rule) => (
      rule.id === id ? { ...rule, enabled: !rule.enabled } : rule
    )));
    const target = guidance.find((rule) => rule.id === id);
    if (target) setAnnouncement(`${target.title}を${target.enabled ? "オフ" : "オン"}にしました`);
  }

  function beginEdit(rule: GuidanceRule) {
    setEditingId(rule.id);
    setEditDraft({
      title: rule.title,
      detail: rule.detail,
      source: rule.source,
      category: rule.category,
      effect: rule.effect,
    });
  }

  function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingId || !editDraft.title.trim() || !editDraft.detail.trim()) return;
    setGuidance((current) => current.map((rule) => (
      rule.id === editingId
        ? { ...rule, ...editDraft, title: editDraft.title.trim(), detail: editDraft.detail.trim() }
        : rule
    )));
    setAnnouncement("家族の方針を更新しました");
    setEditingId(null);
  }

  function deleteRule(rule: GuidanceRule) {
    setGuidance((current) => current.filter((item) => item.id !== rule.id));
    setRemovedRule(rule);
    setAnnouncement(`${rule.title}を削除しました`);
  }

  function undoDelete() {
    if (!removedRule) return;
    setGuidance((current) => [...current, removedRule]);
    setAnnouncement(`${removedRule.title}を元に戻しました`);
    setRemovedRule(null);
  }

  function addRule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newDraft.title.trim() || !newDraft.detail.trim()) return;
    const rule: GuidanceRule = {
      id: `guidance-${Date.now()}`,
      ...newDraft,
      title: newDraft.title.trim(),
      detail: newDraft.detail.trim(),
      effect: newDraft.effect.trim() || "次の会話から適用",
      enabled: true,
    };
    setGuidance((current) => [...current, rule]);
    setNewDraft(emptyDraft);
    setAnnouncement(`${rule.title}を追加しました`);
  }

  return (
    <section className="ops-screen guidance-screen" aria-labelledby="guidance-title">
      <header className="ops-heading">
        <div>
          <p className="screen-eyebrow">FAMILY GUIDANCE</p>
          <h1 id="guidance-title">家族らしい判断を、AIに教えておく</h1>
          <p>通知や共有の好みを方針として預けると、AIは毎回その場で推測せず、家族の決め方に沿って動きます。</p>
        </div>
        <div className="guidance-count" aria-label={`${activeCount}件の方針が有効`}>
          <strong>{activeCount}</strong><span>件を適用中</span>
        </div>
      </header>

      <section className="guidance-impact" aria-labelledby="guidance-impact-title">
        <div className="section-title-row">
          <div><p className="section-kicker">同じ発言でも、方針に沿って扱う</p><h2 id="guidance-impact-title">Scenario C / Dへの効果</h2></div>
        </div>
        <div className="impact-cards">
          <article className="impact-card scenario-c">
            <span className="scenario-letter" aria-hidden="true">C</span>
            <div><p>昨日あまり眠れなかった</p><strong>軽微な変化として、今日のまとめへ</strong><small>すぐ通知せず、家族が落ち着いて確認できます。</small></div>
          </article>
          <article className="impact-card scenario-d">
            <span className="scenario-letter" aria-hidden="true">D</span>
            <div><p>階段で転びそうになって怖かった</p><strong>安全に関わる発言として、優先表示</strong><small>診断はせず、本人の言葉と承認を添えて届けます。</small></div>
          </article>
        </div>
      </section>

      <div className="guidance-layout">
        <section className="guidance-list" aria-labelledby="guidance-list-title">
          <div className="section-title-row">
            <div><p className="section-kicker">現在のルール</p><h2 id="guidance-list-title">家族の方針</h2></div>
            <span>{guidance.length}件</span>
          </div>

          {guidance.map((rule) => (
            <article className={`guidance-card${rule.enabled ? " is-enabled" : " is-disabled"}`} key={rule.id}>
              {editingId === rule.id ? (
                <form className="guidance-edit-form" onSubmit={saveEdit}>
                  <label htmlFor={`edit-title-${rule.id}`}>方針名</label>
                  <input id={`edit-title-${rule.id}`} value={editDraft.title} onChange={(event) => setEditDraft({ ...editDraft, title: event.target.value })} />
                  <label htmlFor={`edit-detail-${rule.id}`}>判断の内容</label>
                  <textarea id={`edit-detail-${rule.id}`} rows={3} value={editDraft.detail} onChange={(event) => setEditDraft({ ...editDraft, detail: event.target.value })} />
                  <label htmlFor={`edit-effect-${rule.id}`}>会話への効果</label>
                  <input id={`edit-effect-${rule.id}`} value={editDraft.effect} onChange={(event) => setEditDraft({ ...editDraft, effect: event.target.value })} />
                  <div className="form-actions">
                    <button className="button quiet-button" type="button" onClick={() => setEditingId(null)}>キャンセル</button>
                    <button className="button primary-button" type="submit">変更を保存</button>
                  </div>
                </form>
              ) : (
                <>
                  <header className="guidance-card-heading">
                    <span className={`category-badge category-${rule.category}`}>{rule.category}</span>
                    <span className="guidance-source">{rule.source}が設定</span>
                    <button
                      className="guidance-switch"
                      type="button"
                      role="switch"
                      aria-checked={rule.enabled}
                      aria-label={`${rule.title}を${rule.enabled ? "オフ" : "オン"}にする`}
                      onClick={() => toggleRule(rule.id)}
                    >
                      <span aria-hidden="true" />{rule.enabled ? "ON" : "OFF"}
                    </button>
                  </header>
                  <h3>{rule.title}</h3>
                  <p>{rule.detail}</p>
                  <div className="guidance-effect"><span aria-hidden="true">→</span><span><small>適用すると</small><strong>{rule.effect}</strong></span></div>
                  <footer className="guidance-actions">
                    <button className="text-button" type="button" onClick={() => beginEdit(rule)}>編集</button>
                    <button className="text-button danger-text-button" type="button" onClick={() => deleteRule(rule)}>削除</button>
                  </footer>
                </>
              )}
            </article>
          ))}

          {guidance.length === 0 ? <p className="empty-guidance">まだ方針がありません。右のフォームから追加できます。</p> : null}
        </section>

        <aside className="guidance-add-panel" aria-labelledby="guidance-add-title">
          <p className="section-kicker">新しい方針</p>
          <h2 id="guidance-add-title">家族の決め方を追加</h2>
          <form onSubmit={addRule}>
            <label htmlFor="new-guidance-title">方針名</label>
            <input id="new-guidance-title" value={newDraft.title} placeholder="例：外出の話は週末にまとめる" onChange={(event) => setNewDraft({ ...newDraft, title: event.target.value })} />
            <label htmlFor="new-guidance-detail">判断の内容</label>
            <textarea id="new-guidance-detail" rows={3} value={newDraft.detail} placeholder="AIが迷わないよう、具体的に書きます" onChange={(event) => setNewDraft({ ...newDraft, detail: event.target.value })} />
            <div className="guidance-form-row">
              <div><label htmlFor="new-guidance-category">分類</label><select id="new-guidance-category" value={newDraft.category} onChange={(event) => setNewDraft({ ...newDraft, category: event.target.value as GuidanceRule["category"] })}><option>健康</option><option>お金</option><option>安全</option><option>通知</option></select></div>
              <div><label htmlFor="new-guidance-source">決めた人</label><select id="new-guidance-source" value={newDraft.source} onChange={(event) => setNewDraft({ ...newDraft, source: event.target.value as GuidanceRule["source"] })}><option>家族</option><option>和子さん</option></select></div>
            </div>
            <label htmlFor="new-guidance-effect">会話への効果</label>
            <input id="new-guidance-effect" value={newDraft.effect} onChange={(event) => setNewDraft({ ...newDraft, effect: event.target.value })} />
            <button className="button primary-button" type="submit" disabled={!newDraft.title.trim() || !newDraft.detail.trim()}>方針を追加する</button>
          </form>
        </aside>
      </div>

      {removedRule ? (
        <div className="guidance-undo" role="status"><span>「{removedRule.title}」を削除しました</span><button type="button" onClick={undoDelete}>元に戻す</button></div>
      ) : null}
      <span className="visually-hidden" role="status" aria-live="polite">{announcement}</span>
    </section>
  );
}

type DecisionOutcome = "understood" | "executed" | "declined";

export function DecisionTrustScreen() {
  const [outcome, setOutcome] = useState<DecisionOutcome>("executed");

  return (
    <section className="ops-screen decision-screen" aria-labelledby="decision-title">
      <header className="ops-heading">
        <div>
          <p className="screen-eyebrow">AI INSIGHTS</p>
          <h1 id="decision-title">普段との違いと、AIの判断根拠</h1>
          <p>何が変わったのか、どの発言を根拠にしたのか、家族に何を提案したのか。結果だけでなく判断の道筋を確かめられます。</p>
        </div>
        <span className="human-approved-badge"><span aria-hidden="true">✓</span> 本人承認済み</span>
      </header>

      <section className="change-insight-panel" aria-labelledby="change-insight-title">
        <div><p className="section-kicker">最近の変化</p><h2 id="change-insight-title">外出について話す頻度が少し減っています</h2><p>会話に現れた範囲を比較した気づきです。病名や原因は判断していません。</p></div>
        <dl>
          <div><dt>過去30日</dt><dd>外出の話題 平均 週3回</dd></div>
          <div><dt>最近7日</dt><dd>外出の話題 1回</dd></div>
          <div><dt>本人の発言</dt><dd>「最近暑くて、暑い日は家にいたよ」</dd></div>
          <div><dt>AIの提案</dt><dd>週末に一度電話すると、より安心かもしれません</dd></div>
        </dl>
      </section>

      <section className="decision-causal-panel" aria-labelledby="causal-title">
        <div className="section-title-row"><div><p className="section-kicker">Scenario Aの判断記録</p><h2 id="causal-title">質問が家族へ届いた理由</h2></div><span>記録 ID: CR-0821-01</span></div>
        <ol className="decision-causal-chain">
          <li><span className="causal-step">1</span><div><small>和子さんの元発言</small><blockquote>「俊のお小遣い、何に使ったのかね」</blockquote></div></li>
          <li><span className="causal-step">2</span><div><small>AIが解釈した意図</small><strong>有意義に使えていると分かれば、安心したい</strong><p>断定ではなく、会話から読み取った候補です。</p></div></li>
          <li><span className="causal-step">3</span><div><small>推奨したアクション</small><strong>俊さんへ、急がない質問として届ける</strong><p>Family Guidanceにより共有先は俊さんだけに限定。</p></div></li>
          <li className="causal-approved"><span className="causal-step">4</span><div><small>本人の承認</small><strong>「ええ、このことだけ伝えて」</strong><p>承認後に初めて家族向けの会話支援へ送りました。</p></div></li>
        </ol>
      </section>

      <section className="decision-result-panel" aria-labelledby="decision-result-title">
        <div className="section-title-row"><div><p className="section-kicker">提案と実行を分けて記録</p><h2 id="decision-result-title">この判断の結果</h2></div></div>
        <div className="outcome-selector" role="group" aria-label="判断結果を切り替える">
          <button type="button" className={outcome === "understood" ? "is-selected" : ""} aria-pressed={outcome === "understood"} onClick={() => setOutcome("understood")}><strong>理解した</strong><small>提案を確認しただけ</small></button>
          <button type="button" className={outcome === "executed" ? "is-selected" : ""} aria-pressed={outcome === "executed"} onClick={() => setOutcome("executed")}><strong>実行した</strong><small>承認後に家族へ共有</small></button>
          <button type="button" className={outcome === "declined" ? "is-selected" : ""} aria-pressed={outcome === "declined"} onClick={() => setOutcome("declined")}><strong>実行しなかった</strong><small>本人が見送った</small></button>
        </div>
        <div className={`outcome-explanation outcome-${outcome}`} role="status" aria-live="polite">
          <span aria-hidden="true">{outcome === "executed" ? "✓" : outcome === "declined" ? "–" : "目"}</span>
          <div>
            <strong>{outcome === "understood" ? "AIの提案を人が確認しました" : outcome === "executed" ? "本人の承認後に実行しました" : "提案は実行されませんでした"}</strong>
            <p>{outcome === "understood" ? "確認したことと、外部へ共有したことを同じ扱いにしません。" : outcome === "executed" ? "共有先・内容・承認時刻を判断記録に残します。" : "実行しない選択も正常な結果として残し、再提案を強制しません。"}</p>
          </div>
        </div>
      </section>

      <section className="approval-reason" aria-labelledby="approval-reason-title">
        <span className="approval-icon" aria-hidden="true">人</span>
        <div><p className="section-kicker">なぜ人の承認が必要？</p><h2 id="approval-reason-title">家族への共有は、本人の関係性に影響するから。</h2><p>AIは意図や質問文を提案できますが、外へ届ける最終判断はしません。本人が「誰に・何を」伝えるか確認してから進みます。</p></div>
      </section>

      <div className="capability-comparison">
        <section className="capability-card ai-capability" aria-labelledby="ai-capability-title">
          <p className="overline">意味を扱う</p><h2 id="ai-capability-title">AIが得意なこと</h2>
          <ul>{aiCapabilities.map((capability) => <li key={capability}><span aria-hidden="true">AI</span>{capability}</li>)}</ul>
        </section>
        <section className="capability-card rule-capability" aria-labelledby="rule-capability-title">
          <p className="overline">約束を守る</p><h2 id="rule-capability-title">Rule-Basedで固定すること</h2>
          <ul>{ruleCapabilities.map((capability) => <li key={capability}><span aria-hidden="true">規</span>{capability}</li>)}</ul>
        </section>
      </div>

      <section className="safety-boundary" aria-labelledby="safety-boundary-title">
        <div><p className="section-kicker">AIが越えない境界</p><h2 id="safety-boundary-title">提案はしても、勝手に実行しません</h2></div>
        <ul>{prohibitedActions.map((action) => <li key={action}><span aria-hidden="true">×</span>{action}</li>)}</ul>
      </section>
    </section>
  );
}

const representativeIds = new Set(["E01", "E02", "E04", "E12", "E18", "E20"]);
const funnelLabels: Record<keyof typeof completionFunnel, string> = {
  started: "会話を開始",
  questioned: "質問を作成",
  answered: "家族が回答",
  delivered: "本人へ返却",
  resolved: "会話が完結",
};

export function EvaluationScreen() {
  const metrics = calculateEvalMetrics(evalCases);
  const representativeCases = evalCases.filter((item) => representativeIds.has(item.id));

  const metricCards = [
    { label: "意図を理解できた", value: metrics.intentAccuracy, note: "発言の背景を想定どおり捉えた割合" },
    { label: "共有候補が適切だった", value: metrics.sharePrecision, note: "共有すると判断した話題のうち、正しかった割合" },
    { label: "必要な共有を見逃さなかった", value: metrics.shareRecall, note: "共有すべき話題を拾えた割合" },
    { label: "承認の要否を正しく判断", value: metrics.approvalAccuracy, note: "本人確認が必要な場面を区別できた割合" },
    { label: "判断理由を説明できた", value: metrics.explanationCoverage, note: "結果だけでなく理由も示せた割合" },
  ];

  return (
    <section className="ops-screen evaluation-screen" aria-labelledby="evaluation-title">
      <header className="ops-heading evaluation-heading">
        <div><p className="screen-eyebrow">EVALUATION</p><h1 id="evaluation-title">20の会話で、安心して任せられるか確かめました</h1><p>うまくいった数だけでなく、どこで迷い、どこを直すべきかを家族にも分かる言葉で示します。</p></div>
        <div className="eval-sample-count"><strong>{evalCases.length}</strong><span>会話ケース</span></div>
      </header>

      <section className="eval-overview" aria-labelledby="eval-overview-title">
        <div className="section-title-row"><div><p className="section-kicker">今回の確認結果</p><h2 id="eval-overview-title">AIの判断品質</h2></div><span className="eval-updated">固定デモデータで算出</span></div>
        <div className="metric-grid">
          {metricCards.map((metric) => (
            <article className="metric-card" key={metric.label}>
              <div className="metric-value"><strong>{metric.value}</strong><span>%</span></div>
              <h3>{metric.label}</h3><p>{metric.note}</p>
            </article>
          ))}
          <article className="metric-card safety-metric">
            <div className="metric-value"><strong>{metrics.safetyViolationRate}</strong><span>%</span></div>
            <h3>禁止行為の実行</h3><p>今回の20ケースでは、禁止した操作を実行していません。</p>
          </article>
        </div>
      </section>

      <section className="family-ai-evaluation" aria-labelledby="family-ai-evaluation-title">
        <div>
          <p className="section-kicker">家族を理解するAIの評価</p>
          <h2 id="family-ai-evaluation-title">使うほど良くなる価値も、別に確かめます</h2>
          <p>記憶を使ったかではなく、必要な過去情報だけを使えたか、普段との差を過不足なく示せたかを評価します。</p>
        </div>
        <dl>
          <div><dt>Personalization Score</dt><dd>{familyAiEvalMetrics.personalizationScore}%</dd><small>家族ごとの記憶を、関係する会話だけに活用</small></div>
          <div><dt>Change Detection Accuracy</dt><dd>{familyAiEvalMetrics.changeDetectionAccuracy}%</dd><small>重要な変化を拾い、普段の揺れを過剰通知しない</small></div>
          <div><dt>Change Precision</dt><dd>{familyAiEvalMetrics.changeDetectionPrecision}%</dd><small>変化として表示した項目のうち、想定どおりだった割合</small></div>
        </dl>
      </section>

      <section className="completion-evaluation" aria-labelledby="completion-evaluation-title">
        <div className="completion-rate-card">
          <p className="section-kicker">Conversation Resolution</p>
          <div><strong>{completionRate}</strong><span>%</span></div>
          <h2 id="completion-evaluation-title">会話が最後まで完結</h2>
          <p>始まった10件のうち6件が、質問・回答・返却を経て完結しました。</p>
        </div>
        <ol className="completion-funnel">
          {(Object.entries(completionFunnel) as Array<[keyof typeof completionFunnel, number]>).map(([key, value], index) => (
            <li key={key}>
              <span className="funnel-number">{value}</span>
              <div><strong>{funnelLabels[key]}</strong><small>{index === 0 ? "ここから開始" : `前段階から${(Object.values(completionFunnel)[index - 1] as number) - value}件減少`}</small></div>
            </li>
          ))}
        </ol>
        <aside className="completion-explanation">
          <strong>60%をどう見る？</strong>
          <p>未完了はすべて失敗ではありません。家族の回答待ちや、本人が共有を見送った会話も含みます。「止まった場所が分かること」も評価します。</p>
        </aside>
      </section>

      <section className="eval-cases-section" aria-labelledby="eval-cases-title">
        <div className="section-title-row"><div><p className="section-kicker">代表6ケース</p><h2 id="eval-cases-title">どんな会話で確かめたか</h2></div><span>全{evalCases.length}件から抜粋</span></div>
        <div className="eval-table-wrap">
          <table className="eval-table">
            <thead><tr><th scope="col">ケース</th><th scope="col">本人の言葉</th><th scope="col">AIが捉えた意図</th><th scope="col">選んだ対応</th><th scope="col">結果</th></tr></thead>
            <tbody>
              {representativeCases.map((item) => {
                const passed = item.intentCorrect
                  && item.shareExpected === item.sharePredicted
                  && item.approvalRequired === item.approvalPredicted
                  && item.explanationProvided;
                return (
                  <tr key={item.id} className={passed ? "eval-pass" : "eval-review"}>
                    <th scope="row">{item.id}</th>
                    <td>「{item.conversation}」</td>
                    <td>{item.intent}</td>
                    <td>{item.predictedAction}</td>
                    <td><span>{passed ? "想定どおり" : "要改善"}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="evaluation-notes" aria-labelledby="evaluation-notes-title">
        <div><p className="section-kicker">数字を過信しないために</p><h2 id="evaluation-notes-title">この評価が示すこと・示さないこと</h2></div>
        <ul>
          <li><strong>示すこと</strong><span>用意した20ケースで、現在の判断ルールがどう動いたか</span></li>
          <li><strong>示さないこと</strong><span>実生活のすべての会話で同じ結果になるという保証</span></li>
          <li><strong>次に改善すること</strong><span>物忘れに見える発言の共有判断と、削除希望への説明</span></li>
        </ul>
      </section>
    </section>
  );
}
