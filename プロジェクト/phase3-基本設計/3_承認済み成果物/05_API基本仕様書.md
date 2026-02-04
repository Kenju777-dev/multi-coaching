# API設計書

| 項目 | 内容 |
|------|------|
| プロジェクト名 | SalesQuest（SFA営業支援システム） |
| 文書番号 | SQ-P3-003 |
| 版数 | 1.0 |
| 作成日 | 2026-02-03 |
| 作成元 | Phase 2 機能要求一覧（SQ-P2-001）、ER論理モデル（SQ-P3-001） |

---

## 1. API設計方針

### 1.1 基本原則

- RESTful API設計
- JSON形式でのリクエスト/レスポンス
- HTTPメソッドの意味に従った操作
- 適切なHTTPステータスコードの使用
- 認証にはJWT（JSON Web Token）を使用

### 1.2 URL設計規則

```
{baseUrl}/api/{version}/{resource}/{id}/{sub-resource}
```

- ベースURL: `https://api.salesquest.example.com`
- バージョン: `v1`
- リソース名は複数形（accounts, leads, opportunities等）
- ケバブケースを使用（opportunity-line-items）

### 1.3 HTTPメソッド

| メソッド | 用途 | 冪等性 |
|---------|------|:------:|
| GET | リソースの取得 | Yes |
| POST | リソースの作成 | No |
| PUT | リソースの全体更新 | Yes |
| PATCH | リソースの部分更新 | Yes |
| DELETE | リソースの削除 | Yes |

### 1.4 HTTPステータスコード

| コード | 意味 | 使用場面 |
|--------|------|----------|
| 200 | OK | 正常終了（GET, PUT, PATCH, DELETE） |
| 201 | Created | リソース作成成功（POST） |
| 204 | No Content | 正常終了（レスポンスボディなし） |
| 400 | Bad Request | リクエスト不正 |
| 401 | Unauthorized | 認証エラー |
| 403 | Forbidden | 権限エラー |
| 404 | Not Found | リソースが見つからない |
| 409 | Conflict | 競合エラー（重複等） |
| 422 | Unprocessable Entity | バリデーションエラー |
| 500 | Internal Server Error | サーバーエラー |

### 1.5 共通レスポンス形式

**成功レスポンス（単一リソース）**:
```json
{
  "data": {
    "id": "uuid",
    "type": "account",
    "attributes": { ... }
  }
}
```

**成功レスポンス（コレクション）**:
```json
{
  "data": [
    { "id": "uuid", "type": "account", "attributes": { ... } }
  ],
  "meta": {
    "totalCount": 100,
    "page": 1,
    "pageSize": 20,
    "totalPages": 5
  }
}
```

**エラーレスポンス**:
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "入力値に誤りがあります",
    "details": [
      { "field": "name", "message": "必須項目です" }
    ]
  }
}
```

---

## 2. 認証API

### 2.1 ログイン

**POST** `/api/v1/auth/login`

ユーザー認証を行い、アクセストークンを発行する。

**リクエスト**:
```json
{
  "loginId": "user@example.com",
  "password": "password123"
}
```

**レスポンス（200 OK）**:
```json
{
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
    "expiresIn": 3600,
    "tokenType": "Bearer",
    "user": {
      "id": "uuid",
      "loginId": "user@example.com",
      "displayName": "山田 太郎",
      "email": "user@example.com",
      "role": {
        "id": "uuid",
        "code": "USER",
        "name": "一般ユーザー"
      }
    }
  }
}
```

**エラーレスポンス（401 Unauthorized）**:
```json
{
  "error": {
    "code": "AUTH_FAILED",
    "message": "ログインIDまたはパスワードが正しくありません"
  }
}
```

---

### 2.2 ログアウト

**POST** `/api/v1/auth/logout`

セッションを終了し、トークンを無効化する。

**リクエストヘッダー**:
```
Authorization: Bearer {accessToken}
```

**レスポンス（204 No Content）**: 空

---

### 2.3 トークンリフレッシュ

**POST** `/api/v1/auth/refresh`

リフレッシュトークンを使用して新しいアクセストークンを取得する。

**リクエスト**:
```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

**レスポンス（200 OK）**:
```json
{
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "expiresIn": 3600
  }
}
```

