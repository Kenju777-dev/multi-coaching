# クラウドインフラセキュリティガイド

## 概要
クラウドインフラ（Supabase、Vercel、Cloudflare等）のセキュリティ設定ガイドライン。本番デプロイ前に必ず確認すること。

---

## 1. IAM・アクセス制御

### 必須要件

| 要件 | 確認 |
|------|:----:|
| 最小権限の原則に従っている | [ ] |
| 特権アカウントにMFAを有効化 | [ ] |
| 本番環境でrootアカウントを使用していない | [ ] |
| サービスアカウントには長期認証情報ではなくロールを使用 | [ ] |
| 定期的なアクセス権限レビュー実施 | [ ] |

### Supabase設定

```sql
-- RLS（Row Level Security）有効化
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- ユーザーは自分のデータのみアクセス可能
CREATE POLICY "Users can only access their own data"
  ON public.users
  FOR ALL
  USING (auth.uid() = id);

-- 管理者のみ全データアクセス可能
CREATE POLICY "Admins can access all data"
  ON public.users
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );
```

### Vercel設定

- プロジェクトメンバーの権限を適切に設定（Owner/Member/Viewer）
- 環境変数へのアクセス権限を制限
- プロダクションデプロイは承認必須に設定

---

## 2. シークレット管理

### 必須要件

| 要件 | 確認 |
|------|:----:|
| シークレットはシークレット管理サービスに保存 | [ ] |
| DBパスワードは30日以内に自動ローテーション | [ ] |
| APIキーは四半期ごとにローテーション | [ ] |
| シークレットをコード、ログ、エラーメッセージに含めない | [ ] |
| シークレットアクセスの監査ログを有効化 | [ ] |

### Vercel環境変数設定

```bash
# 環境変数を設定（Vercel CLI）
vercel env add SUPABASE_URL production
vercel env add SUPABASE_ANON_KEY production
vercel env add SUPABASE_SERVICE_ROLE_KEY production

# 環境別に分離
# - Development: 開発用シークレット
# - Preview: プレビュー用シークレット
# - Production: 本番用シークレット（最も厳格に管理）
```

### Supabaseシークレット

```typescript
// Edge Functionでシークレットを使用
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

// クライアントサイドでは anon key のみ使用
// service_role_key は絶対にクライアントに公開しない
```

---

## 3. ネットワークセキュリティ

### 必須要件

| 要件 | 確認 |
|------|:----:|
| 必要なポート/IPのみ許可 | [ ] |
| データベースはパブリックアクセス不可 | [ ] |
| SSH/RDPアクセスはVPN/踏み台経由のみ | [ ] |
| VPCフローログを有効化 | [ ] |
| ネットワークACLを設定 | [ ] |

### Supabaseネットワーク設定

```sql
-- 接続元IP制限（Proプラン以上）
-- Dashboard > Settings > Database > Network restrictions

-- 許可するIPアドレスを指定
-- - 開発環境のIP
-- - Vercelのエッジネットワーク
-- - 社内VPNのIP
```

---

## 4. ログ・監視

### 必須要件

| 要件 | 確認 |
|------|:----:|
| 全サービスの集中ログを有効化 | [ ] |
| 認証失敗をログ出力 | [ ] |
| 管理者操作をログ出力 | [ ] |
| ログ保持期間は90日以上 | [ ] |
| 不審なアクティビティのアラートを設定 | [ ] |
| ログの改ざん防止 | [ ] |

### 監視すべきイベント

| イベント | アラート閾値 |
|---------|-------------|
| ログイン失敗 | 5回/分で同一IP |
| 権限昇格試行 | 即時 |
| 大量データアクセス | 通常の10倍以上 |
| API異常呼び出し | レート制限超過 |
| 新規管理者追加 | 即時 |

### Vercelログ設定

```javascript
// vercel.json
{
  "functions": {
    "api/**/*.ts": {
      "runtime": "edge"
    }
  },
  // ログ保持期間を設定（Pro以上）
  // Dashboard > Settings > Logs
}
```

### Supabaseログ設定

```sql
-- 監査ログの有効化（Proプラン以上）
-- Dashboard > Settings > API > Enable API logs

-- カスタム監査ログテーブル
CREATE TABLE audit_logs (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  action TEXT NOT NULL,
  table_name TEXT,
  record_id UUID,
  old_data JSONB,
  new_data JSONB,
  ip_address INET,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- トリガーで自動記録
CREATE OR REPLACE FUNCTION log_audit()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO audit_logs (user_id, action, table_name, record_id, old_data, new_data)
  VALUES (
    auth.uid(),
    TG_OP,
    TG_TABLE_NAME,
    COALESCE(NEW.id, OLD.id),
    row_to_json(OLD),
    row_to_json(NEW)
  );
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

---

## 5. CI/CDパイプラインセキュリティ

### 必須要件

| 要件 | 確認 |
|------|:----:|
| 長期トークンではなくOIDCを使用 | [ ] |
| パイプラインでシークレットスキャンを実行 | [ ] |
| 依存関係の脆弱性チェックを実行 | [ ] |
| コンテナイメージスキャンを実行 | [ ] |
| ブランチ保護とコードレビュー必須 | [ ] |

### GitHub Actions設定例

```yaml
# .github/workflows/security.yml
name: Security Check

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  security:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'

      - name: Install dependencies
        run: npm ci

      # 依存関係の脆弱性チェック
      - name: Run npm audit
        run: npm audit --audit-level=high

      # シークレット検出
      - name: Detect secrets
        uses: trufflesecurity/trufflehog@main
        with:
          path: ./
          base: ${{ github.event.repository.default_branch }}
          extra_args: --only-verified

      # ESLintセキュリティルール
      - name: Run ESLint Security
        run: npx eslint . --ext .ts,.tsx
