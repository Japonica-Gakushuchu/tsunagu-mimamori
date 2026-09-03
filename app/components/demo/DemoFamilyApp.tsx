"use client";

import { useState } from "react";
import Image from "next/image";
import { FamilyHeader } from "../family/FamilyChrome";

type View = "home" | "records" | "profile" | "settings";

const nav: Array<{ id: View; label: string }> = [
  { id: "home", label: "ホーム" },
  { id: "records", label: "記録" },
  { id: "profile", label: "プロフィール" },
  { id: "settings", label: "設定" },
];

export default function DemoFamilyApp() {
  const [view, setView] = useState<View>("home");
  return (
    <div className="family-home-app demo-family-app">
      <FamilyHeader />
      <div className="demo-family-notice"><strong>体験デモ</strong><span>架空の人物・山田 和子さん（祖母・78歳）／すべて仮データ</span><a href="/login">本番のログインへ</a></div>
      <main className="family-home-main demo-family-main">
        {view === "home" ? <Home /> : null}
        {view === "records" ? <Records /> : null}
        {view === "profile" ? <Profile /> : null}
        {view === "settings" ? <Settings /> : null}
      </main>
      <nav className="family-bottom-nav" aria-label="デモメニュー">
        <div className="family-bottom-nav-inner">
          {nav.map((item) => <button key={item.id} type="button" className={view === item.id ? "is-active" : ""} onClick={() => setView(item.id)}>{item.label}</button>)}
        </div>
      </nav>
    </div>
  );
}

function Home() { return <>
  <section className="person-status-card"><div className="person-summary"><Image className="demo-profile-photo" src="/mother-profile.jpg" alt="和子さんのプロフィール写真" width={76} height={76} priority unoptimized /><div><p className="relationship-label">見守り中</p><h1>和子さん</h1><p>山田 和子・祖母・78歳</p></div></div>
    <div className="overall-status-panel status-normal"><span className="status-face status-normal"><i className="status-eye status-eye-left"/><i className="status-eye status-eye-right"/><i className="status-mouth"/></span><div className="status-copy"><span>今日の様子</span><h2>普段通りです</h2><p>会話から、いつも通りの様子が見られました。</p></div></div>
  </section>
  <section className="home-section"><div className="section-heading"><h2>今日のハイライト</h2><span className="call-duration">会話 5分12秒</span></div><div className="demo-highlights"><p><b>食事</b> 朝ごはんをしっかり食べたと話していました</p><p><b>活動</b> 午前中に庭の手入れをしたそうです</p><p><b>気分</b> 明るく落ち着いた様子が感じられました</p></div></section>
  <section className="ai-insight-card"><div className="ai-insight-heading"><span className="sparkle-icon">✦</span><h2>AIからの気づき</h2></div><p>今日は普段通りの様子です。庭の手入れについて明るく話していました。</p></section>
  <section className="home-section"><h2>会話の要約</h2><p>昨夜はよく眠れ、朝食もしっかり食べたそうです。家族に共有できる内容だけを表示しています。</p></section>
</>; }

function Records() { return <><header className="family-page-heading"><h1>記録</h1></header><section className="home-section"><h2>和子さんの最近の記録</h2><p>2026年8月27日 <span className="status-label-normal">普段通り</span></p><p>庭の手入れや週末の買い物について、明るく話していました。</p><hr/><p>2026年8月25日 少し気になる変化</p><p>寝つきにくかったものの、受け答えは落ち着いていました。</p></section></>; }
function Profile() { return <><header className="family-page-heading"><h1>プロフィール</h1></header><section className="home-section demo-profile"><Image className="demo-profile-photo demo-profile-photo-large" src="/mother-profile.jpg" alt="和子さんのプロフィール写真" width={120} height={120} unoptimized /><h2>山田 和子さん</h2><p>祖母・78歳 千葉県</p><h3>好きなこと</h3><p>家庭菜園、演歌、散歩</p><h3>普段の様子</h3><p>火曜日はスーパーへ買い物。午前中に散歩へ出かけます。</p><small>デモではプロフィールの変更・保存はできません。</small></section></>; }
function Settings() { return <><header className="family-page-heading"><h1>設定</h1></header><section className="home-section"><h2>AI電話の設定</h2><p>電話頻度 週3回</p><p>話す時間帯 午前9時〜11時</p><p>話し方 家族公認サポーター</p><small>デモでは設定の変更・保存はできません。</small></section></>; }
