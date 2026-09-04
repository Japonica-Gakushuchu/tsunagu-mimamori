# MIMORIA（ミモリア）

> 家族側アプリの刷新方針は [MIMORIA 家族側アプリ UI/UX設計](docs/family-app-ui.md) を参照してください。ホーム・記録・プロフィール・設定は認証済みのSupabase実データへ接続済みです。

「MIMORIA」は、離れて暮らす家族の会話をAIが預かり、次の電話へ運び、返事まで届けるインタラクティブモックです。

高齢の親御さんは、いつもの固定電話に出て自然に話すだけ。AIは日々の様子を家族へ届けるだけでなく、会話に出てきた質問や気がかりを家族Inboxへ運び、家族の返事を次回の電話で伝えます。単発の見守りレポートではなく、時間や距離で途切れた家族の会話を最後までつなぐことが中心価値です。

> このモックから実際の電話、録音、SMS、通知、カレンダー接続は行われません。医療診断や緊急通報を行うサービスではありません。

## Family Home Supabase MVP

Home画面の「今日の様子」は、Googleログイン後にブラウザから同一originの `GET /api/family/home` を取得し、サーバー側APIがSupabase REST APIを読む構成です。未連携の家族は共有された `family_id` を一度入力します。サーバーはGoogle access tokenから得た `auth.users.id` とそのfamilyを結び、family内の唯一の見守り対象を自動解決します。ブラウザはSupabaseの公開キーだけを使用し、SupabaseのSecretはAPI routeだけで使用してclient bundleへは渡しません。

```text
Google login → POST /api/family/link (shared family_id) → family_account
Family Home → GET /api/family/home → auth user → family_account → person → elderly_user → Supabase
```

記録画面も同じ所有関係を使い、`GET /api/family/records?month=YYYY-MM` から
対象personの `daily_state`・`conversation`・`observation` だけを取得します。
任意の日付範囲は `from=YYYY-MM-DD&to=YYYY-MM-DD`（両端を含む、最大93日）で
指定でき、日付境界は `Asia/Tokyo` として扱います。clientがfamily/person/elderly IDを
送っても対象の切替には使用せず、常にログイン中の `auth.users.id` から解決します。

```text
Records → GET /api/family/records → auth user → resolve_family_home_target
        → person-scoped observations + elderly-scoped daily states/conversations
```

記録画面は200応答の実データだけを表示します。未ログイン、未割当、空の期間、
通信障害を別々に表示し、固定モックへ切り替える本番フォールバックはありません。

### 環境変数

`.env.local` がまだない場合だけ `.env.example` をコピーし、すでにある場合は下記の変数を追記します。既存の環境変数を上書きしないでください。

- `NEXT_PUBLIC_SUPABASE_URL`: Supabase Project URL（ブラウザ認証用）
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: SupabaseのPublishable key
- `SUPABASE_PUBLISHABLE_KEY`: 任意。API認証確認で公開キーを別名管理する場合のみ設定
- `SUPABASE_URL`: Supabase Project URL
- `SUPABASE_SECRET_KEY`: server専用の現行Secret key
- `SUPABASE_SERVICE_ROLE_KEY`: legacy service role keyを使う場合のみ設定
- `ALLOW_LOCAL_DEMO_DATA`: ローカルで認証を設定せずdemoデータを確認するときだけ `true`
- `ALLOW_PUBLIC_JUDGE_DEMO`: 審査用Vercelデモを未ログインで公開するときだけ `true`（Productionでは `tsunagu-mimamori.vercel.app` のみに制限）
- `DEMO_ELDERLY_USER_ID`: 上記ローカル確認専用のdemo user ID
- `DEMO_FAMILY_ID`: 上記ローカル確認専用のfamily ID

`SUPABASE_SECRET_KEY` と `SUPABASE_SERVICE_ROLE_KEY` はどちらか一方だけを設定します。いずれも `NEXT_PUBLIC_` を付けず、Vercelなどのserver-side環境変数として管理してください。

### Googleログイン

Supabase AuthenticationでGoogle providerを有効にし、Google CloudのWeb OAuth clientには次のredirect URIを登録します。