---

### 2.4 パスワード変更

**POST** `/api/v1/auth/change-password`

自身のパスワードを変更する。

**リクエスト**:
```json
{
  "currentPassword": "oldPassword123",
  "newPassword": "newPassword456"
}
```

**レスポンス（200 OK）**:
```json
{
  "data": {
    "message": "パスワードを変更しました"
  }
}
```

---

### 2.5 現在のユーザー情報取得

**GET** `/api/v1/auth/me`

ログイン中のユーザー情報を取得する。

**レスポンス（200 OK）**:
```json
{
  "data": {
    "id": "uuid",
    "type": "user",
    "attributes": {
      "loginId": "user@example.com",
      "displayName": "山田 太郎",
      "email": "user@example.com",
      "role": {
        "id": "uuid",
        "code": "USER",
        "name": "一般ユーザー"
      },
      "member": {
        "id": "uuid",
        "memberCode": "M00001",
        "name": "山田 太郎",
        "sector": {
          "id": "uuid",
          "code": "SE",
          "name": "Strategy Edge"
        }
      },
      "lastLoginAt": "2026-02-03T10:00:00Z"
    }
  }
}
```

---

## 3. 取引先API

### 3.1 取引先一覧取得

**GET** `/api/v1/accounts`

取引先の一覧を取得する。

**クエリパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| page | number | N | ページ番号（デフォルト: 1） |
| pageSize | number | N | 1ページあたりの件数（デフォルト: 20, 最大: 100） |
| sort | string | N | ソート項目（例: name, -createdAt） |
| accountCode | string | N | 取引先コード（部分一致） |
| name | string | N | 取引先名（部分一致） |
| accountOwnerId | uuid | N | 担当者ID |
| isActive | boolean | N | 有効フラグ |

**レスポンス（200 OK）**:
```json
{
  "data": [
    {
      "id": "uuid",
      "type": "account",
      "attributes": {
        "accountCode": "AC00001",
        "name": "株式会社テックソリューション",
        "accountOwner": {
          "id": "uuid",
          "name": "山田 太郎"
        },
        "ndaStatus": true,
        "contractStatus": "締結済み",
        "createdAt": "2026-01-10T10:00:00Z",
        "updatedAt": "2026-01-20T15:30:00Z"
      }
    }
  ],
  "meta": {
    "totalCount": 100,
    "page": 1,
    "pageSize": 20,
    "totalPages": 5
  }
}
```

---

### 3.2 取引先詳細取得

**GET** `/api/v1/accounts/{id}`

指定した取引先の詳細を取得する。

**レスポンス（200 OK）**:
```json
{
  "data": {
    "id": "uuid",
    "type": "account",
    "attributes": {
      "accountCode": "AC00001",
      "name": "株式会社テックソリューション",
      "accountOwner": {
        "id": "uuid",
        "name": "山田 太郎"
      },
      "ndaStatus": true,
      "contractStatus": "締結済み",
      "paymentMethod": "銀行振込",
      "paymentTerms": "月末締め翌月末払い",
      "invoiceFormat": "標準",
      "invoiceDestination": "〒100-0001 東京都千代田区...",
      "remarks": "重要顧客",
      "isActive": true,
      "createdAt": "2026-01-10T10:00:00Z",
      "updatedAt": "2026-01-20T15:30:00Z",
      "createdBy": { "id": "uuid", "displayName": "山田 太郎" },
      "updatedBy": { "id": "uuid", "displayName": "佐藤 花子" }
    },
    "relationships": {
      "organizations": [
        { "id": "uuid", "name": "情報システム部" }
      ],
      "contacts": [
        { "id": "uuid", "name": "田中 健一", "title": "部長" }
      ],
      "contracts": [
        { "id": "uuid", "contractName": "2026年度 基本契約" }
      ]
    }
  }
}
```

---

### 3.3 取引先作成

**POST** `/api/v1/accounts`

新規取引先を作成する。

**リクエスト**:
```json
{
  "name": "新規取引先株式会社",
  "accountOwnerId": "uuid",
  "ndaStatus": false,
  "contractStatus": "未締結",
  "paymentMethod": "銀行振込",
  "paymentTerms": "月末締め翌月末払い",
  "invoiceFormat": "標準",
  "invoiceDestination": "〒100-0001...",
  "remarks": ""
}
```

