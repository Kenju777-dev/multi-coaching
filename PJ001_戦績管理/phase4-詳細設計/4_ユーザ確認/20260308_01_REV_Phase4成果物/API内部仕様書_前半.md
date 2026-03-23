# API内部仕様書（前半: API-0001〜API-0031）

| 項目 | 内容 |
|------|------|
| プロジェクト名 | Core-Coach（仮） |
| 文書番号 | PJ001-P4-API-001 |
| 版数 | 1.0 |
| 作成日 | 2026-03-08 |
| 対応ステップ | Phase 4 Step 5（API内部仕様） |
| 対象範囲 | API-0001〜API-0031（認証・戦績・プロンプト・集計・AIコーチ・タスク・ジャンル・ゲーム・テンプレート） |

---

## 凡例

- **処理フロー**: 番号付きステップで記述（SEQ-xxxx ID付与）
- **入力検証**: Zodスキーマ（CL-0017〜CL-0031）を参照。追加のビジネスルールのみ補記
- **エラー**: Phase 3 API基本仕様書（PJ001-API-001）で定義済みのHTTPステータス＋エラーコードを踏襲
- **P-1〜P-9反映**: 設計方針・アーキ整合メモ（PJ001-P4-MEMO-001）の解消方針を適用済み

### P-1〜P-9 反映サマリー（本文書に影響する項目）

| ID | 反映内容 |
|----|---------|
| P-4 | records の score → 単一フィールド `score: string`（`my_score`/`opponent_score` 廃止） |
| P-5 | `character_or_deck` に統一（`character_deck` 廃止） |
| P-6 | auth/me レスポンスの `avatar_url` に統一（`profile_image_url` 廃止） |
| P-7 | tasks.status → `pending` / `in_progress` / `completed`（`todo`/`done` 廃止） |
| P-8 | 全IDが `string`（UUID v4） |
| P-1 | records.party_id（`deckId` 廃止） |
| P-2 | context_tags → `ContextTag[]` 配列形式 |
| P-3 | stats.current_streak → `{ type, count }` ネスト構造 |

---

## 1. 認証API（API-0001〜API-0004）

### サービスクラス: AuthService（CL-0032）

依存先: userRepository, jwtUtils, googleOAuth

---

#### API-0001: POST /api/v1/auth/google — Google OAuth認証開始

- **処理フロー（SEQ-0001）**:
  1. googleOAuth.generateAuthUrl() で state（ランダム文字列）を生成し、セッションストアに保存
  2. Google認可画面URLを構築（client_id, redirect_uri, scope=openid+email+profile, response_type=code, state）
  3. `{ data: { redirect_url } }` を返却（200）

- **入力検証**: なし（リクエストボディなし）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 500 | `INTERNAL_ERROR` | OAuth設定（GOOGLE_CLIENT_ID等）の環境変数未設定 |

---

#### API-0002: GET /api/v1/auth/callback — OAuthコールバック

- **処理フロー（SEQ-0002）**:
  1. `oauthCallbackSchema`（CL-0018）で code, state をバリデーション
  2. セッションストアに保存された state と受信 state を照合 → 不一致なら AuthenticationError
  3. googleOAuth.exchangeCode(code) で Google トークンエンドポイントにPOST → access_token 取得
  4. googleOAuth.getUserInfo(access_token) で Google UserInfo API 呼出 → google_id, email, display_name, avatar_url 取得
  5. userRepository.findByGoogleId(google_id) でユーザー検索
  6. ユーザー未存在 → userRepository.create({ google_id, email, display_name, avatar_url }) で新規登録
  7. ユーザー存在 → userRepository.update(id, { email, display_name, avatar_url }) でプロフィール更新
  8. jwtUtils.sign({ sub: user.id, email }) で JWT（RS256, 有効期限24h）を発行
  9. Set-Cookie: token={JWT}; HttpOnly; Secure; SameSite=Lax を設定
  10. `{ data: { token, user } }` を返却（200）。user.id は UUID（P-8）、avatar_url を使用（P-6）