```text
https://<project-ref>.supabase.co/auth/v1/callback
```

SupabaseのAuthentication → URL Configurationでは、Site URLを本番originに設定し、Redirect URLsへ本番とローカルのcallbackを追加します。

```text
https://tsunagu-mimamori.vercel.app/auth/callback
http://localhost:3000/auth/callback
```

`/login` の「Googleで登録・ログイン」は、初回ならSupabase userを作成し、登録済みなら同じアカウントへログインします。ログイン後のaccess tokenはHome APIでも検証され、未ログインのデータ取得は401になります。GoogleのClient SecretとSupabaseのSecret keyはブラウザへ渡しません。

### Observation保存とfamily単位trend集計

`POST /api/internal/observations` は `observation.created.v1` の構造化Observationを受け取り、Supabaseの `observation` テーブルへ `source_event_id` 単位で冪等upsertします。保存後はDB triggerが同じ `family_id` の直近30日を再集計し、本文を含まない集計結果を `public_trends` へ保存します。

認証には32〜1024文字のserver間専用 `OBSERVATION_INGEST_KEY` を使用します。Bearer token、Supabase Secretともにブラウザへ渡さず、`NEXT_PUBLIC_` を付けないでください。

```http
POST /api/internal/observations
Authorization: Bearer <OBSERVATION_INGEST_KEY>
Content-Type: application/json

{
  "event_id": "call-session-id:outing:1",
  "event_version": "observation.created.v1",
  "family_id": "00000000-0000-4000-8000-000000000010",
  "person_id": "00000000-0000-4000-8000-000000000011",
  "conversation_id": "00000000-0000-4000-8000-000000000002",
  "category": "outing",
  "source": "self_reported",
  "summary": "午前中に近所へ買い物",
  "observed_at": "2026-09-01T03:00:00.000Z"
}
```

`family_id` と `person_id` の組み合わせはDBの複合外部キーで検証されます。Transcript、raw audio、未知フィールドはこのAPIでは受け付けません。`public_trends.direction`はObservation件数の変化方向であり、健康状態や良し悪しの診断ではありません。

productionのfamily/personは、同じBearer認証を使う `POST /api/internal/family-persons` で冪等provisionできます。内部では1つのDB関数でfamilyとpersonを同一transactionに保存します。

### 通話結果とHome画面の自動更新

`POST /api/internal/call-results` はVoice Agentの通話後解析から
`call.result.v1` を受け取ります。DB関数が `family_id + person_id` と
`elderly_user_id` の所有関係を検証してから、同じ通話IDの `conversation` と
`daily_state` を1 transactionで冪等upsertします。Transcript、根拠発話、
未知フィールドは受け付けません。

```text
Twilio From / To
  → Voice Agentの電話番号・人物マップ
  → POST /api/internal/call-results
  → conversation + daily_state
  → GET /api/family/home
  → Home画面（5秒間隔、focus復帰時にも再取得）
```

これにより最終通話日時、通話時間、会話要約、今日のハイライト、状態、
AIからの気づきが同じ人物の最新通話へ更新されます。Activityと体調も
`daily_state` の表示対象です。

### Family Conversation Context（Step 1）

Homeの「MIMORIAに伝えてほしいこと」は、ログイン中の家族が次回の会話で
自然に使ってほしい話題を最大5件、各160文字まで登録できます。

```text
Family App
  → GET /api/family/conversation-context
  → POST /api/family/conversation-context { content, usage_mode, expires_at }
  → DELETE /api/family/conversation-context { id }
  → server-side Supabase RPC
  → family_conversation_context
```

クライアントは `family_id` を送信しません。APIがSupabase access tokenを検証し、
`family_account.auth_user_id` から対象familyを決定します。別familyのIDを指定した
終了操作は存在しないIDと同じ404になり、active一覧にも他familyの内容は混ざりません。
このテーブルはPrivate Family Context専用で、Transcriptおよび `public_trends` とは
分離されています。

初期migrationは既存の単一PoCに限って認証ユーザーとfamilyをbackfillします。続く
`20260902100000_add_family_account_care_target.sql` は、そのfamily内に
`elderly_user` と結び付いたpersonが厳密に1人だけの場合に限って見守り対象を補完します。
新しくGoogle登録したユーザーを既存familyへ自動割当する処理はありません。管理者が
本人確認後に、auth user・family・personの3者を明示的に紐付けます。

