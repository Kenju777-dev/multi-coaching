# セキュリティレビュースキル

## 概要
コードおよびシステムのセキュリティレビューを実施するためのスキル。OWASP Top 10に基づく脆弱性検出、シークレット管理、入力検証、認証・認可の検証を行う。

## 起動トリガー

以下のタイミングでこのスキルを読み込むこと：

- 認証・認可の実装時
- ユーザー入力処理の実装時
- 新規APIエンドポイント作成時
- シークレット・認証情報の管理時
- 決済・課金機能の実装時
- 機密データの保存・送信時
- サードパーティAPI連携時
- Phase 5 システムテスト実行時

---

## セキュリティチェックリスト

### 1. シークレット管理

#### 必須要件

| 要件 | 確認 |
|------|:----:|
| APIキー、パスワード、トークンをコードにハードコードしていない | [ ] |
| 環境変数を使用してシークレットを管理している | [ ] |
| 環境変数の存在チェックを実装している | [ ] |
| .env ファイルが .gitignore に含まれている | [ ] |
| ログにシークレットを出力していない | [ ] |
| エラーメッセージにシークレットを含めていない | [ ] |

#### 正しいパターン

```typescript
// ✓ 環境変数から取得
const apiKey = process.env.API_KEY;

// ✓ 存在チェック
if (!apiKey) {
  throw new Error('API_KEY environment variable is required');
}

// ✓ Supabase Secrets（本番）
const { data } = await supabase.functions.invoke('get-secret', {
  body: { key: 'STRIPE_API_KEY' }
});
```

#### 禁止パターン

```typescript
// ✗ ハードコード
const apiKey = 'sk-1234567890abcdef';

// ✗ ログ出力
console.log('API Key:', apiKey);

// ✗ エラーに含める
throw new Error(`Invalid API key: ${apiKey}`);
```

---

### 2. 入力検証

#### 必須要件

| 要件 | 確認 |
|------|:----:|
| 全てのユーザー入力にバリデーションを実装している | [ ] |
| スキーマベースのバリデーション（Zod）を使用している | [ ] |
| ファイルアップロードにサイズ・タイプ制限がある | [ ] |
| ホワイトリスト方式で許可する値を定義している | [ ] |

#### 推奨実装（Zod）

```typescript
import { z } from 'zod';

// ユーザー入力スキーマ
const createUserSchema = z.object({
  email: z.string().email('有効なメールアドレスを入力してください'),
  password: z.string()
    .min(8, 'パスワードは8文字以上')
    .max(100, 'パスワードは100文字以下')
    .regex(/[A-Z]/, '大文字を含めてください')
    .regex(/[0-9]/, '数字を含めてください'),
  name: z.string().min(1).max(50),
});

// ファイルアップロードスキーマ
const fileUploadSchema = z.object({
  file: z.object({
    size: z.number().max(5 * 1024 * 1024, 'ファイルは5MB以下'),
    type: z.enum(['image/jpeg', 'image/png', 'application/pdf']),
  }),
});

// 使用例
const result = createUserSchema.safeParse(input);
if (!result.success) {
  throw new ValidationError(result.error.issues);
}
```

---

### 3. SQLインジェクション防止

#### 必須要件

| 要件 | 確認 |
|------|:----:|
| パラメータ化クエリを使用している | [ ] |
| 文字列結合でSQLを組み立てていない | [ ] |
| ORMを使用している場合、rawクエリに注意している | [ ] |

#### 正しいパターン

```typescript
// ✓ Supabase（自動的にパラメータ化）
const { data } = await supabase
  .from('users')
  .select('*')
  .eq('id', userId);

// ✓ パラメータ化クエリ
const result = await db.query(
  'SELECT * FROM users WHERE id = $1',
  [userId]
);
```

#### 禁止パターン

```typescript
// ✗ 文字列結合
const query = `SELECT * FROM users WHERE id = '${userId}'`;

// ✗ テンプレートリテラルでの結合
const query = `SELECT * FROM users WHERE name LIKE '%${searchTerm}%'`;
```

---

### 4. XSS防止

#### 必須要件

| 要件 | 確認 |
|------|:----:|
| ユーザー入力をHTML出力前にエスケープしている | [ ] |
| dangerouslySetInnerHTML を使用していない（やむを得ない場合はサニタイズ） | [ ] |
| Content Security Policy (CSP) ヘッダーを設定している | [ ] |

#### 正しいパターン