- **入力検証**: `oauthCallbackSchema`（CL-0018） — code: string.min(1), state: string.min(1)

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 400 | `VALIDATION_ERROR` | code/state パラメータ欠落・空文字 |
| 401 | `AUTH_FAILED` | 認可コード無効、state不一致（CSRF検出） |
| 500 | `INTERNAL_ERROR` | Googleトークンエンドポイント接続失敗 |

---

#### API-0003: POST /api/v1/auth/logout — ログアウト

- **処理フロー（SEQ-0003）**:
  1. authMiddleware で JWT を検証（userId 抽出）
  2. Set-Cookie: token=; HttpOnly; Secure; SameSite=Lax; Max-Age=0 でCookie削除
  3. 204 No Content を返却

- **入力検証**: なし（リクエストボディなし）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |

---

#### API-0004: GET /api/v1/auth/me — 自分のユーザー情報取得

- **処理フロー（SEQ-0004）**:
  1. authMiddleware で JWT を検証 → userId（UUID）取得
  2. AuthService.getMe(userId) → userRepository.findById(userId)
  3. ユーザー未存在 → NotFoundError（404）
  4. `{ data: user }` を返却（200）。avatar_url を使用（P-6）、id は UUID（P-8）

- **入力検証**: なし

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |

---

## 2. 戦績API（API-0005〜API-0009）

### サービスクラス: RecordService（CL-0033）

依存先: recordRepository, genreRepository, gameRepository, coachService（一方向・非同期トリガー）

---

#### API-0005: POST /api/v1/records — 戦績登録

- **処理フロー（SEQ-0005）**:
  1. authMiddleware で userId 取得
  2. `createRecordSchema`（CL-0019）でリクエストボディをバリデーション
  3. genreRepository.findById(input.genre_id) → 存在確認（NotFoundError）
  4. gameRepository.findById(input.game_id) → 存在確認 + genre_id 一致確認（NotFoundError）
  5. input.party_id が指定されている場合 → partyRepository.findById(party_id) で存在確認
  6. db.transaction 内で recordRepository.create({ user_id: userId, ...input }) を実行
  7. トランザクション成功後、バックグラウンドで CoachService.analyzeIfNeeded(userId, game_id) をトリガー（waitUntil パターン、レスポンスをブロックしない）
  8. `{ data: record }` を返却（201）

- **入力検証**: `createRecordSchema`（CL-0019）
  - genre_id, game_id: UUID（P-8）
  - score: string（P-4、単一フィールド、例: "3-1"）
  - character_or_deck: string（P-5）
  - party_id: UUID optional nullable（P-1）
  - context_tags: `ContextTag[]` 配列形式（P-2）
  - played_at: ISO 8601 datetime
  - result: enum('win', 'lose', 'draw')

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 400 | `VALIDATION_ERROR` | 必須項目未入力、型不正、値域外 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 404 | `NOT_FOUND` | genre_id/game_id が存在しない、またはgameがgenreに紐付かない |

---

#### API-0006: GET /api/v1/records — 戦績一覧取得

- **処理フロー（SEQ-0006）**:
  1. authMiddleware で userId 取得
  2. `recordListFilterSchema`（CL-0019）でクエリパラメータをバリデーション
  3. RecordService.findAll(userId, filter) を呼出
  4. recordRepository.findAllByUserId(userId, filter) で WHERE 条件構築:
     - `user_id = :userId`（必須）
     - `genre_id = :genre_id`（指定時）
     - `game_id = :game_id`（指定時）
     - `result = :result`（指定時）
     - `played_at >= :from`（指定時）
     - `played_at <= :to`（指定時）
  5. genres, games テーブルを JOIN して genre_name, game_name を付加
  6. ORDER BY + OFFSET/LIMIT 適用
  7. 別途 COUNT(*) で total 取得
  8. `{ data: records[], pagination: { total, offset, limit } }` を返却（200）

- **入力検証**: `recordListFilterSchema`（CL-0019）
  - genre_id, game_id: UUID optional
  - offset: int >= 0, default 0
  - limit: int 1..100, default 20
  - sort: string, default 'played_at'
  - order: 'asc' | 'desc', default 'desc'

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 400 | `VALIDATION_ERROR` | クエリパラメータ不正 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |

