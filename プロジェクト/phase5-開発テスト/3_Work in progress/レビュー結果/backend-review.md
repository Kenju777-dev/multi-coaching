# バックエンドコードレビュー結果

**レビュー日**: 2026-02-04
**レビュー対象**: SalesQuest/apps/api/src/ 配下のTypeScriptファイル
**レビュアー**: Claude Code Review

---

## レビュー方式

### 形式レビュー（第1層）
- コーディング規約準拠: PASS
- TypeScript strict mode: PASS
- ファイル構成・命名規則: PASS
- インポート・エクスポート整合性: PASS

### 内容レビュー（第2層）
- ビジネスロジックの正確性: PASS
- セキュリティ対策: FAIL（Critical 2件）
- エラーハンドリング: PASS（軽微な改善点あり）
- パフォーマンス: PASS

---

## サマリー

- **総合評価**: B
- **重大な問題**: 2件
- **軽微な問題**: 8件
- **推奨改善**: 10件

---

## 重大な問題（修正必須）

### 1. JWTシークレットのデフォルト値が本番環境でも使用される可能性

**ファイル**: `apps/api/src/utils/jwt.ts`

**問題箇所**（20-26行目）:
```typescript
function getJwtSecret(): string {
  return process.env.JWT_SECRET || 'development-secret-key';
}

function getJwtRefreshSecret(): string {
  return process.env.JWT_REFRESH_SECRET || 'development-refresh-secret-key';
}
```

**説明**: 環境変数が設定されていない場合、ハードコードされたデフォルトシークレットが使用されます。本番環境でこのデフォルト値が使用されると、重大なセキュリティリスクとなります。

**推奨対応**:
```typescript
function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET must be set in production');
    }
    return 'development-secret-key';
  }
  return secret;
}
```

---

### 2. マスタAPIに権限チェックがない

**ファイル**: `apps/api/src/routes/masters.ts`

**問題箇所**: 全てのマスタCRUD操作（セクター、クラス、商談フェーズ、Tier、DealType、ContractType、LostReason）

**説明**: マスタデータの作成・更新・削除に対して `permissionMiddleware` が適用されておらず、認証されたユーザーであれば誰でもマスタデータを変更できてしまいます。他のルーターファイル（accounts.ts、leads.ts等）では適切に権限チェックが実装されています。

**推奨対応**:
```typescript
// 例: セクター作成
router.post('/sectors', permissionMiddleware(['master:create']), async (c) => {
  // ...
});

// 例: セクター更新
router.put('/sectors/:id', permissionMiddleware(['master:update']), async (c) => {
  // ...
});

// 例: セクター削除
router.delete('/sectors/:id', permissionMiddleware(['master:delete']), async (c) => {
  // ...
});
```

---

## 軽微な問題（推奨修正）

### 1. `any`型の多用

**該当ファイル**: 複数のルーターファイル

**問題箇所例**（accounts.ts 64行目）:
```typescript
const where: any = {};
```

**説明**: Prismaのwhere条件構築で`any`型が使用されています。型安全性が損なわれ、コンパイル時にエラーを検出できません。

**推奨対応**: Prismaが生成する型を使用する
```typescript
import { Prisma } from '@prisma/client';
const where: Prisma.AccountWhereInput = {};
```

---

### 2. エラーログにスタックトレースが含まれない

**該当ファイル**: 全てのルーターファイル

**問題箇所例**（auth.ts 156-159行目）:
```typescript
} catch (error) {
  console.error('Login error:', error);
  return serverError(c);
}
```

**説明**: エラーオブジェクトを`console.error`に渡していますが、スタックトレースの詳細が失われる可能性があります。

**推奨対応**:
```typescript
} catch (error) {
  console.error('Login error:', error instanceof Error ? error.stack : error);
  return serverError(c);
}
```

---

### 3. アクションログ関数の型が`any`