```typescript
// ✓ Reactのデフォルト（自動エスケープ）
<div>{userInput}</div>

// ✓ HTMLが必要な場合はサニタイズ
import DOMPurify from 'dompurify';
const sanitized = DOMPurify.sanitize(htmlContent);
<div dangerouslySetInnerHTML={{ __html: sanitized }} />
```

#### 禁止パターン

```typescript
// ✗ サニタイズなしのHTML挿入
<div dangerouslySetInnerHTML={{ __html: userInput }} />

// ✗ innerHTML直接代入
element.innerHTML = userInput;
```

---

### 5. 認証・認可

#### 認証要件

| 要件 | 確認 |
|------|:----:|
| パスワードは bcrypt/argon2 でハッシュ化している | [ ] |
| トークンは httpOnly Cookie に保存している | [ ] |
| localStorage にトークンを保存していない | [ ] |
| セッションタイムアウトを設定している | [ ] |
| ログイン試行回数制限を実装している | [ ] |

#### 認可要件

| 要件 | 確認 |
|------|:----:|
| 全てのAPIエンドポイントに認証チェックがある | [ ] |
| 権限チェック（RBAC）を実装している | [ ] |
| 他ユーザーのリソースにアクセスできない | [ ] |
| Supabase RLS（Row Level Security）を有効化している | [ ] |

#### 推奨実装

```typescript
// ✓ 認証チェック
const { data: { user }, error } = await supabase.auth.getUser();
if (!user) {
  return new Response('Unauthorized', { status: 401 });
}

// ✓ 権限チェック
const { data: profile } = await supabase
  .from('profiles')
  .select('role')
  .eq('id', user.id)
  .single();

if (profile.role !== 'admin') {
  return new Response('Forbidden', { status: 403 });
}

// ✓ RLS設定（Supabase）
create policy "Users can only access their own data"
  on public.user_data
  for all
  using (auth.uid() = user_id);
```

---

### 6. CSRF防止

#### 必須要件

| 要件 | 確認 |
|------|:----:|
| 状態変更操作にCSRFトークンを実装している | [ ] |
| SameSite=Strict を Cookie に設定している | [ ] |

#### 推奨実装

```typescript
// ✓ SameSite Cookie設定
response.headers.set('Set-Cookie',
  `token=${token}; HttpOnly; Secure; SameSite=Strict`
);

// ✓ CSRFトークン検証（フォーム送信時）
const csrfToken = request.headers.get('X-CSRF-Token');
if (!validateCsrfToken(csrfToken, session.csrfToken)) {
  return new Response('CSRF token mismatch', { status: 403 });
}
```

---

### 7. レート制限

#### 必須要件

| 要件 | 確認 |
|------|:----:|
| 全てのAPIエンドポイントにレート制限がある | [ ] |
| 認証エンドポイントは厳格なレート制限がある | [ ] |
| 計算コストの高い操作は追加制限がある | [ ] |

#### 推奨設定

| エンドポイント種別 | 制限 |
|------------------|------|
| 一般API | 100リクエスト/分 |
| 認証API | 5リクエスト/分 |
| ファイルアップロード | 10リクエスト/分 |
| 検索API | 30リクエスト/分 |

---

### 8. 機密データの保護

#### 必須要件

| 要件 | 確認 |
|------|:----:|
| パスワード、トークンをログに出力していない | [ ] |
| エラーメッセージに機密情報を含めていない | [ ] |
| APIレスポンスに不要な機密情報を含めていない | [ ] |
| 本番環境でデバッグログを無効化している | [ ] |

#### 推奨実装

```typescript
// ✓ ログのマスキング
const maskedData = {
  ...userData,
  password: '[REDACTED]',
  apiKey: '[REDACTED]',
};
logger.info('User data:', maskedData);

// ✓ 汎用エラーメッセージ
// サーバー側で詳細ログ、クライアントには汎用メッセージ
logger.error('Authentication failed:', { userId, reason: error.message });
return new Response('Authentication failed', { status: 401 });
```

---

### 9. 依存関係セキュリティ

#### 必須要件

| 要件 | 確認 |
|------|:----:|
| npm audit で Critical/High 脆弱性が 0件 | [ ] |
| package-lock.json をコミットしている | [ ] |
| 定期的に依存関係を更新している | [ ] |

#### 実行コマンド

```bash
# 脆弱性チェック
npm audit

# 修正可能な脆弱性を修正
npm audit fix

# JSONレポート出力
npm audit --json > audit-report.json
```

---

## OWASP Top 10 チェックリスト

### A01: アクセス制御の不備