---

#### API-0007: GET /api/v1/records/:id — 戦績詳細取得

- **処理フロー（SEQ-0007）**:
  1. authMiddleware で userId 取得
  2. パスパラメータ id を `uuidSchema` で検証
  3. RecordService.findById(userId, id)
  4. recordRepository.findById(id) + genres/games JOIN
  5. レコード未存在 → NotFoundError（404）
  6. record.user_id !== userId → ForbiddenError（403）
  7. `{ data: record }` を返却（200）

- **入力検証**: パスパラメータ id: UUID（P-8）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーの戦績にアクセス |
| 404 | `NOT_FOUND` | 指定IDの戦績が存在しない |

---

#### API-0008: PUT /api/v1/records/:id — 戦績更新

- **処理フロー（SEQ-0008）**:
  1. authMiddleware で userId 取得
  2. パスパラメータ id を `uuidSchema` で検証
  3. `updateRecordSchema`（CL-0019）でリクエストボディをバリデーション
  4. recordRepository.findById(id) → 存在確認
  5. record.user_id !== userId → ForbiddenError（403）
  6. genreRepository.findById(input.genre_id) → 存在確認
  7. gameRepository.findById(input.game_id) → 存在確認 + genre_id 一致確認
  8. db.transaction 内で recordRepository.update(id, { ...input, updated_at: now() })
  9. party_id が変更された場合 → 旧/新パーティの stats 再計算をバックグラウンドトリガー
  10. `{ data: record }` を返却（200）

- **入力検証**: `updateRecordSchema`（= `createRecordSchema`、全フィールド指定による完全置換）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 400 | `VALIDATION_ERROR` | 必須項目未入力、型不正 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーの戦績を更新 |
| 404 | `NOT_FOUND` | 戦績/genre_id/game_id が存在しない |

---

#### API-0009: DELETE /api/v1/records/:id — 戦績削除

- **処理フロー（SEQ-0009）**:
  1. authMiddleware で userId 取得
  2. パスパラメータ id を `uuidSchema` で検証
  3. recordRepository.findById(id) → 存在確認
  4. record.user_id !== userId → ForbiddenError（403）
  5. record.party_id を控えておく（stats再計算用）
  6. recordRepository.delete(id)（物理削除）
  7. 控えた party_id が存在する場合 → PartyService.recalculateStats(party_id) をバックグラウンドトリガー
  8. 204 No Content を返却

- **入力検証**: パスパラメータ id: UUID（P-8）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーの戦績を削除 |
| 404 | `NOT_FOUND` | 指定IDの戦績が存在しない |

---

## 3. プロンプト出力API（API-0010）

### サービスクラス: PromptService（CL-0033 RecordService 内のメソッドとして実装）

---

#### API-0010: POST /api/v1/prompt/generate — プロンプト生成

- **処理フロー（SEQ-0010）**:
  1. authMiddleware で userId 取得
  2. `generatePromptSchema`（CL-0030）でリクエストボディをバリデーション
  3. recordRepository.findAllByUserId(userId, { genre_id, game_id, from, to }) で対象戦績を取得
  4. 対象戦績が 0件 → UnprocessableEntityError（422）
  5. include_fields に基づいて出力項目をフィルタ（未指定時は全項目）
  6. マークダウン形式のプロンプトテキストを構築:
     - ヘッダ: 期間、総試合数、勝率サマリー
     - テーブル: 戦績一覧（played_at, genre, game, opponent, result, score, character_or_deck, context_tags, memo）
  7. 勝率を計算（wins / total_matches * 100）
  8. `{ data: { markdown, record_count, period: { from, to }, win_rate } }` を返却（200）

- **入力検証**: `generatePromptSchema`（CL-0030）
  - genre_id, game_id: UUID optional nullable
  - from, to: datetime optional nullable
  - include_fields: string[] optional

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 400 | `VALIDATION_ERROR` | 日付形式不正 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 422 | `UNPROCESSABLE_ENTITY` | 条件に合致する戦績が 0件 |

---

## 4. 集計API（API-0011〜API-0014）