**ファイル**: `apps/api/src/routes/action-logs.ts`

**問題箇所**（290-293行目）:
```typescript
export async function getAccountActionLogs(
  c: any,
  prisma: PrismaClient,
  accountCode: string
)
```

**説明**: Context型が`any`になっており、型安全性が失われています。

**推奨対応**:
```typescript
import type { Context } from 'hono';
export async function getAccountActionLogs(
  c: Context,
  prisma: PrismaClient,
  accountCode: string
)
```

---

### 4. 論理削除と物理削除の混在

**該当ファイル**: 複数のルーターファイル

**説明**:
- 取引先、リード、商談、案件、メンバーは**論理削除**（isActive=falseまたはisDeleted=true）
- ユーザー、ロール、売上目標は**物理削除**

これ自体は問題ではありませんが、ドキュメント化されていないと保守時に混乱を招く可能性があります。

---

### 5. 入力日付文字列のフォーマット検証が不十分

**該当ファイル**: `validators/leads.ts`, `validators/opportunities.ts`等

**問題箇所例**（leads.ts 29行目）:
```typescript
expectedStartDate: z.string().optional().nullable(),
```

**説明**: 日付フィールドは単なる文字列として定義されており、フォーマット検証がありません。ルーター側で`new Date(data.expectedStartDate)`を呼び出していますが、不正な日付文字列でもエラーにならず、Invalid Dateが作成される可能性があります。

**推奨対応**:
```typescript
expectedStartDate: z.string()
  .refine((val) => !val || !isNaN(Date.parse(val)), '有効な日付形式で入力してください')
  .optional()
  .nullable(),
```

---

### 6. マスタ削除時の参照整合性チェックがない

**ファイル**: `apps/api/src/routes/masters.ts`

**問題箇所**: セクター、クラス等の削除処理

**説明**: セクターやクラスを削除する際、それを参照しているメンバーや商談が存在するかチェックしていません。Prismaの外部キー制約でエラーになる可能性がありますが、ユーザーフレンドリーなエラーメッセージは返りません。

**推奨対応**: ロール削除（roles.ts 200-202行目）のように、使用中のレコードがある場合は削除を拒否するロジックを追加
```typescript
const existingSector = await prisma.sector.findUnique({
  where: { id },
  include: { members: { take: 1 }, opportunities: { take: 1 } },
});
if (existingSector?.members.length > 0 || existingSector?.opportunities.length > 0) {
  return error(c, 'IN_USE', 'このセクターは使用中のため削除できません', 409);
}
```

---

### 7. ページネーションのオフセット計算が大量データで非効率

**該当ファイル**: 全ての一覧取得API

**問題箇所例**（accounts.ts 97-98行目）:
```typescript
skip: (page - 1) * pageSize,
take: pageSize,
```

**説明**: `skip`によるオフセットベースのページネーションは、ページ番号が大きくなると性能が劣化します。SFA5システムでは通常のユースケースでは問題になりませんが、大量データの場合はカーソルベースのページネーションを検討してください。

---

### 8. ダッシュボードAPIでSector未設定時のフィルタが正しくない

**ファイル**: `apps/api/src/routes/dashboard.ts`

**問題箇所**（137-139行目）:
```typescript
const totalOpportunities = await prisma.opportunity.count({
  where: {
    isDeleted: false,
    ...( sectorId ? { sectorId } : {} ),
  },
});
```

**説明**: 条件付きスプレッド構文は動作しますが、読みやすさの観点から明示的な条件分岐が推奨されます。また、統一性のため他のクエリと同じパターンを使用すべきです。

---

## 推奨改善（任意）

### 1. 重複コードの共通化

**説明**: バリデーションエラーのマッピング処理が全てのルーターで重複しています。

**問題箇所例**:
```typescript
const details = parseResult.error.errors.map((e) => ({
  field: e.path.join('.'),
  message: e.message,
}));
return validationError(c, details);
```

