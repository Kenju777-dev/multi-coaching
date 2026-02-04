# データ要求一覧

| 項目 | 内容 |
|------|------|
| プロジェクト名 | SalesQuest（SFA営業支援システム） |
| 文書番号 | SQ-P2-004 |
| 版数 | 1.0 |
| 作成日 | 2026-02-03 |
| 担当AIエージェント | requirements-analyzer |
| ユーザー承認日 | （未承認） |

---

## 1. 概念データモデル

```
[取引先]──────┬──────[リード]
    │         │
    │         └──────[商談]──────[商談明細]
    │                   │
    └──────[案件]───────┘
              │
          [アサイン]───────[メンバー]
              │
          [セクター]       [クラス]
```

---

## 2. 主要エンティティ定義

### 2.1 取引先（Account）

| 属性名 | 論理名 | データ型 | 必須 | 備考 |
|--------|--------|---------|:----:|------|
| id | ID | UUID | Y | 主キー |
| accountCode | 取引先コード | VARCHAR(20) | Y | 一意キー、例: AC00001 |
| name | 取引先名 | VARCHAR(200) | Y | 会社名 |
| accountOwner | 担当者 | UUID | N | メンバーFK |
| ndaStatus | NDA締結状況 | BOOLEAN | N | true: 締結済み |
| contractStatus | 契約状況 | VARCHAR(20) | N | 未締結/締結中/締結済み |
| paymentMethod | 精算方法 | VARCHAR(50) | N | 月次/一括 |
| paymentTerms | 支払いサイト | VARCHAR(100) | N | 末締め翌月末等 |
| invoiceFormat | 請求書書式 | VARCHAR(50) | N | クオンティア請求書/客先指定等 |
| invoiceDestination | 請求書送付先 | TEXT | N | 送付先・備考 |
| remarks | その他備考 | TEXT | N | |
| createdAt | 作成日時 | TIMESTAMP | Y | |
| updatedAt | 更新日時 | TIMESTAMP | Y | |
| createdBy | 作成者 | UUID | Y | ユーザーFK |
| updatedBy | 更新者 | UUID | Y | ユーザーFK |

**ビジネスルール**:
- 取引先コードは「AC」+ 5桁連番で自動採番
- 同一取引先名の重複登録は警告を表示（完全一致時）

---

### 2.2 リード（Lead）

| 属性名 | 論理名 | データ型 | 必須 | 備考 |
|--------|--------|---------|:----:|------|
| id | ID | UUID | Y | 主キー |
| leadCode | リードコード | VARCHAR(20) | Y | 一意キー、例: LD00001 |
| accountId | 取引先ID | UUID | Y | 取引先FK |
| title | リード名 | VARCHAR(200) | Y | 案件タイトル |
| leadSource | リードソース | VARCHAR(50) | N | 紹介/問い合わせ/既存顧客等 |
| leadOwner | 担当者 | UUID | N | メンバーFK |
| status | ステータス | VARCHAR(20) | Y | 新規/対応中/商談化/失注 |
| expectedAmount | 想定金額 | DECIMAL(15,0) | N | 概算見込み（円） |
| expectedStartDate | 想定開始日 | DATE | N | |
| description | 概要 | TEXT | N | |
| lostReason | 失注理由 | VARCHAR(200) | N | 失注時のみ |
| convertedOpportunityId | 商談化先 | UUID | N | 商談FK（商談化時） |
| createdAt | 作成日時 | TIMESTAMP | Y | |
| updatedAt | 更新日時 | TIMESTAMP | Y | |
| createdBy | 作成者 | UUID | Y | |
| updatedBy | 更新者 | UUID | Y | |

**ビジネスルール**:
- リードコードは「LD」+ 5桁連番で自動採番
- 商談化時はconvertedOpportunityIdに商談IDを設定し、statusを「商談化」に更新

---

### 2.3 商談（Opportunity）

