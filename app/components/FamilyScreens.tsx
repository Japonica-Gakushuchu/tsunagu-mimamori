import { history, type Scenario, type Tone, type ViewId } from "../mock-data";

type FamilyScreenProps = {
  scenario: Scenario;
  onNavigate: (view: ViewId) => void;
};

function ToneMark({ tone }: { tone: Tone }) {
  return (
    <span className={`tone-mark tone-${tone}`} aria-hidden="true">
      {tone === "attention" ? "!" : "✓"}
    </span>
  );
}

function ScreenHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <header className="screen-heading">
      <p className="screen-eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      <p>{description}</p>
    </header>
  );
}

function CallFacts({ scenario }: { scenario: Scenario }) {
  return (
    <dl className="call-facts" aria-label="今日のAI電話の記録">
      <div>
        <dt>最終通話</dt>
        <dd>{scenario.callTime}</dd>
      </div>
      <div>
        <dt>会話時間</dt>
        <dd>{scenario.duration}</dd>
      </div>
      <div>
        <dt>気になる変化</dt>
        <dd>{scenario.tone === "attention" ? "あり" : "なし"}</dd>
      </div>
    </dl>
  );
}

function MetricGrid({ scenario, detailed = false }: { scenario: Scenario; detailed?: boolean }) {
  return (
    <div className={`metric-grid ${detailed ? "is-detailed" : ""}`}>
      {scenario.metrics.map((metric) => (
        <article className={`metric-card tone-${metric.tone ?? "neutral"}`} key={metric.label}>
          <span className="metric-icon" aria-hidden="true">{metric.icon}</span>
          <div>
            <h3>{metric.label}</h3>
            <p>{metric.value}</p>
          </div>
        </article>
      ))}
    </div>
  );
}

export function HomeScreen({ scenario, onNavigate }: FamilyScreenProps) {
  return (
    <div className="family-screen home-screen">
      <section className="value-intro" aria-labelledby="service-promise">
        <div>
          <p className="screen-eyebrow">離れていても、今日がわかる</p>
          <h1 id="service-promise">電話に出るだけ。AIが親子の日常をやさしくつなぎます。</h1>
          <p>和子さんとはいつもの電話で会話し、健太さんには必要な様子だけをお届けします。</p>
        </div>
        <button className="button primary-button" type="button" onClick={() => onNavigate("phone")}>
          AI電話を体験する
          <span aria-hidden="true">→</span>
        </button>
      </section>

      <ol className="connection-flow" aria-label="MIMORIAの仕組み">
        <li>
          <span className="flow-number" aria-hidden="true">1</span>
          <span><strong>AIから電話</strong><small>親は電話に出るだけ</small></span>
        </li>
        <li className="flow-connector" aria-hidden="true">→</li>
        <li>
          <span className="flow-number" aria-hidden="true">2</span>
          <span><strong>いつもの会話</strong><small>3〜5分の自然な雑談</small></span>
        </li>
        <li className="flow-connector" aria-hidden="true">→</li>
        <li>
          <span className="flow-number" aria-hidden="true">3</span>
          <span><strong>家族へ便り</strong><small>大切なことだけ共有</small></span>
        </li>
      </ol>

      <section className={`overall-card tone-${scenario.tone}`} aria-labelledby="today-overall">
        <div className="overall-main">
          <div className="overall-person">
            <span className="person-avatar large-avatar" aria-hidden="true">和</span>
            <span><small>山田 和子さん・78歳</small><strong>お母さまの今日</strong></span>
          </div>
          <div className="overall-status">
            <ToneMark tone={scenario.tone} />
            <div>
              <p>AIとの会話からわかったこと</p>
              <h2 id="today-overall">{scenario.headline}</h2>
            </div>
          </div>
          <CallFacts scenario={scenario} />
        </div>
        <div className="overall-actions">
          <button className="button secondary-button" type="button" onClick={() => onNavigate("today")}>
            今日の様子を詳しく見る
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </section>

      <div className="home-grid">
        <section className="content-card summary-card" aria-labelledby="ai-summary-heading">
          <div className="section-title-row">
            <div>
              <p className="section-kicker">AIからの短い便り</p>
              <h2 id="ai-summary-heading">今日のまとめ</h2>
            </div>
            <span className={`status-chip tone-${scenario.tone}`}>
              {scenario.tone === "attention" ? "少し気になる" : "いつも通り"}
            </span>
          </div>
          <p className="summary-copy">{scenario.summary}</p>
          {scenario.tone === "attention" && (
            <p className="gentle-suggestion">急ぎの通知ではありません。都合のよいときに声をかける目安としてご覧ください。</p>
          )}
        </section>

        {scenario.familyReply && (
          <aside className="content-card family-reply-card" aria-labelledby="family-reply-heading">
            <div className="reply-label"><span aria-hidden="true">返</span> 和子さんから健太さんへ</div>
            <h2 id="family-reply-heading">お母さまからの言葉</h2>
            <blockquote>「{scenario.familyReply.replace("、とのことでした。", "")}」</blockquote>
            <p>健太さんの近況をAIがお伝えした会話から届きました。</p>
          </aside>
        )}
      </div>

      <section className="today-glance" aria-labelledby="today-glance-heading">
        <div className="section-title-row">
          <div>
            <p className="section-kicker">会話から見えたこと</p>
            <h2 id="today-glance-heading">今日の様子</h2>
          </div>
          <button className="text-button" type="button" onClick={() => onNavigate("today")}>すべて見る <span aria-hidden="true">→</span></button>
        </div>
        <MetricGrid scenario={scenario} />
      </section>

      <section className="family-value-card" aria-labelledby="family-value-heading">
        <span className="family-value-icon" aria-hidden="true">☎</span>
        <div>
          <p className="section-kicker">和子さんにとっても、心地よく</p>
          <h2 id="family-value-heading">アプリ操作は不要。いつもの電話で、毎日のちょっとした会話を。</h2>
          <p>健太さんの近況も、次のAI電話で自然にお伝えできます。</p>
        </div>
        <button className="button quiet-button" type="button" onClick={() => onNavigate("message")}>親へ近況を伝える</button>
      </section>
    </div>
  );
}

