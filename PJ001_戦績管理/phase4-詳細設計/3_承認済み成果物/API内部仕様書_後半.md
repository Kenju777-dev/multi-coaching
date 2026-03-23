# API内部仕様書（後半: API-0032〜API-0056）

| 項目 | 内容 |
|------|------|
| プロジェクト名 | Core-Coach（仮） |
| 文書番号 | PJ001-P4-API-002 |
| 版数 | 1.0 |
| 作成日 | 2026-03-08 |
| 対応ステップ | Phase 4 Step 5（API内部仕様） |
| 対象範囲 | API-0032〜API-0056（意識ポイント・情報リソース・戦略メモ・パーティ・イベント・アーカイブ） |

---

## 凡例

- **処理フロー**: 番号付きステップで記述（SEQ-xxxx ID付与、前半 SEQ-0031 の続番）
- **入力検証**: Zodスキーマ（CL-0024〜CL-0029）を参照。追加のビジネスルールのみ補記
- **エラー**: Phase 3 API基本仕様書（PJ001-API-001）で定義済みのHTTPステータス＋エラーコードを踏襲
- **P-1〜P-9反映**: 設計方針・アーキ整合メモ（PJ001-P4-MEMO-001）の解消方針を適用済み
- **共通パターン**: API-0032〜0056 は全て `/api/v1/games/:gameId/` 配下のネストリソース。パスパラメータ `gameId` は全APIで共通検証される

### P-1〜P-9 反映サマリー（本文書に影響する項目）

| ID | 反映内容 |
|----|---------|
| P-1 | party_id を採用（`deckId` 廃止） |
| P-8 | 全IDが `string`（UUID v4） |
| P-9 | PartyItem 型を使用（Deck 廃止） |

### 共通: gameId 検証パターン

全API（API-0032〜API-0056）の処理フロー先頭で以下を実行する:

1. authMiddleware で userId 取得
2. パスパラメータ gameId を `uuidSchema` で検証（P-8）
3. gameRepository.findById(gameId) → 存在確認（NotFoundError: 404）
4. game.user_id !== userId → ForbiddenError（403）

以降の各API処理フローでは、上記ステップを「共通: gameId 検証（ステップ1〜4）」と省略記載する。

---

## 10. 意識ポイントAPI（API-0032〜API-0035）

### サービスクラス: FocusPointService（CL-0036）

依存先: focusPointRepository, gameRepository

---

#### API-0032: GET /api/v1/games/:gameId/focus-points — 意識ポイント一覧取得

- **処理フロー（SEQ-0032）**:
  1. 共通: gameId 検証（ステップ1〜4）
  2. FocusPointService.findAllByGameId(userId, gameId)
  3. focusPointRepository.findAllByGameId(userId, gameId) → ORDER BY CASE priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 WHEN 'low' THEN 3 END ASC, created_at DESC
  4. `{ data: focusPoints[] }` を返却（200）。id は UUID（P-8）

- **入力検証**: パスパラメータ gameId: UUID（P-8）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのゲームにアクセス |
| 404 | `NOT_FOUND` | 指定gameIdのゲームが存在しない |

---

#### API-0033: POST /api/v1/games/:gameId/focus-points — 意識ポイント作成

- **処理フロー（SEQ-0033）**:
  1. 共通: gameId 検証（ステップ1〜4）
  2. `createFocusPointSchema`（CL-0024）でリクエストボディをバリデーション
  3. focusPointRepository.create(userId, gameId, { text, priority, source, completed: false })
  4. `{ data: focusPoint }` を返却（201）

- **入力検証**: `createFocusPointSchema`（CL-0024）
  - text: string 1..500文字
  - priority: enum('high', 'medium', 'low')
  - source: enum('AI', '自分')

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 400 | `VALIDATION_ERROR` | text 空・文字数超過、priority/source 値不正 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのゲームにアクセス |
| 404 | `NOT_FOUND` | 指定gameIdのゲームが存在しない |

---

#### API-0034: PATCH /api/v1/games/:gameId/focus-points/:id — 意識ポイント完了切替

