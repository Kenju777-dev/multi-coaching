# セキュリティレビュー結果

**レビュー実施日**: 2026-02-04
**対象プロジェクト**: SalesQuest
**レビュー対象**:
- `apps/api/src/` (バックエンド)
- `apps/web/app/` (フロントエンド)
- `packages/db/prisma/schema.prisma` (データベース)

---

## レビュー方式

### 形式レビュー（第1層）
- OWASP Top 10チェックリスト準拠: PASS
- セキュリティヘッダー設定: PASS
- 依存パッケージ脆弱性: PASS
- シークレット管理: FAIL（C-1）

### 内容レビュー（第2層）
- 認証・認可実装: PASS（改善点あり）
- 入力検証: PASS
- データ保護: PASS
- エラーハンドリング: PASS（M-3, M-4改善推奨）

---

## サマリー

| 項目 | 評価 |
|------|------|
| **総合評価** | **B** |
| Critical | 1件 |
| High | 2件 |
| Medium | 4件 |
| Low | 3件 |

---

## Critical（即時修正必須）

### C-1: JWT シークレットのデフォルト値がハードコード

**ファイル**: `apps/api/src/utils/jwt.ts` (20-26行目)

**問題**:
```typescript
function getJwtSecret(): string {
  return process.env.JWT_SECRET || 'development-secret-key';
}

function getJwtRefreshSecret(): string {
  return process.env.JWT_REFRESH_SECRET || 'development-refresh-secret-key';
}
```

**リスク**:
- 環境変数が設定されていない場合、デフォルト値（予測可能な文字列）が使用される
- 本番環境でこのままデプロイされた場合、攻撃者がJWTトークンを偽造可能
- OWASP A02: 暗号化の失敗に該当

**推奨対応**:
```typescript
function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is required');
  }
  return secret;
}
```

**影響度**: 認証システム全体が危殆化する可能性

---

## High（リリース前に修正）

### H-1: フロントエンドでlocalStorageにトークンを保存

**ファイル**:
- `apps/web/app/dashboard/page.tsx` (371行目)
- `apps/web/app/accounts/page.tsx` (48行目)

**問題**:
```typescript
const token = localStorage.getItem('accessToken');
```

**リスク**:
- XSS攻撃が成功した場合、localStorageからトークンが窃取される
- localStorageはJavaScriptから常にアクセス可能
- OWASP A07: 認証の不備に該当

**推奨対応**:
- HttpOnly Cookie を使用してトークンを管理
- トークンをメモリ内で管理し、リフレッシュトークンのみをHttpOnly Cookieに保存
- BFFパターンの採用を検討

---

### H-2: CORS設定が開発環境のデフォルト値を使用

**ファイル**: `apps/api/src/index.ts` (32-35行目)

**問題**:
```typescript
app.use('*', cors({
  origin: process.env.FRONTEND_URL ?? 'http://localhost:3000',
  credentials: true,
}));
```

**リスク**:
- 環境変数が設定されていない場合、任意のオリジンからのリクエストを許可する可能性
- 本番環境で適切に設定されていない場合、CSRF攻撃に脆弱
- credentials: true と組み合わせることでセッションハイジャックのリスク増大

**推奨対応**:
- 本番環境では必ず`FRONTEND_URL`を設定
- デフォルト値を使用せず、未設定時はエラーを発生させる
- 許可するオリジンを明示的にホワイトリスト化

---

## Medium（計画的に修正）

### M-1: レート制限が未実装

**問題**:
- 認証エンドポイント(`/api/v1/auth/login`)にレート制限がない
- すべてのAPIエンドポイントにレート制限がない

**リスク**:
- ブルートフォース攻撃への耐性が低い
- アカウントロックは実装済み（5回失敗で15分ロック）だが、分散攻撃には無効
- API過負荷攻撃（DoS）に脆弱

**推奨対応**:
- ログインエンドポイントに厳格なレート制限を実装（例: 5回/分）
- IPベースおよびユーザーIDベースのレート制限
- 全APIに基本的なレート制限を実装（例: 100回/分）

---

### M-2: 検索クエリパラメータの検証が不十分

**ファイル**:
- `apps/api/src/routes/accounts.ts` (64-66行目)
- `apps/api/src/routes/leads.ts` (61-64行目)
- `apps/api/src/routes/opportunities.ts` (76-84行目)

**問題**:
```typescript
const where: any = {};
if (name) {
  where.name = { contains: name };
}
```

