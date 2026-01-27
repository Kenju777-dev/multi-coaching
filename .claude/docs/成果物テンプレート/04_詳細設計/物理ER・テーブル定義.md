# 物理ER・テーブル定義書

| 項目 | 内容 |
|------|------|
| プロジェクト名 | |
| 文書番号 | |
| 版数 | |
| 作成日 | |
| 担当AIエージェント | inspector |

---

## 1. データベース設計方針

### 1.1 基本方針

<!--
【記載ポイント】
- 物理設計の基本方針を定義
- パフォーマンス、運用性を考慮
-->

| 項目 | 方針 |
|------|------|
| DBMS | |
| 文字コード | UTF-8 (utf8mb4) |
| 照合順序 | utf8mb4_unicode_ci |
| ストレージエンジン | InnoDB |
| 命名規則 | snake_case |

### 1.2 命名規則

| 対象 | 規則 | 例 |
|------|------|-----|
| テーブル名 | 小文字snake_case、複数形 | users, orders |
| カラム名 | 小文字snake_case | user_id, created_at |
| 主キー | {テーブル名単数}_id | user_id, order_id |
| 外部キー | {参照テーブル名単数}_id | user_id, product_id |
| インデックス | idx_{テーブル名}_{カラム名} | idx_users_email |
| ユニークキー | uk_{テーブル名}_{カラム名} | uk_users_login_id |

---

## 2. テーブル一覧

<!--
【記載ポイント】
- すべてのテーブルを一覧化
- 想定件数、更新頻度はパフォーマンス設計に重要
-->

| テーブルID | テーブル名（物理） | テーブル名（論理） | 想定件数 | 更新頻度 | 備考 |
|------------|-------------------|-------------------|----------|----------|------|
| TBL-001 | users | ユーザー | 10,000 | 低 | マスタ |
| TBL-002 | orders | 注文 | 1,000,000 | 高 | トランザクション |
| TBL-003 | order_details | 注文明細 | 5,000,000 | 高 | トランザクション |
| TBL-004 | products | 商品 | 50,000 | 中 | マスタ |

---

## 3. テーブル定義詳細

### TBL-001: users（ユーザー）

#### 3.1 基本情報

| 項目 | 内容 |
|------|------|
| テーブルID | TBL-001 |
| テーブル名（物理） | users |
| テーブル名（論理） | ユーザー |
| 目的 | システム利用者の情報を管理 |
| 想定件数 | 初期: 1,000件 / 最大: 100,000件 |
| 更新頻度 | 低（月数回程度） |
| 履歴管理 | users_history テーブルで管理 |
| 監査要件 | 全カラム変更履歴を記録 |

#### 3.2 カラム定義

<!--
【記載ポイント】
- すべてのカラムを詳細に定義
- NULL許可、デフォルト値、CHECK制約を明記
【注意点】
- コメントは実際のDDLにも反映
-->

| No | カラム名（論理） | カラム名（物理） | データ型 | 桁数 | NULL | DEFAULT | CHECK | UNIQUE | コメント |
|----|-----------------|-----------------|----------|------|------|---------|-------|--------|----------|
| 1 | ユーザーID | user_id | BIGINT | - | NOT NULL | AUTO_INCREMENT | - | - | 主キー |
| 2 | ログインID | login_id | VARCHAR | 50 | NOT NULL | - | - | ○ | ログイン用ID |
| 3 | パスワードハッシュ | password_hash | VARCHAR | 255 | NOT NULL | - | - | - | bcrypt |
| 4 | 氏名 | full_name | VARCHAR | 100 | NOT NULL | - | - | - | |
| 5 | メールアドレス | email | VARCHAR | 256 | NOT NULL | - | - | ○ | |
| 6 | ステータス | status | VARCHAR | 20 | NOT NULL | 'ACTIVE' | IN ('ACTIVE','INACTIVE','SUSPENDED') | - | |
| 7 | 最終ログイン日時 | last_login_at | DATETIME | - | NULL | - | - | - | |
| 8 | 作成日時 | created_at | DATETIME | - | NOT NULL | CURRENT_TIMESTAMP | - | - | |
| 9 | 作成者 | created_by | BIGINT | - | NOT NULL | - | - | - | FK: users |
| 10 | 更新日時 | updated_at | DATETIME | - | NOT NULL | CURRENT_TIMESTAMP ON UPDATE | - | - | |
| 11 | 更新者 | updated_by | BIGINT | - | NOT NULL | - | - | - | FK: users |
| 12 | 削除日時 | deleted_at | DATETIME | - | NULL | - | - | - | 論理削除 |
| 13 | バージョン | version | INT | - | NOT NULL | 1 | - | - | 楽観的ロック |

#### 3.3 キー・インデックス定義

<!--
【記載ポイント】
- 主キー、外部キー、インデックスを定義
- インデックスの選定理由を明記
【注意点】
- 過剰なインデックスは更新性能に影響
- 複合インデックスのカラム順序に注意
-->

| 種別 | 名称 | カラム | 選定理由 |
|------|------|--------|----------|
| PRIMARY KEY | pk_users | user_id | 主キー |
| UNIQUE KEY | uk_users_login_id | login_id | ログインIDの一意性担保 |
| UNIQUE KEY | uk_users_email | email | メールアドレスの一意性担保 |
| INDEX | idx_users_status | status | ステータス検索 |
| INDEX | idx_users_created_at | created_at | 登録日時での検索・ソート |
| INDEX | idx_users_deleted_at | deleted_at | 論理削除フィルタリング |

#### 3.4 パーティション