**推奨対応**: ユーティリティ関数を作成
```typescript
// utils/validation.ts
export function handleZodError(c: Context, error: ZodError) {
  const details = error.errors.map((e) => ({
    field: e.path.join('.'),
    message: e.message,
  }));
  return validationError(c, details);
}
```

---

### 2. トランザクション処理の統一

**説明**: 商談やリードの一部のルーターでは`prisma.$transaction`を使用していますが、複数テーブルを更新する他の処理では使用されていません。

**推奨対応**: アクションログ作成時の商談更新など、複数の更新が必要な処理にはトランザクションを使用

---

### 3. レート制限の実装

**説明**: 現在、レート制限が実装されていません。ログインAPIなどは特にブルートフォース攻撃の対象になりやすいです。

**推奨対応**: Honoのレート制限ミドルウェアを追加
```typescript
import { rateLimiter } from 'hono-rate-limiter';

app.use('/api/v1/auth/login', rateLimiter({
  windowMs: 15 * 60 * 1000, // 15分
  limit: 5, // 5回まで
}));
```

---

### 4. ログ出力のレベル分け

**説明**: 全てのログが`console.error`で出力されていますが、レベル（info, warn, error）を分けることで運用時のトラブルシューティングが容易になります。

**推奨対応**: pinoなどのロガーライブラリを導入

---

### 5. ヘルスチェックの強化

**ファイル**: `apps/api/src/index.ts`

**現在の実装**（39行目）:
```typescript
app.get('/health', (c) => c.json({ status: 'ok' }));
```

**推奨対応**: データベース接続の確認を追加
```typescript
app.get('/health', async (c) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return c.json({ status: 'ok', db: 'connected' });
  } catch {
    return c.json({ status: 'degraded', db: 'disconnected' }, 503);
  }
});
```

---

### 6. 入力値のサニタイズ

**説明**: 文字列フィールドの前後の空白がそのまま保存されます。

**推奨対応**: バリデーターで`.trim()`を追加
```typescript
name: z.string().trim().min(1, '名前は必須です'),
```

---

### 7. 監査ログの強化

**説明**: 現在、アクションログはユーザーが明示的に作成するものですが、データ変更の監査ログ（誰がいつ何を変更したか）は自動記録されていません。

**推奨対応**: Prismaのミドルウェアを使用して変更履歴を自動記録

---

### 8. APIバージョニングの一貫性

**説明**: 現在`/api/v1/`プレフィックスが使用されていますが、将来のバージョンアップ戦略が不明確です。

**推奨対応**: バージョニング戦略をドキュメント化

---

### 9. 環境変数の検証

**説明**: 起動時に必要な環境変数が設定されているか検証されていません。

**推奨対応**: 起動時に必須環境変数をチェック
```typescript
const requiredEnvVars = ['DATABASE_URL', 'JWT_SECRET', 'JWT_REFRESH_SECRET'];
for (const envVar of requiredEnvVars) {
  if (!process.env[envVar] && process.env.NODE_ENV === 'production') {
    throw new Error(`Environment variable ${envVar} is required`);
  }
}
```

---

### 10. 定数の外部化

**説明**: アカウントロック設定などの定数がコード内にハードコードされています。

**ファイル**: `apps/api/src/routes/auth.ts`
```typescript
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MINUTES = 15;
```

**推奨対応**: 環境変数または設定ファイルで管理

---

## 良い点

### 1. 一貫したコードスタイル
- 全てのルーターファイルで同じパターン（関数コメント、エラーハンドリング、レスポンスフォーマット）が使用されています。
- TypeScript + ESモジュールの一貫した使用。

### 2. 適切なバリデーション
- Zodを使用した入力バリデーションが全てのエンドポイントで実装されています。
- バリデーションエラーの詳細なフィードバック（フィールド名とメッセージ）が返されます。