**リスク**:
- Prismaの`contains`は安全だが、パターンによってはパフォーマンス問題
- 入力の最大長が制限されていない場合、大量のデータを処理させる攻撃が可能

**推奨対応**:
- 検索文字列の最大長をバリデーション（例: 200文字）
- ワイルドカード検索の制限を検討

---

### M-3: エラーメッセージが開発環境で詳細を漏洩

**ファイル**: `apps/api/src/middleware/error.ts` (26-34行目)

**問題**:
```typescript
if (process.env.NODE_ENV === 'production') {
  return serverError(c);
}
return serverError(
  c,
  error instanceof Error ? error.message : 'Unknown error'
);
```

**リスク**:
- 開発環境ではエラーの詳細が表示される（これは意図的）
- `NODE_ENV`が設定されていない場合、本番環境でも詳細が漏洩する可能性

**推奨対応**:
- デフォルトを本番モード（エラー詳細を隠す）に変更
- 開発環境を明示的に判定

```typescript
const isDevelopment = process.env.NODE_ENV === 'development';
if (!isDevelopment) {
  return serverError(c);
}
```

---

### M-4: ログにエラー詳細を出力

**ファイル**: 複数のルートファイル

**問題**:
```typescript
console.error('Login error:', error);
```

**リスク**:
- エラーオブジェクトに機密情報（パスワードハッシュなど）が含まれる可能性
- ログが適切に管理されていない場合、情報漏洩のリスク

**推奨対応**:
- 構造化ログを使用し、出力する情報を制御
- エラーログにはスタックトレースのみを含め、リクエストボディを含めない
- ログレベルによる制御を実装

---

## Low（任意）

### L-1: パスワードポリシーの強度が中程度

**ファイル**: `apps/api/src/validators/auth.ts` (18-26行目)

**現状**:
```typescript
newPassword: z
  .string()
  .min(8, 'パスワードは8文字以上必要です')
  .max(128, 'パスワードは128文字以内で入力してください')
  .regex(
    /^(?=.*[a-z])(?=.*[A-Z0-9])|(?=.*[A-Z])(?=.*[a-z0-9])|(?=.*[0-9])(?=.*[a-zA-Z])/,
    'パスワードは英大文字、英小文字、数字から2種以上含める必要があります'
  ),
```

**リスク**:
- 8文字は現代のパスワードクラッキングツールに対しては短い
- 特殊文字を要求していない

**推奨対応**:
- 最小12文字以上を推奨
- 特殊文字の要求を検討
- 一般的なパスワード（辞書攻撃対策）のブラックリストを検討

---

### L-2: セッション/リフレッシュトークンの無効化機能が不完全

**ファイル**: `apps/api/src/routes/auth.ts` (165-170行目)

**現状**:
```typescript
router.post('/logout', authMiddleware, async (c) => {
  // JWTはステートレスなため、サーバー側での無効化は不要
  // クライアント側でトークンを破棄することでログアウトを実現
  return noContent(c);
});
```

**リスク**:
- トークンが漏洩した場合、有効期限まで悪用される可能性
- ユーザーがすべてのセッションを無効化できない

**推奨対応**:
- トークンブラックリスト（Redis等）の実装を検討
- パスワード変更時に全トークンを無効化する機能

---

### L-3: UUID形式のIDパラメータの検証が一部不足

**ファイル**: 複数のルートファイル

**問題**:
```typescript
router.get('/:id', permissionMiddleware(['lead:read']), async (c) => {
  const { id } = c.req.param();
  // UUIDフォーマットの検証なし
  const lead = await prisma.lead.findUnique({
    where: { id },
  });
});
```

**リスク**:
- 不正なフォーマットのIDでPrismaエラーが発生
- エラーメッセージからDB構造が推測される可能性

**推奨対応**:
- UUIDフォーマットのバリデーションを追加
- 共通のパラメータバリデーションミドルウェアを作成

---

## セキュリティ良好な点

### 認証・認可

1. **bcryptによるパスワードハッシュ化** (SALT_ROUNDS = 12)
   - 適切なコスト因子を使用
   - `apps/api/src/utils/password.ts`

2. **アカウントロック機構**
   - 5回失敗で15分ロック
   - ロック状態の管理（`lockedUntil`フィールド）
   - `apps/api/src/routes/auth.ts`

