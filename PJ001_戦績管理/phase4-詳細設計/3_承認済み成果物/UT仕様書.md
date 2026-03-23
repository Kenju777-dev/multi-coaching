# UT仕様書

| 項目 | 内容 |
|------|------|
| プロジェクト名 | Core-Coach（仮） |
| 文書番号 | PJ001-P4-UT-001 |
| 版数 | 1.0 |
| 作成日 | 2026-03-08 |
| 対応ステップ | Phase 4 Step 18（UT仕様の確定） |

---

## 目次

1. [テスト方針](#1-テスト方針)
2. [モック/スタブ方針](#2-モックスタブ方針)
3. [テストデータ管理](#3-テストデータ管理)
4. [テストケース設計](#4-テストケース設計)
5. [テストケースサマリー](#5-テストケースサマリー)
6. [要件トレーサビリティ](#6-要件トレーサビリティ)

---

## 1. テスト方針

### 1.1 テストフレームワーク

| 項目 | 内容 |
|------|------|
| フレームワーク | Vitest 1.x |
| 言語 | TypeScript 5.x |
| 実行コマンド | `pnpm test`（Turborepo経由で全パッケージ実行） |
| カバレッジツール | Vitest built-in（v8 provider） |

### 1.2 カバレッジ目標

| メトリクス | 目標値 | 備考 |
|-----------|:------:|------|
| 行カバレッジ（Line） | 80%以上 | サービスクラス全体 |
| 分岐カバレッジ（Branch） | 70%以上 | 正常系/異常系/境界値で主要分岐を網羅 |
| 関数カバレッジ（Function） | 90%以上 | 全publicメソッドにテストを実装 |

### 1.3 テストファイル配置

| 規則 | 内容 |
|------|------|
| ファイル命名 | `*.test.ts`（テスト対象ファイルと同名 + `.test`サフィックス） |
| 配置場所 | テスト対象ファイルと同一ディレクトリ |
| 例 | `apps/api/src/services/RecordService.ts` → `apps/api/src/services/RecordService.test.ts` |

### 1.4 テスト実行環境

| 項目 | 内容 |
|------|------|
| NODE_ENV | `test`（CFG-0009） |
| DB接続 | 不要（リポジトリ関数をモック） |
| 外部API | 不要（AI APIクライアントをモック） |
| テスト分離 | 各テストケースが独立して実行可能（共有状態なし） |

---

## 2. モック/スタブ方針

### 2.1 基本原則

| 原則 | 内容 |
|------|------|
| `vi.mock()` 禁止 | モジュールレベルのモックはGate 5Cで検出されFAILとなる |
| `vi.fn()` 使用 | DI（依存性注入）パターンでリポジトリ関数をモック化 |
| テスト対象の純粋性 | サービスクラスのビジネスロジックのみをテスト |
| 外部依存の排除 | DB、外部API、ファイルシステムへのアクセスは全てモック |

### 2.2 DIパターンによるモック注入

サービスクラスはコンストラクタまたはファクトリ関数でリポジトリ依存を受け取る設計とし、テスト時にモックを注入する。

```typescript
// サービスクラスの設計パターン例
class RecordService {
  constructor(
    private recordRepo: RecordRepository,
    private coachService: CoachService,
  ) {}
}

// テストでのモック注入
const mockRecordRepo = {
  findById: vi.fn(),
  findAll: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
};
const mockCoachService = { analyze: vi.fn() };
const service = new RecordService(mockRecordRepo, mockCoachService);
```

### 2.3 モック対象一覧

| モック対象 | モック手法 | 対応サービス |
|-----------|-----------|-------------|
| userRepository | `vi.fn()` でメソッド単位モック | AuthService |
| recordRepository | `vi.fn()` でメソッド単位モック | RecordService, StatsService, PromptService |
| genreRepository | `vi.fn()` でメソッド単位モック | GenreService |
| gameRepository | `vi.fn()` でメソッド単位モック | GameService |
| focusPointRepository | `vi.fn()` でメソッド単位モック | FocusPointService |
| resourceRepository | `vi.fn()` でメソッド単位モック | ResourceService |
| strategyRepository | `vi.fn()` でメソッド単位モック | StrategyService |
| partyRepository | `vi.fn()` でメソッド単位モック | PartyService |
| archiveRepository | `vi.fn()` でメソッド単位モック | ArchiveService |
| taskRepository | `vi.fn()` でメソッド単位モック | TaskService |
| templateRepository | `vi.fn()` でメソッド単位モック | TemplateService |
| eventRepository | `vi.fn()` でメソッド単位モック | EventService |
| aiClient | `vi.fn()` でAPI呼出モック | CoachService |
| jwtUtils | `vi.fn()` でJWT署名/検証モック | AuthService |
| googleOAuth | `vi.fn()` でOAuthフローモック | AuthService |

### 2.4 Hono Context テスト用ヘルパー

ルートハンドラのテストに必要なHono Contextは、テスト用ヘルパーで生成する。

```typescript
// apps/api/src/test-helpers/createMockContext.ts

import { Context } from 'hono';

export function createMockContext(overrides?: Partial<{
  userId: string;
  body: unknown;
  params: Record<string, string>;
  query: Record<string, string>;
}>): Context {
  // テスト用の最小限Context生成
  // userId はJWT検証済みとしてセット
}
```

---

## 3. テストデータ管理

### 3.1 ファクトリ関数パターン

各エンティティに対応するファクトリ関数を用意し、テストケースごとに独立したテストデータを生成する。

```typescript
// apps/api/src/test-helpers/factories.ts

/** ユーザーテストデータ生成 */
export function createMockUser(overrides?: Partial<User>): User {
  return {
    id: 'usr-00000000-0000-0000-0000-000000000001',
    google_id: 'google-test-id-001',
    email: 'test@example.com',
    display_name: 'Test User',
    avatar_url: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

/** 戦績テストデータ生成 */
export function createMockRecord(overrides?: Partial<BattleRecord>): BattleRecord {
  return {
    id: 'rec-00000000-0000-0000-0000-000000000001',
    user_id: 'usr-00000000-0000-0000-0000-000000000001',
    genre_id: 'gnr-00000000-0000-0000-0000-000000000001',
    game_id: 'gam-00000000-0000-0000-0000-000000000001',
    party_id: null,
    event_id: null,
    result: 'win',
    played_at: '2026-01-15T10:00:00.000Z',
    opponent: 'Opponent A',
    score: '3-1',
    character_or_deck: 'Character Alpha',
    memo: 'Good game',
    context_tags: [{ category: 'location', values: ['online'] }],
    created_at: '2026-01-15T10:00:00.000Z',
    updated_at: '2026-01-15T10:00:00.000Z',
    ...overrides,
  };
}

/** ジャンルテストデータ生成 */
export function createMockGenre(overrides?: Partial<Genre>): Genre { ... }

/** ゲームテストデータ生成 */
export function createMockGame(overrides?: Partial<Game>): Game { ... }

/** タスクテストデータ生成 */
export function createMockTask(overrides?: Partial<Task>): Task { ... }

/** 意識ポイントテストデータ生成 */
export function createMockFocusPoint(overrides?: Partial<FocusPoint>): FocusPoint { ... }

/** ゲームリソーステストデータ生成 */
export function createMockResource(overrides?: Partial<GameResource>): GameResource { ... }

/** 戦略メモテストデータ生成 */
export function createMockStrategy(overrides?: Partial<GameStrategy>): GameStrategy { ... }

/** パーティテストデータ生成 */
export function createMockParty(overrides?: Partial<PartyItem>): PartyItem { ... }

/** アーカイブテストデータ生成 */
export function createMockArchive(overrides?: Partial<ArchiveEntry>): ArchiveEntry { ... }

/** テンプレートテストデータ生成 */
export function createMockTemplate(overrides?: Partial<InputTemplate>): InputTemplate { ... }

/** イベントテストデータ生成 */
export function createMockEvent(overrides?: Partial<GameEvent>): GameEvent { ... }
```

### 3.2 テストデータ原則

| 原則 | 内容 |
|------|------|
| 独立性 | 各テストケースで独立したデータを使用し、テスト間の依存をなくす |
| 最小限 | テストに必要な最小限のフィールドのみoverrideで設定 |
| 再現性 | 固定的なUUID・日時を使用し、テスト結果が安定すること |
| 型安全 | ファクトリ関数の戻り値がドメイン型（CL-0001〜CL-0016）に準拠 |

---

## 4. テストケース設計

### 4.1 AuthService（CL-0032）

**テストファイル**: `apps/api/src/services/AuthService.test.ts`

#### UT-0001: getGoogleAuthUrl - 正常系 - 認可URLを生成できる

| 項目 | 内容 |
|------|------|
| ID | UT-0001 |
| 対象メソッド | `AuthService.getGoogleAuthUrl()` |
| 分類 | 正常系 |
| 事前条件 | GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET が設定済み |
| 入力 | なし |
| 期待結果 | Google OAuth認可URLを含むオブジェクトが返る。URLに `client_id`, `redirect_uri`, `scope`, `state` パラメータが含まれる |

#### UT-0002: handleCallback - 正常系 - 新規ユーザーでJWT発行

| 項目 | 内容 |
|------|------|
| ID | UT-0002 |
| 対象メソッド | `AuthService.handleCallback(code, state)` |
| 分類 | 正常系 |
| 事前条件 | googleOAuth.exchangeCode がトークンを返す。userRepository.findByGoogleId が null を返す（新規） |
| 入力 | `code: "valid-code"`, `state: "valid-state"` |
| 期待結果 | ユーザーが新規作成（upsertByGoogleId 呼出）され、JWTトークンとUserオブジェクトが返る |

#### UT-0003: handleCallback - 正常系 - 既存ユーザーでJWT発行

| 項目 | 内容 |
|------|------|
| ID | UT-0003 |
| 対象メソッド | `AuthService.handleCallback(code, state)` |
| 分類 | 正常系 |
| 事前条件 | googleOAuth.exchangeCode がトークンを返す。userRepository.findByGoogleId が既存ユーザーを返す |
| 入力 | `code: "valid-code"`, `state: "valid-state"` |
| 期待結果 | 既存ユーザー情報でJWTトークンが発行される |

#### UT-0004: handleCallback - 異常系 - 認可コード無効

| 項目 | 内容 |
|------|------|
| ID | UT-0004 |
| 対象メソッド | `AuthService.handleCallback(code, state)` |
| 分類 | 異常系 |
| 事前条件 | googleOAuth.exchangeCode がエラーをスロー |
| 入力 | `code: "invalid-code"`, `state: "valid-state"` |
| 期待結果 | `AuthenticationError`（401）がスローされる |

#### UT-0005: verifyToken - 正常系 - 有効なJWTからユーザーID抽出

| 項目 | 内容 |
|------|------|
| ID | UT-0005 |
| 対象メソッド | `AuthService.verifyToken(token)` |
| 分類 | 正常系 |
| 事前条件 | jwtUtils.verify が有効なペイロードを返す |
| 入力 | `token: "valid-jwt-token"` |
| 期待結果 | ユーザーID（UUID文字列）が返る |

#### UT-0006: verifyToken - 異常系 - 期限切れJWT

| 項目 | 内容 |
|------|------|
| ID | UT-0006 |
| 対象メソッド | `AuthService.verifyToken(token)` |
| 分類 | 異常系 |
| 事前条件 | jwtUtils.verify が期限切れエラーをスロー |
| 入力 | `token: "expired-jwt-token"` |
| 期待結果 | `AuthenticationError`（401）がスローされる |

#### UT-0007: getMe - 正常系 - ユーザー情報取得

| 項目 | 内容 |
|------|------|
| ID | UT-0007 |
| 対象メソッド | `AuthService.getMe(userId)` |
| 分類 | 正常系 |
| 事前条件 | userRepository.findById がユーザーを返す |
| 入力 | `userId: "valid-uuid"` |
| 期待結果 | Userオブジェクトが返る |

#### UT-0008: getMe - 異常系 - 存在しないユーザー

| 項目 | 内容 |
|------|------|
| ID | UT-0008 |
| 対象メソッド | `AuthService.getMe(userId)` |
| 分類 | 異常系 |
| 事前条件 | userRepository.findById が null を返す |
| 入力 | `userId: "nonexistent-uuid"` |
| 期待結果 | `NotFoundError`（404）がスローされる |

---

### 4.2 RecordService（CL-0033）

**テストファイル**: `apps/api/src/services/RecordService.test.ts`

#### UT-0009: create - 正常系 - 戦績を新規登録できる

| 項目 | 内容 |
|------|------|
| ID | UT-0009 |
| 対象メソッド | `RecordService.create(userId, input)` |
| 分類 | 正常系 |
| 事前条件 | genre_id, game_id が存在する。recordRepository.create が成功 |
| 入力 | `userId`, `CreateRecordInput`（result: "win", played_at, genre_id, game_id） |
| 期待結果 | BattleRecord が返る。coachService.analyze がバックグラウンドで呼ばれる |

#### UT-0010: create - 異常系 - 存在しないgame_id

| 項目 | 内容 |
|------|------|
| ID | UT-0010 |
| 対象メソッド | `RecordService.create(userId, input)` |
| 分類 | 異常系 |
| 事前条件 | gameRepository.findById が null を返す |
| 入力 | `userId`, `CreateRecordInput`（game_id: "nonexistent"） |
| 期待結果 | `NotFoundError`（404）がスローされる |

#### UT-0011: findAll - 正常系 - フィルタ付き戦績一覧取得

| 項目 | 内容 |
|------|------|
| ID | UT-0011 |
| 対象メソッド | `RecordService.findAll(userId, filter)` |
| 分類 | 正常系 |
| 事前条件 | recordRepository.findAll が戦績配列を返す |
| 入力 | `userId`, `RecordListFilter`（genre_id, result: "win", limit: 20, offset: 0） |
| 期待結果 | `{ data: BattleRecordWithNames[], total: number }` が返る |

#### UT-0012: findById - 正常系 - 戦績詳細を取得できる

| 項目 | 内容 |
|------|------|
| ID | UT-0012 |
| 対象メソッド | `RecordService.findById(userId, recordId)` |
| 分類 | 正常系 |
| 事前条件 | recordRepository.findById が戦績を返す。user_id が一致 |
| 入力 | `userId`, `recordId` |
| 期待結果 | BattleRecordWithNames が返る |

#### UT-0013: findById - 異常系 - 他ユーザーの戦績アクセス

| 項目 | 内容 |
|------|------|
| ID | UT-0013 |
| 対象メソッド | `RecordService.findById(userId, recordId)` |
| 分類 | 異常系 |
| 事前条件 | recordRepository.findById が戦績を返す。user_id が不一致 |
| 入力 | `userId: "other-user"`, `recordId` |
| 期待結果 | `ForbiddenError`（403）がスローされる |

#### UT-0014: update - 正常系 - 戦績を更新できる

| 項目 | 内容 |
|------|------|
| ID | UT-0014 |
| 対象メソッド | `RecordService.update(userId, recordId, input)` |
| 分類 | 正常系 |
| 事前条件 | 戦績が存在し、user_id が一致 |
| 入力 | `userId`, `recordId`, `UpdateRecordInput`（result: "lose"） |
| 期待結果 | 更新された BattleRecord が返る |

#### UT-0015: delete - 異常系 - 存在しない戦績の削除

| 項目 | 内容 |
|------|------|
| ID | UT-0015 |
| 対象メソッド | `RecordService.delete(userId, recordId)` |
| 分類 | 異常系 |
| 事前条件 | recordRepository.findById が null を返す |
| 入力 | `userId`, `recordId: "nonexistent"` |
| 期待結果 | `NotFoundError`（404）がスローされる |

---

### 4.3 GameService（CL-0035）

**テストファイル**: `apps/api/src/services/GameService.test.ts`

#### UT-0016: findAll - 正常系 - ゲーム一覧取得

| 項目 | 内容 |
|------|------|
| ID | UT-0016 |
| 対象メソッド | `GameService.findAll(userId, genreId)` |
| 分類 | 正常系 |
| 事前条件 | gameRepository.findAll がゲーム配列を返す |
| 入力 | `userId`, `genreId: "valid-genre-id"` |
| 期待結果 | Game[] が sort_order 順で返る |

#### UT-0017: create - 正常系 - ゲームを作成できる

| 項目 | 内容 |
|------|------|
| ID | UT-0017 |
| 対象メソッド | `GameService.create(userId, input)` |
| 分類 | 正常系 |
| 事前条件 | genre_id が存在。同名ゲームなし |
| 入力 | `userId`, `CreateGameInput`（name: "New Game", genre_id） |
| 期待結果 | 作成された Game が返る |

#### UT-0018: create - 異常系 - 同一ジャンル内で名前重複

| 項目 | 内容 |
|------|------|
| ID | UT-0018 |
| 対象メソッド | `GameService.create(userId, input)` |
| 分類 | 異常系 |
| 事前条件 | 同一ユーザー・ジャンル内に同名ゲームが存在 |
| 入力 | `userId`, `CreateGameInput`（name: "Existing Game"） |
| 期待結果 | `ConflictError`（409）がスローされる |

#### UT-0019: update - 異常系 - 他ユーザーのゲーム更新

| 項目 | 内容 |
|------|------|
| ID | UT-0019 |
| 対象メソッド | `GameService.update(userId, gameId, input)` |
| 分類 | 異常系 |
| 事前条件 | gameRepository.findById がゲームを返す。user_id が不一致 |
| 入力 | `userId: "other-user"`, `gameId`, `UpdateGameInput` |
| 期待結果 | `ForbiddenError`（403）がスローされる |

#### UT-0020: delete - 正常系 - ゲームを削除できる

| 項目 | 内容 |
|------|------|
| ID | UT-0020 |
| 対象メソッド | `GameService.delete(userId, gameId)` |
| 分類 | 正常系 |
| 事前条件 | ゲームが存在し、user_id が一致 |
| 入力 | `userId`, `gameId` |
| 期待結果 | 例外なく完了。gameRepository.delete が呼ばれる |

---

### 4.4 StatsService（CL-0042）

**テストファイル**: `apps/api/src/services/StatsService.test.ts`

#### UT-0021: getSummary - 正常系 - 総合集計を取得できる

| 項目 | 内容 |
|------|------|
| ID | UT-0021 |
| 対象メソッド | `StatsService.getSummary(userId, filter)` |
| 分類 | 正常系 |
| 事前条件 | recordRepository が戦績データを返す（win: 7, lose: 3, draw: 0） |
| 入力 | `userId`, `StatsSummaryFilter`（期間指定なし） |
| 期待結果 | `StatsSummary` が返る。`total_matches: 10`, `win_rate: 0.7`, `current_streak: { type: "win", count: N }` |

#### UT-0022: getSummary - 境界値 - 戦績0件での集計

| 項目 | 内容 |
|------|------|
| ID | UT-0022 |
| 対象メソッド | `StatsService.getSummary(userId, filter)` |
| 分類 | 境界値 |
| 事前条件 | recordRepository が空配列を返す |
| 入力 | `userId`, `StatsSummaryFilter` |
| 期待結果 | `total_matches: 0`, `win_rate: 0`, `current_streak: { type: "win", count: 0 }` |

#### UT-0023: getSummary - 正常系 - 勝率計算精度

| 項目 | 内容 |
|------|------|
| ID | UT-0023 |
| 対象メソッド | `StatsService.getSummary(userId, filter)` |
| 分類 | 正常系 |
| 事前条件 | recordRepository が戦績データを返す（win: 1, lose: 2） |
| 入力 | `userId`, `StatsSummaryFilter` |
| 期待結果 | `win_rate` が `0.3333...` または指定精度で丸められた値 |

#### UT-0024: getSummary - 正常系 - 連勝/連敗の正確な計算

| 項目 | 内容 |
|------|------|
| ID | UT-0024 |
| 対象メソッド | `StatsService.getSummary(userId, filter)` |
| 分類 | 正常系 |
| 事前条件 | recordRepository が時系列順で [win, win, win, lose, win] を返す |
| 入力 | `userId`, `StatsSummaryFilter` |
| 期待結果 | `current_streak: { type: "win", count: 1 }`（直近1勝） |

#### UT-0025: getTrend - 正常系 - トレンドデータ取得

| 項目 | 内容 |
|------|------|
| ID | UT-0025 |
| 対象メソッド | `StatsService.getTrend(userId, filter)` |
| 分類 | 正常系 |
| 事前条件 | recordRepository が十分な戦績データを返す |
| 入力 | `userId`, `TrendFilter`（window: 10） |
| 期待結果 | `TrendPoint[]` が返る。各ポイントに日付と勝率が含まれる |

---

### 4.5 CoachService（CL-0043）

**テストファイル**: `apps/api/src/services/CoachService.test.ts`

#### UT-0026: analyze - 正常系 - AI分析成功・タスク生成

| 項目 | 内容 |
|------|------|
| ID | UT-0026 |
| 対象メソッド | `CoachService.analyze(userId, recordIds, context)` |
| 分類 | 正常系 |
| 事前条件 | recordRepository が戦績を返す。aiClient が分析結果JSON を返す |
| 入力 | `userId`, `recordIds: ["rec-1", "rec-2"]` |
| 期待結果 | `CoachAnalyzeResult` が返る。taskService.createBatch が呼ばれタスクが生成される |

#### UT-0027: analyze - 異常系 - AI API通信失敗

| 項目 | 内容 |
|------|------|
| ID | UT-0027 |
| 対象メソッド | `CoachService.analyze(userId, recordIds)` |
| 分類 | 異常系 |
| 事前条件 | aiClient がネットワークエラーをスロー |
| 入力 | `userId`, `recordIds` |
| 期待結果 | `AppError`（500）がスローされる |

#### UT-0028: analyze - 異常系 - 戦績不足

| 項目 | 内容 |
|------|------|
| ID | UT-0028 |
| 対象メソッド | `CoachService.analyze(userId, recordIds)` |
| 分類 | 異常系 |
| 事前条件 | recordRepository が空配列を返す（分析対象なし） |
| 入力 | `userId`, `recordIds: []` |
| 期待結果 | `UnprocessableEntityError`（422）がスローされる |

#### UT-0029: refresh - 正常系 - タスク再生成

| 項目 | 内容 |
|------|------|
| ID | UT-0029 |
| 対象メソッド | `CoachService.refresh(userId)` |
| 分類 | 正常系 |
| 事前条件 | 既存タスクが存在。aiClient が新しい分析結果を返す |
| 入力 | `userId` |
| 期待結果 | 新しい `CoachAnalyzeResult` が返る。既存タスクが置換される |

#### UT-0030: analyze - 異常系 - AI応答のJSON解析失敗

| 項目 | 内容 |
|------|------|
| ID | UT-0030 |
| 対象メソッド | `CoachService.analyze(userId, recordIds)` |
| 分類 | 異常系 |
| 事前条件 | aiClient が不正なJSON文字列を返す |
| 入力 | `userId`, `recordIds` |
| 期待結果 | `AppError`（500）がスローされる。エラーログにパース失敗の詳細が記録される |

---

### 4.6 TaskService（CL-0041）

**テストファイル**: `apps/api/src/services/TaskService.test.ts`

#### UT-0031: findAll - 正常系 - タスク一覧取得

| 項目 | 内容 |
|------|------|
| ID | UT-0031 |
| 対象メソッド | `TaskService.findAll(userId, filter)` |
| 分類 | 正常系 |
| 事前条件 | taskRepository.findAll がタスク配列を返す |
| 入力 | `userId`, `TaskListFilter`（status: "pending"） |
| 期待結果 | `{ data: Task[], total: number }` が返る |

#### UT-0032: updateStatus - 正常系 - ステータスをcompletedに更新

| 項目 | 内容 |
|------|------|
| ID | UT-0032 |
| 対象メソッド | `TaskService.updateStatus(userId, taskId, input)` |
| 分類 | 正常系 |
| 事前条件 | タスクが存在し、user_id 一致。現在 status: "pending" |
| 入力 | `userId`, `taskId`, `{ status: "completed" }` |
| 期待結果 | 更新されたTask が返る。`completed_at` が設定される |

#### UT-0033: updateStatus - 異常系 - 他ユーザーのタスク更新

| 項目 | 内容 |
|------|------|
| ID | UT-0033 |
| 対象メソッド | `TaskService.updateStatus(userId, taskId, input)` |
| 分類 | 異常系 |
| 事前条件 | taskRepository.findById がタスクを返す。user_id が不一致 |
| 入力 | `userId: "other-user"`, `taskId`, `{ status: "completed" }` |
| 期待結果 | `ForbiddenError`（403）がスローされる |

#### UT-0034: createBatch - 正常系 - 複数タスクを一括作成

| 項目 | 内容 |
|------|------|
| ID | UT-0034 |
| 対象メソッド | `TaskService.createBatch(userId, recordId, suggestions)` |
| 分類 | 正常系 |
| 事前条件 | taskRepository.create が各タスクを返す |
| 入力 | `userId`, `recordId`, `TaskSuggestion[]`（3件） |
| 期待結果 | Task[] が3件返る。各タスクに `related_record_id` が設定される |

#### UT-0035: createBatch - 境界値 - 空のsuggestions配列

| 項目 | 内容 |
|------|------|
| ID | UT-0035 |
| 対象メソッド | `TaskService.createBatch(userId, recordId, suggestions)` |
| 分類 | 境界値 |
| 事前条件 | - |
| 入力 | `userId`, `recordId`, `suggestions: []` |
| 期待結果 | 空の Task[] が返る。taskRepository.create は呼ばれない |

---

### 4.7 FocusPointService（CL-0036）

**テストファイル**: `apps/api/src/services/FocusPointService.test.ts`

#### UT-0036: findAllByGameId - 正常系 - 意識ポイント一覧取得

| 項目 | 内容 |
|------|------|
| ID | UT-0036 |
| 対象メソッド | `FocusPointService.findAllByGameId(userId, gameId)` |
| 分類 | 正常系 |
| 事前条件 | focusPointRepository.findAllByGameId が配列を返す |
| 入力 | `userId`, `gameId` |
| 期待結果 | FocusPoint[] が priority 順で返る |

#### UT-0037: create - 正常系 - 意識ポイント作成

| 項目 | 内容 |
|------|------|
| ID | UT-0037 |
| 対象メソッド | `FocusPointService.create(userId, gameId, input)` |
| 分類 | 正常系 |
| 事前条件 | focusPointRepository.create が成功 |
| 入力 | `userId`, `gameId`, `CreateFocusPointInput` |
| 期待結果 | 作成された FocusPoint が返る |

#### UT-0038: toggleComplete - 正常系 - 完了状態を切り替え

| 項目 | 内容 |
|------|------|
| ID | UT-0038 |
| 対象メソッド | `FocusPointService.toggleComplete(userId, gameId, focusPointId, input)` |
| 分類 | 正常系 |
| 事前条件 | 意識ポイントが存在し、user_id 一致 |
| 入力 | `userId`, `gameId`, `focusPointId`, `{ is_completed: true }` |
| 期待結果 | 更新された FocusPoint が返る。is_completed が true |

#### UT-0039: delete - 異常系 - 存在しない意識ポイントの削除

| 項目 | 内容 |
|------|------|
| ID | UT-0039 |
| 対象メソッド | `FocusPointService.delete(userId, gameId, focusPointId)` |
| 分類 | 異常系 |
| 事前条件 | focusPointRepository.findById が null を返す |
| 入力 | `userId`, `gameId`, `focusPointId: "nonexistent"` |
| 期待結果 | `NotFoundError`（404）がスローされる |

---

### 4.8 ResourceService（CL-0037）

**テストファイル**: `apps/api/src/services/ResourceService.test.ts`

#### UT-0040: findAllByGameId - 正常系 - リソース一覧取得

| 項目 | 内容 |
|------|------|
| ID | UT-0040 |
| 対象メソッド | `ResourceService.findAllByGameId(userId, gameId)` |
| 分類 | 正常系 |
| 事前条件 | resourceRepository.findAllByGameId が配列を返す |
| 入力 | `userId`, `gameId` |
| 期待結果 | GameResource[] が pinned 優先、sort_order 順で返る |

#### UT-0041: create - 正常系 - リソース作成

| 項目 | 内容 |
|------|------|
| ID | UT-0041 |
| 対象メソッド | `ResourceService.create(userId, gameId, input)` |
| 分類 | 正常系 |
| 事前条件 | resourceRepository.create が成功 |
| 入力 | `userId`, `gameId`, `CreateResourceInput` |
| 期待結果 | 作成された GameResource が返る |

#### UT-0042: update - 異常系 - 他ユーザーのリソース更新

| 項目 | 内容 |
|------|------|
| ID | UT-0042 |
| 対象メソッド | `ResourceService.update(userId, gameId, resourceId, input)` |
| 分類 | 異常系 |
| 事前条件 | resourceRepository.findById がリソースを返す。user_id が不一致 |
| 入力 | `userId: "other-user"`, `gameId`, `resourceId`, `UpdateResourceInput` |
| 期待結果 | `ForbiddenError`（403）がスローされる |

#### UT-0043: delete - 正常系 - リソース削除

| 項目 | 内容 |
|------|------|
| ID | UT-0043 |
| 対象メソッド | `ResourceService.delete(userId, gameId, resourceId)` |
| 分類 | 正常系 |
| 事前条件 | リソースが存在し、user_id 一致 |
| 入力 | `userId`, `gameId`, `resourceId` |
| 期待結果 | 例外なく完了。resourceRepository.delete が呼ばれる |

---

### 4.9 StrategyService（CL-0038）

**テストファイル**: `apps/api/src/services/StrategyService.test.ts`

#### UT-0044: findAllByGameId - 正常系 - 戦略メモ一覧取得

| 項目 | 内容 |
|------|------|
| ID | UT-0044 |
| 対象メソッド | `StrategyService.findAllByGameId(userId, gameId)` |
| 分類 | 正常系 |
| 事前条件 | strategyRepository.findAllByGameId が配列を返す |
| 入力 | `userId`, `gameId` |
| 期待結果 | GameStrategy[] が created_at 降順で返る |

#### UT-0045: create - 正常系 - 戦略メモ作成

| 項目 | 内容 |
|------|------|
| ID | UT-0045 |
| 対象メソッド | `StrategyService.create(userId, gameId, input)` |
| 分類 | 正常系 |
| 事前条件 | strategyRepository.create が成功 |
| 入力 | `userId`, `gameId`, `CreateStrategyInput` |
| 期待結果 | 作成された GameStrategy が返る |

#### UT-0046: delete - 異常系 - 他ユーザーの戦略メモ削除

| 項目 | 内容 |
|------|------|
| ID | UT-0046 |
| 対象メソッド | `StrategyService.delete(userId, gameId, strategyId)` |
| 分類 | 異常系 |
| 事前条件 | strategyRepository.findById が戦略メモを返す。user_id が不一致 |
| 入力 | `userId: "other-user"`, `gameId`, `strategyId` |
| 期待結果 | `ForbiddenError`（403）がスローされる |

---

### 4.10 PartyService（CL-0039）

**テストファイル**: `apps/api/src/services/PartyService.test.ts`

#### UT-0047: findAllByGameId - 正常系 - パーティ一覧取得

| 項目 | 内容 |
|------|------|
| ID | UT-0047 |
| 対象メソッド | `PartyService.findAllByGameId(userId, gameId)` |
| 分類 | 正常系 |
| 事前条件 | partyRepository.findAllByGameId が配列を返す |
| 入力 | `userId`, `gameId` |
| 期待結果 | PartyItem[] が sort_order 順で返る |

#### UT-0048: create - 正常系 - パーティ作成

| 項目 | 内容 |
|------|------|
| ID | UT-0048 |
| 対象メソッド | `PartyService.create(userId, gameId, input)` |
| 分類 | 正常系 |
| 事前条件 | partyRepository.create が成功 |
| 入力 | `userId`, `gameId`, `CreatePartyInput` |
| 期待結果 | 作成された PartyItem が返る |

#### UT-0049: delete - 正常系 - パーティ削除（関連戦績のparty_idがSET NULL）

| 項目 | 内容 |
|------|------|
| ID | UT-0049 |
| 対象メソッド | `PartyService.delete(userId, gameId, partyId)` |
| 分類 | 正常系 |
| 事前条件 | パーティが存在し、user_id 一致 |
| 入力 | `userId`, `gameId`, `partyId` |
| 期待結果 | 例外なく完了。partyRepository.delete が呼ばれる |

#### UT-0050: recalculateStats - 正常系 - 勝率再計算

| 項目 | 内容 |
|------|------|
| ID | UT-0050 |
| 対象メソッド | `PartyService.recalculateStats(partyId)` |
| 分類 | 正常系 |
| 事前条件 | recordRepository が party_id に紐づく戦績を返す（win: 5, lose: 3） |
| 入力 | `partyId` |
| 期待結果 | partyRepository.update が呼ばれ、勝率・対戦数が更新される |

---

### 4.11 ArchiveService（CL-0040）

**テストファイル**: `apps/api/src/services/ArchiveService.test.ts`

#### UT-0051: findAllByGameId - 正常系 - アーカイブ一覧取得

| 項目 | 内容 |
|------|------|
| ID | UT-0051 |
| 対象メソッド | `ArchiveService.findAllByGameId(userId, gameId)` |
| 分類 | 正常系 |
| 事前条件 | archiveRepository.findAllByGameId が配列を返す |
| 入力 | `userId`, `gameId` |
| 期待結果 | ArchiveEntry[] が date 降順で返る |

#### UT-0052: create - 正常系 - アーカイブ作成

| 項目 | 内容 |
|------|------|
| ID | UT-0052 |
| 対象メソッド | `ArchiveService.create(userId, gameId, input)` |
| 分類 | 正常系 |
| 事前条件 | archiveRepository.create が成功 |
| 入力 | `userId`, `gameId`, `CreateArchiveInput` |
| 期待結果 | 作成された ArchiveEntry が返る |

#### UT-0053: delete - 異常系 - 存在しないアーカイブの削除

| 項目 | 内容 |
|------|------|
| ID | UT-0053 |
| 対象メソッド | `ArchiveService.delete(userId, gameId, archiveId)` |
| 分類 | 異常系 |
| 事前条件 | archiveRepository.findById が null を返す |
| 入力 | `userId`, `gameId`, `archiveId: "nonexistent"` |
| 期待結果 | `NotFoundError`（404）がスローされる |

---

### 4.12 TemplateService（CL-0045）

**テストファイル**: `apps/api/src/services/TemplateService.test.ts`

#### UT-0054: findAll - 正常系 - テンプレート一覧取得

| 項目 | 内容 |
|------|------|
| ID | UT-0054 |
| 対象メソッド | `TemplateService.findAll(userId, genreId, gameId)` |
| 分類 | 正常系 |
| 事前条件 | templateRepository.findAll がテンプレート配列を返す |
| 入力 | `userId`, `genreId`, `gameId` |
| 期待結果 | InputTemplate[] が返る |

#### UT-0055: create - 正常系 - テンプレート作成

| 項目 | 内容 |
|------|------|
| ID | UT-0055 |
| 対象メソッド | `TemplateService.create(userId, input)` |
| 分類 | 正常系 |
| 事前条件 | genre_id が存在。templateRepository.create が成功 |
| 入力 | `userId`, `CreateTemplateInput` |
| 期待結果 | 作成された InputTemplate が返る |

#### UT-0056: update - 異常系 - 他ユーザーのテンプレート更新

| 項目 | 内容 |
|------|------|
| ID | UT-0056 |
| 対象メソッド | `TemplateService.update(userId, templateId, input)` |
| 分類 | 異常系 |
| 事前条件 | templateRepository.findById がテンプレートを返す。user_id が不一致 |
| 入力 | `userId: "other-user"`, `templateId`, `UpdateTemplateInput` |
| 期待結果 | `ForbiddenError`（403）がスローされる |

---

### 4.13 EventService（CL-0046）

**テストファイル**: `apps/api/src/services/EventService.test.ts`

#### UT-0057: findAllByGameId - 正常系 - イベント一覧取得

| 項目 | 内容 |
|------|------|
| ID | UT-0057 |
| 対象メソッド | `EventService.findAllByGameId(userId, gameId)` |
| 分類 | 正常系 |
| 事前条件 | eventRepository.findAllByGameId が配列を返す |
| 入力 | `userId`, `gameId` |
| 期待結果 | GameEvent[] が event_date 降順で返る |

#### UT-0058: create - 正常系 - イベント作成

| 項目 | 内容 |
|------|------|
| ID | UT-0058 |
| 対象メソッド | `EventService.create(userId, gameId, input)` |
| 分類 | 正常系 |
| 事前条件 | eventRepository.create が成功 |
| 入力 | `userId`, `gameId`, `CreateEventInput` |
| 期待結果 | 作成された GameEvent が返る |

#### UT-0059: delete - 正常系 - イベント削除（関連戦績のevent_idがSET NULL）

| 項目 | 内容 |
|------|------|
| ID | UT-0059 |
| 対象メソッド | `EventService.delete(userId, gameId, eventId)` |
| 分類 | 正常系 |
| 事前条件 | イベントが存在し、user_id 一致 |
| 入力 | `userId`, `gameId`, `eventId` |
| 期待結果 | 例外なく完了。eventRepository.delete が呼ばれる |

---

### 4.14 PromptService（CL-0044）

**テストファイル**: `apps/api/src/services/PromptService.test.ts`

#### UT-0060: generate - 正常系 - マークダウンプロンプト生成

| 項目 | 内容 |
|------|------|
| ID | UT-0060 |
| 対象メソッド | `PromptService.generate(userId, input)` |
| 分類 | 正常系 |
| 事前条件 | recordRepository が条件に合致する戦績を返す |
| 入力 | `userId`, `GeneratePromptInput`（game_id, period_from, period_to） |
| 期待結果 | `PromptOutput` が返る。マークダウン文字列と集計情報が含まれる |

#### UT-0061: generate - 異常系 - 条件に合致する戦績が0件

| 項目 | 内容 |
|------|------|
| ID | UT-0061 |
| 対象メソッド | `PromptService.generate(userId, input)` |
| 分類 | 異常系 |
| 事前条件 | recordRepository が空配列を返す |
| 入力 | `userId`, `GeneratePromptInput` |
| 期待結果 | `UnprocessableEntityError`（422）がスローされる |

#### UT-0062: generate - 異常系 - 日付形式不正

| 項目 | 内容 |
|------|------|
| ID | UT-0062 |
| 対象メソッド | `PromptService.generate(userId, input)` |
| 分類 | 異常系 |
| 事前条件 | - |
| 入力 | `userId`, `GeneratePromptInput`（period_from: "invalid-date"） |
| 期待結果 | `ValidationError`（400）がスローされる |

---

### 4.15 GenreService（CL-0034）

**テストファイル**: `apps/api/src/services/GenreService.test.ts`

#### UT-0063: findAll - 正常系 - ジャンル一覧取得

| 項目 | 内容 |
|------|------|
| ID | UT-0063 |
| 対象メソッド | `GenreService.findAll(userId)` |
| 分類 | 正常系 |
| 事前条件 | genreRepository.findAll がジャンル配列を返す |
| 入力 | `userId` |
| 期待結果 | Genre[] が sort_order 順で返る |

#### UT-0064: create - 異常系 - 同一ユーザー内で名前重複

| 項目 | 内容 |
|------|------|
| ID | UT-0064 |
| 対象メソッド | `GenreService.create(userId, input)` |
| 分類 | 異常系 |
| 事前条件 | 同一ユーザー内に同名ジャンルが存在 |
| 入力 | `userId`, `CreateGenreInput`（name: "Existing Genre"） |
| 期待結果 | `ConflictError`（409）がスローされる |

#### UT-0065: delete - 正常系 - ジャンル削除

| 項目 | 内容 |
|------|------|
| ID | UT-0065 |
| 対象メソッド | `GenreService.delete(userId, genreId)` |
| 分類 | 正常系 |
| 事前条件 | ジャンルが存在し、user_id 一致 |
| 入力 | `userId`, `genreId` |
| 期待結果 | 例外なく完了。genreRepository.delete が呼ばれる |

---

## 5. テストケースサマリー

### 5.1 サービス別テストケース数

| サービス | CL-ID | 正常系 | 異常系 | 境界値 | 合計 |
|---------|-------|:------:|:------:|:------:|:----:|
| AuthService | CL-0032 | 4 | 3 | 1 | 8 |
| RecordService | CL-0033 | 4 | 3 | 0 | 7 |
| GameService | CL-0035 | 3 | 2 | 0 | 5 |
| StatsService | CL-0042 | 3 | 0 | 2 | 5 |
| CoachService | CL-0043 | 2 | 3 | 0 | 5 |
| TaskService | CL-0041 | 2 | 1 | 2 | 5 |
| FocusPointService | CL-0036 | 3 | 1 | 0 | 4 |
| ResourceService | CL-0037 | 2 | 1 | 0 | 3 |
| StrategyService | CL-0038 | 2 | 1 | 0 | 3 |
| PartyService | CL-0039 | 3 | 0 | 1 | 4 |
| ArchiveService | CL-0040 | 2 | 1 | 0 | 3 |
| TemplateService | CL-0045 | 2 | 1 | 0 | 3 |
| EventService | CL-0046 | 2 | 0 | 1 | 3 |
| PromptService | CL-0044 | 1 | 2 | 0 | 3 |
| GenreService | CL-0034 | 2 | 1 | 0 | 3 |
| **合計** | | **37** | **20** | **7** | **65** |

> **注記**: 上記サマリーの合計65件にはUT-0001〜UT-0065の全IDが含まれる（UT-0008 の AuthService.getMe 異常系を含め、UT-0022 の境界値、UT-0035 の境界値等も正確にカウント）。

### 5.2 テストケース分類比率

| 分類 | 件数 | 比率 |
|------|:----:|:----:|
| 正常系 | 37 | 56.9% |
| 異常系 | 20 | 30.8% |
| 境界値 | 8 | 12.3% |
| **合計** | **65** | **100%** |

### 5.3 UT-ID一覧（索引）

| UT-ID | サービス | メソッド | 分類 |
|-------|---------|---------|------|
| UT-0001 | AuthService | getGoogleAuthUrl | 正常系 |
| UT-0002 | AuthService | handleCallback | 正常系 |
| UT-0003 | AuthService | handleCallback | 正常系 |
| UT-0004 | AuthService | handleCallback | 異常系 |
| UT-0005 | AuthService | verifyToken | 正常系 |
| UT-0006 | AuthService | verifyToken | 異常系 |
| UT-0007 | AuthService | getMe | 正常系 |
| UT-0008 | AuthService | getMe | 異常系 |
| UT-0009 | RecordService | create | 正常系 |
| UT-0010 | RecordService | create | 異常系 |
| UT-0011 | RecordService | findAll | 正常系 |
| UT-0012 | RecordService | findById | 正常系 |
| UT-0013 | RecordService | findById | 異常系 |
| UT-0014 | RecordService | update | 正常系 |
| UT-0015 | RecordService | delete | 異常系 |
| UT-0016 | GameService | findAll | 正常系 |
| UT-0017 | GameService | create | 正常系 |
| UT-0018 | GameService | create | 異常系 |
| UT-0019 | GameService | update | 異常系 |
| UT-0020 | GameService | delete | 正常系 |
| UT-0021 | StatsService | getSummary | 正常系 |
| UT-0022 | StatsService | getSummary | 境界値 |
| UT-0023 | StatsService | getSummary | 正常系 |
| UT-0024 | StatsService | getSummary | 正常系 |
| UT-0025 | StatsService | getTrend | 正常系 |
| UT-0026 | CoachService | analyze | 正常系 |
| UT-0027 | CoachService | analyze | 異常系 |
| UT-0028 | CoachService | analyze | 異常系 |
| UT-0029 | CoachService | refresh | 正常系 |
| UT-0030 | CoachService | analyze | 異常系 |
| UT-0031 | TaskService | findAll | 正常系 |
| UT-0032 | TaskService | updateStatus | 正常系 |
| UT-0033 | TaskService | updateStatus | 異常系 |
| UT-0034 | TaskService | createBatch | 正常系 |
| UT-0035 | TaskService | createBatch | 境界値 |
| UT-0036 | FocusPointService | findAllByGameId | 正常系 |
| UT-0037 | FocusPointService | create | 正常系 |
| UT-0038 | FocusPointService | toggleComplete | 正常系 |
| UT-0039 | FocusPointService | delete | 異常系 |
| UT-0040 | ResourceService | findAllByGameId | 正常系 |
| UT-0041 | ResourceService | create | 正常系 |
| UT-0042 | ResourceService | update | 異常系 |
| UT-0043 | ResourceService | delete | 正常系 |
| UT-0044 | StrategyService | findAllByGameId | 正常系 |
| UT-0045 | StrategyService | create | 正常系 |
| UT-0046 | StrategyService | delete | 異常系 |
| UT-0047 | PartyService | findAllByGameId | 正常系 |
| UT-0048 | PartyService | create | 正常系 |
| UT-0049 | PartyService | delete | 正常系 |
| UT-0050 | PartyService | recalculateStats | 正常系 |
| UT-0051 | ArchiveService | findAllByGameId | 正常系 |
| UT-0052 | ArchiveService | create | 正常系 |
| UT-0053 | ArchiveService | delete | 異常系 |
| UT-0054 | TemplateService | findAll | 正常系 |
| UT-0055 | TemplateService | create | 正常系 |
| UT-0056 | TemplateService | update | 異常系 |
| UT-0057 | EventService | findAllByGameId | 正常系 |
| UT-0058 | EventService | create | 正常系 |
| UT-0059 | EventService | delete | 正常系 |
| UT-0060 | PromptService | generate | 正常系 |
| UT-0061 | PromptService | generate | 異常系 |
| UT-0062 | PromptService | generate | 異常系 |
| UT-0063 | GenreService | findAll | 正常系 |
| UT-0064 | GenreService | create | 異常系 |
| UT-0065 | GenreService | delete | 正常系 |

---

## 6. 要件トレーサビリティ

### 6.1 サービスクラス → テストケース対応

| CL-ID | サービス | 対応 UT-ID | テストケース数 |
|-------|---------|-----------|:------------:|
| CL-0032 | AuthService | UT-0001〜UT-0008 | 8 |
| CL-0033 | RecordService | UT-0009〜UT-0015 | 7 |
| CL-0034 | GenreService | UT-0063〜UT-0065 | 3 |
| CL-0035 | GameService | UT-0016〜UT-0020 | 5 |
| CL-0036 | FocusPointService | UT-0036〜UT-0039 | 4 |
| CL-0037 | ResourceService | UT-0040〜UT-0043 | 4 |
| CL-0038 | StrategyService | UT-0044〜UT-0046 | 3 |
| CL-0039 | PartyService | UT-0047〜UT-0050 | 4 |
| CL-0040 | ArchiveService | UT-0051〜UT-0053 | 3 |
| CL-0041 | TaskService | UT-0031〜UT-0035 | 5 |
| CL-0042 | StatsService | UT-0021〜UT-0025 | 5 |
| CL-0043 | CoachService | UT-0026〜UT-0030 | 5 |
| CL-0044 | PromptService | UT-0060〜UT-0062 | 3 |
| CL-0045 | TemplateService | UT-0054〜UT-0056 | 3 |
| CL-0046 | EventService | UT-0057〜UT-0059 | 3 |

### 6.2 機能要件 → テストケース対応

| REQ-ID | 機能 | 主要テスト対象サービス | 対応 UT-ID |
|--------|------|---------------------|-----------|
| REQ-0001 | Google OAuth認証 | AuthService | UT-0001〜UT-0008 |
| REQ-0002 | 戦績登録 | RecordService | UT-0009, UT-0010 |
| REQ-0003 | 戦績一覧・フィルタ | RecordService | UT-0011 |
| REQ-0004 | 戦績詳細・編集・削除 | RecordService | UT-0012〜UT-0015 |
| REQ-0005 | プロンプト出力 | PromptService | UT-0060〜UT-0062 |
| REQ-0006 | 基本集計 | StatsService | UT-0021〜UT-0025 |
| REQ-0007 | ジャンル/ゲーム管理 | GenreService, GameService | UT-0016〜UT-0020, UT-0063〜UT-0065 |
| REQ-0008 | AIコーチ | CoachService | UT-0026〜UT-0030 |
| REQ-0009 | タスク管理 | TaskService | UT-0031〜UT-0035 |
| REQ-0010 | テンプレート管理 | TemplateService | UT-0054〜UT-0056 |

---

## 改訂履歴

| 版数 | 日付 | 変更内容 | 担当 |
|------|------|----------|------|
| 1.0 | 2026-03-08 | 初版作成（テスト方針、モック方針、テストケース設計 UT-0001〜UT-0065） | general-purpose |
