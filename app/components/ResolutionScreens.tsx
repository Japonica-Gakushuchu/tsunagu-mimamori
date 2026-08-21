import type { FormEvent } from "react";
import { completionRate, conversationStateLabels, conversationStateOrder, type ConversationState } from "../agent-ops-data";
import {
  healthSummary,
  familyAiLayers,
  familyInsights,
  inboxTopics,
  resolutionSteps,
  stageIndex,
  todayUnderstanding,
  type ResolutionStage,
  type ScenarioId,
  type ViewId,
} from "../conversation-data";

export type ResolutionScreenProps = {
  stage: ResolutionStage;
  answer: string;
  setAnswer: (value: string) => void;
  onStageChange: (stage: ResolutionStage) => void;
  onNavigate: (view: ViewId) => void;
  scenarioId: ScenarioId;
};

const stageLabels: Record<ResolutionStage, string> = {
  new: "和子さんから届きました",
  waiting: "あなたの回答を待っています",
  answered: "回答を預かりました",
  scheduled: "次のAI電話で伝えます",
  completed: "会話が完結しました",
};

const stageShortLabels: Record<ResolutionStage, string> = {
  new: "新しい気がかり",
  waiting: "回答待ち",
  answered: "回答済み",
  scheduled: "伝達予定",
  completed: "完結",
};

function StageBadge({ stage }: { stage: ResolutionStage }) {
  return <span className={`resolution-badge stage-${stage}`}>{stageShortLabels[stage]}</span>;
}

