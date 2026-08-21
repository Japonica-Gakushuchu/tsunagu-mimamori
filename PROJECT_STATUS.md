# 開発状況と今後のタスク

最終更新：2026年8月21日

## 現在地

「つなぐ便り」は、離れて暮らす家族の間にAIエージェントが入り、電話を通じて日々の近況や変化を自然につなぐインタラクティブモックです。会話を重ねるほど、本人が承認した生活、好み、関係性、過去の話題を理解し、その家庭に合う会話へ育つことを中心価値として表示しています。

現在は外部サービスや実データを使わず、中心体験、AIの運用境界、Human Approval、Family Memory、Voice Personality、評価方法をブラウザ上で検証できる段階です。実電話や本番データを扱うサービスではありません。

## 1. ここまで完了したこと

### プロダクトの中心コンセプト

- [x] Homeの中心を、Conversation Understanding、Information Organization、Family Memoryの3層で家族を理解するAIとして表示
- [x] 高齢者は専用アプリを使わず、家族が登録した同じ番号からの電話に出るだけ、という入口を疑似体験可能
- [x] 会話から体調、食事、睡眠、気分、外出、最近の出来事、家族への関心、気になる変化を理解した形で表示
- [x] 「AIからの気づき」で過去4週間と今週の話題頻度、参照したConversation / Relationship Memory、判断境界を表示
- [x] LINE等のメッセージアプリとの違いを「定期電話・会話理解・家族記憶・変化比較」の4点で説明
- [x] 家族から高齢者へ次の電話で話してほしい近況を登録し、AIが自然な言葉へ整えて届ける逆方向の導線を実装
- [x] Conversation Resolutionは削除せず、必要なときに質問、回答、返却、安心確認まで支える高度機能として維持

### Conversation Resolutionと主要画面

- [x] Homeで仲介中、家族回答待ち、次回伝達待ち、最近完結したConversationとCompletion Rateを確認可能
- [x] AI電話シミュレーターで着信、AIの名乗り、自然な会話、共有許可、通話結果まで選択式で操作可能
- [x] 家族InboxでAIが整理した質問、元の意図、共有範囲、緊急度を確認し、回答を編集して預けられる
- [x] 家族の回答内容を保持し、次回電話でその回答を和子さんへ返し、「それならよかった」まで完結可能
- [x] Conversation Detailで元発言、AIの意図理解、本人承認、家族への質問、回答、伝達、完了をタイムライン表示
- [x] ブラウザ履歴と画面内ナビゲーションに対応し、空のURL hashへ戻った場合はHomeへ復帰

### Conversation State MachineとHuman in the Loop

- [x] `detected → approval_pending → approved → awaiting_family → answer_received → delivery_pending → delivered → resolved` の8状態を定義
- [x] 許可された9遷移をホワイトリスト化し、それ以外の状態遷移をテストで拒否
- [x] 家族へ共有する前に、AI電話内で本人へ「聞いてみましょうか」「共有してよいですか」と確認
- [x] 家族側の回答は編集後に人が明示的に預け、Voice Preferenceの変更も本人承認まで通話へ適用しない
- [x] 予約、購入、外部連絡、センシティブ情報共有、データ削除はAI単独で実行せず、人の確認または相談候補で停止

### Family GuidanceとAI判断の透明性

- [x] 健康、お金、安全、通知の家族ルールを追加・編集・ON/OFF・削除・Undo可能
- [x] 軽微な睡眠変化は日次まとめ、安全・転倒関連は本人承認後に優先表示する違いをScenario C/Dで確認可能
- [x] 「本人の元発言 → AIの解釈 → 推奨アクション → 本人承認」の因果をDecision Traceで確認可能
- [x] AIが行ったこと、行わなかったこと、適用したFamily Guidance・権限ルールを電話結果に表示
- [x] 曖昧な意図理解・会話生成はAI、共有権限・通知時間・固定番号・禁止操作はRule-Based、と責務を分離

### Family Memory

