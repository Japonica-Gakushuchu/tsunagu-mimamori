"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { navItems, scenarioCards, type ResolutionStage, type ScenarioId, type ViewId } from "./conversation-data";
import { InboxScreen, ResolutionHome, ThreadScreen } from "./components/ResolutionScreens";
import { PhoneSimulator } from "./components/PhoneSimulator";
import { MessageScreen, TrustSettings } from "./components/MessageTrust";
import { DecisionTrustScreen, EvaluationScreen, FamilyGuidanceScreen } from "./components/OperationsScreens";
import { FamilyMemoryScreen } from "./components/FamilyMemoryScreen";
import { VoicePersonalityScreen } from "./components/VoicePersonalityScreen";

export default function LegacyExperience() {
  const [view, setView] = useState<ViewId>("home");
  const [scenarioId, setScenarioId] = useState<ScenarioId>("A");
  const [stage, setStage] = useState<ResolutionStage>("new");
  const [answer, setAnswer] = useState("ロボットの部品、本、交通費に使っているよ");
  const [message, setMessage] = useState("今日は仕事で少し忙しいけど元気だよ");
  const [memoryApproved, setMemoryApproved] = useState(false);
  const [familyMessageCall, setFamilyMessageCall] = useState(false);

  useEffect(() => {
    const sync = () => {
      const hash = window.location.hash.slice(1) as ViewId;
      if (!hash) setView("home");
      else if (navItems.some((item) => item.id === hash)) setView(hash);
    };
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  function navigate(next: ViewId) {
    setView(next);
    window.history.pushState({ view: next }, "", `#${next}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function chooseScenario(id: ScenarioId) {
    setFamilyMessageCall(false);
    setScenarioId(id);
    if (id === "A") navigate("home");
    if (id !== "A") navigate("phone");
  }

  function restartResolution() {
    setStage("new");
    setAnswer("ロボットの部品、本、交通費に使っているよ");
    setScenarioId("A");
    navigate("phone");
  }

  return (
    <div className="app-shell resolution-app">
      <aside className="side-nav">
        <button className="brand" onClick={() => navigate("home")} aria-label="MIMORIA ホーム">
          <span className="brand-symbol" aria-hidden="true">つ</span>
          <span><strong>MIMORIA</strong><small>家族の会話を、次へ</small></span>
        </button>
        <nav aria-label="メインメニュー">
          {navItems.map((item) => (
            <button key={item.id} className={`nav-item ${view === item.id ? "is-active" : ""}`} onClick={() => navigate(item.id)} aria-current={view === item.id ? "page" : undefined}>
              <span aria-hidden="true">{item.icon}</span>{item.label}
              {item.id === "inbox" && stage === "waiting" ? <b className="nav-count" aria-label="未回答1件">1</b> : null}
            </button>
          ))}
        </nav>
        <div className="side-person">
          <span className="person-avatar" aria-hidden="true">和</span>
          <span><strong>山田 和子</strong><small>祖母・78歳・千葉県</small></span>
        </div>
        <p className="side-foot">家族が事前登録した同じ番号から。実際の電話発信・通知は行いません。</p>
      </aside>

      <div className="main-column">
        <div className="legacy-demo-banner" role="note" aria-label="体験デモ">
          <span className="demo-badge">体験デモ</span>
          <strong>架空の人物・山田 和子さん（祖母・78歳）のすべて仮データです</strong>
          <Link href="/login">本番のログイン画面に戻る</Link>
        </div>
        <header className="mobile-header">
          <button className="brand" onClick={() => navigate("home")} aria-label="MIMORIA ホーム"><span className="brand-symbol">M</span><strong>MIMORIA</strong></button>
          <span className="demo-badge">体験デモ</span>
        </header>

        <div className="scenario-bar resolution-scenario-bar">
          <div className="scenario-intro"><span>6つのデモ</span><strong>AIが理解・確認・実行・学習する流れを体験</strong></div>
          <div className="scenario-tabs four-tabs" role="group" aria-label="デモシナリオを選択">
            {(Object.keys(scenarioCards) as ScenarioId[]).map((id) => (
              <button key={id} className={`scenario-tab tone-${scenarioCards[id].tone} ${scenarioId === id ? "is-selected" : ""}`} onClick={() => chooseScenario(id)} aria-pressed={scenarioId === id}>
                <b>{id}</b><span><strong>{scenarioCards[id].name}</strong><small>{scenarioCards[id].short}</small></span>
              </button>
            ))}
          </div>
        </div>

        <span className="visually-hidden" role="status" aria-live="polite">{navItems.find((item) => item.id === view)?.label}を表示しました</span>
        <main id="main-content" className="content resolution-content" aria-label="家族の会話・AIの声・運用設定">
          {view === "home" && <ResolutionHome stage={stage} answer={answer} setAnswer={setAnswer} onStageChange={setStage} onNavigate={navigate} scenarioId={scenarioId} />}
          {view === "inbox" && <InboxScreen stage={stage} answer={answer} setAnswer={setAnswer} onStageChange={setStage} onNavigate={navigate} scenarioId={scenarioId} />}
          {view === "thread" && <ThreadScreen stage={stage} answer={answer} setAnswer={setAnswer} onStageChange={setStage} onNavigate={navigate} scenarioId={scenarioId} />}
          {view === "phone" && <PhoneSimulator key={`${scenarioId}-${stage}-${memoryApproved}-${familyMessageCall}`} scenarioId={scenarioId} resolutionStage={stage} resolutionAnswer={answer} familyMessage={message} familyMessageMode={familyMessageCall} familyMemoryApproved={memoryApproved} onComplete={(nextStage, destination) => { setFamilyMessageCall(false); setStage(nextStage); navigate(destination); }} />}
          {view === "message" && <MessageScreen message={message} setMessage={setMessage} onTryCall={() => { setFamilyMessageCall(true); navigate("phone"); }} />}
          {view === "guidance" && <FamilyGuidanceScreen />}
          {view === "memory" && <FamilyMemoryScreen memoryApproved={memoryApproved} onMemoryApprovalChange={setMemoryApproved} onTryPersonalizedCall={() => { setScenarioId("F"); navigate("phone"); }} />}
          {view === "voice" && <VoicePersonalityScreen />}
          {view === "decision" && <DecisionTrustScreen />}
          {view === "evaluation" && <EvaluationScreen />}
          {view === "settings" && <TrustSettings />}
        </main>

        <footer className="app-footer">
          <p>MIMORIAは、家族間の会話を非同期につなぐ体験モックです。医療診断・救急対応・実電話発信は行いません。</p>
          <button type="button" className="footer-reset" onClick={restartResolution}>Scenario Aを最初から試す</button>
        </footer>
      </div>

      <nav className="bottom-nav" aria-label="モバイルメニュー">
        {navItems.filter((item) => ["home", "inbox", "phone", "message", "voice"].includes(item.id)).map((item) => (
          <button key={item.id} className={view === item.id ? "is-active" : ""} onClick={() => navigate(item.id)} aria-current={view === item.id ? "page" : undefined}>
            <span aria-hidden="true">{item.icon}</span><small>{item.label.replace("家族", "").replace("会話の進み具合", "進み具合").replace("次に話してほしい", "話題登録").replace("Voice Personality", "AIの声")}</small>
          </button>
        ))}
      </nav>
    </div>
  );
}