function ResolutionFlow({ stage, compact = false }: { stage: ResolutionStage; compact?: boolean }) {
  const activeIndex = stageIndex[stage];

  return (
    <ol className={`resolution-flow ${compact ? "is-compact" : ""}`} aria-label="会話が完結するまでの流れ">
      {resolutionSteps.map((step, index) => {
        const state = index < activeIndex ? "is-done" : index === activeIndex ? "is-current" : "is-upcoming";
        return (
          <li className={`resolution-flow-step ${state}`} key={step.id} aria-current={index === activeIndex ? "step" : undefined}>
            <span className="resolution-step-mark" aria-hidden="true">{index < activeIndex || stage === "completed" ? "✓" : index + 1}</span>
            <span>
              <strong>{step.label}</strong>
              {!compact && <small>{step.actor}</small>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function HealthMiniCard({ scenarioId }: { scenarioId: ScenarioId }) {
  const summary = scenarioId === "D"
    ? healthSummary.D
    : scenarioId === "C"
      ? healthSummary.C
      : healthSummary.base;

  return (
    <aside className={`health-mini-card tone-${summary.tone}`} aria-labelledby="health-mini-title">
      <div className="health-mini-heading">
        <span className="health-mini-mark" aria-hidden="true">{summary.tone === "attention" ? "!" : "✓"}</span>
        <div>
          <p>今日の見守りメモ</p>
          <h2 id="health-mini-title">{summary.headline}</h2>
        </div>
      </div>
      <p>{summary.detail}</p>
      <small>日々の様子の共有であり、医療的な診断ではありません。</small>
    </aside>
  );
}

function FamilyAiLayers({ onNavigate }: { onNavigate: (view: ViewId) => void }) {
  return (
    <section className="family-ai-layers" aria-labelledby="family-ai-layers-title">
      <div className="section-title-row">
        <div>
          <p className="section-kicker">会話を重ねるほど、家族に合うAIへ</p>
          <h2 id="family-ai-layers-title">TsunaguのAIは、3つの層で家族を理解します</h2>
        </div>
        <button className="text-button" type="button" onClick={() => onNavigate("memory")}>家族AIの理解を見る <span aria-hidden="true">→</span></button>
      </div>
      <ol>
        {familyAiLayers.map((layer) => (
          <li key={layer.id}>
            <span className="ai-layer-number" aria-hidden="true">{layer.number}</span>
            <p>{layer.label}</p>
            <h3>{layer.title}</h3>
            <span>{layer.detail}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function TodayUnderstanding() {
  return (
    <section className="today-understanding" aria-labelledby="today-understanding-title">
      <header>
        <div><p className="section-kicker">Layer 1・今日の電話から</p><h2 id="today-understanding-title">会話から理解した、今日の暮らし</h2></div>
        <span className="conversation-complete-chip"><span aria-hidden="true">✓</span> 今日も会話できました</span>
      </header>
      <p className="understanding-summary">文字起こしを並べるのではなく、和子さんが話した範囲から生活の様子を整理しています。</p>
      <dl>
        {todayUnderstanding.map((item) => (
          <div key={item.label}>
            <dt><span aria-hidden="true">{item.icon}</span>{item.label}</dt>
            <dd>{item.value}</dd>
          </div>
        ))}
      </dl>
      <small>今日 10:03・4分12秒。日々の様子の共有であり、医療的な診断ではありません。</small>
    </section>
  );
}

function AiInsights({ scenarioId }: { scenarioId: ScenarioId }) {
  const insights = scenarioId === "C" ? familyInsights.C : scenarioId === "D" ? familyInsights.D : familyInsights.base;

  return (
    <section className="ai-insights" aria-labelledby="ai-insights-title">
      <header>
        <div><p className="section-kicker">Layer 2 + 3・過去との比較</p><h2 id="ai-insights-title">AIからの気づき</h2></div>
        <span>断定せず、会話の変化を表示</span>
      </header>
      <ul>
        {insights.map((insight) => (
          <li className={`insight-${insight.tone}`} key={insight.title}>
            <span className="insight-mark" aria-hidden="true">{insight.tone === "attention" ? "!" : insight.tone === "memory" ? "記" : "比"}</span>
            <div><h3>{insight.title}</h3><p>{insight.detail}</p><small>{insight.comparison}</small></div>
          </li>
        ))}
      </ul>
      <p className="insight-boundary">AIは病名や原因を判断しません。会話に現れた変化と、その比較範囲を家族へ示します。</p>
    </section>
  );
}

function LineComparison() {
  const rows = [
    ["つながり方", "自分から送る", "AIから定期的に電話"],
    ["会話の理解", "送った内容を読む", "生活の様子や関心まで整理"],
    ["家族らしさ", "過去ログは残る", "承認したFamily Memoryを次へ活用"],
    ["変化の共有", "自分で気づいて送る", "普段との差を必要な範囲だけ知らせる"],
  ];

  return (
    <section className="line-comparison" aria-labelledby="line-comparison-title">
      <div><p className="section-kicker">メッセージアプリとの違い</p><h2 id="line-comparison-title">送る道具ではなく、家族を理解してつながり続けるAI</h2><p>LINEの代わりではありません。アプリを開かない和子さんにもAIから電話し、話した内容を次の会話へ活かします。</p></div>
      <div className="comparison-table-wrap">
        <table className="comparison-table">
          <caption className="visually-hidden">一般的なメッセージアプリとTsunaguの違い</caption>
          <thead><tr><th scope="col">比較</th><th scope="col">メッセージアプリ</th><th scope="col">Tsunagu</th></tr></thead>
          <tbody>{rows.map(([label, messenger, tsunagu]) => (
            <tr key={label}><th scope="row">{label}</th><td>{messenger}</td><td>{tsunagu}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </section>
  );
}

export function ResolutionHome({
  stage,
  answer,
  setAnswer,
  onStageChange,
  onNavigate,
  scenarioId,
}: ResolutionScreenProps) {
  const hasAnswer = stageIndex[stage] >= stageIndex.answered && answer.trim();

  function continueResolution() {
    if (stage === "new") {
      onNavigate("phone");
      return;
    }
    if (stage === "waiting") {
      onNavigate("inbox");
      return;
    }
    if (stage === "answered") {
      onStageChange("scheduled");
      return;
    }
    if (stage === "scheduled") {
      onNavigate("phone");
      return;
    }
    onNavigate("thread");
  }

  return (
    <div className={`resolution-screen resolution-home scenario-${scenarioId}`}>
      <section className="resolution-hero" aria-labelledby="resolution-home-title">
        <div className="resolution-hero-copy">
          <p className="screen-eyebrow">AI FAMILY AGENT</p>
          <h1 id="resolution-home-title">話すたび、<br />家族らしい会話になる。</h1>
          <p>Tsunaguは、離れて暮らす家族の間にAIエージェントが入り、電話を通じて日々の近況や変化を自然につなぐサービスです。</p>
        </div>
        <div className="resolution-hero-note">
          <span aria-hidden="true">育</span>
          <p><strong>会話を重ねるほど、その家族を理解。</strong>本人が認めた好みや関係性を次の電話へ活かし、その家庭に合ったコミュニケーションを育てます。</p>
        </div>
      </section>

      <FamilyAiLayers onNavigate={onNavigate} />

      <div className="family-dashboard-grid">
        <TodayUnderstanding />
        <AiInsights scenarioId={scenarioId} />
      </div>

      <HealthMiniCard scenarioId={scenarioId} />

      <section className="conversation-overview" aria-label="家族の会話の状況">
        <div><span aria-hidden="true">↔</span><p><strong>{stage === "completed" ? "0件" : "1件"}</strong>AIが仲介中</p></div>
        <div><span aria-hidden="true">返</span><p><strong>{stage === "waiting" ? "1件" : "0件"}</strong>家族の回答待ち</p></div>
        <div><span aria-hidden="true">☎</span><p><strong>{stage === "scheduled" ? "1件" : "0件"}</strong>次回伝達待ち</p></div>
        <div><span aria-hidden="true">✓</span><p><strong>{stage === "completed" ? "1件" : "3件"}</strong>最近完結</p></div>
        <div className="completion-rate-mini"><span aria-hidden="true">輪</span><p><strong>{completionRate}%</strong>会話の完結率</p></div>
      </section>

      <section className="resolution-explainer advanced-resolution" aria-labelledby="how-resolution-works">
        <div className="section-title-row">
          <div>
            <p className="section-kicker">必要なときの高度な会話支援</p>
            <h2 id="how-resolution-works">気がかりを、家族の返事までつなぐ</h2>
          </div>
          <button className="text-button" type="button" onClick={() => onNavigate("thread")}>進み具合を見る <span aria-hidden="true">→</span></button>
        </div>
        <ResolutionFlow stage={stage} compact />
      </section>

      <div className="resolution-home-grid">
        <section className={`open-topic-card stage-${stage}`} aria-labelledby="open-topic-title">
          <header className="open-topic-header">
            <div>
              <p className="section-kicker">{stage === "completed" ? "完結した会話" : "会話の途中にあるトピック"}</p>
              <span>和子さん <i aria-hidden="true">→</i> 俊さん</span>
            </div>
            <StageBadge stage={stage} />
          </header>
          <div className="open-topic-body">
            <span className="topic-person" aria-hidden="true">和</span>
            <div>
              <h2 id="open-topic-title">先日のお小遣いについて</h2>
              <blockquote>「俊に渡したお小遣い、何に使ったのかね」</blockquote>
              <p><strong>AIがくみ取った気持ち</strong>有意義に使えていると分かれば、安心したい。</p>
            </div>
          </div>

          {hasAnswer && (
            <div className="topic-answer-preview">
              <span>俊さんの回答</span>
              <p>「{answer}」</p>
            </div>
          )}

          <footer className="open-topic-footer">
            <div>
              <small>現在の状態</small>
              <strong>{stageLabels[stage]}</strong>
            </div>
            <button className="button primary-button" type="button" onClick={continueResolution}>
              {stage === "new" && "和子さんの電話から始める"}
              {stage === "waiting" && "都合のよいときに答える"}
              {stage === "answered" && "次の電話で伝える準備へ"}
              {stage === "scheduled" && "伝える電話を体験する"}
              {stage === "completed" && "完結した流れを見る"}
              <span aria-hidden="true">→</span>
            </button>
          </footer>
        </section>

        <aside className="async-value-card" aria-labelledby="async-value-title">
          <span className="async-value-mark" aria-hidden="true">時</span>
          <p className="section-kicker">急がせない設計</p>
          <h2 id="async-value-title">今すぐ電話しなくても、気持ちは置き去りになりません。</h2>
          <ul>
            <li><span aria-hidden="true">✓</span>親はいつもの電話で話すだけ</li>
            <li><span aria-hidden="true">✓</span>家族は空いた時間に短く回答</li>
            <li><span aria-hidden="true">✓</span>AIが次の会話を覚えてつなぐ</li>
          </ul>
        </aside>
      </div>

      <LineComparison />

      <section className="agent-ops-entry" aria-labelledby="agent-ops-title">
        <div className="section-title-row">
          <div><p className="section-kicker">高度機能と安全な運用</p><h2 id="agent-ops-title">必要なときは支援し、任せきりにしない</h2></div>
        </div>
        <div className="agent-ops-entry-grid">
          <button type="button" onClick={() => onNavigate("decision")}><span aria-hidden="true">根</span><strong>判断の根拠</strong><small>元発言から行動まで確認</small></button>
          <button type="button" onClick={() => onNavigate("guidance")}><span aria-hidden="true">指</span><strong>Family Guidance</strong><small>家族ルールを編集</small></button>
          <button type="button" onClick={() => onNavigate("memory")}><span aria-hidden="true">記</span><strong>Family Memory</strong><small>記憶を確認して育てる</small></button>
          <button type="button" onClick={() => onNavigate("voice")}><span aria-hidden="true">声</span><strong>Voice Personality</strong><small>家族に合う話し方を確認</small></button>
          <button type="button" onClick={() => onNavigate("evaluation")}><span aria-hidden="true">評</span><strong>AI品質と完結率</strong><small>20ケースで継続評価</small></button>
          <button type="button" onClick={() => onNavigate("message")}><span aria-hidden="true">便</span><strong>次に話してほしいこと</strong><small>家族から話題を預ける</small></button>
          <button type="button" onClick={() => onNavigate("settings")}><span aria-hidden="true">鍵</span><strong>信頼・プライバシー</strong><small>共有と録音の範囲</small></button>
        </div>
      </section>

      <section className="demo-reset-card" aria-label="会話完結デモの操作">
        <div>
          <strong>このストーリーを最初から体験</strong>
          <span>和子さんの気がかりが届くところから始められます。</span>
        </div>
        <button className="button quiet-button" type="button" onClick={() => { setAnswer(""); onStageChange("new"); }}>
          最初に戻す
        </button>
      </section>
    </div>
  );
}

export function InboxScreen({
  stage,
  answer,
  setAnswer,
  onStageChange,
  onNavigate,
  scenarioId,
}: ResolutionScreenProps) {
  const topic = inboxTopics[0];
  const isWaiting = stage === "new" || stage === "waiting";
  const isAnswered = stage === "answered";
  const isScheduled = stage === "scheduled";
  const isCompleted = stage === "completed";

  function submitAnswer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!answer.trim()) return;
    onStageChange("answered");
  }

  function reopenAnswer() {
    onStageChange("waiting");
  }

  return (
    <div className={`resolution-screen inbox-screen scenario-${scenarioId}`}>
      <header className="screen-heading">
        <p className="screen-eyebrow">FAMILY INBOX</p>
        <h1>急がなくてよい質問に、都合のよいときに。</h1>
        <p>AIが親との会話から、家族に聞きたいことだけを短く整理しています。</p>
      </header>

      <div className="inbox-layout">
        <aside className="inbox-list" aria-labelledby="inbox-list-title">
          <div className="inbox-list-heading">
            <h2 id="inbox-list-title">届いていること</h2>
            <span>{isWaiting ? "2" : "1"}件</span>
          </div>
          {inboxTopics.map((item, index) => (
            <article className={`inbox-list-item ${index === 0 ? "is-selected" : ""}`} key={item.id}>
              <span className="topic-person small" aria-hidden="true">和</span>
              <div>
                <h3>{item.title}</h3>
                <p>{item.person}・{item.relationship}</p>
                <small>{index === 0 && !isWaiting ? stageShortLabels[stage] : item.urgency}</small>
              </div>
            </article>
          ))}
        </aside>

        <section className="inbox-detail" aria-labelledby="inbox-topic-title">
          <header className="inbox-detail-header">
            <div>
              <p>{topic.person}・{topic.relationship}から</p>
              <h2 id="inbox-topic-title">{topic.title}</h2>
            </div>
            <StageBadge stage={stage} />
          </header>

          <div className="intent-card">
            <span aria-hidden="true">気</span>
            <p><strong>AIがくみ取った気持ち</strong>{topic.intent}</p>
          </div>

          <blockquote className="inbox-question">{topic.question}</blockquote>

          <dl className="inbox-context">
            <div><dt>回答の期限</dt><dd>{topic.urgency}</dd></div>
            <div><dt>共有範囲</dt><dd>{topic.privacy}</dd></div>
          </dl>

          {(isWaiting || isAnswered) && (
            <form className="inbox-answer-form" onSubmit={submitAnswer}>
              <label htmlFor="resolution-answer">和子さんへ伝える回答</label>
              <textarea
                id="resolution-answer"
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
                placeholder="例：ロボットの部品と本、それから電車代に使っているよ"
                rows={4}
                disabled={isAnswered}
              />
              <p id="answer-help">内容はAIが意味を変えない範囲で、自然な会話として和子さんへ伝えます。</p>
              {isWaiting ? (
                <button className="button primary-button" type="submit" disabled={!answer.trim()} aria-describedby="answer-help">
                  この回答を預ける <span aria-hidden="true">→</span>
                </button>
              ) : (
                <div className="answer-confirmation" role="status">
                  <div><span aria-hidden="true">✓</span><p><strong>回答を預かりました</strong>まだ和子さんには伝わっていません。</p></div>
                  <div className="answer-actions">
                    <button className="button quiet-button" type="button" onClick={reopenAnswer}>回答を編集</button>
                    <button className="button primary-button" type="button" onClick={() => onStageChange("scheduled")}>
                      次のAI電話で伝える <span aria-hidden="true">→</span>
                    </button>
                  </div>
                </div>
              )}
            </form>
          )}

          {(isScheduled || isCompleted) && (
            <div className={`delivery-status stage-${stage}`} role="status">
              <span className="delivery-status-mark" aria-hidden="true">{isCompleted ? "✓" : "☎"}</span>
              <div>
                <p>{isCompleted ? "和子さんへ伝わりました" : "次回の電話でお伝えします"}</p>
                <h3>{isCompleted ? "気がかりが安心に変わりました" : "明日 10:00ごろ・AIから和子さんへ"}</h3>
                <blockquote>「{answer || "ロボットの部品、本、交通費に使っているよ"}」</blockquote>
              </div>
            </div>
          )}

          <footer className="inbox-detail-footer">
            <span>通知を急かさず、それぞれのペースで会話を進めます。</span>
            {(isScheduled || isCompleted) && (
              <button className="text-button" type="button" onClick={() => onNavigate("thread")}>
                会話の進み具合を見る <span aria-hidden="true">→</span>
              </button>
            )}
          </footer>
        </section>
      </div>
    </div>
  );
}

export function ThreadScreen({
  stage,
  answer,
  setAnswer,
  onStageChange,
  onNavigate,
  scenarioId,
}: ResolutionScreenProps) {
  const stateByStage: Record<ResolutionStage, ConversationState> = {
    new: "detected", waiting: "awaiting_family", answered: "answer_received", scheduled: "delivery_pending", completed: "resolved",
  };
  const currentState = stateByStage[stage];
  const currentIndex = conversationStateOrder.indexOf(currentState);
  const isComplete = stage === "completed";
  const stateDetails: Record<ConversationState, { actor: string; detail: string }> = {
    detected: { actor: "つなぐ AI", detail: "和子さんの発言から、解決できそうな気がかりを候補として検出" },
    approval_pending: { actor: "つなぐ AI", detail: "「俊さんに、都合のよいときに聞いてみましょうか？」と本人へ確認" },
    approved: { actor: "和子さん", detail: "「お願い。このことだけ伝えて」と共有先と範囲を承認" },
    awaiting_family: { actor: "俊さん", detail: "急ぎではない質問として家族Inboxで回答待ち" },
    answer_received: { actor: "俊さん", detail: answer.trim() || "ロボットの部品、本、交通費に使っているよ" },
    delivery_pending: { actor: "つなぐ AI", detail: "回答を保持し、次回の電話で自然に伝える準備が完了" },
    delivered: { actor: "つなぐ AI", detail: "和子さんへ、俊さんのお金の使い道を返却" },
    resolved: { actor: "和子さん", detail: "「それならよかった」— 気がかりが安心に変わり、会話が完結" },
  };

  function threadAction() {
    if (stage === "new" || stage === "waiting") {
      onStageChange("waiting");
      onNavigate("inbox");
    } else if (stage === "answered") {
      onStageChange("scheduled");
    } else if (stage === "scheduled") {
      onNavigate("phone");
    } else {
      onNavigate("home");
    }
  }

  return (
    <div className={`resolution-screen thread-screen scenario-${scenarioId}`}>
      <header className="screen-heading thread-heading">
        <div>
          <p className="screen-eyebrow">CONVERSATION THREAD</p>
          <h1>会話の進み具合</h1>
          <p>同じ時間に話せなくても、誰のところで会話が止まっているか分かります。</p>
        </div>
        <StageBadge stage={stage} />
      </header>

      <section className={`thread-summary stage-${stage}`} aria-labelledby="thread-title">
        <div className="thread-people" aria-label="会話に参加する人">
          <span><i aria-hidden="true">和</i>和子さん</span>
          <b aria-hidden="true">↔</b>
          <span><i aria-hidden="true">AI</i>つなぐ AI</span>
          <b aria-hidden="true">↔</b>
          <span><i aria-hidden="true">俊</i>俊さん</span>
        </div>
        <div className="thread-summary-copy">
          <div>
            <p>{isComplete ? "この会話は完結しました" : "会話は進行中です"}</p>
            <h2 id="thread-title">先日のお小遣いについて</h2>
          </div>
          <span>{currentIndex + 1} / {conversationStateOrder.length}</span>
        </div>
      </section>

      <section className="thread-timeline-section" aria-labelledby="thread-timeline-title">
        <div className="section-title-row">
          <div>
            <p className="section-kicker">気がかりから安心まで</p>
            <h2 id="thread-timeline-title">Conversation Resolution</h2>
          </div>
          <p className="thread-current-label">現在：<strong>{stageLabels[stage]}</strong></p>
        </div>

        <ol className="thread-timeline">
          {conversationStateOrder.map((state, index) => {
            const itemState = index < currentIndex ? "is-done" : index === currentIndex ? "is-current" : "is-upcoming";
            const step = stateDetails[state];
            return (
              <li className={`thread-event ${itemState}`} key={state} aria-current={index === currentIndex ? "step" : undefined}>
                <div className="thread-event-rail" aria-hidden="true">
                  <span>{index < currentIndex || isComplete ? "✓" : index + 1}</span>
                  {index < conversationStateOrder.length - 1 && <i />}
                </div>
                <article>
                  <header>
                    <span>{step.actor}</span>
                    <small>{index < currentIndex ? "完了" : index === currentIndex ? "現在" : "このあと"}</small>
                  </header>
                  <h3>{conversationStateLabels[state]}</h3>
                  <p>{step.detail}</p>
                </article>
              </li>
            );
          })}
        </ol>
      </section>

      <section className={`thread-next-action stage-${stage}`} aria-labelledby="thread-next-title">
        <div>
          <p className="section-kicker">{isComplete ? "会話の結果" : "次の一歩"}</p>
          <h2 id="thread-next-title">
            {stage === "new" && "家族Inboxで質問を確認します"}
            {stage === "waiting" && "俊さんの都合のよいときに回答します"}
            {stage === "answered" && "回答を次回の電話にセットします"}
            {stage === "scheduled" && "AIが和子さんへ、自然な会話で伝えます"}
            {stage === "completed" && "和子さんの気がかりが、安心に変わりました"}
          </h2>
          <p>{isComplete ? "答えだけでなく、和子さんの反応まで家族へ届きました。" : "急いで電話する必要はありません。会話の続きをAIが覚えています。"}</p>
        </div>
        <button className="button primary-button" type="button" onClick={threadAction}>
          {stage === "new" || stage === "waiting" ? "Inboxで回答する" : stage === "answered" ? "伝える準備へ" : stage === "scheduled" ? "AI電話を体験する" : "ホームへ戻る"}
          <span aria-hidden="true">→</span>
        </button>
      </section>

      <button className="thread-reset-button" type="button" onClick={() => { setAnswer(""); onStageChange("new"); }}>
        この会話を最初から見る
      </button>
    </div>
  );
}