### サービスクラス: StatsService（CL-0033 RecordService 内、または独立 StatsService）

---

#### API-0011: GET /api/v1/stats/summary — 総合集計

- **処理フロー（SEQ-0011）**:
  1. authMiddleware で userId 取得
  2. `statsSummaryFilterSchema`（CL-0031）でクエリパラメータをバリデーション
  3. recordRepository.findAllByUserId(userId, filter) で対象戦績を取得
  4. 集計計算:
     - total_matches = COUNT(*)
     - wins = COUNT(result='win'), losses = COUNT(result='lose'), draws = COUNT(result='draw')
     - win_rate = wins / total_matches * 100（小数第1位）
  5. ストリーク計算（played_at 昇順でソートして走査）:
     - max_win_streak, max_lose_streak を算出
     - current_streak: 最新レコードから逆順に同一result連続数を算出 → `{ type, count }`（P-3）
  6. `{ data: StatsSummary }` を返却（200）

- **入力検証**: `statsSummaryFilterSchema`（CL-0031）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |

---

#### API-0012: GET /api/v1/stats/by-genre — ジャンル別集計

- **処理フロー（SEQ-0012）**:
  1. authMiddleware で userId 取得
  2. `periodFilterSchema`（CL-0017）でクエリパラメータをバリデーション
  3. SQL: records を genre_id で GROUP BY し、genres を JOIN
     ```
     SELECT g.id, g.name, COUNT(*), SUM(CASE result='win'), ...
     FROM records r JOIN genres g ON r.genre_id = g.id
     WHERE r.user_id = :userId [AND r.played_at BETWEEN :from AND :to]
     GROUP BY g.id, g.name
     ```
  4. 各ジャンルの win_rate を計算
  5. `{ data: GenreStats[] }` を返却（200）

- **入力検証**: from, to: datetime optional

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |

---

#### API-0013: GET /api/v1/stats/by-game — ゲーム別集計

- **処理フロー（SEQ-0013）**:
  1. authMiddleware で userId 取得
  2. クエリパラメータ（genre_id, from, to）をバリデーション
  3. SQL: records を game_id で GROUP BY し、games + genres を JOIN
     ```
     SELECT ga.id, ga.name, g.id, g.name, COUNT(*), ...
     FROM records r JOIN games ga ON r.game_id = ga.id JOIN genres g ON r.genre_id = g.id
     WHERE r.user_id = :userId [AND r.genre_id = :genre_id] [AND r.played_at BETWEEN :from AND :to]
     GROUP BY ga.id, ga.name, g.id, g.name
     ```
  4. 各ゲームの win_rate を計算
  5. `{ data: GameStats[] }` を返却（200）

- **入力検証**: genre_id: UUID optional, from/to: datetime optional

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |

---

#### API-0014: GET /api/v1/stats/trend — トレンド（直近N戦）

- **処理フロー（SEQ-0014）**:
  1. authMiddleware で userId 取得
  2. `trendFilterSchema`（CL-0031）でクエリパラメータをバリデーション
  3. recordRepository で対象戦績を played_at 昇順で取得（LIMIT last_n）
  4. interval に応じた集計:
     - `match`: 1戦ごとに累積勝率を計算 → points[] に { index, date, cumulative_win_rate, result }
     - `day` / `week`: 日別/週別にグルーピングし、区間内勝率を計算
  5. overall_win_rate を計算
  6. `{ data: { points, total_matches, overall_win_rate } }` を返却（200）

- **入力検証**: `trendFilterSchema`（CL-0031）
  - last_n: int 1..200, default 50
  - interval: 'match' | 'day' | 'week', default 'match'

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 400 | `VALIDATION_ERROR` | last_n が 1未満 or 200超過 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |

---

## 5. AIコーチAPI（API-0015〜API-0016）

### サービスクラス: CoachService（クラス設計書で別途定義予定）

依存先: recordRepository, taskRepository, aiClient（Claude/OpenAI切替: 環境変数）

---

#### API-0015: POST /api/v1/coach/analyze — AI分析・タスク生成

