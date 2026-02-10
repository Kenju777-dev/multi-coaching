# セキュリティルール

> **詳細**: `.claude/skills/task/security-review/security-rules.md` を参照。Phase 5以降で必須ロード。
> Phase 1-4 ではトークン節約のため本スタブのみ自動ロードされる。

**基本3原則**:
- シークレットのハードコード禁止（環境変数から取得）
- ユーザー入力のバリデーション必須
- リリース前に `npm audit` で Critical/High = 0件