3. **RBAC（ロールベースアクセス制御）の実装**
   - 権限ミドルウェアによる細かなアクセス制御
   - `apps/api/src/middleware/auth.ts`

4. **アクセストークンとリフレッシュトークンの分離**
   - 別々のシークレットキーを使用
   - トークンタイプの検証

### 入力検証

5. **Zodによる包括的なバリデーション**
   - すべてのAPIエンドポイントで入力検証を実施
   - 型安全な検証スキーマ

6. **SQLインジェクション対策**
   - Prisma ORMによるパラメータ化クエリの自動適用
   - 直接SQLを書いている箇所なし

### データ保護

7. **パスワードハッシュの除外**
   - レスポンスからパスワードハッシュを除外
   - `apps/api/src/routes/users.ts` (94行目など)

8. **環境変数によるDB接続文字列管理**
   - `packages/db/prisma/schema.prisma`
   - `url = env("DATABASE_URL")`

### エラーハンドリング

9. **本番環境でのエラー詳細の非表示**
   - `apps/api/src/middleware/error.ts`
   - NODE_ENV=productionで詳細を隠す

### データベース設計

10. **論理削除の実装**
    - `isDeleted`フラグによる削除管理
    - 削除日時の記録（`deletedAt`）

11. **監査証跡**
    - `createdBy`, `updatedBy`フィールド
    - `createdAt`, `updatedAt`タイムスタンプ

---

## チェックリスト結果

### 1. 認証・認可

| 項目 | 状態 | 備考 |
|------|:----:|------|
| JWT実装の安全性 | ! | シークレットのデフォルト値に問題 (C-1) |
| パスワードハッシュの適切さ（bcrypt使用） | OK | SALT_ROUNDS=12で適切 |
| セッション管理 | ! | トークン無効化機能が不完全 (L-2) |
| RBAC実装の適切さ | OK | 権限ミドルウェアで制御 |

### 2. 入力検証

| 項目 | 状態 | 備考 |
|------|:----:|------|
| すべてのAPIエンドポイントでバリデーション実施 | OK | Zodで実装済み |
| SQLインジェクション対策 | OK | Prisma使用 |
| XSS対策 | OK | React/Next.jsのデフォルトエスケープ |
| パストラバーサル対策 | N/A | ファイル操作機能なし |

### 3. データ保護

| 項目 | 状態 | 備考 |
|------|:----:|------|
| 機密情報のハードコードがない | ! | JWTシークレットのデフォルト値 (C-1) |
| 適切なエラーメッセージ（情報漏洩なし） | ! | 開発環境での詳細漏洩 (M-3) |
| ログに機密情報が含まれない | ! | エラーオブジェクト出力 (M-4) |

### 4. OWASP Top 10チェック

| 項目 | 状態 | 備考 |
|------|:----:|------|
| A01 アクセス制御の不備 | OK | RBAC実装済み |
| A02 暗号化の失敗 | ! | JWTシークレット問題 (C-1) |
| A03 インジェクション | OK | Prisma/Zodで対策済み |
| A07 認証の不備 | ! | localStorageトークン保存 (H-1) |

---

## 推奨優先度

| 優先度 | 対応項目 | 推定工数 |
|:------:|----------|---------|
| 1 | C-1: JWT シークレットのデフォルト値削除 | 0.5h |
| 2 | H-1: トークン保存方法の改善 | 8h |
| 3 | H-2: CORS設定の厳格化 | 1h |
| 4 | M-1: レート制限の実装 | 4h |
| 5 | M-2: 検索クエリの長さ制限 | 2h |
| 6 | M-3: エラーハンドリング改善 | 1h |
| 7 | M-4: ログ出力の改善 | 2h |
| 8 | L-1~L-3: その他改善 | 4h |

---

## 結論

SalesQuestのセキュリティ実装は全体的に良好であり、基本的なセキュリティ対策（認証、認可、入力検証、SQLインジェクション対策）は適切に実装されています。

しかし、**Critical 1件（JWTシークレットのデフォルト値）**は本番デプロイ前に必ず修正が必要です。また、**High 2件**（localStorageへのトークン保存、CORS設定）もリリース前に対応することを強く推奨します。

総合評価 **B** は、基本的なセキュリティは確保されているが、いくつかの重要な改善点があることを示しています。Critical/High項目を修正後は、評価 **A** に達する見込みです。

---

**レビュー実施者**: Claude (AI Assistant)
**レビュー手法**: 静的コード解析
**対象コミット**: 最新（master）
