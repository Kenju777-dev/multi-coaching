# タスク指示書: プロトタイプUI統合 + FE-BE接続修正

## メタデータ
- タスクID: Task-DEV-002
- 発行元: NickQ-system（ユーザー手動連携）
- タスク種別: development（大幅修正）
- 優先度: 最高
- 発行日時: 2026-03-09

---

## 背景と目的

NickQ-devで開発されたCore-Coachの**フロントエンドが、Phase 3で作成済みのプロトタイプUIを参照せずに独自実装されている**。
そのため、プロトタイプで実現していた**高品質なUI（ダイアゴナルプログレスバー、ピンUI、ダークテーマ、グラスモーフィズム等）が失われている**。

さらに、コードレビューで**FE-BE間の接続に7件のMajor Issue**が検出されている。

本タスクでは以下を実施する:
1. **プロトタイプUIの移植・統合** — プロトタイプのテンプレート・コンポーネント・スタイルをNickQ-devのフロントエンドに統合
2. **FE-BE接続の全面修正** — 7件のMajor Issue + 10件のMinor Issueを解消
3. **バックエンドAPIとの正常接続** — 全画面がバックエンドAPIと正しく通信できる状態にする

---

## プロトタイプの場所

```
C:\Users\當山竜也\Desktop\アプリ開発\NickQ-prototype\projects\core-coach\src\
```

## 現在の開発コードの場所

```
C:\Users\當山竜也\Desktop\アプリ開発\NickQ-dev\projects\core-coach\src\
├── backend/   ← バックエンド（変更最小限）
└── frontend/  ← フロントエンド（大幅修正対象）
```

---

## Part 1: プロトタイプから移植すべきもの

### 1-1. デザインシステム（最優先）

プロトタイプの `tailwind.config.ts` からカラーパレットとCSS変数を移植すること。

**プロトタイプのカラーパレット（必須）:**

```typescript
colors: {
  bg: {
    primary: "#0F0F1A",    // ダークバックグラウンド
    secondary: "#1A1A2E",  // カードなど
    tertiary: "#2A2A4A",   // 枠線・分割線
  },
  accent: {
    cyan: "#00D4FF",       // メインアクセント
    purple: "#7B2FBE",     // FABボタン
    pink: "#FF4081",       // サブアクセント
  },
  task: {
    red: "#FF4444",        // 弱点克服タスク
    blue: "#4488FF",       // 基礎練習タスク
    gold: "#FFD700",       // 大会準備タスク
  },
  result: {
    win: "#00FF88",
    lose: "#FF4444",
    draw: "#888888",
  },
  text: {
    primary: "#E0E0E0",
    secondary: "#8888AA",
    muted: "#666688",
  },
}
```

**プロトタイプのCSS特殊効果（globals.css から移植）:**
- `zabuton-dark/standard/light` — グラスモーフィズム（backdrop-filter: blur）
- `vignette` — ログイン画面の周辺ダークグラデーション
- `diagonal-bar` / `diagonal-bar-fill` — 斜線プログレスバー（skewX-15deg）
- `frosted-glass` — フロストガラス効果

**対象ファイル（プロトタイプ）:**
- `NickQ-prototype/.../src/app/globals.css`
- `NickQ-prototype/.../tailwind.config.ts`

### 1-2. 共通コンポーネント（4個 — 全て移植）

以下のプロトタイプコンポーネントをNickQ-devの `src/frontend/src/components/shared/` に移植・統合する。
NickQ-devに同名コンポーネントが既にある場合は**プロトタイプ版で上書き**し、APIフック呼び出しを追加する。

| # | プロトタイプファイル | 説明 | 移植先 |
|---|---------------------|------|--------|
| 1 | `components/BottomNav.tsx` (2.4KB) | 5タブ下部ナビ（ホーム/タスク/+FAB/集計/管理） | `components/layout/BottomNav.tsx` |
| 2 | `components/DiagonalProgress.tsx` (1.1KB) | 斜線プログレスバー（skewX-15deg, 勝率色分け） | `components/shared/DiagonalProgress.tsx` |
| 3 | `components/TaskCard.tsx` (3.9KB) | AIタスクカード（左4pxボーダー、展開可能） | `components/shared/TaskCard.tsx` |
| 4 | `components/ResultBadge.tsx` (722B) | 勝敗バッジ（WIN/LOSE/DRAW） | `components/shared/ResultBadge.tsx` |

### 1-3. テンプレート（11個 — プロトタイプUIをベースに実API接続を追加）