// Keep the name used by the app shell while exposing the requested HomeScreen API.
export const FamilyHome = HomeScreen;

export function TodayScreen({ scenario, onNavigate }: FamilyScreenProps) {
  return (
    <div className="family-screen today-screen">
      <button className="back-button" type="button" onClick={() => onNavigate("home")}>
        <span aria-hidden="true">←</span> ホームへ戻る
      </button>
      <ScreenHeading
        eyebrow="今日の便り"
        title="和子さんの今日の様子"
        description="AIとの自然な会話から、家族に役立つ内容だけをまとめています。"
      />

      <section className={`detail-status-card tone-${scenario.tone}`} aria-labelledby="detail-status-heading">
        <div className="detail-status-copy">
          <ToneMark tone={scenario.tone} />
          <div>
            <p>全体の様子</p>
            <h2 id="detail-status-heading">{scenario.headline}</h2>
          </div>
        </div>
        <CallFacts scenario={scenario} />
      </section>

      <section className="detail-section" aria-labelledby="detail-summary-heading">
        <div className="section-title-row">
          <div>
            <p className="section-kicker">AIからの短い便り</p>
            <h2 id="detail-summary-heading">今日のまとめ</h2>
          </div>
          <span className={`status-chip tone-${scenario.tone}`}>
            {scenario.tone === "attention" ? "確認しておきたいことあり" : "大きな変化なし"}
          </span>
        </div>
        <p className="detail-summary-copy">{scenario.summary}</p>
      </section>

      <section className="detail-section" aria-labelledby="detail-metrics-heading">
        <div className="section-title-row">
          <div>
            <p className="section-kicker">会話の中で話したこと</p>
            <h2 id="detail-metrics-heading">項目ごとの様子</h2>
          </div>
        </div>
        <MetricGrid scenario={scenario} detailed />
      </section>

      <div className="detail-two-column">
        <section className={`content-card change-card tone-${scenario.tone}`} aria-labelledby="changes-heading">
          <div className="section-title-row compact-title-row">
            <div>
              <p className="section-kicker">昨日までとの違い</p>
              <h2 id="changes-heading">気になる変化</h2>
            </div>
            <ToneMark tone={scenario.tone} />
          </div>
          <ul className="change-list">
            {scenario.changes.map((change) => <li key={change}>{change}</li>)}
          </ul>
        </section>

        <aside className="content-card ai-note-card" aria-labelledby="ai-note-heading">
          <div className="ai-note-label"><span aria-hidden="true">AI</span> 会話メモ</div>
          <h2 id="ai-note-heading">AIからのメモ</h2>
          <p>{scenario.note}</p>
        </aside>
      </div>

      {scenario.familyReply && (
        <section className="detail-section reply-detail" aria-labelledby="reply-detail-heading">
          <p className="section-kicker">家族の近況を伝えたあとに</p>
          <h2 id="reply-detail-heading">和子さんから届いた言葉</h2>
          <blockquote>「{scenario.familyReply.replace("、とのことでした。", "")}」</blockquote>
          <button className="text-button" type="button" onClick={() => onNavigate("message")}>次の近況を登録する <span aria-hidden="true">→</span></button>
        </section>
      )}

      <div className="screen-end-actions">
        <button className="button secondary-button" type="button" onClick={() => onNavigate("phone")}>AI電話の会話を見る</button>
        <button className="button quiet-button" type="button" onClick={() => onNavigate("history")}>7日間の履歴を見る</button>
      </div>
    </div>
  );
}

