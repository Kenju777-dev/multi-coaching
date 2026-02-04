# NickQ-system

NickQ-system は、プロジェクト管理・開発プロセスを統合的に制御するオーケストレーションシステムです。

## 前提条件

- **Git**
- **Node.js** (v18+)

## 環境構築

### 1. NickQ-system を clone

```bash
git clone git@github.com:k-yoshizawa-Quontier/NickQ-system.git
cd NickQ-system
```

### 2. セットアップ

```bash
node setup.js
```
これにより以下が実行されます:

- 関連リポジトリ（NickQ-prototype, NickQ-dev）の clone
- `.env` ファイルの生成（`NICKQ_PROJECTS_DIR` の自動設定）
- 環境設定の検証

### サブコマンド

| コマンド | 内容 |
|---------|------|
| `node setup.js clone` | 関連リポジトリの clone のみ |
| `node setup.js env` | `.env` ファイルの生成のみ |
| `node setup.js verify` | 環境設定の検証のみ |

> **補足**
>
> - `NICKQ_PROJECTS_DIR` が未設定の場合、スクリプト実行時に設定ガイダンスが表示されます。
> - `.env` ファイルの値よりシェル環境変数（`export`）が優先されます。
