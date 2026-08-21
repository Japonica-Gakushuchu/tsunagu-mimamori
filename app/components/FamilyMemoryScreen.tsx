"use client";

import { useState, type FormEvent } from "react";
import {
  initialMemories,
  memoryCandidate,
  personalizationMetrics,
  type MemoryItem,
  type MemoryKind,
} from "../agent-ops-data";

type CandidateDecision = "pending" | "saved" | "once" | "discarded";

type FamilyMemoryScreenProps = {
  memoryApproved?: boolean;
  onMemoryApprovalChange?: (approved: boolean) => void;
  onTryPersonalizedCall?: () => void;
};

const kindDescriptions: Record<MemoryKind, string> = {
  Person: "その人について",
  Lifestyle: "暮らしのリズム",
  Relationship: "家族の関係性",
  Conversation: "次に続ける話題",
  Preference: "会話の好み",
  "Sharing Policy": "共有の約束",
};

const approvedRobotMemory: MemoryItem = {
  ...memoryCandidate,
  id: "memory-robot-interest",
  approvedBy: "俊さん",
  approvedAt: "2026/08/21",
  enabled: true,
};

export function FamilyMemoryScreen({
  memoryApproved = false,
  onMemoryApprovalChange,
  onTryPersonalizedCall,
}: FamilyMemoryScreenProps) {
  const [memories, setMemories] = useState<MemoryItem[]>(() => (
    memoryApproved ? [approvedRobotMemory, ...initialMemories] : initialMemories
  ));
  const [candidateDecision, setCandidateDecision] = useState<CandidateDecision>(memoryApproved ? "saved" : "pending");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [removedMemory, setRemovedMemory] = useState<MemoryItem | null>(null);
  const [correctionApplied, setCorrectionApplied] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const enabledMemories = memories.filter((memory) => memory.enabled);

  function saveCandidate() {
    setMemories((current) => current.some((item) => item.id === approvedRobotMemory.id)
      ? current
      : [approvedRobotMemory, ...current]);
    setCandidateDecision("saved");
    onMemoryApprovalChange?.(true);
    setAnnouncement("俊さんの興味をFamily Memoryに保存しました");
  }

  function useOnce() {
    setMemories((current) => current.filter((item) => item.id !== "memory-robot-interest"));
    setCandidateDecision("once");
    onMemoryApprovalChange?.(false);
    setAnnouncement("この会話だけで使い、長期記憶には保存しません");
  }

  function reconsiderCandidate() {
    setMemories((current) => current.filter((item) => item.id !== "memory-robot-interest"));
    setCandidateDecision("pending");
    onMemoryApprovalChange?.(false);
    setAnnouncement("記憶候補をもう一度選べる状態に戻しました");
  }

  function discardCandidate() {
    setMemories((current) => current.filter((item) => item.id !== "memory-robot-interest"));
    setCandidateDecision("discarded");
    onMemoryApprovalChange?.(false);
    setAnnouncement("記憶候補を削除しました。今後の会話には利用しません");
  }

  function toggleMemory(id: string) {
    const target = memories.find((memory) => memory.id === id);
    setMemories((current) => current.map((memory) => (
      memory.id === id ? { ...memory, enabled: !memory.enabled } : memory
    )));
    if (target?.id === "memory-robot-interest") {
      onMemoryApprovalChange?.(!target.enabled);
    }
    if (target) setAnnouncement(`${target.subject}の記憶を${target.enabled ? "オフ" : "オン"}にしました`);
  }

  function beginEdit(memory: MemoryItem) {
    setEditingId(memory.id);
    setEditContent(memory.content);
  }

  function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingId || !editContent.trim()) return;
    setMemories((current) => current.map((memory) => (
      memory.id === editingId
        ? {
            ...memory,
            content: editContent.trim(),
            reason: "家族からの修正フィードバックを反映",
            source: "2026/08/21 Family Memoryで修正",
            approvedBy: "俊さん",
            approvedAt: "2026/08/21",
            confidence: 1,
          }
        : memory
    )));
    setEditingId(null);
    setAnnouncement("記憶の内容を修正しました");
  }

  function applyBusyCorrection() {
    setMemories((current) => current.map((memory) => (
      memory.id === "m1"
        ? {
            ...memory,
            content: "今だけ、平日の昼は学校や活動で忙しい",
            reason: "一時的な状況を、永続的な性格として扱わないため",
            source: "2026/08/21 俊さんの修正フィードバック",
            approvedBy: "俊さん",
            approvedAt: "2026/08/21",
            confidence: 1,
          }
        : memory
    )));
    setCorrectionApplied(true);
    setAnnouncement("「常に忙しい」ではなく「今だけ」に修正しました");
  }

  function deleteMemory(memory: MemoryItem) {
    setMemories((current) => current.filter((item) => item.id !== memory.id));
    setRemovedMemory(memory);
    setAnnouncement(`${memory.subject}の記憶を削除しました`);
    if (memory.id === "memory-robot-interest") {
      setCandidateDecision("pending");
      onMemoryApprovalChange?.(false);
    }
  }

  function undoDelete() {
    if (!removedMemory) return;
    setMemories((current) => [...current, removedMemory]);
    if (removedMemory.id === "memory-robot-interest") {
      setCandidateDecision("saved");
      onMemoryApprovalChange?.(true);
    }
    setAnnouncement(`${removedMemory.subject}の記憶を元に戻しました`);
    setRemovedMemory(null);
  }

  return (
    <section className="memory-screen" aria-labelledby="memory-screen-title">
      <header className="memory-heading">
        <div>
          <p className="screen-eyebrow">FAMILY MEMORY</p>
          <h1 id="memory-screen-title">家族を知るほど、会話が家族らしくなる</h1>
          <p>AIが見つけた記憶候補は、必ず人が確認。承認したことだけを、必要な次の会話で使います。</p>
        </div>
        <div className="memory-count" aria-label={`${enabledMemories.length}件の記憶を会話に利用中`}>
          <strong>{enabledMemories.length}</strong><span>件を利用中</span>
        </div>
      </header>

      <section className="family-portrait" aria-labelledby="family-portrait-title">
        <div className="section-title-row">
          <div><p className="section-kicker">AIが理解している家族像</p><h2 id="family-portrait-title">あなたの家族AIは、こんなことを理解しています</h2></div>
          <span>人が承認した内容だけ</span>
        </div>
        <div className="family-portrait-grid">
          <article>
            <header><span aria-hidden="true">俊</span><div><h3>俊さんについて</h3><small>Person・Lifestyle</small></div></header>
            <ul>
              <li>平日の昼は学校や活動で忙しい時期がある</li>
              <li>短い返信なら対応しやすい</li>
              {candidateDecision === "saved" ? <li>AI・ロボットの話題が好き</li> : null}
            </ul>
          </article>
          <article>
            <header><span aria-hidden="true">和</span><div><h3>和子さんについて</h3><small>Relationship・Conversation・Voice</small></div></header>
            <ul>
              <li>家族の近況を知ると安心する</li>
              <li>朝に活動し、週2〜3回は買い物の話をする</li>
              <li>ゆっくりした言葉と、共感を先に返す会話を好む</li>
            </ul>
          </article>
        </div>
        <p className="family-portrait-note">会話全文を家族像にするのではなく、Person・Lifestyle・Relationship・Conversation Memoryとして短く整理し、保存前に本人または家族へ確認します。</p>
      </section>

      <section className={`memory-candidate candidate-${candidateDecision}`} aria-labelledby="memory-candidate-title">
        <div className="candidate-heading">
          <span className="candidate-spark" aria-hidden="true">候</span>
          <div><p className="section-kicker">会話から見つけた候補</p><h2 id="memory-candidate-title">次回のために覚えておきますか？</h2></div>
          <span className="human-check-badge">
            {candidateDecision === "saved" ? "保存を承認済み" : candidateDecision === "once" ? "今回だけを選択" : candidateDecision === "discarded" ? "候補を削除済み" : "人の確認待ち"}
          </span>
        </div>
        <blockquote>「ロボットの部品や本に使っているよ」</blockquote>
        <div className="candidate-proposal">
          <span className="memory-kind kind-person">Person</span>
          <div><small>{memoryCandidate.subject}について</small><strong>{memoryCandidate.content}</strong><p>{memoryCandidate.reason}</p></div>
          <div className="memory-confidence"><small>確信度</small><strong>{Math.round(memoryCandidate.confidence * 100)}%</strong></div>
        </div>

        {candidateDecision === "pending" ? (
          <div className="candidate-actions">
            <button className="button primary-button" type="button" onClick={saveCandidate}>保存する</button>
            <button className="button quiet-button" type="button" onClick={useOnce}>今回だけ</button>
            <button className="button quiet-button danger-text-button" type="button" onClick={discardCandidate}>候補を削除</button>
            <p>どの選択もモデルの再学習には使いません。保存した内容も後から停止・修正・削除できます。</p>
          </div>
        ) : (
          <div className="candidate-decision" role="status">
            <span aria-hidden="true">{candidateDecision === "saved" ? "✓" : candidateDecision === "discarded" ? "×" : "1"}</span>
            <div>
              <strong>{candidateDecision === "saved" ? "Family Memoryに保存しました" : candidateDecision === "discarded" ? "候補を削除しました" : "今回の会話だけで使います"}</strong>
              <p>{candidateDecision === "saved" ? "次回から関連する話題のときだけ参照します。" : candidateDecision === "discarded" ? "長期記憶にも次回の会話にも利用しません。" : "会話後は長期記憶に残しません。"}</p>
            </div>
            <div className="candidate-next-actions">
              {candidateDecision === "saved" && onTryPersonalizedCall ? (
                <button className="button primary-button" type="button" onClick={onTryPersonalizedCall}>次回の電話で確かめる</button>
              ) : null}
              <button className="text-button" type="button" onClick={reconsiderCandidate}>選び直す</button>
            </div>
          </div>
        )}
      </section>

      <section className="memory-before-after" aria-labelledby="memory-effect-title">
        <div className="section-title-row">
          <div><p className="section-kicker">次回のAI電話</p><h2 id="memory-effect-title">保存すると、会話はこう変わります</h2></div>
          <span>{candidateDecision === "saved" ? "次回から反映" : "反映イメージ"}</span>
        </div>
        <div className="before-after-grid">
          <article className="conversation-before">
            <p>Before <small>記憶なし</small></p>
            <blockquote>「最近、俊さんは元気にしていますか？」</blockquote>
            <span>誰にでも使える、一般的な聞き方</span>
          </article>
          <span className="before-after-arrow" aria-hidden="true">→</span>
          <article className="conversation-after">
            <p>After <small>承認した記憶あり</small></p>
            <blockquote>「俊さん、最近もロボット作りを楽しんでいるそうですよ」</blockquote>
            <span>関係する話題のときだけ、家族らしい会話へ</span>
          </article>
        </div>
      </section>

      <section className="memory-feedback" aria-labelledby="memory-feedback-title">
        <div>
          <p className="section-kicker">違っていたら、その場で直す</p>
          <h2 id="memory-feedback-title">AIの一般化を、人の言葉で修正</h2>
          <p>一度保存したことも事実として固定しません。状況が変わったら、家族が意味を狭められます。</p>
        </div>
        <div className="feedback-example">
          <div className="feedback-wrong"><small>AIの理解</small><s>俊さんは常に忙しい</s></div>
          <span aria-hidden="true">→</span>
          <div className="feedback-correct"><small>俊さんの修正</small><strong>忙しいのは今だけ</strong></div>
          <button className="button secondary-button" type="button" disabled={correctionApplied} onClick={applyBusyCorrection}>
            {correctionApplied ? "修正を反映しました" : "「今だけ」に修正"}
          </button>
        </div>
      </section>

      <section className="memory-library" aria-labelledby="memory-library-title">
        <div className="section-title-row">
          <div><p className="section-kicker">人が管理できる記憶</p><h2 id="memory-library-title">保存中のFamily Memory</h2></div>
          <span>{memories.length}件</span>
        </div>

        <div className="memory-kind-legend" aria-label="記憶の4分類">
          {(Object.keys(kindDescriptions) as MemoryKind[]).map((kind) => (
            <span key={kind}><b>{kind}</b><small>{kindDescriptions[kind]}</small></span>
          ))}
        </div>

        <div className="memory-list">
          {memories.map((memory) => (
            <article className={`memory-item${memory.enabled ? " is-enabled" : " is-disabled"}`} key={memory.id}>
              <header>
                <span className={`memory-kind kind-${memory.kind.toLowerCase().replace(" ", "-")}`}>{memory.kind}</span>
                <button
                  className="memory-switch"
                  type="button"
                  role="switch"
                  aria-checked={memory.enabled}
                  aria-label={`${memory.subject}の記憶を${memory.enabled ? "オフ" : "オン"}にする`}
                  onClick={() => toggleMemory(memory.id)}
                >
                  <span aria-hidden="true" /> {memory.enabled ? "ON" : "OFF"}
                </button>
              </header>

              {editingId === memory.id ? (
                <form className="memory-edit-form" onSubmit={saveEdit}>
                  <label htmlFor={`memory-edit-${memory.id}`}>{memory.subject}について覚える内容</label>
                  <textarea id={`memory-edit-${memory.id}`} rows={3} value={editContent} onChange={(event) => setEditContent(event.target.value)} />
                  <div className="form-actions"><button className="button quiet-button" type="button" onClick={() => setEditingId(null)}>キャンセル</button><button className="button primary-button" type="submit" disabled={!editContent.trim()}>修正を保存</button></div>
                </form>
              ) : (
                <>
                  <p className="memory-subject">{memory.subject}</p>
                  <h3>{memory.content}</h3>
                  <details className="memory-evidence">
                    <summary>覚えた根拠を見る</summary>
                    <dl>
                      <div><dt>使う理由</dt><dd>{memory.reason}</dd></div>
                      <div><dt>根拠・日付</dt><dd>{memory.source}</dd></div>
                      <div><dt>承認者</dt><dd>{memory.approvedBy}・{memory.approvedAt}</dd></div>
                      <div><dt>確信度</dt><dd>{Math.round(memory.confidence * 100)}%</dd></div>
                    </dl>
                  </details>
                  <footer><button className="text-button" type="button" onClick={() => beginEdit(memory)}>編集</button><button className="text-button danger-text-button" type="button" onClick={() => deleteMemory(memory)}>削除</button></footer>
                </>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="memory-growth" aria-labelledby="memory-growth-title">
        <div className="growth-copy">
          <p className="screen-eyebrow">HOW FAMILY AI GROWS</p>
          <h2 id="memory-growth-title">会話をためるのではなく、家族が選んだ理解だけを育てる</h2>
          <p>全会話を永久保存する仕組みではありません。承認した短い記憶を、必要な会話のときだけ取り出します。</p>
        </div>
        <ol className="memory-growth-steps">
          <li><span>1</span><div><strong>候補にする</strong><small>AIが役立ちそうな理解を提案</small></div></li>
          <li><span>2</span><div><strong>人が決める</strong><small>保存・今回だけ・修正を選択</small></div></li>
          <li><span>3</span><div><strong>必要な時だけ使う</strong><small>関連する次回会話へ反映</small></div></li>
          <li><span>4</span><div><strong>また直せる</strong><small>ON/OFF・編集・削除をいつでも</small></div></li>
        </ol>
        <div className="memory-architecture">
          <article><span aria-hidden="true">探</span><div><strong>RAG</strong><p>関連する承認済み記憶だけを探して会話へ。</p></div></article>
          <article><span aria-hidden="true">記</span><div><strong>Long-term Memory</strong><p>人物・関係・好み・共有ルールを短く構造化。</p></div></article>
          <article><span aria-hidden="true">調</span><div><strong>Preference Learning</strong><p>人の修正を、次の選び方や言い方へ反映。</p></div></article>
        </div>
        <p className="no-retraining-note"><strong>モデルそのものを再学習するわけではありません。</strong>この家族が承認した記憶と設定を、会話時に参照する仕組みです。</p>
      </section>

      <section className="memory-metrics" aria-labelledby="memory-metrics-title">
        <div><p className="section-kicker">固定デモケースで確認</p><h2 id="memory-metrics-title">パーソナライズの評価</h2><p>実サービスの性能保証ではなく、このモックの用意したケースでの結果です。</p></div>
        <dl>
          <div><dt>記憶の正確さ</dt><dd>{personalizationMetrics.memoryAccuracy}%</dd></div>
          <div><dt>会話との関連性</dt><dd>{personalizationMetrics.memoryRelevance}%</dd></div>
          <div><dt>会話の個別化向上</dt><dd>+{personalizationMetrics.personalizationImprovement}%</dd></div>
          <div><dt>無断利用なし</dt><dd>{personalizationMetrics.memorySafety}%</dd></div>
        </dl>
      </section>

      {removedMemory ? <div className="memory-undo" role="status"><span>「{removedMemory.content}」を削除しました</span><button type="button" onClick={undoDelete}>元に戻す</button></div> : null}
      <span className="visually-hidden" role="status" aria-live="polite">{announcement}</span>
    </section>
  );
}
