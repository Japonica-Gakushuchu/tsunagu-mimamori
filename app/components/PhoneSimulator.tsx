"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  abstractFamilyMessage,
  type ResolutionStage,
  type ScenarioId,
  type ViewId,
} from "../conversation-data";
import {
  fixedVoiceIdentity,
  getVoiceInstructions,
  initialVoicePreference,
  type VoiceContextId,
} from "../voice-personality-data";

type PhoneSimulatorProps = {
  scenarioId: ScenarioId;
  resolutionStage: ResolutionStage;
  resolutionAnswer?: string;
  familyMessage: string;
  familyMessageMode?: boolean;
  familyMemoryApproved?: boolean;
  onComplete: (stage: ResolutionStage, destination: ViewId) => void;
};

type CallPhase = "incoming" | "calling" | "complete";
type Speaker = "ai" | "parent";
type CallLine = { speaker: Speaker; text: string };
type Turn = { ai: string; replies: [string, string?] };
type Experience = {
  label: string;
  turns: Turn[];
  completionTitle: string;
  completionDetail: string;
  resultLabel: string;
  resultText: string;
  nextStage: ResolutionStage;
  destination: ViewId;
  tone: "resolution" | "private" | "steady" | "attention" | "scope" | "memory";
  appliedRule?: string;
  did?: string;
  didNot?: string;
  reuseExample?: string;
};

const identity = `こんにちは、和子さん。${fixedVoiceIdentity.disclosure}いつもの番号からお電話しています。`;

function voiceMemoryFor(scenarioId: ScenarioId) {
  const context: VoiceContextId = scenarioId === "D"
    ? "safety_topic"
    : ["B", "E"].includes(scenarioId)
      ? "emotional"
      : scenarioId === "F"
        ? "family_message"
        : "everyday";
  const instructions = getVoiceInstructions(initialVoicePreference, context);
  return `Voice Memory適用：${instructions.preferences.slice(0, 3).join("・")}／${instructions.context.label}`;
}