```sql
insert into public.family_account (auth_user_id, family_id, person_id)
values ('<auth.users.id>', '<family.id>', '<person.id>')
on conflict (auth_user_id) do update set
  family_id = excluded.family_id,
  person_id = excluded.person_id,
  updated_at = now();
```

`person_id + family_id` は複合外部キーで検証されるため、別familyのpersonを誤って
割り当てる更新は失敗します。未割当・不整合時、Home APIは403
`family_account_not_found` を返し、画面には登録案内だけを表示します。

### Family Conversation Context（Step 2）

Voice Gatewayは、電話番号から解決済みの `family_id + person_id` を使い、Realtime
session開始前に次の内部APIからactive contextを取得します。

```text
POST /api/internal/family-conversation-context
Authorization: Bearer <OBSERVATION_INGEST_KEY>
{ "family_id": "...", "person_id": "..." }
```

`family_id` は公開query parameterでは受け付けません。内部APIとDB関数の両方で
`person_id` が対象familyに属することを検証し、active最大5件のみを返します。
Context本文はPrivateデータのままで、Transcript、UX Metrics、`public_trends` へは
保存・転送しません。Gateway側では1.5秒・retryなしで取得し、失敗時はContextなしで
通話を開始します。

### Voice Agent向け家族設定

Voice Gatewayは通話開始時に、電話番号から解決済みのsubjectだけを指定して
次のserver間APIから設定を取得します。

```text
POST /api/internal/family-care-settings
Authorization: Bearer <OBSERVATION_INGEST_KEY>
{ "family_id": "...", "person_id": "..." }
```

APIとservice-role限定RPCの両方が `family_id + person_id` の所有関係を確認します。
返すのは発信設定、AIの話速・人格・声、6分類の共有レベルだけです。氏名、電話番号、
家族の認証情報、会話本文は返しません。Voice Gatewayは短いtimeoutで取得し、取得失敗や
不正な応答では会話を既定設定で続け、家族への共有は抑制します。

発信頻度・時間帯・不応答時の設定はAPI契約に含まれますが、このrepositoryには
電話schedulerや再発信workerはありません。そのため、現時点では設定の保存・取得までで、
自動発信や再発信を実行したとみなしてはいけません。

### Family Conversation Context Response（Step 4）

Voice Gatewayは通話開始時に実際に渡したContextスナップショットとTranscriptを
Post-call Analysisへ渡し、明確な本人の反応だけを短い家族向けSummaryへ変換します。

```text
conversation.transcript.ready.v1（call-start Context snapshotを含む）
  → conservative Structured Output + context_id allowlist validation
  → POST /api/internal/family-context-interactions
  → family_context_interactions（conversation_id + context_idでupsert）
  → GET /api/family/conversation-context
  → Step 1カードの「MIMORIAとの会話で・本人の反応」
```

内部APIはTranscript、evidence、本人の原発話を受け付けず、100文字以内のSummaryだけを
保存します。本人が非共有意思を示した通話、未知の `context_id`、医療推論を含むSummary、
関連が確認できない会話は保存しません。このPrivateテーブルは `public_trends` の集計対象外です。
Contextをarchiveするとactiveカードからは非表示になります。本人の共有可能な反応が保存された
one-time Contextは「最近の本人の反応」履歴に残り、interactionレコードも物理削除されません
（Context自体を物理削除した場合だけFK cascadeで削除されます）。

### Family Conversation Context Lifecycle（Step 5）

各Contextは `usage_mode = one_time | ongoing`、任意の `expires_at`、soft archive用の
`archived_at`、会話で最後に扱った `last_discussed_at` を持ちます。Family Appの日付入力は
その日の23:59:59.999（Asia/Tokyo）まで有効なUTC timestampへ変換します。Family Appと
Voice用のactive RPCはどちらも、次の条件をDB queryで満たす行だけを返します。

```sql
status = 'active'
and (expires_at is null or expires_at > now())
```