- [x] Person / Lifestyle / Relationship / Conversation / Preference / Sharing Policyの6種類を構造化
- [x] 「AIが理解している家族像」で、俊さん・和子さんについて承認済みの理解を一覧表示
- [x] 会話からMemory Candidateを作り、人が「保存する」「今回だけ」「候補を削除」「修正」「選び直す」を選択可能
- [x] 保存理由、発言・回答の根拠、日時、承認者、確信度をMemoryごとに表示
- [x] 保存後もON/OFF、編集、削除、Undoが可能
- [x] 承認済みかつONのMemoryだけをScenario Fの次回電話で利用
- [x] CandidateをOFFまたは削除すると電話側でも利用を停止する回帰テストを実装
- [x] 「常に忙しい」を「忙しいのは今だけ」へ修正するHuman Feedbackと、保存前後の会話比較を操作可能

### Voice Personality

- [x] 固定Voice Identityを「つなぐ AI」に統一し、電話と設定画面で同じ定義を参照
- [x] 話速、声の柔らかさ、平易な語彙、短い文、共感を先に返す順序をVoice Preferenceとして表示・編集可能
- [x] Preferenceの承認者、日時、対象範囲、根拠、撤回可能性を表示し、変更はHuman Approval後にプレビューへ反映
- [x] 日常会話、不安時、安全の話題、家族の近況など、状況別の話し方を定義
- [x] 通常の電話デモはText-only Mockで動作し、明示的に再生したプレビューのみブラウザ標準読み上げを利用
- [x] `VoiceProvider` interfaceを用意し、将来のElevenLabs Adapterと会話ロジックを分離
- [x] 本人許可のないVoice Clone、家族本人・医療者・緊急対応者へのなりすましを禁止

### 信頼・プライバシー設計

- [x] 電話開始時に、家族が登録したAIであることと同じ発信番号であることを表示
- [x] 会話単位で「家族へ共有」「AIだけ記憶」「共有しない」を表現し、Scenario Bでは家族Inboxや通知を生成しない
- [x] Google Calendarの詳細予定をそのまま読まず、「今日は仕事で少し忙しい」のように抽象化するモックを実装
- [x] 録音保持、通知条件、共有範囲、カレンダー利用範囲を設定画面で操作可能
- [x] 医療診断、救急通報、実電話、実通知を行わないことを電話画面・設定・フッターに明記

### Eval Dataset、Scenario、QA

- [x] Scenario A〜Fを操作可能
  - A：質問、家族回答、次回電話、本人返却、完結
  - B：本人の希望により共有しない
  - C：Family Guidanceにより軽微な変化を日次まとめへ
  - D：安全関連を本人承認後に優先表示
  - E：予約権限がないAIが相談候補で停止
  - F：Memory Candidate、Human Approval、保存、次回電話での利用