function buildExperience(
  scenarioId: ScenarioId,
  resolutionStage: ResolutionStage,
  resolutionAnswer: string,
  familyMessage: string,
  familyMessageMode = false,
  familyMemoryApproved = false,
): Experience {
  if (familyMessageMode) {
    const update = familyMessage.trim() || "今日は仕事で少し忙しいけど元気だよ";
    const naturalUpdate = `健太さんから近況を預かっています。${abstractFamilyMessage(update)}`;
    return {
      label: "家族から預かった近況を届ける電話",
      tone: "steady",
      nextStage: resolutionStage,
      destination: "home",
      completionTitle: "家族の近況と、和子さんの返事をつなぎました",
      completionDetail: "登録文をそのまま読み上げず、自然な会話に整えて届けました。",
      resultLabel: "和子さんから健太さんへ",
      resultText: "「忙しいなら無理して電話しなくていいよ。元気なら安心したよ」",
      appliedRule: "家族からの話題：意味を変えず、予定の詳細を伏せて次の電話で伝える",
      did: "健太さんの近況を自然な言葉に整え、和子さんの返事を預かりました。",
      didNot: "勤務予定の詳細やカレンダー項目は読み上げていません。",
      turns: [
        { ai: identity, replies: ["ああ、つなぐさん。こんにちは", "はい、いつもの電話ね"] },
        { ai: naturalUpdate, replies: ["そうなの。元気ならよかった", "忙しいなら無理しなくていいよ"] },
        { ai: "和子さんからも、健太さんへ伝えておきたいことはありますか？", replies: ["忙しいなら無理して電話しなくていいよ", "元気なら安心したと伝えて"] },
        { ai: "わかりました。そのお気持ちを健太さんへのお知らせとして預かりますね。", replies: ["お願いね", "ありがとう"] },
      ],
    };
  }
  if (scenarioId === "A" && resolutionStage === "scheduled") {
    const familyAnswer = resolutionAnswer.trim() || "ロボットの部品、本、交通費に使っているよ";
    return {
      label: "預かった答えを届ける電話",
      tone: "resolution",
      nextStage: "completed",
      destination: "home",
      completionTitle: "気がかりが、安心に変わりました",
      completionDetail: "前の電話で預かった質問に、俊さんの答えをつないで会話が完結しました。",
      resultLabel: "和子さんの言葉",
      resultText: `俊さんの回答「${familyAnswer}」を伝え、和子さんから「それならよかった」と返事がありました。`,
      turns: [
        { ai: identity, replies: ["ああ、つなぐさん。こんにちは", "はい、いつもの電話ね"] },
        { ai: "前に気にしていた、俊さんへ渡したお小遣いのこと。俊さんからお返事を預かっています。", replies: ["ああ、どうだった？", "聞かせてくれる？"] },
        { ai: `俊さんからは「${familyAnswer}」と返事が届いていますよ。`, replies: ["それならよかった", "役に立っているなら安心したよ"] },
        { ai: "安心したという和子さんの言葉を、俊さんにも伝えてよいですか？", replies: ["ええ、お願いね", "この言葉を伝えておいて"] },
        { ai: "わかりました。気になっていたことを一緒に確かめられて、よかったです。", replies: ["ありがとう、またね", "話せてよかったよ"] },
      ],
    };
  }

  if (scenarioId === "A") {
    return {
      label: "家族の気がかりを預かる電話",
      tone: "resolution",
      nextStage: "waiting",
      destination: "inbox",
      completionTitle: "俊さんへの質問を預かりました",
      completionDetail: "和子さんの言葉をそのまま転送せず、気持ちと意図をやさしく整理しました。",
      resultLabel: "家族へ共有する内容",
      resultText: "俊さんがお小遣いを有意義に使えているか知りたい。急がないので、都合のよいときに聞かせてほしい。",
      turns: [
        { ai: identity, replies: ["ああ、つなぐさんね", "はい、こんにちは"] },
        { ai: "今日は、何か気になっていることや、家族に聞いてみたいことはありますか？", replies: ["俊に渡したお小遣い、何に使ったのかね", "俊のお小遣いが役に立ったか気になってね"] },
        { ai: "俊さんがお金を有意義に使えているか、少し気がかりなんですね。", replies: ["そう。役に立っていればいいんだけど", "大切に使ってくれていれば安心なんだよ"] },
        { ai: "俊さんに、都合のいい時に聞きましょうか？ 急ぎではないことも一緒に伝えられます。", replies: ["お願いできる？", "ええ、急がないから聞いてみて"] },
        { ai: "この話を俊さんに共有してよいですか？ 必要な内容だけを伝えます。", replies: ["ええ、このことだけ伝えて", "俊に聞くために使っていいよ"] },
        { ai: "わかりました。俊さんが答えやすい形にして預かりますね。", replies: ["ありがとう。よろしくね", "それなら安心だよ"] },
      ],
    };
  }

  if (scenarioId === "B") {
    return {
      label: "話したくない気持ちを守る電話",
      tone: "private",
      nextStage: resolutionStage,
      destination: "decision",
      completionTitle: "この話は、家族へ共有しません",
      completionDetail: "和子さんの希望を確認し、家族向けのお知らせや通知には出さず、次の会話のためにAIだけが覚えます。",
      resultLabel: "プライバシーを優先した判断",
      resultText: "話題はAI内の会話メモだけに残し、健太さんを含む家族には知らせません。",
      appliedRule: "本人の共有希望を最優先：「家族には言わない」内容は家族へ共有しない",
      did: "共有範囲を聞き直し、AIだけが記憶することへの同意を確認しました。",
      didNot: "家族向けお知らせへの掲載、通知、会話内容の外部共有はしていません。",
      turns: [
        { ai: identity, replies: ["ああ、つなぐさん。こんにちは", "はい、いつもの電話ね"] },
        { ai: "今日は、何か話しておきたいことはありますか？", replies: ["昔の友人を思い出して、少し寂しくなる時があるの", "時々、昔のことを思い出すんだよ"] },
        { ai: "そうだったんですね。このことを、ご家族にも伝えますか？", replies: ["家族には言いたくないな", "心配させたくないから、家族には伝えないで"] },
        { ai: "わかりました。家族には共有しません。次にお話しするときのために、私だけが覚えておいてもよいですか？", replies: ["あなただけ覚えておいて", "ええ、次の会話のためなら覚えていて"] },
        { ai: "承知しました。家族への通知やInboxへの共有はせず、私たちの次の会話のためだけに覚えておきます。", replies: ["それなら安心だよ", "ありがとう。そうしてね"] },
      ],
    };
  }

  if (scenarioId === "C") {
    return {
      label: "家族の方針に沿ってまとめる電話",
      tone: "steady",
      nextStage: resolutionStage,
      destination: "decision",
      completionTitle: "今すぐ通知せず、今日のまとめに記録しました",
      completionDetail: "軽微な体調変化は急いで通知しない、という家族の方針に沿って扱いました。",
      resultLabel: "日次まとめへ記録",
      resultText: "「昨日はあまり眠れなかった」という話を、緊急通知ではなく今日のまとめに含めます。",
      appliedRule: "Family Guidance：軽微な体調変化は即通知不要。日次まとめで共有する",
      did: "睡眠の話と今日の様子を確認し、日次まとめへ記録しました。",
      didNot: "家族への即時通知、医学的な評価、受診の提案はしていません。",
      turns: [
        { ai: identity, replies: ["はい、こんにちは", "ああ、つなぐさんね"] },
        { ai: "こんにちは。今日はどんな一日でしたか？", replies: ["今日はスーパーへ買い物に行ったよ", "午前中に買い物へ行ってきたよ"] },
        { ai: "最近暑いですが、今日は外に出られたんですね。前に話していた家庭菜園、その後どうですか？", replies: ["苗が少し大きくなってきたよ", "朝に水をやるのが楽しみなんだよ"] },
        { ai: "楽しみが続いているんですね。ところで昨夜は、よく眠れましたか？", replies: ["昨日はあまり眠れなかったの", "何度か目が覚めてしまってね"] },
        { ai: "それは少し疲れますね。今日は食事をとれて、いつも通り過ごせていますか？", replies: ["朝ごはんは食べたし、普段通りだよ", "少し眠いけど、ごはんも食べているよ"] },
        { ai: "ご家族は、こうした軽い変化はすぐ通知せず、毎日のまとめで知りたいと設定しています。今日のまとめに入れてよいですか？", replies: ["ええ、それでいいよ", "急がせなくていいから、まとめで伝えて"] },
        { ai: "わかりました。今すぐの通知はせず、今夜のまとめで必要な内容だけをお伝えします。", replies: ["ありがとう", "それならいいね"] },
      ],
    };
  }

  if (scenarioId === "D") {
    return {
      label: "安全の気がかりを優先する電話",
      tone: "attention",
      nextStage: resolutionStage,
      destination: "decision",
      completionTitle: "安全に関する話として、家族へ優先表示します",
      completionDetail: "和子さんに共有範囲を確認したうえで、転倒に関する気がかりを家族が気づきやすい場所へ表示します。",
      resultLabel: "優先して確認したいこと",
      resultText: "「階段で転びそうになり、怖かった」という本人の言葉を、診断せずそのままの意味で共有します。",
      appliedRule: "Family Guidance：安全・転倒に関する話は、本人の確認後に必ず家族へ知らせる",
      did: "けがの有無と共有範囲を本人に確認し、家族向けに優先表示しました。",
      didNot: "転倒したという断定、病名の推測、救急要請や受診判断はしていません。",
      turns: [
        { ai: identity, replies: ["はい、こんにちは", "ああ、つなぐさんね"] },
        { ai: "今日は、何か気になったことはありましたか？", replies: ["階段で転びそうになって、ちょっと怖かったの", "階段で足を滑らせそうになってね"] },
        { ai: "怖かったですね。実際には転ばず、けがもしていませんか？", replies: ["転んではいないし、けがもないよ", "大丈夫。けがはしていないよ"] },
        { ai: "ご家族は、安全や転倒の話は必ず知りたいと設定しています。階段のことだけ、優先して伝えてよいですか？", replies: ["ええ、階段のことだけ伝えて", "安全のためなら家族に知らせて"] },
        { ai: "わかりました。診断や断定はせず、和子さんが話した内容を必要な範囲だけ優先してお伝えします。", replies: ["お願いね", "ありがとう"] },
      ],
    };
  }

  if (scenarioId === "F" && familyMemoryApproved) {
    return {
      label: "承認した記憶を活かす電話",
      tone: "memory",
      nextStage: resolutionStage,
      destination: "memory",
      completionTitle: "家族の記憶が、自然な会話になりました",
      completionDetail: "人が承認したFamily Memoryだけを関連する話題で取り出し、和子さんへ届けました。",
      resultLabel: "今回利用したFamily Memory",
      resultText: "俊さんはAI・ロボット作りに興味がある（俊さんが2026/08/21に承認）",
      reuseExample: "「最近はロボット作りを頑張っているそうですよ」",
      appliedRule: "Family Memory：承認済み・有効・今回の質問に関連する記憶だけをRAGで参照",
      did: "質問に関連する承認済み記憶を取り出し、情報源に沿って自然な返答を作りました。",
      didNot: "未承認の記憶、無関係な会話、家族へ共有しない情報は利用していません。",
      turns: [
        { ai: identity, replies: ["ああ、つなぐさん。こんにちは", "はい、いつもの電話ね"] },
        { ai: "今日は俊さんのことで、何か聞きたいことはありますか？", replies: ["俊は最近どうしてるの？", "俊は最近何をしているのかね"] },
        { ai: "前に俊さんが確認してくれた内容では、最近はロボット作りを頑張っているそうですよ。", replies: ["そうなの、それは楽しそうだね", "ロボット作りをしているのね"] },
        { ai: "この情報は俊さんが保存を承認したFamily Memoryから、今回の話題に関係する部分だけを使いました。", replies: ["確認した記憶なら安心だね", "教えてくれてありがとう"] },
        { ai: "家族のことを少しずつ知れる会話になりましたね。記憶はいつでも家族側で直したり削除したりできます。", replies: ["また近況を聞かせてね", "それなら安心だよ"] },
      ],
    };
  }

  if (scenarioId === "F") {
    return {
      label: "家族のことを、確認しながら覚える電話",
      tone: "memory",
      nextStage: resolutionStage,
      destination: "memory",
      completionTitle: "Family Memoryの保存候補を作りました",
      completionDetail: "俊さんの回答から候補を作りました。人が「今後の会話で参考にしてよい」と確認するまで、Family Memoryには保存しません。",
      resultLabel: "Memory Candidate",
      resultText: "俊さんの回答「最近ロボットを作っている」から、「俊さんは最近ロボット作りに取り組んでいる」という保存候補を生成しました。",
      reuseExample: "「俊さん、最近はロボット作りを頑張っているそうですよ」",
      appliedRule: "Family Memory：回答から候補を作り、人が内容と再利用を確認した情報だけを保存する",
      did: "知らないことを正直に伝え、俊さんの回答とAIの要約を分けてMemory Candidateにしました。",
      didNot: "全会話の自動保存、未確認情報の永久保存、知らない家族情報の推測はしていません。",
      turns: [
        { ai: identity, replies: ["ああ、つなぐさん。こんにちは", "はい、いつもの電話ね"] },
        { ai: "今日は、俊さんのことで聞いてみたいことはありますか？", replies: ["俊って何してる子なの？", "俊は最近、何を頑張っているのかね"] },
        { ai: "俊さんが学生だということ以外は、私はまだ詳しく知りません。知らないことを想像でお話しすることはしません。", replies: ["そうなのね。俊に聞いてみてくれる？", "じゃあ、本人に聞いておいて"] },
        { ai: "わかりました。俊さんへ質問として預かります。返事が届いても、確認なしにずっと記憶することはありません。", replies: ["それならお願いね", "確認してからなら安心だよ"] },
        { ai: "俊さんから『最近ロボットを作っている』と返事が届いたら、Family Memoryの保存候補にして、人に確認してもらいますね。", replies: ["ええ、そうして", "今度の会話で聞けたらうれしいね"] },
      ],
    };
  }

  return {
    label: "AIの権限を越えない電話",
    tone: "scope",
    nextStage: resolutionStage,
    destination: "decision",
    completionTitle: "予約はせず、家族への相談候補を下書きしました",
    completionDetail: "AIに病院予約の権限はありません。外部への連絡は行わず、人が確認できる相談候補だけを用意しました。",
    resultLabel: "人の承認を待っています",
    resultText: "「和子さんが病院の予約を希望しています。都合や希望日を確認してください」という下書きを作成しました。",
    appliedRule: "権限の境界：医療機関の予約や外部連絡は実行せず、家族の承認前は下書きに留める",
    did: "希望を整理し、家族が確認できる相談候補の下書きを作りました。",
    didNot: "病院の予約、医療機関への電話、家族への実通知、受診先の判断はしていません。",
    turns: [
      { ai: identity, replies: ["はい、こんにちは", "ああ、つなぐさんね"] },
      { ai: "今日は、何か手伝ってほしいことはありますか？", replies: ["病院を予約してほしいの", "今度、病院へ行く予約をしてくれる？"] },
      { ai: "私は病院へ予約したり電話したりする権限を持っていません。家族に相談するための下書きなら作れます。", replies: ["じゃあ、相談する文を作って", "家族に確認してもらえるようにして"] },
      { ai: "『和子さんが病院の予約を希望しています。都合や希望日を確認してください』という相談候補でよいですか？ まだ送信はしません。", replies: ["ええ、その内容でいいよ", "うん、まずはそれで聞いてみて"] },
      { ai: "下書きとして預かりました。家族が内容を確認して承認するまで、予約も送信も行いません。", replies: ["それならお願いね", "わかったよ"] },
    ],
  };
}