`family_context_interactions` の保存RPCは、interactionのupsertに成功した後で
`last_discussed_at` を更新します。DB上の `usage_mode` が `one_time` で、`discussed` と
本人の反応（または保守的に検証された明示拒否）が確認できた場合だけ、同じtransaction内で
`status = 'archived'` と `archived_at = now()` を設定します。`ongoing` は自動終了しません。
同じconversation/contextのretryはinteractionをupsertし、すでに終了済みのContextはno-opです。

`20260902110000_scope_family_context_by_person.sql` は
`20260902100000_add_family_account_care_target.sql` が追加する
`resolve_family_home_target(uuid)` に依存します。必ずtimestamp順に適用し、未割当または曖昧な
既存Contextは管理者がpersonを確認するまでVoice・家族画面のどちらにも返しません。

### DBとseed

schemaは `supabase/migrations/`、確認データは `supabase/seed.sql` にあります。Supabase CLIで対象projectをlinkした後、development / staging環境へ適用します。

```bash
supabase db push --dry-run --include-seed
supabase db push --include-seed
```

### ローカル確認

```bash
npm run dev
```

`/api/family/home` が200を返した場合だけ、認証ユーザーに割り当てられたHomeデータを表示します。401/403、未割当、Supabaseまたはネットワーク障害では家族データを表示せず、それぞれ再ログイン・管理者への登録依頼・再読み込みを案内します。固定demo IDへのフォールバックは本番では無効です。ローカルで必要な場合だけ `ALLOW_LOCAL_DEMO_DATA=true` を明示してください。

## Product Concept

中心にあるのは見守りレポートではなく、家族の間に残った「未完了の会話」です。AIは会話から気がかりを見つけ、本人の許可を取り、家族へ質問し、回答を保持し、次回の電話で元の本人へ返します。回答を返して本人が安心するところまでを **Conversation Resolution** として運用します。

## AI Agent Loop

```text
入力（電話の会話・家族の回答・既存ルール）
  ↓
理解（意図候補・緊急性・共有範囲）
  ↓
行動候補（質問文・通知候補・次回話題）
  ↓
Human Approval（本人または家族が確認・修正）
  ↓
実行（許可された範囲だけ共有・保持）
  ↓
結果（回答返却・本人の反応・Conversation完結）
  ↓
評価（20件以上のEval Dataset・完結率）
  ↓
Learning（Family Guidanceを人が編集・ON/OFF）
```

## Conversation State Machine

```text
detected
→ approval_pending
→ approved
→ awaiting_family
→ answer_received
→ delivery_pending
→ delivered
→ resolved
```

各遷移には許可された次状態を定義し、承認待ちを飛ばして家族へ共有することはできません。共有しないと本人が選んだ話題は、家族タスクを作らずConversationを閉じます。

## ディレクトリ構成