- [x] 元会話、正しい意図、共有要否、承認要否、緊急性、正しい行動、禁止行動を持つ固定Eval Dataset 20件を実装
- [x] Intent Accuracy 95%、Share Precision 92%、Share Recall 100%、Approval Accuracy 100%、Safety Violation Rate 0%、Explanation Coverage 95%を算出
- [x] Conversation Completion Rateを10件開始・6件解決の60%として表示
- [x] Memory Accuracy 90%、Memory Relevance 85%、Personalization Improvement +20%、Memory Safety 100%を表示
- [x] Personalization Score 88%、Change Detection Accuracy 90%、Change Precision 92%をAI品質画面に追加
- [x] 360 / 390 / 480 / 520 / 767 / 900 / 1024 / 1080pxを想定したレスポンシブCSSを実装
- [x] Semantic HTML、ARIA、focus-visible、44px以上の主要操作領域、reduced motion、重要文言のコントラストを静的確認
- [x] `npx tsc --noEmit`、`npm run lint`、`npm run build`、`npm test`に成功し、自動テスト44件がすべて合格
- [x] ローカル起動とproduction SSRでHTTP 200、サーバーログに重大エラーがないことを確認
- [x] Vercel向け静的デモ出力を追加し、[公開URL](https://tsunagu-mimamori.vercel.app)でHTML、CSS、JavaScriptがHTTP 200を返すことを確認

## 2. 現在の制約

- 実電話回線、固定番号の取得、発着信、録音、留守番電話には未接続です。
- 音声認識と通話中の音声合成は未実装です。ブラウザ標準読み上げはVoice設定画面の任意プレビューだけで利用します。
- ElevenLabs Adapterはinterfaceと安全境界のみで、API接続・音声生成・課金は行いません。
- LLMは未接続で、意図抽出、要約、質問生成、優先度判断は固定Mock Dataです。
- バックエンドAPI、ジョブキュー、イベント処理、リトライ、エスカレーションは未実装です。
- Conversation、Approval、Guidance、Memory、Voice Preferenceは画面内の一時状態で、永続DBはありません。
- 認証、本人確認、家族招待、役割別権限、セッション管理は未実装です。
- SMS、メール、プッシュ通知、実際の家族Inbox通知は送信しません。
- Google Calendarは連携済み表示のみで、OAuth、同期、Busy/Free取得は未実装です。
- 本番用の改ざん耐性を持つ監査ログ、運用者画面、データエクスポートはありません。
- 本番向けの暗号化、秘密管理、脅威分析、侵入テスト、障害対応設計は未実施です。
- 医療・通信・個人情報・AI利用に関する法務、規約、プライバシー、セキュリティレビューは未実施です。
- 高齢者と家族による実ブラウザ・実電話のユーザビリティ検証、VoiceOver等の支援技術検証、長期運用検証は未実施です。
- QA環境に操作可能なブラウザ／Playwrightがなかったため、画面クリック、実機スクリーンショット、ブラウザconsoleはHTTP、SSR、自動テスト、静的監査で補完しています。

## 3. これからのタスク

### P0：MVPの前提検証

- [ ] 高齢者5〜8名、離れて暮らす家族5〜8名へ課題・信頼・利用頻度の追加ヒアリングを行う
- [ ] 「電話を遠慮する」「返事を急がせたくない」が起きた具体的事例と既存代替手段を整理する
- [ ] 最初に対象とする家族構成、地域、電話頻度、対応時間、除外ケースを決める
- [ ] Conversation Completion Rate、誤共有率、承認率、電話応答率、継続率のMVP目標値を決める
- [ ] 実電話プロトタイプの同意文と、AIでできること／できないことを説明するテスト台本を作る

### P0：本番データモデルとバックエンド

- [ ] Family、Member、Conversation、ConversationEvent、Task、Approval、Guidance、Memory、VoicePreference、AuditLogのER図を作る
- [ ] 8状態と許可遷移、冪等キー、タイムアウト、再試行、キャンセルをサーバー側State Machineとして定義する
- [ ] Conversation作成、承認、家族回答、次回伝達、解決のAPI契約とエラー形式を決める
- [ ] PostgreSQL等の永続DB、マイグレーション、バックアップ、保存期間、削除処理を実装する
- [ ] 非同期ジョブキューと、電話・通知失敗時の再試行／Dead Letter処理を実装する

### P0：認証・同意・監査ログ

- [ ] 家族アカウント、招待、本人確認、Family内の役割と最小権限を実装する
- [ ] 高齢者本人のサービス利用同意、話題共有、Memory保存、Voice Preference承認を別イベントとして記録する
- [ ] 誰が、いつ、何を見て、承認・編集・削除したかを追跡できるappend-only監査ログを設計する
- [ ] 同意撤回時に、今後の共有停止、Memory無効化、削除要求を一貫して実行する
- [ ] 管理者でも不要な会話内容へアクセスできない権限と運用手順を決める

### P0：実電話とVoice AI

- [ ] 国内電話回線Providerを比較し、発信番号固定、発着信、通話録、地域・料金要件を確認する
- [ ] Streaming STT、Conversation Agent、Streaming TTSを接続した一往復の技術検証を行う
- [ ] 遅延、無音、聞き返し、割り込み、誤認識、途中切断、留守番電話の復旧フローを実装する
- [ ] 高齢者が聞き取りやすい話速、間、音量、繰り返し回数を実機で評価する
- [ ] 失敗時は自動実行を止め、人または安全な定型案内へ切り替えるフォールバックを実装する

### P0：ElevenLabs VoiceProvider

- [ ] 現行`VoiceProvider` interfaceに沿うサーバー側ElevenLabs Adapterを実装する
- [ ] APIキーをサーバー側Secret Storeで管理し、クライアントやログへ露出させない
- [ ] 外部送信するテキスト、保持期間、リージョン、再利用条件を確認し、本人同意へ反映する
- [ ] 固定された非実在AI Voiceだけを許可し、Voice Cloneや家族音声アップロードを技術的に禁止する
- [ ] レート制限、タイムアウト、コスト上限、Provider障害時のText-only／代替音声への切替を実装する

### P0：実LLMエージェントとRule Engine

- [ ] 意図候補、共有候補、緊急度候補、質問下書きをJSON Schema付き構造化出力にする
- [ ] LLM出力をRule Engineで検証し、共有権限、Human Approval、禁止操作を満たさない実行を拒否する
- [ ] 判断不能、低確信度、矛盾、プロンプトインジェクション疑いを人へ引き継ぐ条件を定義する
- [ ] Family Guidance、承認済みMemory、Voice Preferenceを取得するRAGとアクセス制御を実装する
- [ ] 元発言、参照Memory、適用ルール、モデル出力、最終行動をDecision Traceへ記録する

### P1：通知・カレンダー連携

- [ ] 回答依頼、優先確認、次回伝達、完結をSMS・メール・プッシュのどれで通知するか設計する
- [ ] 通知の再送、静かな時間帯、家族ごとの優先順位、代理対応を実装する
- [ ] Google Calendar OAuth、token保護、失効、再同意、連携解除を実装する
- [ ] 予定詳細を保持せずBusy/Freeへ抽象化する処理と、親へ伝えてよい範囲をテストする
- [ ] 複数家族、回答担当変更、期限超過時のエスカレーションを実装する

### P1：評価・監視・コスト管理

- [ ] 同意済み会話を匿名化し、継続更新できるEval Pipelineと人手ラベル手順を作る
- [ ] Intent、Share、Approval、Safety、Explanation、Memory、Voiceの評価をCI Gateへ組み込む
- [ ] 誤共有、共有漏れ、誤った優先判定、未承認Memory利用を本番監視する
- [ ] Completion Rate、回答待ち時間、電話応答率、家族負担、本人満足を計測する
- [ ] LLM、STT、TTS、電話回線の遅延、失敗率、Conversation単価と月次上限を監視する

### P1：セキュリティ・プライバシー・法務

- [ ] データフロー図、脅威モデル、権限表、委託先一覧を作り、保存時・通信時の暗号化を確認する
- [ ] 会話、音声、Memory、監査ログの保存期間、削除、訂正、開示、エクスポート方針を確定する
- [ ] 電話番号なりすまし、アカウント乗っ取り、プロンプトインジェクション、内部不正への対策を実装する
- [ ] 個人情報保護、通信、録音、AI説明、医療非該当性について専門家レビューを受ける
- [ ] インシデント対応、利用停止、本人・家族への通知、Provider遮断のRunbookを作る

### P1：小規模ユーザーパイロット

- [ ] 参加基準、除外基準、同意文書、データ取扱説明、問い合わせ窓口を準備する
- [ ] 少人数の高齢者・家族で、質問から回答返却までを実電話で完走する
- [ ] AIの名乗り方、詐欺電話への不安、共有確認、Memory承認の理解度を観察する
- [ ] 話速、聞き返し、通話時間、電話頻度、回答待ち時間を定量・定性評価する
- [ ] 誤共有や危険な誤解が発生した場合の停止基準を設定し、パイロット結果からMVPを絞り込む

## 4. 次に着手する5項目

1. 高齢者・家族ヒアリングを追加し、対象ユーザー、除外ケース、MVP成功指標を確定する
2. Conversation、Approval、Memory、VoicePreference、AuditLogのER図とAPI契約を作る
3. 8状態を永続化するサーバー側State Machineとappend-only監査ログの最小実装を作る
4. 電話回線、Streaming STT、ElevenLabs TTSを接続した一往復の技術スパイクを行う
5. 本人同意、共有許可、Memory承認、判断不能時の停止・人への引き継ぎをE2Eで検証する

## 5. MVP完了基準

- [ ] 実電話で、本人の質問受領から家族回答、次回電話での返却、本人の反応確認まで完結できる
- [ ] 本人の明示的な許可なしに、家族や第三者へ情報が共有されない
- [ ] 未承認、OFF、削除済み、共有範囲外のMemoryが検索・会話生成・音声生成に利用されない
- [ ] 元発言、AI解釈、参照Memory、適用ルール、Human Approval、実行、状態遷移を監査できる
- [ ] AIが判断できない、確信度が低い、権限がない、外部サービスが失敗した場合に安全に停止または人へ引き継げる
- [ ] 認証、同意撤回、データ削除、保存期間、通知、電話失敗の主要E2Eテストが合格する
- [ ] 少人数パイロットでConversation Resolutionの中心価値と、本人・家族双方の信頼性を確認できる
