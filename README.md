# NickQ-system

NickQ-system は、プロジェクト管理・開発プロセスを統合的に制御するオーケストレーションシステムです。

## 事前インストール

- **Git**
- **Node.js** (v18+)
- **[Claude Code](https://docs.anthropic.com/en/docs/claude-code)** (CLI)

> 今後 Docker 化による環境構築の簡略化を検討予定です。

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