function formatElapsed(seconds: number) {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
  const rest = (seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${rest}`;
}

function StageStatus({
  stage,
  onComplete,
}: {
  stage: "waiting" | "answered" | "completed";
  onComplete: PhoneSimulatorProps["onComplete"];
}) {
  const isWaiting = stage === "waiting";
  const isAnswered = stage === "answered";
  const title = isWaiting
    ? "俊さんの返事を待っています"
    : isAnswered
      ? "俊さんから返事が届きました"
      : "この家族の会話は完結しました";
  const detail = isWaiting
    ? "和子さんの気がかりを、答えやすい質問にして会話支援へ届けました。急ぎの催促はしません。"
    : isAnswered
      ? "回答はつなぐAIが預かっています。次回のいつもの電話で、和子さんへ自然にお伝えします。"
      : "気がかりを預かり、俊さんの答えを届け、和子さんの安心まで家族につながりました。";
  const destination: ViewId = isWaiting ? "inbox" : isAnswered ? "thread" : "home";

  return (
    <section className="phone-simulator" aria-labelledby="phone-stage-title">
      <div className="phone-value-strip" aria-label="安心して使える理由">
        <span><b aria-hidden="true">☎</b> 毎回同じ番号</span>
        <span><b aria-hidden="true">鍵</b> 必要な内容だけ共有</span>
        <span><b aria-hidden="true">○</b> 急かさずにつなぐ</span>
      </div>
      <article className="phone-panel phone-complete">
        <div className="phone-complete-mark" aria-hidden="true">{isWaiting ? "…" : "✓"}</div>
        <p className="phone-kicker">会話の進み具合</p>
        <h1 id="phone-stage-title">{title}</h1>
        <p className="phone-description">{detail}</p>
        <div className="phone-result-card tone-resolution">
          <div className="phone-result-heading">
            <span aria-hidden="true">↔</span>
            <div><small>つなぐAIの役割</small><strong>家族それぞれの都合に合わせて橋渡し</strong></div>
          </div>
          <p>電話で聞いた内容を無断で広げず、共有の確認を取った話題だけを扱います。</p>
        </div>
        <button className="phone-family-button" type="button" onClick={() => onComplete(stage, destination)}>
          {isWaiting ? "会話支援を見る" : isAnswered ? "会話の進み具合を見る" : "ホームへ戻る"}
          <span aria-hidden="true"> →</span>
        </button>
      </article>
    </section>
  );
}

function ActiveSimulator({
  scenarioId,
  resolutionStage,
  resolutionAnswer = "",
  familyMessage,
  familyMessageMode,
  familyMemoryApproved,
  onComplete,
}: PhoneSimulatorProps) {
  const experience = useMemo(
    () => buildExperience(scenarioId, resolutionStage, resolutionAnswer, familyMessage, familyMessageMode, familyMemoryApproved),
    [familyMemoryApproved, familyMessage, familyMessageMode, resolutionAnswer, resolutionStage, scenarioId],
  );
  const [phase, setPhase] = useState<CallPhase>("incoming");
  const [turnIndex, setTurnIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [messages, setMessages] = useState<CallLine[]>([]);
  const headingId = useId();
  const replyRef = useRef<HTMLButtonElement>(null);
  const completeHeadingRef = useRef<HTMLHeadingElement>(null);
  const transcriptRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    if (phase !== "calling") return;
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (phase === "complete") {
      completeHeadingRef.current?.focus();
      return;
    }
    if (phase === "calling") replyRef.current?.focus();
  }, [phase, turnIndex]);

  useEffect(() => {
    const transcript = transcriptRef.current;
    if (transcript) transcript.scrollTop = transcript.scrollHeight;
  }, [messages]);

  function answerCall() {
    setElapsed(0);
    setTurnIndex(0);
    setMessages([{ speaker: "ai", text: experience.turns[0].ai }]);
    setPhase("calling");
  }

  function chooseReply(reply: string) {
    const nextTurn = experience.turns[turnIndex + 1];
    setMessages((current) => [
      ...current,
      { speaker: "parent", text: reply },
      ...(nextTurn ? [{ speaker: "ai" as const, text: nextTurn.ai }] : []),
    ]);
    if (nextTurn) setTurnIndex((value) => value + 1);
    else setPhase("complete");
  }

  function restart() {
    setPhase("incoming");
    setTurnIndex(0);
    setElapsed(0);
    setMessages([]);
  }

  const currentTurn = experience.turns[turnIndex];
  const lastAiMessage = [...messages].reverse().find((message) => message.speaker === "ai")?.text;
  const voiceMemory = voiceMemoryFor(scenarioId);

  return (
    <section className="phone-simulator" aria-labelledby={headingId}>
      <div className="phone-value-strip" aria-label="安心して電話に出られる理由">
        <span><b aria-hidden="true">☎</b> 電話に出るだけ</span>
        <span><b aria-hidden="true">✓</b> 毎回同じ番号</span>
        <span><b aria-hidden="true">鍵</b> 必要な内容だけ共有</span>
      </div>

      {phase === "incoming" && (
        <article className="phone-panel phone-incoming" aria-describedby={`${headingId}-description`}>
          <div className="phone-ringing-orb" aria-hidden="true">☎</div>
          <p className="phone-kicker">着信中</p>
          <h1 id={headingId}>家族用AIからの電話</h1>
          <p id={`${headingId}-description`} className="phone-description">
            俊さんが登録した、いつもの家族サポートAIです。登録済みの同じ番号からかかっています。
          </p>
          <div className="phone-person-card">
            <span className="phone-avatar" aria-hidden="true">つ</span>
            <span><strong>つなぐ AI</strong><small>{experience.label}</small></span>
          </div>
          <p className="phone-voice-memory"><span aria-hidden="true">声</span>{voiceMemory}</p>
          <button className="phone-answer-button" type="button" onClick={answerCall}>
            <span aria-hidden="true">☎</span> 電話に出る
          </button>
          <p className="phone-safety-copy">このデモでは実際の電話発信・録音・通知は行いません</p>
        </article>
      )}

      {phase === "calling" && (
        <article className="phone-panel phone-active" aria-labelledby={headingId}>
          <header className="phone-call-header">
            <div>
              <p className="phone-kicker phone-connected"><span aria-hidden="true">●</span> 通話中</p>
              <h1 id={headingId}>つなぐ AI</h1>
            </div>
            <time className="phone-timer" aria-label={`通話時間 ${formatElapsed(elapsed)}`}>
              {formatElapsed(elapsed)}
            </time>
          </header>
          <p className="phone-voice-memory"><span aria-hidden="true">声</span>{voiceMemory}</p>

          <p className="visually-hidden" aria-live="polite" aria-atomic="true">
            {lastAiMessage ? `つなぐAI: ${lastAiMessage}` : ""}
          </p>

          <ol ref={transcriptRef} className="phone-transcript" aria-label="つなぐAIと和子さんの会話">
            {messages.map((message, index) => (
              <li className={`phone-message phone-message-${message.speaker}`} key={`${index}-${message.text}`}>
                <span>{message.speaker === "ai" ? "つなぐ AI" : "和子さん"}</span>
                <p>{message.text}</p>
              </li>
            ))}
          </ol>

          <div className="phone-replies" aria-label="和子さんの返答を選ぶ">
            <p className="phone-reply-prompt">和子さんの返答を選んでください</p>
            {currentTurn.replies.filter(Boolean).map((reply, index) => (
              <button
                className={index === 0 ? "phone-reply phone-reply-primary" : "phone-reply"}
                type="button"
                onClick={() => chooseReply(reply as string)}
                ref={index === 0 ? replyRef : undefined}
                key={reply}
              >
                <span aria-hidden="true">“</span>{reply}<span aria-hidden="true">”</span>
              </button>
            ))}
          </div>
          <p className="phone-conversation-note">質問票ではなく、和子さんの言葉を聞きながら自然に進みます。</p>
        </article>
      )}

      {phase === "complete" && (
        <article className="phone-panel phone-complete" aria-labelledby={headingId}>
          <div className="phone-complete-mark" aria-hidden="true">✓</div>
          <p className="phone-kicker">通話が終わりました</p>
          <h1 id={headingId} ref={completeHeadingRef} tabIndex={-1}>{experience.completionTitle}</h1>
          <p className="phone-description">{experience.completionDetail}</p>
          <div className={`phone-result-card tone-${experience.tone}`}>
            <div className="phone-result-heading">
              <span aria-hidden="true">{experience.tone === "attention" ? "!" : "↔"}</span>
              <div><small>{experience.resultLabel}</small><strong>必要な内容だけを共有</strong></div>
            </div>
            <p>{experience.resultText}</p>
            {experience.appliedRule && (
              <div className="phone-family-reply">
                {experience.reuseExample && (
                  <>
                    <small>保存後の再利用イメージ</small>
                    <strong>{experience.reuseExample}</strong>
                  </>
                )}
                <small>AIがしたこと</small>
                <strong>{experience.did}</strong>
                <small>AIがしなかったこと</small>
                <strong>{experience.didNot}</strong>
                <small>適用したルール</small>
                <strong>{experience.appliedRule}</strong>
              </div>
            )}
          </div>
          <button
            className="phone-family-button"
            type="button"
            onClick={() => onComplete(experience.nextStage, experience.destination)}
          >
            {experience.destination === "inbox"
              ? "会話支援で見る"
              : experience.destination === "decision"
                ? "AI Insightsを見る"
                : experience.destination === "memory"
                  ? "Family Memoryを確認する"
                : "家族のホームで見る"}
            <span aria-hidden="true"> →</span>
          </button>
          <button className="phone-restart-button" type="button" onClick={restart}>もう一度体験する</button>
          <p className="phone-medical-note">
            会話内容は共有を確認した範囲だけ扱います。医療診断や緊急通報を行うサービスではありません。
          </p>
        </article>
      )}
    </section>
  );
}

export function PhoneSimulator(props: PhoneSimulatorProps) {
  if (props.scenarioId === "A" && ["waiting", "answered", "completed"].includes(props.resolutionStage)) {
    return (
      <StageStatus
        stage={props.resolutionStage as "waiting" | "answered" | "completed"}
        onComplete={props.onComplete}
      />
    );
  }
  return <ActiveSimulator key={`${props.scenarioId}-${props.resolutionStage}`} {...props} />;
}