プロトタイプのテンプレートは**モックデータで動作する完成度の高いUI**である。
NickQ-devのページファイル（`app/*/page.tsx`）を修正し、**プロトタイプのUI構造・レイアウト・スタイルを採用**した上で、**モックデータの代わりに実APIフック（useRecords, useGames等）からデータを取得**するように書き換える。

**作業方針: 各ページについて以下の手順で修正**
1. プロトタイプのテンプレートファイルを読む
2. プロトタイプのUI構造・レイアウト・デザインクラスをNickQ-devのページに移植
3. モックデータのimportを削除し、NickQ-devのhooks（useRecords等）に置き換え
4. API応答の型とプロトタイプの型の差分を吸収するアダプタを書く

| # | プロトタイプテンプレート | サイズ | NickQ-dev対象ページ | 主な修正内容 |
|---|------------------------|--------|---------------------|-------------|
| 1 | `HomeTemplate.tsx` | 7.1KB | `app/page.tsx` | ゲームグリッド+タスク+戦績レイアウトを移植 |
| 2 | `LoginTemplate.tsx` | 3.1KB | `app/login/page.tsx` | Google OAuthボタン+背景装飾+vignette |
| 3 | **`GameDashboardTemplate.tsx`** | **33KB** | `app/games/[gameId]/page.tsx` + `components/game-dashboard/*.tsx` | **7タブシステム完全移植（最重要）** |
| 4 | `GameHomeTemplate.tsx` | 36KB | （GameDashboardに統合） | 意識/戦略/戦績/設定の4タブ要素を参照 |
| 5 | `RecordNewTemplate.tsx` | 18KB | `app/records/new/page.tsx` | **5ステップウィザードフロー**（ピンUI入力）を移植 |
| 6 | `RecordDetailTemplate.tsx` | 7.1KB | `app/records/[id]/page.tsx` | 戦績詳細表示+編集+削除 |
| 7 | `PartyDetailTemplate.tsx` | 5.5KB | `app/games/[gameId]/parties/[partyId]/page.tsx` | デッキコード+メモ+戦績表示 |
| 8 | `TasksTemplate.tsx` | 6.7KB | `app/tasks/page.tsx` | ステータス/カテゴリフィルター+TaskCard使用 |
| 9 | `StatsTemplate.tsx` | 8.7KB | `app/stats/page.tsx` | 期間選択+ジャンル/ゲーム別集計+DiagonalProgress |
| 10 | `SettingsTemplate.tsx` | 7.9KB | `app/manage/page.tsx` | ジャンル/ゲーム/テンプレートCRUD |
| 11 | `PromptTemplate.tsx` | 6.6KB | `app/prompt/page.tsx` | フィルター+プレビュー+コピー機能 |

### 1-4. ユーティリティ関数

プロトタイプの `lib/utils.ts` から以下の関数を移植:
- `getResultColor()` — 勝敗色コード
- `getResultLabel()` — 勝敗ラベル（WIN/LOSE/DRAW）
- `getTaskTypeColor()` — タスク種別色
- `getTaskTypeLabel()` — タスク種別ラベル（弱点克服/基礎練習/大会準備）
- `getTaskTypeBg()` — タスク種別背景色
- `getWinRateColor()` — 勝率に応じた色

### 1-5. 型定義

プロトタイプの `types/entities.ts` を参照し、NickQ-devの `types/index.ts` にない型を追加:
- `ResultType = "win" | "lose" | "draw"`
- `TaskType = "red" | "blue" | "gold"`
- `GameNote` （type: "awareness" | "strategy"）
- `GameResource` の `pinned: boolean` フィールド

---

## Part 2: FE-BE接続 Major Issue修正（7件 — 全て必須）

### F-01: レスポンス形式の不一致（最重要）

**問題**: FEのapiClientが `{ success: boolean, data: T }` を期待しているが、BEは `{ data: T }` のみ返す

**修正方法（BE側を修正）:**
BEの全ルートのレスポンスを `{ success: true, data: T }` 形式に統一する。

```typescript
// Before (backend)
return c.json({ data: result });

// After (backend)
return c.json({ success: true, data: result });
```

**対象**: `src/backend/src/routes/*.ts` の全15ファイル

### F-02: HTTPメソッド不一致（PATCH vs PUT）

**問題**: FEはPATCH、BEはPUTで定義されている更新系エンドポイント

**修正方法（BE側を修正）:**
Phase 4 API内部仕様書を確認し、仕様に合わせてBEのルート定義を修正する。
**API内部仕様書の定義: `PUT`** → BEはPUTのまま、**FEのhooksをPUTに修正**