- **処理フロー（SEQ-0034）**:
  1. 共通: gameId 検証（ステップ1〜4）
  2. パスパラメータ id を `uuidSchema` で検証（P-8）
  3. `toggleFocusPointSchema`（CL-0024）でリクエストボディをバリデーション
  4. focusPointRepository.findById(id) → 存在確認（NotFoundError: 404）
  5. focusPoint.user_id !== userId → ForbiddenError（403）
  6. focusPoint.game_id !== gameId → NotFoundError（404、パスの整合性チェック）
  7. focusPointRepository.updateCompleted(id, input.completed)
  8. `{ data: focusPoint }` を返却（200）

- **入力検証**: `toggleFocusPointSchema`（CL-0024）
  - completed: boolean

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 400 | `VALIDATION_ERROR` | completed が boolean でない |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーの意識ポイントを更新 |
| 404 | `NOT_FOUND` | 指定IDの意識ポイントが存在しない、またはgameIdとの整合性不一致 |

---

#### API-0035: DELETE /api/v1/games/:gameId/focus-points/:id — 意識ポイント削除

- **処理フロー（SEQ-0035）**:
  1. 共通: gameId 検証（ステップ1〜4）
  2. パスパラメータ id を `uuidSchema` で検証（P-8）
  3. focusPointRepository.findById(id) → 存在確認（NotFoundError: 404）
  4. focusPoint.user_id !== userId → ForbiddenError（403）
  5. focusPoint.game_id !== gameId → NotFoundError（404）
  6. focusPointRepository.delete(id)（物理削除）
  7. 204 No Content を返却

- **入力検証**: パスパラメータ id: UUID（P-8）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーの意識ポイントを削除 |
| 404 | `NOT_FOUND` | 指定IDの意識ポイントが存在しない |

---

## 11. 情報リソースAPI（API-0036〜API-0039）

### サービスクラス: ResourceService（CL-0037）

依存先: resourceRepository, gameRepository

---

#### API-0036: GET /api/v1/games/:gameId/resources — ゲームリソース一覧取得

- **処理フロー（SEQ-0036）**:
  1. 共通: gameId 検証（ステップ1〜4）
  2. ResourceService.findAllByGameId(userId, gameId)
  3. resourceRepository.findAllByGameId(userId, gameId) → ORDER BY pinned DESC, sort_order ASC NULLS LAST, created_at DESC
  4. `{ data: resources[] }` を返却（200）

- **入力検証**: パスパラメータ gameId: UUID（P-8）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのゲームにアクセス |
| 404 | `NOT_FOUND` | 指定gameIdのゲームが存在しない |

---

#### API-0037: POST /api/v1/games/:gameId/resources — ゲームリソース作成

- **処理フロー（SEQ-0037）**:
  1. 共通: gameId 検証（ステップ1〜4）
  2. `createResourceSchema`（CL-0025）でリクエストボディをバリデーション
  3. resourceRepository.create(userId, gameId, { title, url, category, pinned, emoji, sort_order })
  4. `{ data: resource }` を返却（201）

- **入力検証**: `createResourceSchema`（CL-0025）
  - title: string 1..100文字
  - url: string URL形式、最大2048文字
  - category: enum('攻略サイト', 'ビルドツール', '動画', 'コミュニティ', 'その他')
  - pinned: boolean, default false
  - emoji: string max 10 optional nullable
  - sort_order: int optional nullable

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 400 | `VALIDATION_ERROR` | title 空・文字数超過、url 形式不正、category 値不正 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのゲームにアクセス |
| 404 | `NOT_FOUND` | 指定gameIdのゲームが存在しない |

---

#### API-0038: PUT /api/v1/games/:gameId/resources/:id — ゲームリソース更新

- **処理フロー（SEQ-0038）**:
  1. 共通: gameId 検証（ステップ1〜4）
  2. パスパラメータ id を `uuidSchema` で検証（P-8）
  3. `updateResourceSchema`（CL-0025）でリクエストボディをバリデーション
  4. resourceRepository.findById(id) → 存在確認（NotFoundError: 404）
  5. resource.user_id !== userId → ForbiddenError（403）
  6. resource.game_id !== gameId → NotFoundError（404）
  7. resourceRepository.update(id, { title, url, category, pinned, emoji, sort_order, updated_at: now() })
  8. `{ data: resource }` を返却（200）