**レスポンス（201 Created）**:
```json
{
  "data": {
    "id": "uuid",
    "type": "account",
    "attributes": {
      "accountCode": "AC00002",
      "name": "新規取引先株式会社",
      ...
    }
  }
}
```

---

### 3.4 取引先更新

**PUT** `/api/v1/accounts/{id}`

取引先情報を更新する。

**リクエスト**:
```json
{
  "name": "株式会社テックソリューション（変更後）",
  "accountOwnerId": "uuid",
  "ndaStatus": true,
  "contractStatus": "締結済み",
  ...
}
```

**レスポンス（200 OK）**: 更新後の取引先データ

---

### 3.5 取引先削除

**DELETE** `/api/v1/accounts/{id}`

取引先を論理削除する。

**レスポンス（204 No Content）**: 空

---

### 3.6 取引先の組織一覧取得

**GET** `/api/v1/accounts/{id}/organizations`

指定した取引先の組織一覧を取得する。

**レスポンス（200 OK）**:
```json
{
  "data": [
    {
      "id": "uuid",
      "type": "organization",
      "attributes": {
        "name": "情報システム部",
        "parentOrgId": null,
        "sortOrder": 1,
        "children": [
          {
            "id": "uuid",
            "name": "開発課",
            "parentOrgId": "uuid",
            "sortOrder": 1
          }
        ]
      }
    }
  ]
}
```

---

### 3.7 取引先の連絡先一覧取得

**GET** `/api/v1/accounts/{id}/contacts`

指定した取引先の連絡先一覧を取得する。

---

### 3.8 取引先の契約一覧取得

**GET** `/api/v1/accounts/{id}/contracts`

指定した取引先の契約一覧を取得する。

---

### 3.9 取引先のアクションログ一覧取得

**GET** `/api/v1/accounts/{id}/action-logs`

指定した取引先のアクションログ一覧を取得する。

---

## 4. リードAPI

### 4.1 リード一覧取得

**GET** `/api/v1/leads`

リードの一覧を取得する。

**クエリパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| page | number | N | ページ番号 |
| pageSize | number | N | 1ページあたりの件数 |
| sort | string | N | ソート項目 |
| keyword | string | N | キーワード検索（タイトル、会社名） |
| status | string | N | ステータス（new/contacted/qualified/unqualified/converted） |
| leadSource | string | N | リードソース |
| leadOwnerId | uuid | N | 担当者ID |
| accountId | uuid | N | 取引先ID |

**レスポンス（200 OK）**:
```json
{
  "data": [
    {
      "id": "uuid",
      "type": "lead",
      "attributes": {
        "leadCode": "LD00001",
        "title": "CRMシステム導入検討",
        "account": {
          "id": "uuid",
          "name": "株式会社テックソリューション"
        },
        "leadOwner": {
          "id": "uuid",
          "name": "山田 太郎"
        },
        "status": "new",
        "leadSource": "web",
        "expectedAmount": 50000000,
        "createdAt": "2026-01-15T10:30:00Z"
      }
    }
  ],
  "meta": { ... }
}
```

---

### 4.2 リード詳細取得

**GET** `/api/v1/leads/{id}`

---

### 4.3 リード作成

**POST** `/api/v1/leads`

**リクエスト**:
```json
{
  "accountId": "uuid",
  "title": "新規リード",
  "leadSource": "referral",
  "leadOwnerId": "uuid",
  "status": "new",
  "expectedAmount": 10000000,
  "expectedStartDate": "2026-04-01",
  "description": "紹介案件"
}
```

---

### 4.4 リード更新

**PUT** `/api/v1/leads/{id}`

---

### 4.5 リード削除

**DELETE** `/api/v1/leads/{id}`

---

### 4.6 リードの商談化

**POST** `/api/v1/leads/{id}/convert`

リードを商談に変換する。

**リクエスト**:
```json
{
  "opportunityName": "CRMシステム導入プロジェクト",
  "sectorId": "uuid",
  "phaseId": "uuid",
  "expectedAmount": 50000000,
  "expectedCloseDate": "2026-03-31"
}
```

