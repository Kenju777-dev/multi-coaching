# 技術スタック

mesh で生成されるプロジェクトの標準技術スタック。

---

## 言語・ランタイム

| カテゴリ | 技術 | バージョン |
|----------|------|-----------|
| 言語 | TypeScript | 5.7 |
| ランタイム | Node.js | 22 LTS |
| パッケージマネージャ | pnpm | 9.x |
| モノレポ | Turborepo | 2.x |

---

## フロントエンド

| カテゴリ | 技術 | バージョン | 備考 |
|----------|------|-----------|------|
| フレームワーク | Next.js | 14 | App Router |
| UI ライブラリ | React | 18 | |
| 状態管理 | XState | 5.x | ステートマシン |
| スタイリング | Tailwind CSS | 3.x | |

### Next.js 構成

```
apps/web/
├── app/              # App Router
│   ├── layout.tsx
│   ├── page.tsx
│   └── api/          # API Routes（使用しない、API は Hono）
├── components/
└── lib/
```

---

## バックエンド

| カテゴリ | 技術 | バージョン | 備考 |
|----------|------|-----------|------|
| API フレームワーク | Hono | 4.6 | Node.js アダプタ |
| バリデーション | Zod | 3.23 | スキーマ定義 |
| 認証 | Auth.js | 5.x | 旧 NextAuth |
| API 契約 | OpenAPI | 3.1 | SSOT |

### Hono 構成

```
apps/api/
├── src/
│   ├── index.ts      # エントリポイント
│   ├── routes/       # ルート定義
│   ├── middleware/   # ミドルウェア
│   └── lib/          # ユーティリティ
└── package.json
```

---

## データベース

| カテゴリ | 技術 | バージョン | 備考 |
|----------|------|-----------|------|
| RDBMS | PostgreSQL | 16 | Azure Flexible Server |
| ORM | Drizzle | 0.38 | TypeScript-native |
| マイグレーション | drizzle-kit | 0.30 | |

### Drizzle 構成

```
packages/db/
├── src/
│   ├── schema.ts     # スキーマ定義
│   └── index.ts      # クライアント export
├── drizzle/          # マイグレーションファイル
└── drizzle.config.ts
```

### スキーマ例

```typescript
import { pgTable, uuid, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  name: text('name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
```

---

## テスト

| カテゴリ | 技術 | バージョン | 備考 |
|----------|------|-----------|------|
| テストランナー | Vitest | 2.x | |
| コンポーネントテスト | Testing Library | 16.x | React 用 |
| モック | vi.mock | - | Vitest 組み込み |

### テストヘルパー

`@project/spec/testing` から提供：

- `boundaryTests` - 境界値テスト生成
- `formatTests` - フォーマットテスト生成
- `authTests` - 認可テスト生成
- `expectErrorResponse` - エラーレスポンス検証

---

## リンター・フォーマッター

| カテゴリ | 技術 | 備考 |
|----------|------|------|
| リンター | ESLint / Biome | 選択可 |
| フォーマッター | Prettier / Biome | 選択可 |

---

## プロジェクト構造

```
{project}/
├── apps/
│   ├── api/          # Hono API サーバー
│   └── web/          # Next.js フロントエンド
│
├── packages/
│   ├── db/           # Drizzle スキーマ・クライアント
│   ├── spec/         # 型定義・Repository IF・テストヘルパー
│   └── ui/           # 共通 UI コンポーネント
│
├── .mesh/            # mesh 設定
│   └── config.json
│
├── .env.local        # 環境変数（git 除外）
├── .env.example      # 環境変数テンプレート
├── turbo.json        # Turborepo 設定
└── package.json      # ルート package.json
```

---

## 依存関係

### apps/api

```json
{
  "dependencies": {
    "hono": "^4.6.0",
    "@hono/node-server": "^1.13.0",
    "zod": "^3.23.0",
    "@project/db": "workspace:*",
    "@project/spec": "workspace:*"
  }
}
```

### apps/web

```json
{
  "dependencies": {
    "next": "^14.0.0",
    "react": "^18.0.0",
    "react-dom": "^18.0.0",
    "@project/spec": "workspace:*"
  }
}
```

### packages/db

```json
{
  "dependencies": {
    "drizzle-orm": "^0.38.0",
    "pg": "^8.13.0"
  },
  "devDependencies": {
    "drizzle-kit": "^0.30.0"
  }
}
```

---

## コマンド一覧

| コマンド | 説明 |
|---------|------|
| `pnpm dev` | 開発サーバー起動（API + Web） |
| `pnpm build` | ビルド |
| `pnpm test` | テスト実行 |
| `pnpm lint` | リント |
| `mesh db push` | DB スキーマ反映 |
| `gh workflow run deploy -f environment=demo` | GitHub Actions デプロイ（Phase 6以降） |