- **処理フロー（SEQ-0015）**:
  1. authMiddleware で userId 取得
  2. リクエストボディ（genre_id, game_id: UUID optional）をバリデーション
  3. recordRepository で対象戦績を取得（genre_id/game_id でフィルタ、直近50件）
  4. 対象戦績が 5件未満 → UnprocessableEntityError（422、分析不可）
  5. プロンプトを構築（戦績データ + コンテキスト情報をマークダウン化）
  6. aiClient.analyze(prompt) で外部AI API 呼出（Claude API / OpenAI API、環境変数で切替）
  7. AI応答をパース → analysis（summary, strengths[], weaknesses[]）+ tasks[]
  8. db.transaction 内で:
     - 各 task を taskRepository.create({ user_id, task_type, title, description, status: 'pending'（P-7）, due_date, generated_at: now() }) で保存
  9. `{ data: { analysis, tasks } }` を返却（200）。task.id は UUID（P-8）、status は 'pending'（P-7）

- **入力検証**: genre_id, game_id: UUID optional

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 422 | `UNPROCESSABLE_ENTITY` | 戦績データが 5件未満 |
| 500 | `INTERNAL_ERROR` | AI API接続失敗（タイムアウト含む） |

---

#### API-0016: POST /api/v1/coach/refresh — タスク再生成

- **処理フロー（SEQ-0016）**:
  1. authMiddleware で userId 取得
  2. リクエストボディ（genre_id, game_id: UUID optional）をバリデーション
  3. db.transaction 内で:
     - taskRepository.deleteByUserId(userId, { genre_id, game_id }) で既存タスクを削除
  4. SEQ-0015 のステップ 3〜8 と同一処理を実行（AI分析 → タスク生成）
  5. `{ data: { analysis, tasks } }` を返却（200）

- **入力検証**: API-0015と同一

- **エラー**: API-0015と同一

---

## 6. タスク管理API（API-0017〜API-0019）

### サービスクラス: TaskService（クラス設計書で別途定義予定）

依存先: taskRepository

---

#### API-0017: GET /api/v1/tasks — タスク一覧取得

- **処理フロー（SEQ-0017）**:
  1. authMiddleware で userId 取得
  2. `taskListFilterSchema`（CL-0020）でクエリパラメータをバリデーション。status 値は `pending` / `in_progress` / `completed`（P-7）
  3. taskRepository.findAllByUserId(userId, filter) で WHERE 条件構築:
     - `user_id = :userId`（必須）
     - `status = :status`（指定時、P-7 値）
     - `task_type = :task_type`（指定時）
  4. デフォルトソート: task_type 優先度（gold > red > blue）→ generated_at DESC
  5. OFFSET/LIMIT 適用、COUNT(*) で total 取得
  6. summary 計算: total_tasks, completed_tasks（status='completed'）, completion_rate
  7. `{ data: tasks[], pagination, summary }` を返却（200）

- **入力検証**: `taskListFilterSchema`（CL-0020）
  - status: enum('pending', 'in_progress', 'completed') optional（P-7）
  - task_type: enum('red', 'blue', 'gold') optional

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |

---

#### API-0018: GET /api/v1/tasks/:id — タスク詳細取得

- **処理フロー（SEQ-0018）**:
  1. authMiddleware で userId 取得
  2. パスパラメータ id を `uuidSchema` で検証（P-8）
  3. taskRepository.findById(id) → 存在確認
  4. task.user_id !== userId → ForbiddenError（403）
  5. `{ data: task }` を返却（200）

- **入力検証**: パスパラメータ id: UUID（P-8）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのタスクにアクセス |
| 404 | `NOT_FOUND` | 指定IDのタスクが存在しない |

---

#### API-0019: PATCH /api/v1/tasks/:id/status — タスクステータス更新

- **処理フロー（SEQ-0019）**:
  1. authMiddleware で userId 取得
  2. パスパラメータ id を `uuidSchema` で検証（P-8）
  3. `updateTaskStatusSchema`（CL-0020）でリクエストボディをバリデーション → status: `pending` | `in_progress` | `completed`（P-7）
  4. taskRepository.findById(id) → 存在確認
  5. task.user_id !== userId → ForbiddenError（403）
  6. ステータス遷移ロジック:
     - status === 'completed' → completed_at = new Date().toISOString()
     - status !== 'completed'（'completed' からの巻き戻し）→ completed_at = null
  7. taskRepository.update(id, { status, completed_at, updated_at: now() })
  8. `{ data: { id, task_type, title, status, completed_at, updated_at } }` を返却（200）