- **入力検証**: `updateResourceSchema`（CL-0025、= `createResourceSchema`）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 400 | `VALIDATION_ERROR` | title 空・文字数超過、url 形式不正、category 値不正 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのリソースを更新 |
| 404 | `NOT_FOUND` | 指定IDのリソースが存在しない |

---

#### API-0039: DELETE /api/v1/games/:gameId/resources/:id — ゲームリソース削除

- **処理フロー（SEQ-0039）**:
  1. 共通: gameId 検証（ステップ1〜4）
  2. パスパラメータ id を `uuidSchema` で検証（P-8）
  3. resourceRepository.findById(id) → 存在確認（NotFoundError: 404）
  4. resource.user_id !== userId → ForbiddenError（403）
  5. resource.game_id !== gameId → NotFoundError（404）
  6. resourceRepository.delete(id)（物理削除）
  7. 204 No Content を返却

- **入力検証**: パスパラメータ id: UUID（P-8）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのリソースを削除 |
| 404 | `NOT_FOUND` | 指定IDのリソースが存在しない |

---

## 12. 戦略メモAPI（API-0040〜API-0043）

### サービスクラス: StrategyService（CL-0038）

依存先: strategyRepository, gameRepository

---

#### API-0040: GET /api/v1/games/:gameId/strategies — 戦略メモ一覧取得

- **処理フロー（SEQ-0040）**:
  1. 共通: gameId 検証（ステップ1〜4）
  2. StrategyService.findAllByGameId(userId, gameId)
  3. strategyRepository.findAllByGameId(userId, gameId) → ORDER BY created_at DESC
  4. `{ data: strategies[] }` を返却（200）

- **入力検証**: パスパラメータ gameId: UUID（P-8）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのゲームにアクセス |
| 404 | `NOT_FOUND` | 指定gameIdのゲームが存在しない |

---

#### API-0041: POST /api/v1/games/:gameId/strategies — 戦略メモ作成

- **処理フロー（SEQ-0041）**:
  1. 共通: gameId 検証（ステップ1〜4）
  2. `createStrategySchema`（CL-0026）でリクエストボディをバリデーション
  3. strategyRepository.create(userId, gameId, { title, content, tags })
  4. `{ data: strategy }` を返却（201）

- **入力検証**: `createStrategySchema`（CL-0026）
  - title: string 1..200文字
  - content: string 1..10000文字
  - tags: string[] optional nullable（各要素 1..50文字）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 400 | `VALIDATION_ERROR` | title/content 空・文字数超過 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのゲームにアクセス |
| 404 | `NOT_FOUND` | 指定gameIdのゲームが存在しない |

---

#### API-0042: PUT /api/v1/games/:gameId/strategies/:id — 戦略メモ更新

- **処理フロー（SEQ-0042）**:
  1. 共通: gameId 検証（ステップ1〜4）
  2. パスパラメータ id を `uuidSchema` で検証（P-8）
  3. `updateStrategySchema`（CL-0026）でリクエストボディをバリデーション
  4. strategyRepository.findById(id) → 存在確認（NotFoundError: 404）
  5. strategy.user_id !== userId → ForbiddenError（403）
  6. strategy.game_id !== gameId → NotFoundError（404）
  7. strategyRepository.update(id, { title, content, tags, updated_at: now() })
  8. `{ data: strategy }` を返却（200）

- **入力検証**: `updateStrategySchema`（CL-0026、= `createStrategySchema`）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 400 | `VALIDATION_ERROR` | title/content 空・文字数超過 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーの戦略メモを更新 |
| 404 | `NOT_FOUND` | 指定IDの戦略メモが存在しない |

---

#### API-0043: DELETE /api/v1/games/:gameId/strategies/:id — 戦略メモ削除

- **処理フロー（SEQ-0043）**:
  1. 共通: gameId 検証（ステップ1〜4）
  2. パスパラメータ id を `uuidSchema` で検証（P-8）
  3. strategyRepository.findById(id) → 存在確認（NotFoundError: 404）
  4. strategy.user_id !== userId → ForbiddenError（403）
  5. strategy.game_id !== gameId → NotFoundError（404）
  6. strategyRepository.delete(id)（物理削除）
  7. 204 No Content を返却