| 属性名 | 論理名 | データ型 | 必須 | 備考 |
|--------|--------|---------|:----:|------|
| id | ID | UUID | Y | 主キー |
| opportunityCode | 商談コード | VARCHAR(20) | Y | 一意キー、例: OP00001 |
| accountId | 取引先ID | UUID | Y | 取引先FK |
| projectId | 案件ID | UUID | N | 案件FK（案件化時） |
| name | 商談名 | VARCHAR(200) | Y | |
| sectorId | セクターID | UUID | N | セクターFK |
| opportunityOwner | 商談担当者 | UUID | N | メンバーFK |
| phase | フェーズ | VARCHAR(20) | Y | 初期/提案中/交渉中/内定/受注/失注 |
| probability | 確度 | INTEGER | N | 0-100% |
| expectedAmount | 見込金額 | DECIMAL(15,0) | N | 円 |
| expectedCloseDate | 成約予定日 | DATE | N | |
| actualAmount | 確定金額 | DECIMAL(15,0) | N | 受注時確定 |
| startDate | 開始予定日 | DATE | N | |
| endDate | 終了予定日 | DATE | N | |
| description | 概要 | TEXT | N | |
| lostReason | 失注理由 | VARCHAR(200) | N | 失注時 |
| createdAt | 作成日時 | TIMESTAMP | Y | |
| updatedAt | 更新日時 | TIMESTAMP | Y | |
| createdBy | 作成者 | UUID | Y | |
| updatedBy | 更新者 | UUID | Y | |

**ビジネスルール**:
- 商談コードは「OP」+ 5桁連番で自動採番
- フェーズ変更時は履歴を記録（商談フェーズ履歴テーブル）
- 受注時は案件（Project）を自動生成または紐付け

---

### 2.4 商談明細（OpportunityLineItem）

| 属性名 | 論理名 | データ型 | 必須 | 備考 |
|--------|--------|---------|:----:|------|
| id | ID | UUID | Y | 主キー |
| opportunityId | 商談ID | UUID | Y | 商談FK |
| lineNumber | 明細番号 | INTEGER | Y | 1から連番 |
| yearMonth | 対象年月 | VARCHAR(7) | Y | YYYY-MM形式 |
| memberId | メンバーID | UUID | N | メンバーFK |
| classId | クラスID | UUID | N | クラスFK |
| plannedManMonth | 予定工数 | DECIMAL(5,2) | N | 人月 |
| unitPrice | 単価 | DECIMAL(12,0) | N | 円/人月 |
| amount | 金額 | DECIMAL(15,0) | N | 予定工数 x 単価 |
| remarks | 備考 | TEXT | N | |
| createdAt | 作成日時 | TIMESTAMP | Y | |
| updatedAt | 更新日時 | TIMESTAMP | Y | |

**ビジネスルール**:
- 商談あたりの明細は月×メンバーの組み合わせで管理
- 金額は予定工数と単価から自動計算

---

### 2.5 案件（Project）

| 属性名 | 論理名 | データ型 | 必須 | 備考 |
|--------|--------|---------|:----:|------|
| id | ID | UUID | Y | 主キー |
| projectCode | 案件コード | VARCHAR(20) | Y | 一意キー、例: PJ00001 |
| accountId | 取引先ID | UUID | Y | 取引先FK |
| name | 案件名 | VARCHAR(200) | Y | |
| sectorId | セクターID | UUID | N | セクターFK |
| projectManager | PM | UUID | N | メンバーFK |
| status | ステータス | VARCHAR(20) | Y | 進行中/完了/中断 |
| startDate | 開始日 | DATE | N | |
| endDate | 終了日 | DATE | N | |
| contractType | 契約形態 | VARCHAR(50) | N | 準委任/請負/派遣 |
| description | 概要 | TEXT | N | |
| createdAt | 作成日時 | TIMESTAMP | Y | |
| updatedAt | 更新日時 | TIMESTAMP | Y | |
| createdBy | 作成者 | UUID | Y | |
| updatedBy | 更新者 | UUID | Y | |

**ビジネスルール**:
- 案件コードは「PJ」+ 5桁連番で自動採番
- 商談から案件化時に自動生成

---

### 2.6 アサイン（Assignment）

| 属性名 | 論理名 | データ型 | 必須 | 備考 |
|--------|--------|---------|:----:|------|
| id | ID | UUID | Y | 主キー |
| assignmentCode | アサインNo | VARCHAR(20) | Y | 一意キー |
| projectId | 案件ID | UUID | Y | 案件FK |
| memberId | メンバーID | UUID | Y | メンバーFK |
| yearMonth | 対象年月 | VARCHAR(7) | Y | YYYY-MM形式 |
| supervisorId | 上位者 | UUID | N | メンバーFK |
| classId | クラス | UUID | N | クラスFK |
| standardRate | 標準単価 | DECIMAL(12,0) | N | 円/人月 |
| contractRate | 契約単価 | DECIMAL(12,0) | N | 円/人月 |
| utilizationRate | 稼働率 | DECIMAL(5,2) | N | 0.00-1.00 |
| revenue | 売上 | DECIMAL(15,0) | N | 円 |
| cost | 原価 | DECIMAL(15,0) | N | 円 |
| grossProfit | 粗利 | DECIMAL(15,0) | N | 売上-原価 |
| chargeRate | チャージ率 | DECIMAL(5,2) | N | 0.00-1.00 |
| remarks | 備考 | TEXT | N | |
| createdAt | 作成日時 | TIMESTAMP | Y | |
| updatedAt | 更新日時 | TIMESTAMP | Y | |
| createdBy | 作成者 | UUID | Y | |
| updatedBy | 更新者 | UUID | Y | |