### 3. Prismaによる安全なデータアクセス
- パラメータ化クエリによりSQLインジェクションのリスクが軽減されています。
- 型安全なデータベースアクセス。

### 4. 認証・認可の実装
- JWT認証が適切に実装されています（アクセストークン/リフレッシュトークンの分離）。
- 権限ベースのアクセス制御（ほとんどのAPIで実装）。
- アカウントロック機能の実装。

### 5. トランザクション処理
- 複雑な更新処理（リード転換、商談フェーズ変更など）でトランザクションが使用されています。

### 6. 論理削除の実装
- 重要なエンティティ（取引先、リード、商談、案件）で論理削除が実装されており、データの復元が可能です。

### 7. パスワードセキュリティ
- bcryptによる適切なハッシュ化（SALT_ROUNDS = 12）。
- レスポンスからパスワードハッシュを除外する処理。

### 8. 統一されたレスポンスフォーマット
- 成功/エラーレスポンスの一貫したフォーマット。
- 適切なHTTPステータスコードの使用。

### 9. ページネーションの実装
- 全ての一覧取得APIでページネーションが実装されています。
- メタ情報（totalCount, totalPages）の提供。

### 10. 関連データの効率的な取得
- Prismaの`include`を使用した関連データの一括取得（N+1クエリの回避）。
- `select`による必要なフィールドのみの取得。

---

## レビュー対象ファイル一覧

| カテゴリ | ファイルパス |
|---------|-------------|
| エントリポイント | `apps/api/src/index.ts` |
| ルーター | `apps/api/src/routes/auth.ts` |
| ルーター | `apps/api/src/routes/accounts.ts` |
| ルーター | `apps/api/src/routes/leads.ts` |
| ルーター | `apps/api/src/routes/opportunities.ts` |
| ルーター | `apps/api/src/routes/projects.ts` |
| ルーター | `apps/api/src/routes/masters.ts` |
| ルーター | `apps/api/src/routes/members.ts` |
| ルーター | `apps/api/src/routes/dashboard.ts` |
| ルーター | `apps/api/src/routes/action-logs.ts` |
| ルーター | `apps/api/src/routes/sales-targets.ts` |
| ルーター | `apps/api/src/routes/users.ts` |
| ルーター | `apps/api/src/routes/roles.ts` |
| ルーター | `apps/api/src/routes/permissions.ts` |
| ミドルウェア | `apps/api/src/middleware/auth.ts` |
| ミドルウェア | `apps/api/src/middleware/error.ts` |
| ユーティリティ | `apps/api/src/utils/jwt.ts` |
| ユーティリティ | `apps/api/src/utils/password.ts` |
| ユーティリティ | `apps/api/src/utils/response.ts` |
| バリデーター | `apps/api/src/validators/auth.ts` |
| バリデーター | `apps/api/src/validators/accounts.ts` |
| バリデーター | `apps/api/src/validators/leads.ts` |
| バリデーター | `apps/api/src/validators/opportunities.ts` |
| バリデーター | `apps/api/src/validators/projects.ts` |
| バリデーター | `apps/api/src/validators/masters.ts` |
| バリデーター | `apps/api/src/validators/members.ts` |
| バリデーター | `apps/api/src/validators/action-logs.ts` |
| バリデーター | `apps/api/src/validators/sales-targets.ts` |
| バリデーター | `apps/api/src/validators/permissions.ts` |

---

## 結論

SalesQuestのバックエンドAPIは全体的に良好な品質で実装されています。コードの一貫性、バリデーション、認証・認可の実装は優れています。

ただし、以下の2点は**セキュリティ上の重大な問題**として早急な対応を推奨します：

1. **JWTシークレットのデフォルト値問題** - 本番環境で環境変数未設定時にエラーを発生させる
2. **マスタAPIの権限チェック不足** - `permissionMiddleware`を追加する

その他の軽微な問題と推奨改善事項については、優先度を判断した上で順次対応することを推奨します。