- **入力検証**: パスパラメータ id: UUID（P-8）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーの戦略メモを削除 |
| 404 | `NOT_FOUND` | 指定IDの戦略メモが存在しない |

---

## 13. パーティAPI（API-0044〜API-0048）

### サービスクラス: PartyService（CL-0039）

依存先: partyRepository, recordRepository, gameRepository
P-9 解消: Deck は廃止し PartyItem に統合

---

#### API-0044: GET /api/v1/games/:gameId/parties — パーティ一覧取得

- **処理フロー（SEQ-0044）**:
  1. 共通: gameId 検証（ステップ1〜4）
  2. PartyService.findAllByGameId(userId, gameId)
  3. partyRepository.findAllByGameId(userId, gameId) → ORDER BY sort_order ASC NULLS LAST, name ASC
  4. 各パーティの win_rate, match_count は DB に保持済み（PartyService.recalculateStats で更新される）
  5. `{ data: parties[] }` を返却（200）。id は UUID（P-8）、party_id を使用（P-1）

- **入力検証**: パスパラメータ gameId: UUID（P-8）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのゲームにアクセス |
| 404 | `NOT_FOUND` | 指定gameIdのゲームが存在しない |

---

#### API-0045: GET /api/v1/games/:gameId/parties/:id — パーティ詳細取得

- **処理フロー（SEQ-0045）**:
  1. 共通: gameId 検証（ステップ1〜4）
  2. パスパラメータ id を `uuidSchema` で検証（P-8）
  3. PartyService.findById(userId, gameId, id)
  4. partyRepository.findById(id) → 存在確認（NotFoundError: 404）
  5. party.user_id !== userId → ForbiddenError（403）
  6. party.game_id !== gameId → NotFoundError（404）
  7. `{ data: party }` を返却（200）

- **入力検証**: パスパラメータ id: UUID（P-8）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのパーティにアクセス |
| 404 | `NOT_FOUND` | 指定IDのパーティが存在しない |

---

#### API-0046: POST /api/v1/games/:gameId/parties — パーティ作成

- **処理フロー（SEQ-0046）**:
  1. 共通: gameId 検証（ステップ1〜4）
  2. `createPartySchema`（CL-0027）でリクエストボディをバリデーション
  3. partyRepository.create(userId, gameId, { name, description, tags, image_url, deck_code, detailed_memo, sort_order })
  4. 初期値: win_rate = null, match_count = 0（戦績未登録の初期状態）
  5. `{ data: party }` を返却（201）

- **入力検証**: `createPartySchema`（CL-0027、P-9 対応済み）
  - name: string 1..100文字
  - description: string max 500 optional nullable
  - tags: string[] optional nullable（各要素 1..50文字）
  - image_url: string URL形式 max 2048 optional nullable
  - deck_code: string max 100 optional nullable
  - detailed_memo: string max 10000 optional nullable
  - sort_order: int optional nullable

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 400 | `VALIDATION_ERROR` | name 空・文字数超過、URL形式不正 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのゲームにアクセス |
| 404 | `NOT_FOUND` | 指定gameIdのゲームが存在しない |

---

#### API-0047: PUT /api/v1/games/:gameId/parties/:id — パーティ更新

- **処理フロー（SEQ-0047）**:
  1. 共通: gameId 検証（ステップ1〜4）
  2. パスパラメータ id を `uuidSchema` で検証（P-8）
  3. `updatePartySchema`（CL-0027）でリクエストボディをバリデーション
  4. partyRepository.findById(id) → 存在確認（NotFoundError: 404）
  5. party.user_id !== userId → ForbiddenError（403）
  6. party.game_id !== gameId → NotFoundError（404）
  7. partyRepository.update(id, { name, description, tags, image_url, deck_code, detailed_memo, sort_order, updated_at: now() })
  8. 注: win_rate, match_count はユーザー入力で更新しない（recalculateStats で自動更新される）
  9. `{ data: party }` を返却（200）