- **入力検証**: `updateTaskStatusSchema`（CL-0020）
  - status: enum('pending', 'in_progress', 'completed')（P-7）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 400 | `VALIDATION_ERROR` | status値が不正 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのタスクを更新 |
| 404 | `NOT_FOUND` | 指定IDのタスクが存在しない |

---

## 7. ジャンルAPI（API-0020〜API-0023）

### サービスクラス: GenreService（CL-0034）

依存先: genreRepository, gameRepository（削除時の関連チェック）

---

#### API-0020: GET /api/v1/genres — ジャンル一覧取得

- **処理フロー（SEQ-0020）**:
  1. authMiddleware で userId 取得
  2. GenreService.findAll(userId)
  3. genreRepository.findAllByUserId(userId) → ORDER BY sort_order ASC NULLS LAST, name ASC
  4. 各ジャンルに紐付く game_count をサブクエリまたは LEFT JOIN + COUNT で算出
  5. `{ data: genres[] }` を返却（200）。id は UUID（P-8）

- **入力検証**: なし

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |

---

#### API-0021: POST /api/v1/genres — ジャンル追加

- **処理フロー（SEQ-0021）**:
  1. authMiddleware で userId 取得
  2. `createGenreSchema`（CL-0021）でリクエストボディをバリデーション
  3. genreRepository.findByUserIdAndName(userId, input.name) で重複チェック → 存在すれば ConflictError（409）
  4. genreRepository.create({ user_id: userId, name: input.name, icon: input.icon, sort_order: input.sort_order })
  5. `{ data: genre }` を返却（201）

- **入力検証**: `createGenreSchema`（CL-0021）
  - name: string 1..50文字
  - icon: string max 50 optional nullable
  - sort_order: int optional nullable

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 400 | `VALIDATION_ERROR` | name 空・文字数超過 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 409 | `CONFLICT` | 同一ユーザー内で name 重複 |

---

#### API-0022: PUT /api/v1/genres/:id — ジャンル更新

- **処理フロー（SEQ-0022）**:
  1. authMiddleware で userId 取得
  2. パスパラメータ id を `uuidSchema` で検証
  3. `updateGenreSchema`（CL-0021）でリクエストボディをバリデーション
  4. genreRepository.findById(id) → 存在確認（NotFoundError）
  5. genre.user_id !== userId → ForbiddenError（403）
  6. genreRepository.findByUserIdAndName(userId, input.name) で重複チェック → 自身以外に存在すれば ConflictError（409）
  7. genreRepository.update(id, { name, icon, sort_order, updated_at: now() })
  8. `{ data: genre }` を返却（200）

- **入力検証**: `updateGenreSchema`（= `createGenreSchema`）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 400 | `VALIDATION_ERROR` | name 空・文字数超過 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのジャンルを更新 |
| 404 | `NOT_FOUND` | 指定IDのジャンルが存在しない |
| 409 | `CONFLICT` | 変更後の name が同一ユーザー内で重複（自身を除く） |

---

#### API-0023: DELETE /api/v1/genres/:id — ジャンル削除

- **処理フロー（SEQ-0023）**:
  1. authMiddleware で userId 取得
  2. パスパラメータ id を `uuidSchema` で検証
  3. genreRepository.findById(id) → 存在確認（NotFoundError）
  4. genre.user_id !== userId → ForbiddenError（403）
  5. recordRepository.countByGenreId(id) → 0 より大きい場合 ConflictError（409、戦績が紐付いている）
  6. db.transaction 内で:
     - gameRepository.deleteByGenreId(id) で配下のゲームを一括削除（CASCADE相当）
     - genreRepository.delete(id)
  7. 204 No Content を返却

- **入力検証**: パスパラメータ id: UUID（P-8）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのジャンルを削除 |
| 404 | `NOT_FOUND` | 指定IDのジャンルが存在しない |
| 409 | `CONFLICT` | 戦績が紐付いているジャンルを削除しようとした |