**レスポンス（201 Created）**:
```json
{
  "data": {
    "lead": {
      "id": "uuid",
      "status": "converted",
      "convertedOpportunityId": "uuid"
    },
    "opportunity": {
      "id": "uuid",
      "opportunityCode": "OP00001",
      "name": "CRMシステム導入プロジェクト"
    }
  }
}
```

---

### 4.7 リードのアクションログ一覧取得

**GET** `/api/v1/leads/{id}/action-logs`

---

### 4.8 リードのアクションログ作成

**POST** `/api/v1/leads/{id}/action-logs`

**リクエスト**:
```json
{
  "actionType": "call",
  "content": "初回コンタクト。CRMに興味あり。",
  "actionDate": "2026-02-03T10:30:00Z"
}
```

---

## 5. 商談API

### 5.1 商談一覧取得

**GET** `/api/v1/opportunities`

**クエリパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| page | number | N | ページ番号 |
| pageSize | number | N | 1ページあたりの件数 |
| sort | string | N | ソート項目 |
| keyword | string | N | キーワード検索（商談名、取引先名） |
| accountId | uuid | N | 取引先ID |
| sectorId | uuid | N | セクターID |
| phaseId | uuid | N | フェーズID |
| opportunityOwnerId | uuid | N | 担当者ID |
| tierId | uuid | N | TierID |
| expectedCloseDateFrom | date | N | 受注予定日（開始） |
| expectedCloseDateTo | date | N | 受注予定日（終了） |
| startDateFrom | date | N | 契約開始日（開始） |
| startDateTo | date | N | 契約開始日（終了） |
| isClosed | boolean | N | クローズフラグ |
| probabilityMin | number | N | 確度最小値 |
| probabilityMax | number | N | 確度最大値 |

**レスポンス（200 OK）**:
```json
{
  "data": [
    {
      "id": "uuid",
      "type": "opportunity",
      "attributes": {
        "opportunityCode": "OP00001",
        "name": "CRMシステム導入プロジェクト",
        "account": {
          "id": "uuid",
          "name": "株式会社テックソリューション"
        },
        "sector": {
          "id": "uuid",
          "code": "SE",
          "name": "Strategy Edge"
        },
        "opportunityOwner": {
          "id": "uuid",
          "name": "山田 太郎"
        },
        "phase": {
          "id": "uuid",
          "code": "proposal_1",
          "name": "提案1"
        },
        "probability": 70,
        "expectedAmount": 50000000,
        "expectedCloseDate": "2026-02-28",
        "tier": {
          "id": "uuid",
          "name": "Tier 1"
        },
        "isClosed": false,
        "lastActionDate": "2026-01-25",
        "createdAt": "2026-01-10T10:00:00Z"
      }
    }
  ],
  "meta": { ... }
}
```

---

### 5.2 商談詳細取得

**GET** `/api/v1/opportunities/{id}`

**レスポンス（200 OK）**:
```json
{
  "data": {
    "id": "uuid",
    "type": "opportunity",
    "attributes": {
      "opportunityCode": "OP00001",
      "name": "CRMシステム導入プロジェクト",
      "account": { ... },
      "endUser": { ... },
      "sector": { ... },
      "opportunityOwner": { ... },
      "phase": { ... },
      "probability": 70,
      "expectedAmount": 50000000,
      "actualAmount": null,
      "expectedCloseDate": "2026-02-28",
      "startDate": "2026-03-15",
      "endDate": "2026-09-30",
      "tier": { ... },
      "dealType": { ... },
      "contractType": { ... },
      "description": "...",
      "lostReason": null,
      "lostReasonDetail": null,
      "isClosed": false,
      "lastActionDate": "2026-01-25",
      "lastActionTime": "14:30",
      "sourceProjectNo": null,
      "createdAt": "2026-01-10T10:00:00Z",
      "updatedAt": "2026-01-25T15:00:00Z"
    },
    "relationships": {
      "lineItems": [ ... ],
      "contacts": [ ... ],
      "monthlyRevenues": [ ... ],
      "proposalTeam": [ ... ]
    }
  }
}
```

---

### 5.3 商談作成