**対象エンドポイント（7箇所）:**
1. `PUT /records/:id` — FEの useRecords の updateRecord を `apiClient.put()` に変更
2. `PUT /genres/:id` — FEの useGenres の updateGenre を `apiClient.put()` に変更
3. `PUT /games/:id` — FEの useGames の updateGame を `apiClient.put()` に変更
4. `PUT /games/:gameId/parties/:id` — useGameData の updateParty を修正
5. `PUT /games/:gameId/events/:id` — useGameData の updateEvent を修正
6. `PUT /games/:gameId/resources/:id` — useGameData の updateResource を修正
7. `PUT /games/:gameId/strategies/:id` — useGameData の updateStrategy を修正

**FEの api-client.ts に `put()` メソッドが不足している場合は追加する（F-06も同時解決）**

### F-03: 統計APIパス不一致

**問題**: FE `/stats/genres` → BE `/stats/by-genre`

**修正方法（FE側を修正）:**

```typescript
// useStats.ts
// Before
apiClient.get('/stats/genres')
apiClient.get('/stats/games')

// After
apiClient.get('/stats/by-genre')
apiClient.get('/stats/by-game')
```

### F-04: AIコーチAPIパス不一致

**問題**: FE `/tasks/analyze` → BE `/coach/analyze`

**修正方法（FE側を修正）:**

```typescript
// Before
apiClient.post('/tasks/analyze', payload)

// After
apiClient.post('/coach/analyze', payload)
```

### F-05: プロンプト生成API不一致

**問題**: FE `GET /prompt` → BE `POST /prompt/generate`

**修正方法（FE側を修正）:**

```typescript
// Before
apiClient.get('/prompt', params)

// After
apiClient.post('/prompt/generate', body)
```

### F-06: apiClient.put() メソッド未実装

**問題**: FEのapiClientに `put()` メソッドが存在しない

**修正方法:**

```typescript
// src/frontend/src/lib/api-client.ts に追加
async put<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${this.baseUrl}${path}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...this.getAuthHeaders() },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new ApiError(res.status, await res.text());
  return res.json();
}
```

### F-07: ページネーションパラメータ不一致

**問題**: FEは `page/per_page`、BEは `offset/limit`

**修正方法（FE側を修正）:**

```typescript
// Before
apiClient.get('/records', { page: 1, per_page: 20 })

// After
apiClient.get('/records', { offset: 0, limit: 20 })

// ページ番号からoffsetへの変換ヘルパー
const toOffset = (page: number, perPage: number) => (page - 1) * perPage;
```

---

## Part 3: FE-BE接続 Minor Issue修正（10件）

### F-08: PaginatedResponse 型不一致
FEの `items` → BEの `data` に合わせる

### F-09: タスクステータス更新パス
FE: `PATCH /tasks/:id` → `PATCH /tasks/:id/status`

### F-10: アーカイブ更新メソッド
FE: PATCH → PUT（仕様準拠）

### F-11: Party型フィールド不一致
FEのParty型にBE側の `win_rate`, `match_count`, `deck_code`, `detailed_memo` フィールドを追加

### F-12: ContextTag型不一致
FEのContextTag型をBEのJSONB構造に合わせる

### F-13: PromptOutput型不一致
FE: `content` → BE: `markdown` フィールドに合わせる

### F-14: Stats型不一致
FEのStats型をBEのレスポンス構造に合わせる

### F-15: manage/page.tsx 424行超過
コンポーネント分割でファイルサイズを削減（必須ではないが推奨）

### F-16: DRY違反
stats計算ロジックの重複を解消

### F-17: coach.service.ts モック
AI分析のモック実装に「モックである」ことの明示コメントを追加

---

## Part 4: GameDashboard 7タブの詳細移植ガイド

**最重要コンポーネント**。プロトタイプの `GameDashboardTemplate.tsx` (33KB) が完成形。

### タブ構成と対応するAPIフック

| # | タブID | タブ名 | アイコン | プロトタイプのセクション | NickQ-devコンポーネント | 使用APIフック |
|---|--------|--------|---------|----------------------|----------------------|-------------|
| 1 | `focus` | 意識 | Trophy | FocusPointsSection | FocusPointsTab.tsx | `useGameData().focusPoints` |
| 2 | `info` | 情報 | BookOpen | ResourcesSection（ピンUI） | ResourcesTab.tsx | `useGameData().resources` |
| 3 | `strategy` | 戦略 | Swords | StrategiesSection | StrategiesTab.tsx | `useGameData().strategies` |
| 4 | `party` | party | Users | PartiesSection | PartiesTab.tsx | `useGameData().parties` |
| 5 | `records` | 戦績 | FileText | RecordsSection | RecordsTab.tsx | `useRecords()` (gameIdフィルタ) |
| 6 | `archive` | アーカイブ | Archive | ArchiveSection | （新規作成要） | `useGameData().archives` |
| 7 | `settings` | 設定 | Settings | SettingsSection | （新規作成要） | `useGameData().templates` |