---

## 8. ゲームAPI（API-0024〜API-0027）

### サービスクラス: GameService（CL-0035）

依存先: gameRepository, genreRepository, recordRepository（削除時の関連チェック）

---

#### API-0024: GET /api/v1/games — ゲーム一覧取得

- **処理フロー（SEQ-0024）**:
  1. authMiddleware で userId 取得
  2. クエリパラメータ genre_id を `uuidSchema` optional でバリデーション
  3. GameService.findAll(userId, genre_id)
  4. gameRepository.findAllByUserId(userId, genre_id) → genres を JOIN して genre_name 付加
  5. ORDER BY sort_order ASC NULLS LAST, name ASC
  6. 各ゲームに紐付く record_count をサブクエリまたは LEFT JOIN + COUNT で算出
  7. `{ data: games[] }` を返却（200）。id, genre_id は UUID（P-8）

- **入力検証**: genre_id: UUID optional

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |

---

#### API-0025: POST /api/v1/games — ゲーム追加

- **処理フロー（SEQ-0025）**:
  1. authMiddleware で userId 取得
  2. `createGameSchema`（CL-0022）でリクエストボディをバリデーション
  3. genreRepository.findById(input.genre_id) → 存在確認（NotFoundError）+ genre.user_id === userId 確認
  4. gameRepository.findByGenreIdAndName(input.genre_id, input.name) で重複チェック → ConflictError（409）
  5. gameRepository.create({ user_id: userId, genre_id: input.genre_id, name: input.name, icon: input.icon, sort_order: input.sort_order })
  6. `{ data: game }` を返却（201）

- **入力検証**: `createGameSchema`（CL-0022）
  - genre_id: UUID
  - name: string 1..100文字
  - icon: string max 50 optional nullable
  - sort_order: int optional nullable

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 400 | `VALIDATION_ERROR` | name 空・文字数超過 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 404 | `NOT_FOUND` | genre_id が存在しない |
| 409 | `CONFLICT` | 同一ジャンル内で name 重複 |

---

#### API-0026: PUT /api/v1/games/:id — ゲーム更新

- **処理フロー（SEQ-0026）**:
  1. authMiddleware で userId 取得
  2. パスパラメータ id を `uuidSchema` で検証
  3. `updateGameSchema`（CL-0022）でリクエストボディをバリデーション
  4. gameRepository.findById(id) → 存在確認（NotFoundError）
  5. game.user_id !== userId → ForbiddenError（403）
  6. gameRepository.findByGenreIdAndName(game.genre_id, input.name) で重複チェック → 自身以外に存在すれば ConflictError（409）
  7. gameRepository.update(id, { name, icon, sort_order, updated_at: now() })
  8. `{ data: game }` を返却（200）

- **入力検証**: `updateGameSchema`（CL-0022）
  - name: string 1..100文字
  - icon: string max 50 optional nullable
  - sort_order: int optional nullable
  - 注: updateGameSchema には genre_id を含まない（ゲームのジャンル変更は不可）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 400 | `VALIDATION_ERROR` | name 空・文字数超過 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのゲームを更新 |
| 404 | `NOT_FOUND` | 指定IDのゲームが存在しない |
| 409 | `CONFLICT` | 変更後の name が同一ジャンル内で重複（自身を除く） |

---

#### API-0027: DELETE /api/v1/games/:id — ゲーム削除

- **処理フロー（SEQ-0027）**:
  1. authMiddleware で userId 取得
  2. パスパラメータ id を `uuidSchema` で検証
  3. gameRepository.findById(id) → 存在確認（NotFoundError）
  4. game.user_id !== userId → ForbiddenError（403）
  5. recordRepository.countByGameId(id) → 0 より大きい場合 ConflictError（409、戦績が紐付いている）
  6. db.transaction 内で:
     - focusPointRepository.deleteByGameId(id)
     - resourceRepository.deleteByGameId(id)
     - strategyRepository.deleteByGameId(id)
     - partyRepository.deleteByGameId(id)
     - eventRepository.deleteByGameId(id)
     - archiveRepository.deleteByGameId(id)
     - templateRepository.deleteByGameId(id)
     - gameRepository.delete(id)
  7. 204 No Content を返却

