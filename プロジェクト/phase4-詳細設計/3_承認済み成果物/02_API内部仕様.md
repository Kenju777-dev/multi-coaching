# API内部仕様

| 項目 | 内容 |
|------|------|
| プロジェクト名 | SalesQuest（SFA営業支援システム） |
| 文書番号 | SQ-P4-API-001 |
| 版数 | 1.0 |
| 作成日 | 2026-02-03 |

---

## 1. 概要

### 1.1 目的

本ドキュメントは、Phase 3で定義したAPI基本仕様を実装レベルに詳細化し、内部処理の設計を定義する。

### 1.2 対象レイヤー

```
Presentation Layer (Controller)
        ↓
Application Layer (UseCase/Service)
        ↓
Domain Layer (Entity/Repository Interface)
        ↓
Infrastructure Layer (Repository Implementation)
```

---

## 2. 入力検証設計

### 2.1 バリデーション層

| 層 | 検証内容 | 実装箇所 |
|----|---------|---------|
| Controller | 形式検証（必須、型、桁数） | class-validator デコレータ |
| UseCase | 業務検証（整合性、存在チェック） | UseCase内部 |
| Domain | ドメインルール（不変条件） | Entity内部 |

### 2.2 バリデーションルール例

**商談登録API**:

```typescript
// DTOバリデーション
class CreateOpportunityDto {
  @IsNotEmpty({ message: '商談名は必須です' })
  @MaxLength(200, { message: '商談名は200文字以内で入力してください' })
  name: string;

  @IsNotEmpty({ message: '取引先は必須です' })
  @IsUUID('4', { message: '取引先IDの形式が不正です' })
  accountId: string;

  @IsOptional()
  @IsNumber({}, { message: '金額は数値で入力してください' })
  @Min(0, { message: '金額は0以上で入力してください' })
  amount?: number;

  @IsOptional()
  @IsDateString({}, { message: '日付形式が不正です' })
  closeDate?: string;
}
```

### 2.3 エラーメッセージ形式

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "入力値に誤りがあります",
    "details": [
      { "field": "name", "message": "商談名は必須です" },
      { "field": "amount", "message": "金額は0以上で入力してください" }
    ]
  }
}
```

---

## 3. DTO⇔ドメインマッピング

### 3.1 マッピング方針

| 変換 | 方法 | 理由 |
|------|------|------|
| DTO → Domain Entity | 明示的マッピング関数 | ドメインロジックの隠蔽 |
| Domain Entity → DTO | 明示的マッピング関数 | レスポンス形式の制御 |

### 3.2 マッピング実装例

```typescript
// DTO → Domain
function toOpportunityEntity(dto: CreateOpportunityDto): Opportunity {
  return new Opportunity({
    name: dto.name,
    accountId: AccountId.create(dto.accountId),
    amount: Money.of(dto.amount ?? 0),
    closeDate: dto.closeDate ? new Date(dto.closeDate) : undefined,
    phase: OpportunityPhase.LEAD_GENERATION,
  });
}

// Domain → DTO
function toOpportunityResponse(entity: Opportunity): OpportunityResponseDto {
  return {
    id: entity.id.value,
    name: entity.name,
    accountId: entity.accountId.value,
    accountName: entity.account?.name,
    amount: entity.amount.value,
    closeDate: entity.closeDate?.toISOString(),
    phase: entity.phase.value,
    phaseName: entity.phase.displayName,
    createdAt: entity.createdAt.toISOString(),
    updatedAt: entity.updatedAt.toISOString(),
  };
}
```

---

## 4. UseCase設計

### 4.1 UseCase構成

| UseCase | 責務 | 依存 |
|---------|------|------|
| CreateOpportunityUseCase | 商談作成 | OpportunityRepository, AccountRepository |
| UpdateOpportunityUseCase | 商談更新 | OpportunityRepository |
| UpdateOpportunityPhaseUseCase | フェーズ更新 | OpportunityRepository, PhaseRepository |
| DeleteOpportunityUseCase | 商談削除 | OpportunityRepository |
| GetOpportunityUseCase | 商談取得 | OpportunityRepository |
| SearchOpportunitiesUseCase | 商談検索 | OpportunityQueryService |

### 4.2 UseCase実装パターン

```typescript
class CreateOpportunityUseCase {
  constructor(
    private opportunityRepository: OpportunityRepository,
    private accountRepository: AccountRepository,
  ) {}

  async execute(input: CreateOpportunityInput): Promise<OpportunityOutput> {
    // 1. 業務検証
    const account = await this.accountRepository.findById(input.accountId);
    if (!account) {
      throw new BusinessError('ACCOUNT_NOT_FOUND', '取引先が見つかりません');
    }

    // 2. エンティティ生成
    const opportunity = Opportunity.create({
      name: input.name,
      accountId: input.accountId,
      amount: input.amount,
    });

    // 3. 永続化
    await this.opportunityRepository.save(opportunity);

    // 4. 出力
    return {
      id: opportunity.id.value,
      name: opportunity.name,
    };
  }
}
```

---

## 5. エラー設計

### 5.1 エラー分類

| 分類 | エラーコード | HTTPステータス | 例 |
|------|------------|:-------------:|-----|
| 業務エラー | BUSINESS_* | 400 | 必須項目未入力、重複登録 |
| 認証エラー | AUTH_* | 401 | トークン無効、期限切れ |
| 認可エラー | FORBIDDEN | 403 | 権限不足 |
| 存在エラー | NOT_FOUND | 404 | リソースなし |
| 競合エラー | CONFLICT | 409 | 楽観ロック失敗 |
| 検証エラー | VALIDATION_ERROR | 422 | 入力形式エラー |
| システムエラー | INTERNAL_ERROR | 500 | 予期しないエラー |

### 5.2 エラーコード一覧

| コード | メッセージ | 説明 |
|--------|-----------|------|
| ACCOUNT_NOT_FOUND | 取引先が見つかりません | 指定された取引先IDが存在しない |
| OPPORTUNITY_NOT_FOUND | 商談が見つかりません | 指定された商談IDが存在しない |
| DUPLICATE_ENTRY | 重複データが存在します | 一意制約違反 |
| INVALID_PHASE_TRANSITION | 無効なフェーズ遷移です | フェーズ遷移ルール違反 |
| CONCURRENT_MODIFICATION | 他のユーザーが更新しました | 楽観ロック失敗 |

### 5.3 例外クラス設計

```typescript
// ベース例外
abstract class AppException extends Error {
  abstract readonly code: string;
  abstract readonly statusCode: number;
}