<!--
【記載ポイント】
- パーティション方式と設定を定義
- 大量データの場合に検討
-->

| 項目 | 設定 |
|------|------|
| パーティション方式 | なし（件数が少ないため） |

#### 3.5 権限設定

<!--
【記載ポイント】
- テーブルへのアクセス権限を定義
- アプリケーション用、運用用を区別
-->

| ロール | SELECT | INSERT | UPDATE | DELETE | 備考 |
|--------|--------|--------|--------|--------|------|
| app_user | ○ | ○ | ○ | × | アプリケーション用 |
| app_readonly | ○ | × | × | × | 参照専用 |
| dba | ○ | ○ | ○ | ○ | 管理者 |

#### 3.6 統計情報更新

<!--
【記載ポイント】
- 統計情報の更新方針を定義
- クエリ最適化に重要
-->

| 項目 | 設定 |
|------|------|
| 統計情報更新タイミング | 日次バッチ実行後 |
| サンプリング率 | 100% |

---

### TBL-002: orders（注文）

#### 3.1 基本情報

| 項目 | 内容 |
|------|------|
| テーブルID | TBL-002 |
| テーブル名（物理） | orders |
| テーブル名（論理） | 注文 |
| 目的 | 注文情報を管理 |
| 想定件数 | 初期: 10,000件 / 年間: 500,000件 |
| 更新頻度 | 高 |

#### 3.2 カラム定義

| No | カラム名（論理） | カラム名（物理） | データ型 | 桁数 | NULL | DEFAULT | CHECK | UNIQUE | コメント |
|----|-----------------|-----------------|----------|------|------|---------|-------|--------|----------|
| 1 | 注文ID | order_id | BIGINT | - | NOT NULL | AUTO | - | - | 主キー |
| 2 | 注文番号 | order_number | VARCHAR | 20 | NOT NULL | - | - | ○ | 表示用 |
| 3 | ユーザーID | user_id | BIGINT | - | NOT NULL | - | - | - | FK: users |
| 4 | 注文日時 | ordered_at | DATETIME | - | NOT NULL | - | - | - | |
| 5 | ステータス | status | VARCHAR | 20 | NOT NULL | 'PENDING' | - | - | |
| 6 | 小計 | subtotal | DECIMAL | 12,2 | NOT NULL | - | >= 0 | - | |
| 7 | 税額 | tax_amount | DECIMAL | 12,2 | NOT NULL | - | >= 0 | - | |
| 8 | 合計金額 | total_amount | DECIMAL | 12,2 | NOT NULL | - | >= 0 | - | |

（監査カラムは共通のため省略）

#### 3.3 キー・インデックス定義

| 種別 | 名称 | カラム | 選定理由 |
|------|------|--------|----------|
| PRIMARY KEY | pk_orders | order_id | |
| UNIQUE KEY | uk_orders_order_number | order_number | |
| FOREIGN KEY | fk_orders_user | user_id → users(user_id) | |
| INDEX | idx_orders_user_id | user_id | ユーザー別注文検索 |
| INDEX | idx_orders_status | status | ステータス検索 |
| INDEX | idx_orders_ordered_at | ordered_at | 日付範囲検索 |
| INDEX | idx_orders_user_ordered | user_id, ordered_at | 複合検索 |

#### 3.4 パーティション

| 項目 | 設定 |
|------|------|
| パーティション方式 | RANGE (ordered_at) |
| パーティション単位 | 月次 |
| 保持期間 | 36ヶ月 |

---

## 4. 外部キー制約一覧

<!--
【記載ポイント】
- すべての外部キー制約をまとめて定義
- ON DELETE / ON UPDATE の動作を明記
-->

| 制約名 | テーブル | カラム | 参照先テーブル | 参照先カラム | ON DELETE | ON UPDATE |
|--------|----------|--------|----------------|--------------|-----------|-----------|
| fk_orders_user | orders | user_id | users | user_id | RESTRICT | CASCADE |
| fk_order_details_order | order_details | order_id | orders | order_id | CASCADE | CASCADE |
| fk_order_details_product | order_details | product_id | products | product_id | RESTRICT | CASCADE |

---

## 5. DDL

### 5.1 users テーブル

```sql
CREATE TABLE users (
    user_id BIGINT NOT NULL AUTO_INCREMENT COMMENT 'ユーザーID',
    login_id VARCHAR(50) NOT NULL COMMENT 'ログインID',
    password_hash VARCHAR(255) NOT NULL COMMENT 'パスワードハッシュ',
    full_name VARCHAR(100) NOT NULL COMMENT '氏名',
    email VARCHAR(256) NOT NULL COMMENT 'メールアドレス',
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' COMMENT 'ステータス',
    last_login_at DATETIME COMMENT '最終ログイン日時',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '作成日時',
    created_by BIGINT NOT NULL COMMENT '作成者',
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新日時',
    updated_by BIGINT NOT NULL COMMENT '更新者',
    deleted_at DATETIME COMMENT '削除日時',
    version INT NOT NULL DEFAULT 1 COMMENT 'バージョン',
    PRIMARY KEY (user_id),
    UNIQUE KEY uk_users_login_id (login_id),
    UNIQUE KEY uk_users_email (email),
    INDEX idx_users_status (status),
    INDEX idx_users_created_at (created_at),
    INDEX idx_users_deleted_at (deleted_at),
    CONSTRAINT chk_users_status CHECK (status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='ユーザー';
```

---

## 改訂履歴

| 版数 | 日付 | 変更内容 | 担当エージェント | ユーザー確認 |
|------|------|----------|------------------|--------------|
| 1.0 | | 初版作成 | inspector | |
| | | | | |