### ピンUI（情報タブ）の実装詳細

プロトタイプの情報タブでは、`GameResource` の `pinned: boolean` フィールドに基づいて表示を分ける:

```
┌──────────────────────────────┐
│  ピン留めリソース（最大4個）    │
│  ┌────┐ ┌────┐ ┌────┐ ┌────┐│
│  │ 📖 │ │ 🔧 │ │ 🎬 │ │ 💬 ││
│  │攻略 │ │ツール│ │動画 │ │コミュ││
│  └────┘ └────┘ └────┘ └────┘│
├──────────────────────────────┤
│  その他リソース（リスト表示）  │
│  ・リソース名 [🔗]           │
│  ・リソース名 [🔗]           │
└──────────────────────────────┘
```

### スクロール位置保存

プロトタイプでは `sessionStorage` でゲームIDごとのスクロール位置を保持している:

```typescript
const SCROLL_KEY_PREFIX = "game-dashboard-scroll-";
```

NickQ-devにも同じ実装を入れること。

---

## Part 5: 戦績登録 5ステップウィザードの移植

プロトタイプの `RecordNewTemplate.tsx` (18KB) に実装されている5ステップフロー:

```
Step 1: ジャンル選択 → Step 2: ゲーム選択 → Step 3: パーティ選択(任意)
→ Step 4: 結果入力（勝敗 + 対戦相手 + スコア + メモ）
→ Step 5: 確認・送信
```

NickQ-devの `app/records/new/page.tsx` をこのフローに書き換え、各ステップのデータは `useGenres()`, `useGames()`, `useGameData().parties` フックから取得する。

**送信時**: `useRecords().createRecord()` を呼び出す。

---

## Part 6: 修正の優先順位

| 優先度 | 作業 | 理由 |
|:------:|------|------|
| 1 | F-01 レスポンス形式修正 | これが直らないと全API呼び出しが失敗する |
| 2 | F-06 apiClient.put() 追加 | 更新系操作の前提 |
| 3 | F-02 HTTPメソッド修正 | 更新系操作が動かない |
| 4 | F-03~F-05 パス修正 | 統計・AI・プロンプトが動かない |
| 5 | F-07 ページネーション修正 | 一覧表示の2ページ目以降 |
| 6 | デザインシステム移植 | UIの見た目の基盤 |
| 7 | BottomNav/DiagonalProgress/TaskCard/ResultBadge移植 | 共通UI部品 |
| 8 | GameDashboard 7タブUI移植 | 最も複雑なUI |
| 9 | 各ページのUI移植（Home, Login, Records, Stats, Tasks, Settings, Prompt） | 個別ページ |
| 10 | F-08~F-17 Minor修正 | 細かい型/パス不一致 |

---

## 完了条件

### 必須条件
- [ ] プロトタイプのカラーパレット・CSS特殊効果がNickQ-devに適用されている
- [ ] BottomNav が プロトタイプと同じ5タブレイアウト（FAB含む）で動作する
- [ ] DiagonalProgress がプロトタイプと同じ斜線スタイルで表示される
- [ ] GameDashboard の7タブが全て表示され、各タブのCRUD操作がAPIと連動する
- [ ] 情報タブでピンUI（pinned=trueのアイコンタイル + pinned=falseのリスト）が動作する
- [ ] 戦績登録の5ステップウィザードが動作する
- [ ] F-01~F-07 の全Major Issueが解消されている
- [ ] F-08~F-17 のMinor Issueが解消されている
- [ ] `npm run build` が frontend / backend 両方で成功する
- [ ] 全ユニットテストがPASSする

### 確認方法
- ブラウザで各画面を表示し、プロトタイプと同等のUIが表示されること
- 各画面のCRUD操作がAPIと正しく通信すること（Network タブで確認）
- ダークテーマ・グラスモーフィズムが適用されていること

---

## 注意事項

1. **バックエンドの変更は最小限に** — F-01（successフィールド追加）が主な変更。ルート定義やスキーマは変更しない
2. **プロトタイプのモックデータはimportしない** — 全てAPIフック経由でデータ取得する
3. **プロトタイプのUI構造・クラス名・スタイルは忠実に再現する** — 独自のデザイン判断をしない
4. **型の差分はアダプタ関数で吸収する** — APIレスポンスをプロトタイプの型に変換する薄いレイヤーを hooks 内に設ける
5. **プロトタイプの依存ライブラリ（framer-motion, lucide-react, date-fns）がNickQ-devのfrontend/package.jsonに含まれていなければ追加する**