- **入力検証**: パスパラメータ id: UUID（P-8）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのゲームを削除 |
| 404 | `NOT_FOUND` | 指定IDのゲームが存在しない |
| 409 | `CONFLICT` | 戦績が紐付いているゲームを削除しようとした |

---

## 9. テンプレートAPI（API-0028〜API-0031）

### サービスクラス: TemplateService（クラス設計書で別途定義予定）

依存先: templateRepository, genreRepository, gameRepository

---

#### API-0028: GET /api/v1/templates — テンプレート一覧取得

- **処理フロー（SEQ-0028）**:
  1. authMiddleware で userId 取得
  2. クエリパラメータ genre_id, game_id を `uuidSchema` optional でバリデーション
  3. templateRepository.findAllByUserId(userId, { genre_id, game_id }) で WHERE 条件構築
  4. ORDER BY template_name ASC
  5. `{ data: templates[] }` を返却（200）

- **入力検証**: genre_id, game_id: UUID optional

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |

---

#### API-0029: POST /api/v1/templates — テンプレート作成

- **処理フロー（SEQ-0029）**:
  1. authMiddleware で userId 取得
  2. `createTemplateSchema`（CL-0023）でリクエストボディをバリデーション
  3. genreRepository.findById(input.genre_id) → 存在確認（NotFoundError）+ user_id 一致確認
  4. input.game_id が指定されている場合:
     - gameRepository.findById(input.game_id) → 存在確認
     - game.genre_id === input.genre_id を確認（不一致なら ValidationError）
  5. templateRepository.create({ user_id: userId, genre_id, game_id, template_name, options_schema })
  6. `{ data: template }` を返却（201）

- **入力検証**: `createTemplateSchema`（CL-0023）
  - genre_id: UUID
  - game_id: UUID optional nullable
  - template_name: string 1..100文字
  - options_schema: { categories: [{ name: 1..50, type: 'single'|'multi', options: string[] min1 }] min1 }

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 400 | `VALIDATION_ERROR` | template_name 空、options_schema 構造不正 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 404 | `NOT_FOUND` | genre_id/game_id が存在しない |

---

#### API-0030: PUT /api/v1/templates/:id — テンプレート更新

- **処理フロー（SEQ-0030）**:
  1. authMiddleware で userId 取得
  2. パスパラメータ id を `uuidSchema` で検証
  3. `updateTemplateSchema`（CL-0023）でリクエストボディをバリデーション
  4. templateRepository.findById(id) → 存在確認（NotFoundError）
  5. template.user_id !== userId → ForbiddenError（403）
  6. templateRepository.update(id, { template_name, options_schema, updated_at: now() })
  7. `{ data: template }` を返却（200）

- **入力検証**: `updateTemplateSchema`（CL-0023）
  - template_name: string 1..100文字
  - options_schema: createTemplateSchema と同一構造

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 400 | `VALIDATION_ERROR` | template_name 空、options_schema 構造不正 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのテンプレートを更新 |
| 404 | `NOT_FOUND` | 指定IDのテンプレートが存在しない |

---

#### API-0031: DELETE /api/v1/templates/:id — テンプレート削除

- **処理フロー（SEQ-0031）**:
  1. authMiddleware で userId 取得
  2. パスパラメータ id を `uuidSchema` で検証
  3. templateRepository.findById(id) → 存在確認（NotFoundError）
  4. template.user_id !== userId → ForbiddenError（403）
  5. templateRepository.delete(id)（物理削除）
  6. 204 No Content を返却

- **入力検証**: パスパラメータ id: UUID（P-8）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのテンプレートを削除 |
| 404 | `NOT_FOUND` | 指定IDのテンプレートが存在しない |

---

## 改訂履歴

| 版数 | 日付 | 変更内容 | 担当 |
|------|------|----------|------|
| 1.0 | 2026-03-08 | 初版作成（API-0001〜API-0031 内部仕様） | general-purpose |