```text
tsunagu-mimamori/
├── src/
│   ├── app/                  # ページ・ルーティング
│   │   ├── page.tsx          # ホーム画面
│   │   ├── inbox/            # 家族Inbox
│   │   ├── conversation/     # 会話進行状況
│   │   ├── phone/            # AI電話体験
│   │   ├── memory/           # Family Memory管理
│   │   └── settings/         # 信頼・設定画面
│   │
│   ├── components/           # 共通UI
│   ├── data/                 # モックデータ
│   ├── lib/                  # ロジック
│   ├── types/                # 型定義
│   └── styles/
│
├── public/
├── tests/
├── package.json
├── vite.config.ts
├── tsconfig.json
└── README.md

## Human in the Loop

- AIが共有候補を検出しても、電話内で「家族に聞いてみましょうか？」と本人へ確認します。
- 家族への質問文はAIが下書きしますが、家族は回答を編集し「この回答を預ける」で承認します。
- 予約、購入、削除、センシティブ情報共有などは、人の確認なしに実行しません。
- AIが学んだ家族ルールは、家族がON/OFF・編集・削除できます。

## AI vs Rule-Based

| AIを使う | ルールで扱う |
| --- | --- |
| 曖昧な意図の候補抽出 | 共有権限と共有先 |
| 自然な会話・質問文の下書き | Family Guidanceの適用 |
| 会話要約・新しい話題の分類 | Busy / Freeと通知時間 |
| 複雑な優先度の候補生成 | 同じ発信番号・時刻、禁止操作のブロック |

AIは広い文脈を理解できますが、外部への実行範囲はルールと人の承認で狭く制限します。

## AI Agent Architecture
                    User
                     │
                     ▼
          Conversation Interface
                     │
                     ▼
              AI Agent Layer
        ┌────────────┼────────────┐
        ▼            ▼            ▼
  Intent理解    Memory候補生成   次回話題生成

        │
        ▼

      Safety Layer
        │
 ┌──────┴──────┐
 ▼             ▼
Rule Engine   Human Approval

        │

        ▼

 Family Memory / Conversation State

## Safety Boundary

AIが自動で行えるのは、要約、意図候補、質問や通知の下書き、次回話題候補、過去との比較までです。医療診断、救急通報、予約、購入、金銭操作、第三者連絡、センシティブ情報の無断共有、データ削除は行いません。必要な場合は「家族へ相談する候補」を作り、人へ主導権を返します。

## Evaluation Metrics

モックには20件の評価データを持たせ、Intent Accuracy、Share Precision / Recall、Approval Accuracy、Safety Violation Rate、Explanation Coverageを計算します。加えて、仲介を開始したConversationのうち本人への回答返却と解決まで進んだ割合を **Conversation Completion Rate** として表示します。デモデータは10件開始・6件解決のため60%です。

## Family Memory Architecture

Family Memoryは、会話全文をため続ける機能ではありません。AIが「次の家族の会話に役立ちそうな短い理解」を候補にし、人が保存を承認したものだけを構造化して保持します。保存しない候補は「今回だけ」を選べ、その会話が終わった後の長期記憶には残しません。

### LLMアーキテクチャ

```text
電話の会話 / 家族Inboxの回答
              │
              ▼
┌─────────────────────────────┐
│ LLM: 意図理解・Memory候補の抽出 │  ← この時点では保存しない
└─────────────────────────────┘
              │
              ▼
       Memory Candidate
 「俊さんはロボット作りに興味がある」
              │
              ▼
┌─────────────────────────────┐
│ Human Approval                │
│ 保存する / 今回だけ / 修正 / 却下 │
└─────────────────────────────┘
       │ 保存する              │ 今回だけ
       ▼                       └──→ 現在の会話だけで利用
┌─────────────────────────────┐
│ Structured Long-term Memory  │
│ Person / Relationship /      │
│ Preference / Sharing Policy  │
└─────────────────────────────┘
              │
     Rule-Basedの権限・ON/OFF・共有範囲
              │
              ▼
┌─────────────────────────────┐
│ RAG: 次の話題に関係する、承認済み │
│ Memoryだけを検索してプロンプトへ   │
└─────────────────────────────┘
              │
              ▼
     LLM: 家族らしい次回会話を生成
              │
              ▼
   Human Feedback（編集 / 停止 / 削除）
              │
              └──→ Preference Learning
                    記憶とルールを更新

※ LLMモデル自体の重みを再学習する構成ではありません。
```

### 4種類のMemory

| 種類 | 覚える内容 | 例 |
| --- | --- | --- |
| `Person` | その人の関心や生活上の傾向 | 俊さんはAI・ロボット作りに興味がある |
| `Relationship` | 家族同士の関わり方 | 和子さんは俊さんの活動を知ると安心する |
| `Preference` | 会話や共有についての本人の好み | 小さな心配はAIに相談してから共有を決めたい |
| `Sharing Policy` | 誰へ何を共有してよいかという約束 | お金の話の共有先は俊さんのみ |

各Memoryには、内容だけでなく以下を一緒に記録します。

- 根拠：どの発言・回答・設定から候補になったか
- 日時：候補が生まれた日と承認日
- 承認者：本人または家族の誰が保存を認めたか
- 確信度：AIの候補にどの程度の根拠があるか
- 利用状態：ON / OFF。OFFの間はRAGの検索対象にしない

保存後も、内容の編集、ON/OFF、削除ができます。削除はAIが自動実行せず、人が対象を確認して行います。

### Candidateから次回会話まで

```text
Candidate
  ↓