**ビジネスルール**:
- 案件×メンバー×年月で一意
- 粗利 = 売上 - 原価（自動計算）
- チャージ率 = 売上 / (標準単価 * 稼働率)（自動計算）

---

### 2.7 メンバー（Member）

| 属性名 | 論理名 | データ型 | 必須 | 備考 |
|--------|--------|---------|:----:|------|
| id | ID | UUID | Y | 主キー |
| memberCode | 社員コード | VARCHAR(20) | Y | 一意キー |
| name | 氏名 | VARCHAR(100) | Y | |
| email | メールアドレス | VARCHAR(200) | N | |
| sectorId | 所属セクター | UUID | N | セクターFK |
| classId | クラス | UUID | N | クラスFK |
| employmentType | 雇用形態 | VARCHAR(20) | Y | 正社員/契約社員/BP |
| employmentStatus | 在籍状況 | VARCHAR(20) | Y | 在籍/退職 |
| standardRate | 標準単価 | DECIMAL(12,0) | N | 円/人月 |
| bpCost | BP原価 | DECIMAL(12,0) | N | BPの場合の原価 |
| joinDate | 入社日 | DATE | N | |
| leaveDate | 退職日 | DATE | N | |
| userId | ユーザーID | UUID | N | ユーザーFK（ログイン用） |
| createdAt | 作成日時 | TIMESTAMP | Y | |
| updatedAt | 更新日時 | TIMESTAMP | Y | |

**ビジネスルール**:
- 社員コードは「M」+ 5桁連番で自動採番
- BPの場合はbpCostを設定

---

### 2.8 ユーザー（User）

| 属性名 | 論理名 | データ型 | 必須 | 備考 |
|--------|--------|---------|:----:|------|
| id | ID | UUID | Y | 主キー |
| loginId | ログインID | VARCHAR(100) | Y | 一意キー |
| passwordHash | パスワードハッシュ | VARCHAR(255) | Y | bcrypt |
| displayName | 表示名 | VARCHAR(100) | Y | |
| email | メールアドレス | VARCHAR(200) | Y | |
| roleId | ロールID | UUID | Y | ロールFK |
| status | ステータス | VARCHAR(20) | Y | 有効/無効/ロック |
| lastLoginAt | 最終ログイン | TIMESTAMP | N | |
| passwordChangedAt | パスワード変更日時 | TIMESTAMP | N | |
| failedLoginCount | ログイン失敗回数 | INTEGER | N | 初期値0 |
| lockedUntil | ロック解除日時 | TIMESTAMP | N | |
| createdAt | 作成日時 | TIMESTAMP | Y | |
| updatedAt | 更新日時 | TIMESTAMP | Y | |

**ビジネスルール**:
- ログインID重複禁止
- パスワードは90日で有効期限切れ
- 5回連続失敗でアカウントロック（30分）

---

## 3. マスタエンティティ定義

### 3.1 セクター（Sector）

| 属性名 | 論理名 | データ型 | 必須 | 備考 |
|--------|--------|---------|:----:|------|
| id | ID | UUID | Y | 主キー |
| code | セクターコード | VARCHAR(20) | Y | 一意キー |
| name | セクター名 | VARCHAR(100) | Y | |
| shortName | 略称 | VARCHAR(50) | N | |
| displayOrder | 表示順 | INTEGER | N | |
| isActive | 有効フラグ | BOOLEAN | Y | 初期値true |
| createdAt | 作成日時 | TIMESTAMP | Y | |
| updatedAt | 更新日時 | TIMESTAMP | Y | |

**初期データ**:
| コード | セクター名 | 略称 |
|--------|-----------|------|
| FHRS | Finance&Human Resource Strategy | FHRS |
| ISDX | IT Strategy&Delivery Excellence | ISDX |
| TI | Tech Ignition | TI |
| SE | Strategy Edge | SE |

---

### 3.2 クラス（Class）