```

### Vercel設定

```json
// vercel.json
{
  "git": {
    "deploymentEnabled": {
      "main": true,
      "develop": true
    }
  },
  // プロダクションデプロイは main ブランチのみ
  // PRレビュー必須
}
```

---

## 6. CDN・WAF（Cloudflare）

### 必須要件

| 要件 | 確認 |
|------|:----:|
| WAF（OWASP Core Ruleset）を有効化 | [ ] |
| レート制限を設定 | [ ] |
| ボット対策を有効化 | [ ] |
| セキュリティヘッダーを設定 | [ ] |
| SSL/TLS Strictモードを有効化 | [ ] |
| DDoS保護を有効化 | [ ] |

### Cloudflare設定

```
# WAF設定
- OWASP Core Ruleset: 有効
- Managed Ruleset: 有効
- カスタムルール: 必要に応じて追加

# レート制限
- ログインAPI: 10リクエスト/分/IP
- API全般: 100リクエスト/分/IP
- 静的アセット: 1000リクエスト/分/IP

# セキュリティヘッダー（Transform Rules）
X-Frame-Options: DENY
X-Content-Type-Options: nosniff
X-XSS-Protection: 1; mode=block
Strict-Transport-Security: max-age=31536000; includeSubDomains
Content-Security-Policy: default-src 'self'
```

---

## 7. バックアップ・災害復旧

### 必須要件

| 要件 | 確認 |
|------|:----:|
| 日次自動バックアップを設定（30日以上保持） | [ ] |
| ポイントインタイムリカバリを有効化 | [ ] |
| 四半期ごとにリカバリテストを実施 | [ ] |
| RPO/RTOを定義・テスト済み | [ ] |
| 誤削除防止（削除保護フラグ）を設定 | [ ] |

### Supabaseバックアップ

```
# Supabase Pro以上
- 自動バックアップ: 有効（日次）
- ポイントインタイムリカバリ: 有効（7日間）
- バックアップ保持期間: 30日

# 手動バックアップ（CLIで定期実行）
supabase db dump -f backup.sql
```

### リカバリ手順

```bash
# 1. 最新バックアップを確認
supabase db backups list

# 2. リストア実行
supabase db restore --backup-id <backup-id>

# 3. データ整合性確認
# - レコード数確認
# - 最新トランザクション確認
```

---

## 8. 本番デプロイ前チェックリスト

### IAM・アクセス制御
- [ ] RLSが全テーブルで有効
- [ ] MFAが特権アカウントで有効
- [ ] サービスアカウント権限が最小

### シークレット管理
- [ ] 全シークレットが環境変数で管理
- [ ] service_role_keyがクライアントに公開されていない
- [ ] .envがコミットされていない

### ネットワーク
- [ ] データベースがパブリックアクセス不可
- [ ] 必要なIPのみ許可

### ログ・監視
- [ ] 認証ログが有効
- [ ] アラートが設定
- [ ] ログ保持期間90日以上

### CI/CD
- [ ] npm audit Critical/High = 0件
- [ ] シークレットスキャン通過
- [ ] ブランチ保護設定済み

### CDN・WAF
- [ ] WAFルール有効
- [ ] レート制限設定
- [ ] HTTPS強制

### バックアップ
- [ ] 自動バックアップ有効
- [ ] リカバリテスト完了

### 暗号化
- [ ] 通信はHTTPS
- [ ] 機密データは暗号化保存

### ドキュメント
- [ ] インフラ構成図作成済み
- [ ] インシデント対応手順書作成済み

---

## 9. インシデント対応手順

### 1. 検知

```
アラート受信 → 影響範囲確認 → 重大度判定
```

### 2. 封じ込め

| 重大度 | 対応 |
|--------|------|
| Critical | 即時サービス停止検討、関係者全員召集 |
| High | 該当機能無効化、緊急パッチ |
| Medium | 24時間以内に対応 |
| Low | 次スプリントで対応 |

### 3. 根本原因分析

```
ログ分析 → 侵入経路特定 → 影響データ特定 → タイムライン作成
```

### 4. 復旧

```
パッチ適用 → テスト → 段階的復旧 → 監視強化
```

### 5. 事後対応

```
報告書作成 → 再発防止策 → 関係者への通知 → プロセス改善
```

---

## 10. 定期セキュリティタスク

| タスク | 頻度 | 担当 |
|--------|------|------|
| 依存関係更新 | 週次 | 開発者 |
| npm audit | デプロイごと | CI/CD |
| アクセス権限レビュー | 月次 | 管理者 |
| シークレットローテーション | 四半期 | 管理者 |
| リカバリテスト | 四半期 | インフラ担当 |
| ペネトレーションテスト | 年次 | 外部専門家 |