- **入力検証**: `updatePartySchema`（CL-0027、= `createPartySchema`）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 400 | `VALIDATION_ERROR` | name 空・文字数超過、URL形式不正 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのパーティを更新 |
| 404 | `NOT_FOUND` | 指定IDのパーティが存在しない |

---

#### API-0048: DELETE /api/v1/games/:gameId/parties/:id — パーティ削除

- **処理フロー（SEQ-0048）**:
  1. 共通: gameId 検証（ステップ1〜4）
  2. パスパラメータ id を `uuidSchema` で検証（P-8）
  3. partyRepository.findById(id) → 存在確認（NotFoundError: 404）
  4. party.user_id !== userId → ForbiddenError（403）
  5. party.game_id !== gameId → NotFoundError（404）
  6. db.transaction 内で:
     - recordRepository.clearPartyId(id) で関連戦績の party_id を SET NULL（P-1: party_id 参照整合性維持）
     - partyRepository.delete(id)（物理削除）
  7. 204 No Content を返却

- **入力検証**: パスパラメータ id: UUID（P-8）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのパーティを削除 |
| 404 | `NOT_FOUND` | 指定IDのパーティが存在しない |

---

## 14. イベントAPI（API-0049〜API-0052）

### サービスクラス: EventService（CL-0046）

依存先: eventRepository, gameRepository, recordRepository（削除時の関連処理）

---

#### API-0049: GET /api/v1/games/:gameId/events — 大会/イベント一覧取得

- **処理フロー（SEQ-0049）**:
  1. 共通: gameId 検証（ステップ1〜4）
  2. EventService.findAllByGameId(userId, gameId)
  3. eventRepository.findAllByGameId(userId, gameId) → ORDER BY event_date DESC, created_at DESC
  4. 各イベントに紐付く record_count をサブクエリまたは LEFT JOIN + COUNT で算出（records.event_id = events.id）
  5. `{ data: events[] }` を返却（200）。id は UUID（P-8）

- **入力検証**: パスパラメータ gameId: UUID（P-8）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのゲームにアクセス |
| 404 | `NOT_FOUND` | 指定gameIdのゲームが存在しない |

---

#### API-0050: POST /api/v1/games/:gameId/events — 大会/イベント作成

- **処理フロー（SEQ-0050）**:
  1. 共通: gameId 検証（ステップ1〜4）
  2. `createEventSchema`（CL-0028）でリクエストボディをバリデーション
  3. eventRepository.create(userId, gameId, { event_name, event_date, location, memo })
  4. `{ data: event }` を返却（201）

- **入力検証**: `createEventSchema`（CL-0028）
  - event_name: string 1..200文字
  - event_date: string YYYY-MM-DD形式（dateSchema）
  - location: string max 200 optional nullable
  - memo: string max 2000 optional nullable

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 400 | `VALIDATION_ERROR` | event_name 空・文字数超過、event_date 形式不正 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのゲームにアクセス |
| 404 | `NOT_FOUND` | 指定gameIdのゲームが存在しない |

---

#### API-0051: PUT /api/v1/games/:gameId/events/:id — 大会/イベント更新

- **処理フロー（SEQ-0051）**:
  1. 共通: gameId 検証（ステップ1〜4）
  2. パスパラメータ id を `uuidSchema` で検証（P-8）
  3. `updateEventSchema`（CL-0028）でリクエストボディをバリデーション
  4. eventRepository.findById(id) → 存在確認（NotFoundError: 404）
  5. event.user_id !== userId → ForbiddenError（403）
  6. event.game_id !== gameId → NotFoundError（404）
  7. eventRepository.update(id, { event_name, event_date, location, memo, updated_at: now() })
  8. `{ data: event }` を返却（200）

- **入力検証**: `updateEventSchema`（CL-0028、= `createEventSchema`）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 400 | `VALIDATION_ERROR` | event_name 空・文字数超過、event_date 形式不正 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのイベントを更新 |
| 404 | `NOT_FOUND` | 指定IDのイベントが存在しない |

---

#### API-0052: DELETE /api/v1/games/:gameId/events/:id — 大会/イベント削除