| 属性名 | 論理名 | データ型 | 必須 | 備考 |
|--------|--------|---------|:----:|------|
| id | ID | UUID | Y | 主キー |
| code | クラスコード | VARCHAR(10) | Y | 一意キー |
| name | クラス名 | VARCHAR(50) | Y | |
| level | レベル | INTEGER | Y | 並び順用 |
| standardRate | 標準単価 | DECIMAL(12,0) | N | 円/人月 |
| isActive | 有効フラグ | BOOLEAN | Y | 初期値true |
| createdAt | 作成日時 | TIMESTAMP | Y | |
| updatedAt | 更新日時 | TIMESTAMP | Y | |

**初期データ**:
| コード | クラス名 | レベル | 標準単価 |
|--------|---------|--------|---------|
| AM | アソシエイトマネージャー | 5 | 2,200,000 |
| M | マネージャー | 4 | 3,000,000 |
| SM | シニアマネージャー | 3 | - |
| SC | シニアコンサルタント | 2 | 2,200,000 |
| C | コンサルタント | 1 | 1,650,000 |

---

### 3.3 商談フェーズ（OpportunityPhase）

| 属性名 | 論理名 | データ型 | 必須 | 備考 |
|--------|--------|---------|:----:|------|
| id | ID | UUID | Y | 主キー |
| code | フェーズコード | VARCHAR(20) | Y | 一意キー |
| name | フェーズ名 | VARCHAR(50) | Y | |
| probability | デフォルト確度 | INTEGER | N | 0-100% |
| displayOrder | 表示順 | INTEGER | Y | |
| isClosed | クローズフラグ | BOOLEAN | Y | 受注/失注時true |
| isWon | 受注フラグ | BOOLEAN | N | 受注時true |
| isActive | 有効フラグ | BOOLEAN | Y | 初期値true |
| createdAt | 作成日時 | TIMESTAMP | Y | |
| updatedAt | 更新日時 | TIMESTAMP | Y | |

**初期データ**:
| コード | フェーズ名 | 確度 | クローズ | 受注 |
|--------|-----------|------|:-------:|:----:|
| INITIAL | 初期 | 10 | N | - |
| PROPOSAL | 提案中 | 30 | N | - |
| NEGOTIATION | 交渉中 | 50 | N | - |
| VERBAL | 内定 | 80 | N | - |
| WON | 受注 | 100 | Y | Y |
| LOST | 失注 | 0 | Y | N |

---

### 3.4 ロール（Role）

| 属性名 | 論理名 | データ型 | 必須 | 備考 |
|--------|--------|---------|:----:|------|
| id | ID | UUID | Y | 主キー |
| code | ロールコード | VARCHAR(20) | Y | 一意キー |
| name | ロール名 | VARCHAR(50) | Y | |
| description | 説明 | TEXT | N | |
| isActive | 有効フラグ | BOOLEAN | Y | 初期値true |
| createdAt | 作成日時 | TIMESTAMP | Y | |
| updatedAt | 更新日時 | TIMESTAMP | Y | |

**初期データ**:
| コード | ロール名 | 説明 |
|--------|---------|------|
| ADMIN | システム管理者 | 全機能フルアクセス |
| MANAGER | マネージャー | 所属セクター全データ閲覧・編集 |
| USER | 一般ユーザー | 担当案件の閲覧・編集 |
| VIEWER | 閲覧者 | 全データ閲覧のみ |

---

### 3.5 その他マスタ

| マスタ名 | 用途 | 主な項目 |
|---------|------|---------|
| 契約ステータス | 取引先の契約状況 | 未締結/締結中/締結済み |
| 精算方法 | 請求の精算サイクル | 月次/一括 |
| 支払いサイト | 支払条件 | 末締め翌月末/末締め翌々10日等 |
| 請求書書式 | 請求書のフォーマット種別 | クオンティア請求書/客先指定/買掛金明細等 |
| 雇用形態 | メンバーの雇用種別 | 正社員/契約社員/BP |
| 在籍状況 | メンバーの在籍状態 | 在籍/退職 |
| リードソース | リードの獲得経路 | 紹介/問い合わせ/既存顧客/イベント |

---

## 4. データ関連図（ER概要）