// 業務例外
class BusinessError extends AppException {
  readonly statusCode = 400;
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

// 存在しない例外
class NotFoundError extends AppException {
  readonly code = 'NOT_FOUND';
  readonly statusCode = 404;
}

// 競合例外
class ConflictError extends AppException {
  readonly code = 'CONFLICT';
  readonly statusCode = 409;
}
```

---

## 6. 性能設計

### 6.1 パフォーマンス目標

| API種別 | 目標応答時間 | 備考 |
|---------|------------|------|
| 単一取得 | 200ms以下 | キャッシュ使用可 |
| 一覧取得 | 500ms以下 | ページネーション必須 |
| 登録・更新 | 500ms以下 | トランザクション含む |
| 検索 | 1000ms以下 | 複雑な条件あり |
| ダッシュボード | 2000ms以下 | 集計処理あり |

### 6.2 N+1問題対策

```typescript
// NG: N+1
const opportunities = await opportunityRepository.findAll();
for (const opp of opportunities) {
  opp.account = await accountRepository.findById(opp.accountId); // N回
}

// OK: Eager Loading
const opportunities = await opportunityRepository.findAllWithAccounts();
// または
const opportunities = await opportunityRepository.findAll();
const accountIds = opportunities.map(o => o.accountId);
const accounts = await accountRepository.findByIds(accountIds); // 1回
// マッピング処理
```

### 6.3 ページネーション

```typescript
// リクエスト
GET /api/v1/opportunities?page=1&limit=20&sort=-createdAt

// 内部処理
const { data, total } = await opportunityQueryService.search({
  page: 1,
  limit: 20,
  sort: { field: 'createdAt', order: 'DESC' },
});

// レスポンス
{
  "data": [...],
  "meta": {
    "total": 150,
    "page": 1,
    "limit": 20,
    "totalPages": 8
  }
}
```

---

## 7. 認可チェック

### 7.1 認可チェックポイント

```typescript
// Controller層（デコレータ）
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN', 'MANAGER', 'SALES')
@Get(':id')
async getOpportunity(@Param('id') id: string) { ... }

// UseCase層（データスコープ）
async execute(input: GetOpportunityInput, user: User) {
  const opportunity = await this.repository.findById(input.id);

  // データスコープチェック
  if (!this.canAccess(user, opportunity)) {
    throw new ForbiddenError();
  }
}

private canAccess(user: User, opportunity: Opportunity): boolean {
  if (user.hasRole('ADMIN') || user.hasRole('MANAGER')) {
    return true;
  }
  // SALES: 担当商談のみ
  return opportunity.accountManagerId === user.id ||
         opportunity.proposalTeam.includes(user.id);
}
```

---

## 8. 主要API内部仕様

### 8.1 商談一覧API

| 項目 | 内容 |
|------|------|
| エンドポイント | GET /api/v1/opportunities |
| Controller | OpportunityController.search() |
| UseCase | SearchOpportunitiesUseCase |
| Query Service | OpportunityQueryService |

**処理フロー**:
1. パラメータバリデーション
2. 認可チェック（ロール確認）
3. データスコープ適用（担当商談フィルタ）
4. 検索条件構築
5. クエリ実行（JOIN: accounts, members, sectors）
6. DTO変換
7. レスポンス返却

### 8.2 商談登録API

| 項目 | 内容 |
|------|------|
| エンドポイント | POST /api/v1/opportunities |
| Controller | OpportunityController.create() |
| UseCase | CreateOpportunityUseCase |
| Repository | OpportunityRepository |

**処理フロー**:
1. DTOバリデーション
2. 認可チェック
3. 取引先存在チェック
4. 商談エンティティ生成
5. 採番（opportunityNo）
6. 永続化
7. 監査ログ記録
8. レスポンス返却

### 8.3 フェーズ更新API

| 項目 | 内容 |
|------|------|
| エンドポイント | PUT /api/v1/opportunities/:id/phase |
| Controller | OpportunityController.updatePhase() |
| UseCase | UpdateOpportunityPhaseUseCase |
| Domain Service | PhaseTransitionService |

**処理フロー**:
1. パラメータバリデーション
2. 認可チェック
3. 商談取得（楽観ロックチェック）
4. フェーズ遷移ルール検証
5. 失注フェーズの場合、失注理由必須チェック
6. フェーズ更新
7. 永続化
8. 監査ログ記録
9. レスポンス返却

---

## 改訂履歴

| 版数 | 日付 | 変更内容 | 担当 |
|------|------|----------|------|
| 1.0 | 2026-02-03 | 初版作成（遡及作成） | AI |