- **処理フロー（SEQ-0052）**:
  1. 共通: gameId 検証（ステップ1〜4）
  2. パスパラメータ id を `uuidSchema` で検証（P-8）
  3. eventRepository.findById(id) → 存在確認（NotFoundError: 404）
  4. event.user_id !== userId → ForbiddenError（403）
  5. event.game_id !== gameId → NotFoundError（404）
  6. db.transaction 内で:
     - recordRepository.clearEventId(id) で関連戦績の event_id を SET NULL
     - eventRepository.delete(id)（物理削除）
  7. 204 No Content を返却

- **入力検証**: パスパラメータ id: UUID（P-8）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのイベントを削除 |
| 404 | `NOT_FOUND` | 指定IDのイベントが存在しない |

---

## 15. アーカイブAPI（API-0053〜API-0056）

### サービスクラス: ArchiveService（CL-0040）

依存先: archiveRepository, gameRepository

---

#### API-0053: GET /api/v1/games/:gameId/archives — アーカイブ一覧取得

- **処理フロー（SEQ-0053）**:
  1. 共通: gameId 検証（ステップ1〜4）
  2. ArchiveService.findAllByGameId(userId, gameId)
  3. archiveRepository.findAllByGameId(userId, gameId) → ORDER BY date DESC, created_at DESC
  4. `{ data: archives[] }` を返却（200）。id は UUID（P-8）

- **入力検証**: パスパラメータ gameId: UUID（P-8）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのゲームにアクセス |
| 404 | `NOT_FOUND` | 指定gameIdのゲームが存在しない |

---

#### API-0054: POST /api/v1/games/:gameId/archives — アーカイブ作成

- **処理フロー（SEQ-0054）**:
  1. 共通: gameId 検証（ステップ1〜4）
  2. `createArchiveSchema`（CL-0029）でリクエストボディをバリデーション
  3. archiveRepository.create(userId, gameId, { title, type, date, summary })
  4. `{ data: archive }` を返却（201）

- **入力検証**: `createArchiveSchema`（CL-0029）
  - title: string 1..200文字
  - type: enum('メモ', 'スクショ', 'リプレイ', '分析')
  - date: string YYYY-MM-DD形式（dateSchema）
  - summary: string max 5000 optional nullable

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 400 | `VALIDATION_ERROR` | title 空・文字数超過、type 値不正、date 形式不正 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのゲームにアクセス |
| 404 | `NOT_FOUND` | 指定gameIdのゲームが存在しない |

---

#### API-0055: PUT /api/v1/games/:gameId/archives/:id — アーカイブ更新

- **処理フロー（SEQ-0055）**:
  1. 共通: gameId 検証（ステップ1〜4）
  2. パスパラメータ id を `uuidSchema` で検証（P-8）
  3. `updateArchiveSchema`（CL-0029）でリクエストボディをバリデーション
  4. archiveRepository.findById(id) → 存在確認（NotFoundError: 404）
  5. archive.user_id !== userId → ForbiddenError（403）
  6. archive.game_id !== gameId → NotFoundError（404）
  7. archiveRepository.update(id, { title, type, date, summary, updated_at: now() })
  8. `{ data: archive }` を返却（200）

- **入力検証**: `updateArchiveSchema`（CL-0029、= `createArchiveSchema`）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 400 | `VALIDATION_ERROR` | title 空・文字数超過、type 値不正、date 形式不正 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのアーカイブを更新 |
| 404 | `NOT_FOUND` | 指定IDのアーカイブが存在しない |

---

#### API-0056: DELETE /api/v1/games/:gameId/archives/:id — アーカイブ削除

- **処理フロー（SEQ-0056）**:
  1. 共通: gameId 検証（ステップ1〜4）
  2. パスパラメータ id を `uuidSchema` で検証（P-8）
  3. archiveRepository.findById(id) → 存在確認（NotFoundError: 404）
  4. archive.user_id !== userId → ForbiddenError（403）
  5. archive.game_id !== gameId → NotFoundError（404）
  6. archiveRepository.delete(id)（物理削除）
  7. 204 No Content を返却

- **入力検証**: パスパラメータ id: UUID（P-8）