- [ ] 全てのエンドポイントに認証チェックがある
- [ ] 最小権限の原則に従っている
- [ ] 直接オブジェクト参照を防いでいる（IDOR）
- [ ] ディレクトリトラバーサルを防いでいる

### A02: 暗号化の失敗

- [ ] 全ての通信がHTTPS
- [ ] パスワードは強力なハッシュアルゴリズム（bcrypt/argon2）
- [ ] 機密データは暗号化して保存
- [ ] 古い/弱い暗号アルゴリズムを使用していない

### A03: インジェクション

- [ ] SQLインジェクション対策済み（パラメータ化クエリ）
- [ ] XSS対策済み（エスケープ/サニタイズ）
- [ ] コマンドインジェクション対策済み（exec禁止）
- [ ] LDAPインジェクション対策済み（該当する場合）

### A04: 安全でない設計

- [ ] 脅威モデリングを実施
- [ ] セキュリティ要件を設計段階で定義
- [ ] ビジネスロジックの悪用を防止

### A05: セキュリティの設定ミス

- [ ] デフォルト認証情報を変更済み
- [ ] 不要な機能を無効化
- [ ] エラーメッセージにスタックトレースを含めない
- [ ] セキュリティヘッダーを設定（CSP, X-Frame-Options等）

### A06: 脆弱で古いコンポーネント

- [ ] npm audit Critical/High = 0件
- [ ] 依存関係を定期更新
- [ ] サポート終了ライブラリを使用していない

### A07: 識別と認証の失敗

- [ ] 強力なパスワードポリシー
- [ ] ブルートフォース対策（レート制限）
- [ ] 安全なセッション管理
- [ ] 多要素認証（推奨）

### A08: ソフトウェアとデータの整合性の失敗

- [ ] 依存関係の整合性を検証
- [ ] CI/CDパイプラインを保護
- [ ] 署名されたアップデートのみ適用

### A09: セキュリティログと監視の失敗

- [ ] 認証イベントをログ出力
- [ ] アクセスログを保存
- [ ] 異常検知アラートを設定
- [ ] ログを改ざん防止

### A10: サーバーサイドリクエストフォージェリ（SSRF）

- [ ] 外部URLをホワイトリストで検証
- [ ] 内部サービスへのアクセスを制限
- [ ] URLスキームを検証（http/httpsのみ）

---

## セキュリティヘッダー設定

```typescript
// Next.js next.config.js
const securityHeaders = [
  {
    key: 'X-Frame-Options',
    value: 'DENY',
  },
  {
    key: 'X-Content-Type-Options',
    value: 'nosniff',
  },
  {
    key: 'X-XSS-Protection',
    value: '1; mode=block',
  },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=31536000; includeSubDomains',
  },
  {
    key: 'Content-Security-Policy',
    value: "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';",
  },
  {
    key: 'Referrer-Policy',
    value: 'strict-origin-when-cross-origin',
  },
];
```

---

## セキュリティテスト実行手順

### 1. 事前準備

```bash
# ESLint セキュリティプラグイン追加
npm install --save-dev eslint-plugin-security

# .eslintrc.js に追加
plugins: ['security'],
extends: ['plugin:security/recommended'],
```

### 2. 自動検査実行

```bash
# 依存関係チェック
npm audit

# 静的解析
npx eslint . --ext .ts,.tsx

# シークレット検出
grep -rn "password\s*=" --include="*.ts" --include="*.tsx"
grep -rn "api[_-]?key\s*=" --include="*.ts" --include="*.tsx"
```

### 3. 手動テスト

認証・認可テストをPlaywright MCPで実行：

```
# 未認証アクセステスト
1. playwright_navigate: 保護されたページへ直接アクセス
2. 期待: ログイン画面にリダイレクト

# 権限外アクセステスト
1. 一般ユーザーでログイン
2. playwright_navigate: 管理者ページへアクセス
3. 期待: 403エラーまたはアクセス拒否
```

### 4. レポート作成

セキュリティレビュー報告書を作成し、以下を記録：

- npm audit結果
- ESLint検出結果
- OWASP Top 10チェック結果
- 手動テスト結果
- 検出された脆弱性と対応状況

---

## 合格基準

| 項目 | 基準 |
|------|------|
| npm audit Critical | 0件 |
| npm audit High | 0件 |
| ESLint Security Critical | 0件 |
| ハードコードされたシークレット | 0件 |
| 認証・認可テスト | 全項目PASS |
| OWASP Top 10 Critical項目 | 全てチェック済み |

**すべての基準を満たさない限り、リリースは禁止。**