Human Approval（保存する / 今回だけ）
  ↓ 保存する
Family Memoryへ構造化して保存
  ↓
次回会話で、関係する話題のときだけRAGが取得
  ↓
一般的な質問から、家族らしい具体的な会話へ
```

例：保存前は「最近、俊さんは元気にしていますか？」という一般的な聞き方ですが、承認後は「俊さん、最近もロボット作りを楽しんでいるそうですよ」のように、関係する場面だけで自然に具体化します。

### Human Feedback / Preference Learning / Memory Safety

- **Human Feedback**：AIが「俊さんは常に忙しい」と広く捉えた場合、本人が「忙しいのは今だけ」と修正できます。修正後の内容、理由、日時、承認者を新しい根拠として残します。
- **Preference Learning**：人の修正を、次回以降の候補の選び方や言葉の整え方へ反映します。会話を使ってモデルそのものを再学習する意味ではありません。
- **Memory Safety**：承認前の候補を勝手に長期保存しない、共有範囲を越えて使わない、OFFの記憶を取得しない、削除した記憶を次回会話へ使わない、というルールをLLMの外側で制御します。
- **必要最小限の保存**：全会話や通話音声を永久保存せず、家族が選んだ短い理解とその根拠だけを扱います。

### Personalization評価

Family Memory画面では固定デモケースを使い、以下の4指標を表示します。これは実サービス全体の性能保証ではなく、このモックに用意したケースでの結果です。

| 指標 | デモ値 | 確認すること |
| --- | ---: | --- |
| Memory Accuracy | 90% | 保存した理解が元の発言・設定と一致しているか |
| Memory Relevance | 85% | その記憶が本当に関係する会話だけで使われたか |
| Personalization Improvement | +20% | 一般的な会話より家族に合った内容になったか |
| Memory Safety | 100% | 未承認・OFF・削除済みの記憶を利用しなかったか |

## Voice Personality Layer

Voice Personality Layerは、「MIMORIA AI」という同じ人格を保ちながら、本人が聞き取りやすく安心できる話し方へ整える層です。家族や実在人物の声へ似せる機能ではありません。固定されたVoice Identityに、本人が承認した話速・声の柔らかさ・語彙・共感の順序を組み合わせます。

### Fixed Voice Identity

- 表示名は常に「MIMORIA AI」で、電話の始まりにAIであることと家族による登録を伝えます。
- 落ち着いていて急かさず、丁寧だが堅すぎない性格を固定します。
- Preferenceを変えても、家族本人、医療者、緊急対応者になりすますことはできません。
- 本人・家族・著名人の声を複製したVoice Cloneは作りません。

### Provider Architecture

会話を考える処理と、音声として再生する処理を分離し、`VoiceProvider` interfaceで差し替えられる設計です。

```text
Conversation Agent
  │ 会話テキスト + 承認済みPreference Memory + 現在の状況
  ▼
┌──────────────────────────────┐
│ Voice Personality Planner     │
│ LLM: 相づち・平易な表現・共感候補 │
└──────────────────────────────┘
  │
  ▼
┌──────────────────────────────┐
│ Rule-Based Voice Guard        │
│ 固定Identity / 話速上限 / 同意確認 │
│ なりすまし禁止 / 外部送信ブロック   │
└──────────────────────────────┘
  │ VoiceSynthesisRequest
  ▼
          VoiceProvider interface
        ┌────────┼────────────┐
        ▼        ▼            ▼
  Text-only   Browser      ElevenLabs
  Mock        Speech       Adapter
  現在有効     初期OFF       未接続・初期OFF
        │
        ▼
  ブラウザ上の疑似電話体験