**POST** `/api/v1/opportunities`

**リクエスト**:
```json
{
  "accountId": "uuid",
  "name": "新規商談",
  "sectorId": "uuid",
  "opportunityOwnerId": "uuid",
  "phaseId": "uuid",
  "probability": 30,
  "expectedAmount": 10000000,
  "expectedCloseDate": "2026-06-30",
  "startDate": "2026-07-01",
  "endDate": "2026-12-31",
  "tierId": "uuid",
  "dealTypeId": "uuid",
  "contractTypeId": "uuid",
  "endUserId": null,
  "description": ""
}
```

---

### 5.4 商談更新

**PUT** `/api/v1/opportunities/{id}`

---

### 5.5 商談削除

**DELETE** `/api/v1/opportunities/{id}`

---

### 5.6 商談フェーズ更新

**POST** `/api/v1/opportunities/{id}/phase`

商談のフェーズを変更する。

**リクエスト**:
```json
{
  "phaseId": "uuid",
  "reason": "提案書提出完了"
}
```

**レスポンス（200 OK）**:
```json
{
  "data": {
    "id": "uuid",
    "phase": {
      "id": "uuid",
      "code": "proposal_2",
      "name": "提案2"
    },
    "probability": 50
  }
}
```

---

### 5.7 商談明細一覧取得

**GET** `/api/v1/opportunities/{id}/line-items`

---

### 5.8 商談明細作成

**POST** `/api/v1/opportunities/{id}/line-items`

**リクエスト**:
```json
{
  "sectorId": "uuid",
  "classId": "uuid",
  "memberId": "uuid",
  "quantity": 1,
  "targetPrice": 1200000,
  "monthlyPrice": 1200000,
  "defaultUtilization": 100,
  "startDate": "2026-03-15",
  "endDate": "2026-09-30"
}
```

---

### 5.9 商談明細更新

**PUT** `/api/v1/opportunities/{opportunityId}/line-items/{lineItemId}`

---

### 5.10 商談明細削除

**DELETE** `/api/v1/opportunities/{opportunityId}/line-items/{lineItemId}`

---

### 5.11 商談明細一括削除

**DELETE** `/api/v1/opportunities/{id}/line-items`

**リクエスト**:
```json
{
  "ids": ["uuid1", "uuid2", "uuid3"]
}
```

---

### 5.12 商談月別売上取得

**GET** `/api/v1/opportunities/{id}/monthly-revenues`

---

### 5.13 商談月別売上更新

**PUT** `/api/v1/opportunities/{id}/monthly-revenues`

**リクエスト**:
```json
{
  "monthlyRevenues": [
    { "yearMonth": "2026-03", "amount": 8000000 },
    { "yearMonth": "2026-04", "amount": 8000000 },
    { "yearMonth": "2026-05", "amount": 8000000 }
  ]
}
```

---

### 5.14 商談の案件化

**POST** `/api/v1/opportunities/{id}/convert-to-project`

受注した商談を案件に変換する。

**リクエスト**:
```json
{
  "projectName": "CRMシステム導入プロジェクト",
  "projectManagerId": "uuid",
  "contractAmount": 50000000
}
```

**レスポンス（201 Created）**:
```json
{
  "data": {
    "opportunity": {
      "id": "uuid",
      "phase": { "code": "won", "name": "受注" },
      "isClosed": true,
      "projectId": "uuid"
    },
    "project": {
      "id": "uuid",
      "projectCode": "PJ00001",
      "name": "CRMシステム導入プロジェクト"
    }
  }
}
```

---

### 5.15 商談のアクションログ一覧取得

**GET** `/api/v1/opportunities/{id}/action-logs`

---

### 5.16 商談のアクションログ作成

**POST** `/api/v1/opportunities/{id}/action-logs`

---

### 5.17 商談連絡先管理

**GET** `/api/v1/opportunities/{id}/contacts`
**POST** `/api/v1/opportunities/{id}/contacts`
**DELETE** `/api/v1/opportunities/{id}/contacts/{contactId}`

---

## 6. 案件API

### 6.1 案件一覧取得

**GET** `/api/v1/projects`

**クエリパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| page | number | N | ページ番号 |
| pageSize | number | N | 1ページあたりの件数 |
| sort | string | N | ソート項目 |
| keyword | string | N | キーワード検索（案件名、取引先名） |
| accountId | uuid | N | 取引先ID |
| sectorId | uuid | N | セクターID |
| status | string | N | ステータス（planning/in_progress/completed/on_hold） |
| projectManagerId | uuid | N | PM ID |

---

### 6.2 案件詳細取得

**GET** `/api/v1/projects/{id}`

---

### 6.3 案件作成

**POST** `/api/v1/projects`

**リクエスト**:
```json
{
  "accountId": "uuid",
  "name": "新規案件",
  "sectorId": "uuid",
  "projectManagerId": "uuid",
  "status": "planning",
  "startDate": "2026-04-01",
  "endDate": "2026-09-30",
  "contractType": "準委任",
  "contractAmount": 30000000,
  "description": ""
}
```

---

### 6.4 案件更新

**PUT** `/api/v1/projects/{id}`

---

### 6.5 案件削除

**DELETE** `/api/v1/projects/{id}`

---

### 6.6 案件のアクションログ一覧取得

**GET** `/api/v1/projects/{id}/action-logs`

---

### 6.7 案件のアクションログ作成

**POST** `/api/v1/projects/{id}/action-logs`

---

## 7. アサインAPI

### 7.1 アサイン一覧取得

**GET** `/api/v1/assignments`

**クエリパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| page | number | N | ページ番号 |
| pageSize | number | N | 1ページあたりの件数 |
| projectId | uuid | N | 案件ID |
| memberId | uuid | N | メンバーID |
| sectorId | uuid | N | セクターID |
| classId | uuid | N | クラスID |
| yearMonthFrom | string | N | 対象年月（開始）YYYY-MM |
| yearMonthTo | string | N | 対象年月（終了）YYYY-MM |
| employmentType | string | N | 雇用形態（employee/bp） |

---

### 7.2 アサイン詳細取得

**GET** `/api/v1/assignments/{id}`

---

### 7.3 アサイン作成

**POST** `/api/v1/assignments`

**リクエスト**:
```json
{
  "projectId": "uuid",
  "memberId": "uuid",
  "yearMonth": "2026-04",
  "supervisorId": "uuid",
  "classId": "uuid",
  "standardRate": 1200000,
  "contractRate": 1100000,
  "utilizationRate": 1.00,
  "remarks": ""
}
```

---

### 7.4 アサイン更新

**PUT** `/api/v1/assignments/{id}`

---

### 7.5 アサイン削除

**DELETE** `/api/v1/assignments/{id}`

---

### 7.6 アサイン状況マトリックス取得

**GET** `/api/v1/assignments/matrix`

メンバー×月のアサイン状況をマトリックス形式で取得する。

**クエリパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| sectorId | uuid | N | セクターID |
| classId | uuid | N | クラスID |
| employmentType | string | N | 雇用形態 |
| yearMonthFrom | string | Y | 対象年月（開始） |
| yearMonthTo | string | Y | 対象年月（終了） |
| keyword | string | N | メンバー名検索 |

**レスポンス（200 OK）**:
```json
{
  "data": {
    "months": ["2026-04", "2026-05", "2026-06"],
    "members": [
      {
        "id": "uuid",
        "memberCode": "M00001",
        "name": "山田 太郎",
        "sector": { "id": "uuid", "code": "SE" },
        "class": { "id": "uuid", "code": "M" },
        "employmentType": "employee",
        "utilization": {
          "2026-04": 1.00,
          "2026-05": 0.80,
          "2026-06": 0.50
        }
      }
    ]
  }
}
```

---

## 8. マスタAPI

### 8.1 共通マスタ取得パターン

各マスタは以下のエンドポイントパターンで提供される。

| マスタ | エンドポイント |
|--------|---------------|
| セクター | `/api/v1/masters/sectors` |
| クラス | `/api/v1/masters/classes` |
| 商談フェーズ | `/api/v1/masters/opportunity-phases` |
| Tier | `/api/v1/masters/tiers` |
| 契約形態 | `/api/v1/masters/contract-types` |
| 商談タイプ | `/api/v1/masters/deal-types` |
| 失注理由 | `/api/v1/masters/lost-reasons` |
| アイテム | `/api/v1/masters/items` |
| 精算方法 | `/api/v1/masters/payment-methods` |
| 支払いサイト | `/api/v1/masters/payment-terms` |
| 請求書書式 | `/api/v1/masters/invoice-formats` |