export function HistoryScreen({ scenario, onNavigate }: FamilyScreenProps) {
  const displayedHistory = history.map((item, index) => {
    if (index !== 0) return item;
    return [
      item[0],
      item[1],
      scenario.tone,
      scenario.tone === "attention" ? "少し気になる" : "元気そう",
      scenario.metrics.find((metric) => metric.label === "今日したこと")?.value ?? item[4],
    ] as const;
  });
  const attentionDays = displayedHistory.filter((item) => item[2] === "attention").length;

  return (
    <div className="family-screen history-screen">
      <ScreenHeading
        eyebrow="これまでの便り"
        title="7日間の様子"
        description="毎日の小さな出来事と変化を、ひと続きで振り返れます。"
      />

      <section className="week-overview" aria-label="直近7日間の概要">
        <div>
          <span className="week-number">7</span>
          <span><strong>日分の会話</strong><small>毎日つながりました</small></span>
        </div>
        <div>
          <span className="week-number">{7 - attentionDays}</span>
          <span><strong>日 いつも通り</strong><small>穏やかな様子</small></span>
        </div>
        <div>
          <span className="week-number attention-number">{attentionDays}</span>
          <span><strong>日 少し気になる</strong><small>変化があった日</small></span>
        </div>
      </section>

      <div className="history-legend" aria-label="状態の見方">
        <span><i className="legend-dot tone-steady" aria-hidden="true" />いつも通り</span>
        <span><i className="legend-dot tone-attention" aria-hidden="true" />少し気になる</span>
      </div>

      <section className="history-list-section" aria-labelledby="history-list-heading">
        <div className="section-title-row">
          <div>
            <p className="section-kicker">8月15日〜8月21日</p>
            <h2 id="history-list-heading">毎日の記録</h2>
          </div>
        </div>
        <ol className="history-list">
          {displayedHistory.map(([date, weekday, tone, status, activity], index) => (
            <li className={`history-item tone-${tone}`} key={date}>
              <div className="history-date">
                <time dateTime={`2026-${date.replace("/", "-").padStart(5, "0")}`}>{date}</time>
                <span>{weekday}曜日{index === 0 ? "・今日" : ""}</span>
              </div>
              <span className="history-line" aria-hidden="true"><i /></span>
              <div className="history-body">
                <div>
                  <span className={`status-chip tone-${tone}`}>{status}</span>
                  <h3>{activity}</h3>
                </div>
                {index === 0 ? (
                  <button className="text-button" type="button" onClick={() => onNavigate("today")}>
                    詳細を見る <span aria-hidden="true">→</span>
                  </button>
                ) : (
                  <span className="history-recorded">AI電話を記録済み</span>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <aside className="history-note" aria-label="履歴について">
        <span aria-hidden="true">便</span>
        <p><strong>毎日の会話を、比べるためではなく気づくために。</strong>小さな変化があった日も、その前後の様子と一緒に確認できます。</p>
      </aside>
    </div>
  );
}