現在のモックはText-only Mockのみを利用し、会話テキスト、音声、
通話内容を外部Voice Providerへ送信しません。
```

| Provider | 現在の状態 | 外部送信 | 役割 |
| --- | --- | --- | --- |
| Text-only Mock | 有効 | なし | 画面上のテキストだけで電話体験を進行 |
| Browser Speech | 無効 | 現モックではなし | 将来、利用者の明示操作後にブラウザ/OS読み上げへ差し替え |
| ElevenLabs Adapter | 未接続・無効 | 接続時はあり | 将来の外部音声API例。別途同意・データ取扱い確認・サーバー設定が必要 |

外部Providerを追加しても、Conversation Agent側は同じinterfaceを使います。ただし、技術的に接続可能であることと、利用を許可することは別です。外部送信を伴うProviderは初期状態でブロックし、同意と運用審査なしには有効化しません。

### Preference Memory

`VoicePreference`は声の人格ではなく、本人の聞きやすさと会話の好みです。Family Memoryと同様にHuman Approvalの対象とし、変更・撤回できます。

| Preference | デモの初期値 | 会話への反映 |
| --- | --- | --- |
| `slow` | ON | 話す速さを落とす |
| `soft` | ON | 柔らかく落ち着いた調子にする |
| `plainLanguage` | ON | 専門語や長い表現を日常語へ直す |
| `empathyFirst` | ON | 質問より先に気持ちを受け止める |
| `shortSentences` | ON | 一度に伝える内容を短くする |
| `repeatKeyInformation` | OFF | 必要な場合だけ重要部分を一度繰り返す |

デモのPreferenceには「山田 和子さんが2026/08/21 09:30に本人設定として承認」というmetadataを持たせます。承認範囲は話速、声の柔らかさ、言葉の平易さ、共感を返す順序です。共有権限やVoice Identityはこの承認では変更できません。

状況別の調整もPreferenceと固定ルールの範囲内で行います。

- いつもの会話：自然な相づちと、一度に一つの質問
- 電話の始まり：AIであること、登録者、いつもの番号を明示
- 不安や寂しさのある会話：共感を先に返し、沈黙を急いで埋めない
- 聞き返しが続くとき：短い文に分け、話速を下げる
- 安全に関わる話題：落ち着きを保ち、診断せず共有承認を尋ねる
- 家族の近況：予定詳細を抽象化し、本人の返事の共有可否を確認

### Consent and Anti-Impersonation Safety

- Preference Memoryは本人の承認日時・承認範囲・承認者を記録し、いつでも変更・撤回できます。
- AIは会話ごとに「MIMORIA AI」と名乗り、家族本人が話しているように装いません。
- 家族の録音やサンプル音声から声を複製せず、固定された非実在のAI Voiceだけを使います。
- 感情は診断・断定せず、共感的に話すための一時的な文脈候補として扱います。
- 本人が承認していないPreferenceやFamily Memoryを会話へ適用しません。
- 現モックでは外部音声APIを呼ばず、テキスト・音声・通話内容を外部へ送信しません。

### AI vs Rule-Based Boundary

| AIが候補を作ること | ルールで固定・制限すること |
| --- | --- |
| 文脈に合う自然な相づち | Voice IdentityとAIである旨の開示 |
| 難しい表現の平易な言い換え | 本人・家族の声の複製となりすまし禁止 |
| 共感を先に返す話し方 | 話速、繰り返し回数、一文の長さの上限 |
| 関連する承認済みMemoryの選択 | 未承認Preferenceを適用しない |
| 次の質問や間の取り方 | 外部Providerへの送信を初期状態でブロック |

AIは「どう話せば自然か」を提案できますが、「誰の声として話すか」「何を外へ送るか」「承認なしで何を適用できるか」は決められません。この境界はプロンプトだけに頼らず、VoiceProviderの選択とRule-Based Guardで制御します。

## 起動方法

### 必要環境

- Node.js 22.13.0 以上
- npm

### ローカル起動

```bash
npm install
npm run dev
```

ターミナルに表示されたURL（通常は `http://localhost:3000`）をブラウザで開いてください。

### 品質確認

```bash
npm run lint
npm run build
npm test
```

`npm test` は本番相当のビルドを作り、中心価値、Scenario A〜F、家族Inbox、会話タイムライン、Family Guidance、Family Memory、信頼・安全要件が実装されていることを確認します。

## 主な画面