```
┌─────────────────────────────────────────────────────────────────────┐
│                           マスタ系                                  │
├──────────┬──────────┬──────────┬──────────┬──────────┬──────────────┤
│  Sector  │  Class   │ OppPhase │   Role   │ Payment  │   Invoice    │
│ セクター │ クラス   │商談フェーズ│  ロール  │精算/支払│  請求書式    │
└────┬─────┴────┬─────┴────┬─────┴────┬─────┴──────────┴──────────────┘
     │          │          │          │
     ↓          ↓          ↓          ↓
┌─────────────────────────────────────────────────────────────────────┐
│                         トランザクション系                          │
├────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌──────────┐        ┌──────────┐        ┌──────────────────┐     │
│  │ Account  │───────→│   Lead   │───────→│   Opportunity    │     │
│  │ 取引先   │        │  リード  │ 商談化 │     商談         │     │
│  └────┬─────┘        └──────────┘        └────────┬─────────┘     │
│       │                                           │                │
│       │              ┌───────────────────────────┐│                │
│       │              │  OpportunityLineItem     ││                │
│       │              │     商談明細             │←┘                │
│       │              └───────────────────────────┘                 │
│       │                                                            │
│       ↓                        案件化                              │
│  ┌──────────┐        ┌──────────┐        ┌──────────┐             │
│  │ Project  │←───────│Opportunity│       │Assignment│             │
│  │  案件    │   受注 │  商談    │       │ アサイン │             │
│  └────┬─────┘        └──────────┘       └────┬─────┘             │
│       │                                       │                    │
│       └───────────────────────────────────────┘                    │
│                            │                                       │
│                            ↓                                       │
│                      ┌──────────┐        ┌──────────┐             │
│                      │  Member  │───────→│   User   │             │
│                      │ メンバー │ 紐付け │ ユーザー │             │
│                      └──────────┘        └──────────┘             │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 5. データ整合性ルール

### 5.1 参照整合性

| 子テーブル | 親テーブル | 削除時動作 | 備考 |
|-----------|-----------|-----------|------|
| Lead | Account | RESTRICT | 取引先削除前にリード削除必要 |
| Opportunity | Account | RESTRICT | 取引先削除前に商談削除必要 |
| OpportunityLineItem | Opportunity | CASCADE | 商談削除時に明細も削除 |
| Project | Account | RESTRICT | 取引先削除前に案件削除必要 |
| Assignment | Project | CASCADE | 案件削除時にアサインも削除 |
| Assignment | Member | RESTRICT | メンバー削除前にアサイン削除必要 |
| Member | Sector | SET NULL | セクター削除時はNULL設定 |
| Member | Class | SET NULL | クラス削除時はNULL設定 |

### 5.2 一意性制約

| テーブル | カラム | 備考 |
|---------|--------|------|
| Account | accountCode | 取引先コード一意 |
| Lead | leadCode | リードコード一意 |
| Opportunity | opportunityCode | 商談コード一意 |
| Project | projectCode | 案件コード一意 |
| Assignment | projectId + memberId + yearMonth | 複合一意 |
| Member | memberCode | 社員コード一意 |
| User | loginId | ログインID一意 |

### 5.3 ビジネス制約

| 制約 | テーブル | ルール |
|------|---------|--------|
| 金額非負 | Opportunity, Assignment | amount >= 0 |
| 確度範囲 | Opportunity | 0 <= probability <= 100 |
| 稼働率範囲 | Assignment | 0 <= utilizationRate <= 1 |
| 日付整合 | Project | startDate <= endDate |
| フェーズ遷移 | Opportunity | 定義された遷移のみ許可 |

---

## 6. データ保持・アーカイブ

### 6.1 保持期間

| データ種別 | 保持期間 | アーカイブ | 備考 |
|-----------|---------|-----------|------|
| トランザクションデータ | 無期限 | 5年後にアーカイブ | 商談、アサイン等 |
| マスタデータ | 無期限 | - | 論理削除（isActive=false） |
| 監査ログ | 1年 | 1年後削除 | |
| 操作ログ | 1年 | 1年後削除 | |
| アクセスログ | 3ヶ月 | 3ヶ月後削除 | |

### 6.2 論理削除

| テーブル | 削除方式 | 備考 |
|---------|---------|------|
| Account | 論理削除（status=inactive） | 紐付くデータがある場合 |
| Member | 論理削除（employmentStatus=退職） | 過去アサイン参照用 |
| マスタ全般 | 論理削除（isActive=false） | 過去データ参照用 |

---

## 改訂履歴

| 版数 | 日付 | 変更内容 | 担当エージェント | ユーザー確認 |
|------|------|----------|------------------|--------------|
| 1.0 | 2026-02-03 | 初版作成 | requirements-analyzer | |