- **エラー**:

| HTTP | コード | 条件 |
|:----:|--------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのアーカイブを削除 |
| 404 | `NOT_FOUND` | 指定IDのアーカイブが存在しない |

---

## 16. 共通エラーコード一覧（ERR-xxxx）

全APIで使用されるエラーコードの統一定義。エラーレスポンスの `error.code` フィールドに設定される。

### 16.1 標準エラーコード

| ERR-ID | エラーコード | HTTPステータス | 説明 | 発生条件 |
|--------|-------------|:---:|------|---------|
| ERR-0001 | `VALIDATION_ERROR` | 400 | バリデーションエラー | Zodスキーマ検証失敗、型不正、必須項目欠落、値域外 |
| ERR-0002 | `UNAUTHORIZED` | 401 | 認証エラー | JWT未指定、JWT期限切れ、JWT署名不正 |
| ERR-0003 | `FORBIDDEN` | 403 | 認可エラー | 他ユーザーのリソースへのアクセス・更新・削除 |
| ERR-0004 | `NOT_FOUND` | 404 | リソース不在 | 指定IDのリソースが存在しない、パスパラメータの整合性不一致 |
| ERR-0005 | `CONFLICT` | 409 | 競合エラー | ジャンル名重複、ゲーム名重複、関連リソースが存在する状態での削除 |
| ERR-0006 | `INTERNAL_ERROR` | 500 | サーバー内部エラー | 予期しない例外、DB接続失敗、外部API接続失敗 |

### 16.2 ドメイン固有エラーコード

| ERR-ID | エラーコード | HTTPステータス | 説明 | 発生API |
|--------|-------------|:---:|------|---------|
| ERR-0007 | `AUTH_FAILED` | 401 | 認証失敗（OAuth固有） | API-0002: 認可コード無効、state不一致（CSRF検出） |
| ERR-0008 | `UNPROCESSABLE_ENTITY` | 422 | 処理不能 | API-0010: 条件に合致する戦績が0件、API-0015/0016: 戦績データが5件未満 |

### 16.3 エラーレスポンス形式

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "入力値に誤りがあります",
    "details": [
      {
        "field": "text",
        "message": "意識ポイントのテキストは1〜500文字で入力してください",
        "code": "STRING_LENGTH"
      }
    ]
  }
}
```

### 16.4 エラーコード使用マッピング（後半API）

| API-ID | VALIDATION_ERROR | UNAUTHORIZED | FORBIDDEN | NOT_FOUND | CONFLICT | INTERNAL_ERROR |
|--------|:---:|:---:|:---:|:---:|:---:|:---:|
| API-0032 | - | o | o | o | - | - |
| API-0033 | o | o | o | o | - | - |
| API-0034 | o | o | o | o | - | - |
| API-0035 | - | o | o | o | - | - |
| API-0036 | - | o | o | o | - | - |
| API-0037 | o | o | o | o | - | - |
| API-0038 | o | o | o | o | - | - |
| API-0039 | - | o | o | o | - | - |
| API-0040 | - | o | o | o | - | - |
| API-0041 | o | o | o | o | - | - |
| API-0042 | o | o | o | o | - | - |
| API-0043 | - | o | o | o | - | - |
| API-0044 | - | o | o | o | - | - |
| API-0045 | - | o | o | o | - | - |
| API-0046 | o | o | o | o | - | - |
| API-0047 | o | o | o | o | - | - |
| API-0048 | - | o | o | o | - | - |
| API-0049 | - | o | o | o | - | - |
| API-0050 | o | o | o | o | - | - |
| API-0051 | o | o | o | o | - | - |
| API-0052 | - | o | o | o | - | - |
| API-0053 | - | o | o | o | - | - |
| API-0054 | o | o | o | o | - | - |
| API-0055 | o | o | o | o | - | - |
| API-0056 | - | o | o | o | - | - |

---

## 改訂履歴

| 版数 | 日付 | 変更内容 | 担当 |
|------|------|----------|------|
| 1.0 | 2026-03-08 | 初版作成（API-0032〜API-0056 内部仕様 + 共通エラーコード一覧） | general-purpose |