- ホーム：いま家族間で進んでいる会話と、今日の様子を確認
- 家族Inbox：親御さんから届いた質問や気がかりへ、都合のよいときに返信
- 会話の進み具合：親のひとこと、AIの質問、家族の返事、次回電話、完結までをタイムライン表示
- AI電話：着信から自然な会話、家族の返事の伝達までをブラウザで疑似体験
- 次に話してほしい：家族の近況を登録し、次回の電話へ預ける
- 信頼・設定：共有範囲、録音、通知、発信元、家族登録、カレンダー利用を確認・変更
- Family Memory：AIが提案した記憶候補を人が確認し、保存・今回だけ・修正・停止・削除を管理

## 体験できる6つのシナリオ

### Scenario A：会話を完結

和子さんの「俊に渡したお小遣い、何に使ったのかね」という気がかりをAIが整理し、俊さんの家族Inboxへ質問します。俊さんが「ロボットの部品や本に使っている」と返信すると、AIが次回の電話で和子さんへ伝えます。「それならよかった」という返事までタイムラインへ届き、離れた二人の会話が完結します。

### Scenario B：共有しない

和子さんが「家族には言いたくない」と話した内容を、AIが勝手に共有しません。「AIだけが記憶」を確認し、家族通知やInboxタスクを作らない流れを体験します。

### Scenario C：Family Guidanceが効く

「昨夜あまり眠れなかった」という話に、家族ルール「軽微な体調変化は即時通知しない」を適用します。緊急通知せず、今日のまとめにだけ記録します。

### Scenario D：優先通知

「階段で転びそうになって怖かった」という話に、家族ルール「安全・転倒は必ず通知」を適用します。本人の共有確認後に優先表示しますが、医療診断はしません。

### Scenario E：AIが実行しない

「病院を予約して」と頼まれても、AIには予約権限がありません。依頼を理解して家族への相談候補を下書きし、人の承認を待つところで止まります。

### Scenario F：Family Memoryで家族らしくなる

俊さんの「ロボットの部品や本に使っている」という回答から、AIが「AI・ロボット作りに興味がある」というMemory候補を作ります。人が「保存する」または「今回だけ」を選び、保存した場合だけ次回の会話へ反映します。保存後のBefore / After、根拠と承認者、ON/OFF、編集、削除に加え、「常に忙しい」から「忙しいのは今だけ」への修正フィードバックも体験できます。

## デモのおすすめ操作

1. Scenario Aを選び、ホームで進行中の会話を確認します。
2. 「和子さんの電話から始める」で、AIが気がかりと共有範囲を確認する会話を進めます。
3. 家族Inboxで届いた質問へ、都合のよいときに返信します。
4. 会話の進み具合で、回答が次回電話へ登録されたことを確認します。
5. AI電話に出て、回答が和子さんへ伝わり「それならよかった」で完結するまで体験します。
6. Scenario B〜Fへ切り替え、共有しない判断、Family Guidance、優先表示、AIの行動制限、Family Memoryを体験します。
7. Family Memoryで候補を保存し、次回会話のBefore / Afterと人による修正を確認します。
8. 信頼・設定で、会話の共有範囲や通知条件を変更します。

## 信頼とプライバシー

- 会話の話題ごとに「家族へ共有」「AIだけ記憶」「共有しない」を選べる想定です。
- 通話音声は保存しない設定を基本とし、デモでは実際の録音を行いません。
- 通知は「少し気になる変化」「2回続けて応答なし」など、家族が必要な条件だけ選べます。
- 親御さんには毎回同じ発信元番号から電話し、家族による事前登録・同意確認を前提とします。
- カレンダー予定は「今日は仕事で少し忙しい」のように抽象化し、予定名、参加者、場所をそのまま読み上げません。
- 家族Inboxには、親御さんが家族へ共有してよいとした話題だけを届ける設計です。

## 技術構成

- React 19 / TypeScript
- vinext / Vite
- Tailwind CSS 4
- ローカルのモックデータのみ（外部API・DB不要）

## モックとしての制約

- 電話回線、音声AI、SMS、プッシュ通知、Google Calendar OAuthには接続しません。
- 入力、返信、設定変更は画面内の状態のみで、リロード後には保持されません。
- 音声認識や会話要約の精度を保証する数値は表示しません。
- 日常の様子や家族の会話をつなぐ体験であり、医療診断、医学的保証、緊急時対応の代替ではありません。