**共通エンドポイント**:
- `GET /api/v1/masters/{type}` - 一覧取得
- `GET /api/v1/masters/{type}/{id}` - 詳細取得
- `POST /api/v1/masters/{type}` - 作成
- `PUT /api/v1/masters/{type}/{id}` - 更新
- `DELETE /api/v1/masters/{type}/{id}` - 削除

---

### 8.2 メンバー一覧取得

**GET** `/api/v1/masters/members`

**クエリパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| sectorId | uuid | N | セクターID |
| classId | uuid | N | クラスID |
| employmentType | string | N | 雇用形態 |
| employmentStatus | string | N | 在籍状況 |
| keyword | string | N | 名前検索 |
| isActive | boolean | N | 有効フラグ |

---

### 8.3 メンバー詳細取得

**GET** `/api/v1/masters/members/{id}`

---

### 8.4 メンバー作成

**POST** `/api/v1/masters/members`

---

### 8.5 メンバー更新

**PUT** `/api/v1/masters/members/{id}`

---

### 8.6 セクター別単価一覧取得

**GET** `/api/v1/masters/sector-prices`

**クエリパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| sectorId | uuid | N | セクターID |
| classId | uuid | N | クラスID |
| effectiveDate | date | N | 有効日 |

---

### 8.7 セクター別単価更新

**PUT** `/api/v1/masters/sector-prices/{id}`

---

### 8.8 マスタエクスポート

**GET** `/api/v1/masters/{type}/export`

指定したマスタをCSV形式でエクスポートする。

**レスポンス**: CSVファイル（Content-Type: text/csv）

---

### 8.9 マスタインポート

**POST** `/api/v1/masters/{type}/import`

CSVファイルからマスタデータをインポートする。

**リクエスト**: multipart/form-data
- file: CSVファイル

---

## 9. ダッシュボードAPI

### 9.1 売上パイプライン取得

**GET** `/api/v1/dashboard/pipeline`

売上パイプラインデータを取得する。

**クエリパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| fiscalYear | number | Y | 年度 |
| sectorId | uuid | N | セクターID |
| viewType | string | N | 表示タイプ（phase/dealType） |

**レスポンス（200 OK）**:
```json
{
  "data": {
    "months": ["2026-04", "2026-05", "2026-06", ...],
    "series": [
      {
        "name": "受注",
        "data": [10000000, 15000000, 20000000, ...]
      },
      {
        "name": "口頭内示",
        "data": [5000000, 8000000, 12000000, ...]
      },
      {
        "name": "提案中",
        "data": [20000000, 25000000, 30000000, ...]
      }
    ],
    "targets": [30000000, 35000000, 40000000, ...],
    "summary": {
      "totalWon": 120000000,
      "totalPipeline": 350000000,
      "totalTarget": 400000000
    }
  }
}
```

---

### 9.2 パイプライングリッド取得

**GET** `/api/v1/dashboard/pipeline-grid`

月別・セクター別の数値をグリッド形式で取得する。

**クエリパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| fiscalYear | number | Y | 年度 |

**レスポンス（200 OK）**:
```json
{
  "data": {
    "months": ["2026-04", "2026-05", ...],
    "sectors": [
      {
        "id": "uuid",
        "code": "SE",
        "name": "Strategy Edge",
        "values": {
          "2026-04": { "won": 10000000, "pipeline": 30000000, "target": 25000000 },
          "2026-05": { "won": 15000000, "pipeline": 35000000, "target": 30000000 }
        }
      }
    ],
    "totals": {
      "2026-04": { "won": 40000000, "pipeline": 120000000, "target": 100000000 },
      "2026-05": { "won": 60000000, "pipeline": 140000000, "target": 120000000 }
    }
  }
}
```

---

### 9.3 アサインサマリー取得

**GET** `/api/v1/dashboard/assignment-summary`

直近3カ月のアサインサマリーを取得する。

**クエリパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| sectorId | uuid | N | セクターID |

**レスポンス（200 OK）**:
```json
{
  "data": {
    "months": ["2026-02", "2026-03", "2026-04"],
    "summary": [
      {
        "yearMonth": "2026-02",
        "totalMembers": 50,
        "assignedMembers": 45,
        "unassignedMembers": 5,
        "averageUtilization": 0.85
      }
    ]
  }
}
```

---

## 10. 売上目標・計画API

### 10.1 売上目標取得

**GET** `/api/v1/sales-targets`

**クエリパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| fiscalYear | number | Y | 年度 |
| sectorId | uuid | N | セクターID |

---

### 10.2 売上目標更新

**PUT** `/api/v1/sales-targets`

**リクエスト**:
```json
{
  "fiscalYear": 2026,
  "targets": [
    {
      "sectorId": "uuid",
      "yearMonth": "2026-04",
      "targetAmount": 30000000,
      "planAmount": 28000000
    }
  ]
}
```

---

## 11. 権限管理API

### 11.1 ユーザー一覧取得

**GET** `/api/v1/users`

---

### 11.2 ユーザー詳細取得

**GET** `/api/v1/users/{id}`

---

### 11.3 ユーザー作成

**POST** `/api/v1/users`

**リクエスト**:
```json
{
  "loginId": "newuser@example.com",
  "displayName": "新規 ユーザー",
  "email": "newuser@example.com",
  "roleId": "uuid",
  "password": "initialPassword123"
}
```

---

### 11.4 ユーザー更新

**PUT** `/api/v1/users/{id}`

---

### 11.5 ユーザーステータス変更

**PATCH** `/api/v1/users/{id}/status`

**リクエスト**:
```json
{
  "status": "inactive"
}
```

---

### 11.6 ロール一覧取得

**GET** `/api/v1/roles`

---

### 11.7 ロール詳細取得

**GET** `/api/v1/roles/{id}`

---

### 11.8 ロール作成

**POST** `/api/v1/roles`

---

### 11.9 ロール更新

**PUT** `/api/v1/roles/{id}`

---

### 11.10 権限マトリックス取得

**GET** `/api/v1/permissions/matrix`

画面×ロールの権限マトリックスを取得する。

**レスポンス（200 OK）**:
```json
{
  "data": {
    "screens": [
      { "id": "dashboard", "name": "ダッシュボード" },
      { "id": "accounts", "name": "取引先管理" },
      { "id": "leads", "name": "リード管理" }
    ],
    "roles": [
      { "id": "uuid", "code": "ADMIN", "name": "管理者" },
      { "id": "uuid", "code": "USER", "name": "一般ユーザー" }
    ],
    "matrix": {
      "dashboard": {
        "ADMIN": ["read"],
        "USER": ["read"]
      },
      "accounts": {
        "ADMIN": ["read", "create", "update", "delete"],
        "USER": ["read", "create", "update"]
      }
    }
  }
}
```

---

### 11.11 権限マトリックス更新

**PUT** `/api/v1/permissions/matrix`

**リクエスト**:
```json
{
  "updates": [
    {
      "roleId": "uuid",
      "screenId": "accounts",
      "actions": ["read", "create", "update"]
    }
  ]
}
```

---

## 12. 検索バリアントAPI

### 12.1 検索バリアント一覧取得

**GET** `/api/v1/search-variants`

**クエリパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| screenId | string | Y | 画面ID |

---

### 12.2 検索バリアント作成

**POST** `/api/v1/search-variants`

**リクエスト**:
```json
{
  "screenId": "opportunities",
  "variantName": "今月の商談",
  "conditions": {
    "expectedCloseDateFrom": "2026-02-01",
    "expectedCloseDateTo": "2026-02-28"
  },
  "isDefault": true
}
```

---

### 12.3 検索バリアント更新

**PUT** `/api/v1/search-variants/{id}`

---

### 12.4 検索バリアント削除

**DELETE** `/api/v1/search-variants/{id}`

---

## 改訂履歴

| 版数 | 日付 | 変更内容 | 担当 |
|------|------|----------|------|
| 1.0 | 2026-02-03 | 初版作成 | basic-design-agent |
