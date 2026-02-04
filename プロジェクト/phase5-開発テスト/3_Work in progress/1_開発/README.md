# 開発成果物

このフォルダには開発フェーズの成果物を格納します。

## フォルダ構成

```
1_開発/
├── README.md                    ← このファイル
├── 納品物/                      ← お客様納品対象
│   ├── ソースコード/            ← src/のコピー
│   ├── テストコード/            ← tests/のコピー
│   ├── ビルド成果物/            ← dist/のコピー
│   ├── 環境設定サンプル/        ← .env.example等
│   ├── package.json
│   ├── README.md
│   └── API仕様.md
├── ユニットテスト結果.md        ← テスト実行結果・カバレッジ
└── コードレビュー結果.md        ← レビュー結果
```

## 開発プロジェクト

SalesQuestの開発は `SalesQuest/` フォルダで行います。

```
SalesQuest/
├── .mesh/                       ← The Mesh設定
├── apps/
│   ├── api/                     ← バックエンドAPI（Hono）
│   └── web/                     ← フロントエンド（Next.js）
├── packages/
│   ├── db/                      ← データベース（Drizzle）
│   ├── spec/                    ← 仕様・型定義
│   └── generated/               ← 自動生成
└── package.json
```

## 納品物の作成

Phase 5 完了時に、SalesQuest/から必要なファイルをコピーして納品物を作成します。

```bash
# 納品物作成の流れ
1. SalesQuest/apps/ → 納品物/ソースコード/
2. SalesQuest/tests/ → 納品物/テストコード/
3. SalesQuest/dist/ → 納品物/ビルド成果物/
4. .env.example → 納品物/環境設定サンプル/
```
