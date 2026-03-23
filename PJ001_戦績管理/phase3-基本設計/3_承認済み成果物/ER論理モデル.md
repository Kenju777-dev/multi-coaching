# ER論理モデル

| 項目 | 内容 |
|------|------|
| プロジェクト名 | Core-Coach（仮）〜AIコーチが伴走する趣味特化型の戦績・タスク管理アプリ〜 |
| 文書番号 | PJ001-ERD-001 |
| 版数 | 1.1 |
| 作成日 | 2026-03-07 |
| 最終更新日 | 2026-03-08 |
| 担当AIエージェント | data-designer |

---

## 1. エンティティ一覧

| ENT-ID | エンティティ名（論理名） | テーブル名（物理名） | DAT-ID | 概要 |
|--------|----------------------|---------------------|--------|------|
| ENT-0001 | ユーザー | users | DAT-0001 | Google OAuth認証情報（メール、表示名等） |
| ENT-0002 | ジャンル | genres | DAT-0002 | ゲーム/スポーツ等のジャンルマスタ |
| ENT-0003 | ゲーム/競技 | games | DAT-0003 | ジャンルに紐づくゲーム名/競技名マスタ |
| ENT-0004 | 戦績 | records | DAT-0004 | 対戦記録（日時、勝敗、スコア、コンテキストタグ等） |
| ENT-0005 | タスク | tasks | DAT-0005 | AIコーチが自動生成した練習タスク |
| ENT-0006 | 入力テンプレート | input_templates | DAT-0006 | ジャンル/ゲームごとのピン入力用選択肢定義 |
| ENT-0007 | 意識ポイント | focus_points | DAT-0007 | ゲームごとの意識すべきポイント（AIまたはユーザー作成） |
| ENT-0008 | ゲームリソース | game_resources | DAT-0008 | 外部リソースリンク（攻略wiki、ツール、動画、コミュニティ等） |
| ENT-0009 | ゲーム戦略 | game_strategies | DAT-0009 | ゲームごとの戦略メモ（タグ付き） |
| ENT-0010 | パーティ/デッキ | parties | DAT-0010 | パーティ/デッキ構成管理（勝率、画像、デッキコード等） |
| ENT-0011 | 大会/イベント | game_events | DAT-0011 | 大会・イベント管理（戦績グルーピング用） |
| ENT-0012 | アーカイブ | archive_entries | DAT-0012 | メモ・スクリーンショット・リプレイ・分析のアーカイブ |

---

## 2. ER図（mermaid erDiagram）

```mermaid
erDiagram
    users {
        UUID id PK "主キー（UUID v4）"
        VARCHAR google_id UK "Google OAuthの一意識別子, NOT NULL"
        VARCHAR email UK "メールアドレス, NOT NULL"
        VARCHAR display_name "表示名"
        TEXT avatar_url "プロフィール画像URL"
        TIMESTAMPTZ created_at "作成日時, NOT NULL, DEFAULT NOW()"
        TIMESTAMPTZ updated_at "更新日時, NOT NULL, DEFAULT NOW()"
    }

    genres {
        UUID id PK "主キー（UUID v4）"
        UUID user_id FK "ユーザーID, NOT NULL"
        VARCHAR name "ジャンル名, NOT NULL"
        VARCHAR icon "アイコン識別子"
        INTEGER sort_order "表示順"
        TIMESTAMPTZ created_at "作成日時, NOT NULL, DEFAULT NOW()"
        TIMESTAMPTZ updated_at "更新日時, NOT NULL, DEFAULT NOW()"
    }

    games {
        UUID id PK "主キー（UUID v4）"
        UUID user_id FK "ユーザーID, NOT NULL"
        UUID genre_id FK "ジャンルID, NOT NULL"
        VARCHAR name "ゲーム/競技名, NOT NULL"
        VARCHAR icon "アイコン識別子"
        INTEGER sort_order "表示順"
        TIMESTAMPTZ created_at "作成日時, NOT NULL, DEFAULT NOW()"
        TIMESTAMPTZ updated_at "更新日時, NOT NULL, DEFAULT NOW()"
    }

    records {
        UUID id PK "主キー（UUID v4）"
        UUID user_id FK "ユーザーID, NOT NULL"
        UUID genre_id FK "ジャンルID, NOT NULL"
        UUID game_id FK "ゲームID, NOT NULL"
        UUID party_id FK "パーティ/デッキID（NULLABLE, FK → parties.id）"
        UUID event_id FK "大会/イベントID（NULLABLE, FK → game_events.id）"
        VARCHAR result "勝敗 win/lose/draw, NOT NULL"
        TIMESTAMPTZ played_at "対戦日時, NOT NULL, DEFAULT NOW()"
        VARCHAR opponent "対戦相手"
        VARCHAR score "スコア"
        VARCHAR character_or_deck "使用キャラ/デッキ"
        TEXT memo "メモ"
        JSONB context_tags "コンテキストタグ（非正規化）"
        TIMESTAMPTZ created_at "作成日時, NOT NULL, DEFAULT NOW()"
        TIMESTAMPTZ updated_at "更新日時, NOT NULL, DEFAULT NOW()"
    }

    tasks {
        UUID id PK "主キー（UUID v4）"
        UUID user_id FK "ユーザーID, NOT NULL"
        UUID related_record_id FK "関連戦績ID（NULLABLE）"
        VARCHAR task_type "red/blue/gold, NOT NULL"
        VARCHAR title "タイトル, NOT NULL"
        TEXT description "AIアドバイス文"
        VARCHAR status "pending/in_progress/completed, NOT NULL, DEFAULT pending"
        DATE due_date "期限"
        TIMESTAMPTZ generated_at "AI生成日時, NOT NULL"
        TIMESTAMPTZ completed_at "完了日時"
        TIMESTAMPTZ created_at "作成日時, NOT NULL, DEFAULT NOW()"
        TIMESTAMPTZ updated_at "更新日時, NOT NULL, DEFAULT NOW()"
    }

    input_templates {
        UUID id PK "主キー（UUID v4）"
        UUID user_id FK "ユーザーID, NOT NULL"
        UUID genre_id FK "ジャンルID, NOT NULL"
        UUID game_id FK "ゲームID（NULLABLE）"
        VARCHAR template_name "テンプレート名, NOT NULL"
        JSONB options_schema "選択肢セットJSON, NOT NULL"
        TIMESTAMPTZ created_at "作成日時, NOT NULL, DEFAULT NOW()"
        TIMESTAMPTZ updated_at "更新日時, NOT NULL, DEFAULT NOW()"
    }

    focus_points {
        UUID id PK "主キー（UUID v4）"
        UUID user_id FK "ユーザーID, NOT NULL"
        UUID game_id FK "ゲームID, NOT NULL"
        TEXT text "意識ポイントテキスト, NOT NULL"
        VARCHAR priority "high/medium/low, NOT NULL"
        VARCHAR source "AI/自分, NOT NULL"
        BOOLEAN completed "完了フラグ, NOT NULL, DEFAULT false"
        TIMESTAMPTZ created_at "作成日時, NOT NULL, DEFAULT NOW()"
        TIMESTAMPTZ updated_at "更新日時, NOT NULL, DEFAULT NOW()"
    }

    game_resources {
        UUID id PK "主キー（UUID v4）"
        UUID user_id FK "ユーザーID, NOT NULL"
        UUID game_id FK "ゲームID, NOT NULL"
        VARCHAR title "リソースタイトル, NOT NULL"
        TEXT url "リソースURL, NOT NULL"
        VARCHAR category "攻略サイト/ビルドツール/動画/コミュニティ/その他, NOT NULL"
        BOOLEAN pinned "ピン留めフラグ, NOT NULL, DEFAULT false"
        VARCHAR emoji "ピン留めアイテム用絵文字アイコン"
        INTEGER sort_order "表示順"
        TIMESTAMPTZ created_at "作成日時, NOT NULL, DEFAULT NOW()"
        TIMESTAMPTZ updated_at "更新日時, NOT NULL, DEFAULT NOW()"
    }

    game_strategies {
        UUID id PK "主キー（UUID v4）"
        UUID user_id FK "ユーザーID, NOT NULL"
        UUID game_id FK "ゲームID, NOT NULL"
        VARCHAR title "戦略タイトル, NOT NULL"
        TEXT content "戦略コンテンツ/メモ, NOT NULL"
        JSONB tags "カテゴリ用タグ"
        TIMESTAMPTZ created_at "作成日時, NOT NULL, DEFAULT NOW()"
        TIMESTAMPTZ updated_at "更新日時, NOT NULL, DEFAULT NOW()"
    }

    parties {
        UUID id PK "主キー（UUID v4）"
        UUID user_id FK "ユーザーID, NOT NULL"
        UUID game_id FK "ゲームID, NOT NULL"
        VARCHAR name "パーティ/デッキ名, NOT NULL"
        TEXT description "短い説明"
        NUMERIC win_rate "勝率パーセンテージ"
        INTEGER match_count "対戦数, NOT NULL, DEFAULT 0"
        JSONB tags "タグ配列"
        TEXT image_url "画像URL"
        VARCHAR deck_code "デッキコード（カードゲーム用）"
        TEXT detailed_memo "詳細戦略メモ"
        INTEGER sort_order "表示順"
        TIMESTAMPTZ created_at "作成日時, NOT NULL, DEFAULT NOW()"
        TIMESTAMPTZ updated_at "更新日時, NOT NULL, DEFAULT NOW()"
    }

    game_events {
        UUID id PK "主キー（UUID v4）"
        UUID user_id FK "ユーザーID, NOT NULL"
        UUID game_id FK "ゲームID, NOT NULL"
        VARCHAR event_name "イベント名, NOT NULL"
        DATE event_date "イベント日, NOT NULL"
        VARCHAR location "会場/場所"
        TEXT memo "イベントメモ"
        TIMESTAMPTZ created_at "作成日時, NOT NULL, DEFAULT NOW()"
        TIMESTAMPTZ updated_at "更新日時, NOT NULL, DEFAULT NOW()"
    }

    archive_entries {
        UUID id PK "主キー（UUID v4）"
        UUID user_id FK "ユーザーID, NOT NULL"
        UUID game_id FK "ゲームID, NOT NULL"
        VARCHAR title "エントリタイトル, NOT NULL"
        VARCHAR type "メモ/スクショ/リプレイ/分析, NOT NULL"
        DATE date "エントリ日, NOT NULL"
        TEXT summary "サマリテキスト"
        TIMESTAMPTZ created_at "作成日時, NOT NULL, DEFAULT NOW()"
        TIMESTAMPTZ updated_at "更新日時, NOT NULL, DEFAULT NOW()"
    }

    users ||--o{ genres : "1ユーザー : N件のジャンル"
    users ||--o{ games : "1ユーザー : N件のゲーム"
    users ||--o{ records : "1ユーザー : N件の戦績"
    users ||--o{ tasks : "1ユーザー : N件のタスク"
    users ||--o{ input_templates : "1ユーザー : N件のテンプレート"

    genres ||--o{ games : "1ジャンル : N件のゲーム"
    genres ||--o{ records : "1ジャンル : N件の戦績"
    genres ||--o{ input_templates : "1ジャンル : N件のテンプレート"

    games ||--o{ records : "1ゲーム : N件の戦績"
    games ||--o{ input_templates : "1ゲーム : N件のテンプレート"

    records ||--o{ tasks : "1戦績 : N件の関連タスク"

    users ||--o{ focus_points : "1ユーザー : N件の意識ポイント"
    users ||--o{ game_resources : "1ユーザー : N件のリソース"
    users ||--o{ game_strategies : "1ユーザー : N件の戦略"
    users ||--o{ parties : "1ユーザー : N件のパーティ/デッキ"
    users ||--o{ game_events : "1ユーザー : N件のイベント"
    users ||--o{ archive_entries : "1ユーザー : N件のアーカイブ"

    games ||--o{ focus_points : "1ゲーム : N件の意識ポイント"
    games ||--o{ game_resources : "1ゲーム : N件のリソース"
    games ||--o{ game_strategies : "1ゲーム : N件の戦略"
    games ||--o{ parties : "1ゲーム : N件のパーティ/デッキ"
    games ||--o{ game_events : "1ゲーム : N件のイベント"
    games ||--o{ archive_entries : "1ゲーム : N件のアーカイブ"

    parties ||--o{ records : "1パーティ : N件の戦績"
    game_events ||--o{ records : "1イベント : N件の戦績"
```

---

## 3. エンティティ詳細

### 3.1 ENT-0001: users（ユーザー）

| 属性 | 物理名 | データ型 | PK | FK | NOT NULL | UNIQUE | 説明 |
|------|--------|---------|:--:|:--:|:--------:|:------:|------|
| ユーザーID | id | UUID | o | | o | o | 内部管理用一意識別子（UUID v4） |
| Google ID | google_id | VARCHAR(255) | | | o | o | Google OAuthの一意識別子 |
| メールアドレス | email | VARCHAR(255) | | | o | o | Googleアカウントのメールアドレス |
| 表示名 | display_name | VARCHAR(100) | | | | | Googleアカウントの表示名 |
| プロフィール画像URL | avatar_url | TEXT | | | | | Googleアカウントのプロフィール画像URL |
| 作成日時 | created_at | TIMESTAMPTZ | | | o | | レコード作成日時（DEFAULT NOW()） |
| 更新日時 | updated_at | TIMESTAMPTZ | | | o | | レコード最終更新日時（DEFAULT NOW()） |

**参照関係（親エンティティとして）**:
- users 1 --- N genres（ユーザーが登録したジャンル）
- users 1 --- N games（ユーザーが登録したゲーム/競技）
- users 1 --- N records（ユーザーが登録した戦績）
- users 1 --- N tasks（AIコーチが生成したタスク）
- users 1 --- N input_templates（ユーザーが作成した入力テンプレート）

---

### 3.2 ENT-0002: genres（ジャンル）

| 属性 | 物理名 | データ型 | PK | FK | NOT NULL | UNIQUE | 説明 |
|------|--------|---------|:--:|:--:|:--------:|:------:|------|
| ジャンルID | id | UUID | o | | o | o | ジャンルの一意識別子（UUID v4） |
| ユーザーID | user_id | UUID | | o | o | | 登録したユーザー（FK → users.id） |
| ジャンル名 | name | VARCHAR(50) | | | o | | ジャンルの名称 |
| アイコン | icon | VARCHAR(50) | | | | | アイコン識別子 |
| 表示順 | sort_order | INTEGER | | | | | ジャンル一覧での表示順序 |
| 作成日時 | created_at | TIMESTAMPTZ | | | o | | レコード作成日時（DEFAULT NOW()） |
| 更新日時 | updated_at | TIMESTAMPTZ | | | o | | レコード最終更新日時（DEFAULT NOW()） |

**制約**:
- UNIQUE(user_id, name) -- 同一ユーザー内でジャンル名の重複を防止

**参照関係**:
- genres N --- 1 users（ジャンルを登録したユーザー）
- genres 1 --- N games（ジャンルに紐づくゲーム/競技）
- genres 1 --- N records（当該ジャンルの戦績）
- genres 1 --- N input_templates（当該ジャンルの入力テンプレート）

---

### 3.3 ENT-0003: games（ゲーム/競技）

| 属性 | 物理名 | データ型 | PK | FK | NOT NULL | UNIQUE | 説明 |
|------|--------|---------|:--:|:--:|:--------:|:------:|------|
| ゲームID | id | UUID | o | | o | o | ゲーム/競技の一意識別子（UUID v4） |
| ユーザーID | user_id | UUID | | o | o | | 登録したユーザー（FK → users.id） |
| ジャンルID | genre_id | UUID | | o | o | | 紐づくジャンル（FK → genres.id） |
| ゲーム/競技名 | name | VARCHAR(100) | | | o | | ゲームまたは競技の名称 |
| アイコン | icon | VARCHAR(50) | | | | | アイコン識別子 |
| 表示順 | sort_order | INTEGER | | | | | 同一ジャンル内での表示順序 |
| 作成日時 | created_at | TIMESTAMPTZ | | | o | | レコード作成日時（DEFAULT NOW()） |
| 更新日時 | updated_at | TIMESTAMPTZ | | | o | | レコード最終更新日時（DEFAULT NOW()） |

**制約**:
- UNIQUE(user_id, genre_id, name) -- 同一ユーザー・同一ジャンル内でゲーム名の重複を防止

**参照関係**:
- games N --- 1 users（ゲームを登録したユーザー）
- games N --- 1 genres（ゲームが属するジャンル）
- games 1 --- N records（当該ゲームの戦績）
- games 1 --- N input_templates（当該ゲームの入力テンプレート）

---

### 3.4 ENT-0004: records（戦績）

| 属性 | 物理名 | データ型 | PK | FK | NOT NULL | UNIQUE | 説明 |
|------|--------|---------|:--:|:--:|:--------:|:------:|------|
| 戦績ID | id | UUID | o | | o | o | 戦績の一意識別子（UUID v4） |
| ユーザーID | user_id | UUID | | o | o | | 登録したユーザー（FK → users.id） |
| ジャンルID | genre_id | UUID | | o | o | | 戦績のジャンル（FK → genres.id） |
| ゲームID | game_id | UUID | | o | o | | 戦績のゲーム（FK → games.id） |
| パーティ/デッキID | party_id | UUID | | o | | | 使用パーティ/デッキ（FK → parties.id, NULLABLE） |
| 大会/イベントID | event_id | UUID | | o | | | 所属イベント（FK → game_events.id, NULLABLE） |
| 勝敗 | result | VARCHAR(10) | | | o | | 'win' / 'lose' / 'draw' |
| 対戦日時 | played_at | TIMESTAMPTZ | | | o | | 対戦が行われた日時（DEFAULT NOW()） |
| 対戦相手 | opponent | VARCHAR(100) | | | | | 対戦相手の名前・ニックネーム |
| スコア | score | VARCHAR(50) | | | | | スコア表記（例: 3-1, 21-18） |
| 使用キャラ/デッキ | character_or_deck | VARCHAR(100) | | | | | 使用したキャラクター、デッキ等 |
| メモ | memo | TEXT | | | | | 対戦に関するメモ・振り返り |
| コンテキストタグ | context_tags | JSONB | | | | | ピンUIで選択したコンテキストタグ（非正規化） |
| 作成日時 | created_at | TIMESTAMPTZ | | | o | | レコード作成日時（DEFAULT NOW()） |
| 更新日時 | updated_at | TIMESTAMPTZ | | | o | | レコード最終更新日時（DEFAULT NOW()） |

**制約**:
- CHECK(result IN ('win', 'lose', 'draw')) -- 勝敗の値を制限

**非正規化方針**:
- context_tags（JSONB）: 入力テンプレートのoptions_schemaに基づいてユーザーが選択した値を格納する。テンプレート構造の変更に対して柔軟に対応するため、非正規化を許容する。

**参照関係**:
- records N --- 1 users（戦績を登録したユーザー）
- records N --- 1 genres（戦績のジャンル）
- records N --- 1 games（戦績のゲーム/競技）
- records N --- 1 parties（使用したパーティ/デッキ、NULLABLE）
- records N --- 1 game_events（所属するイベント、NULLABLE）
- records 1 --- N tasks（当該戦績に関連するAI生成タスク）

---

### 3.5 ENT-0005: tasks（タスク）

| 属性 | 物理名 | データ型 | PK | FK | NOT NULL | UNIQUE | 説明 |
|------|--------|---------|:--:|:--:|:--------:|:------:|------|
| タスクID | id | UUID | o | | o | o | タスクの一意識別子（UUID v4） |
| ユーザーID | user_id | UUID | | o | o | | 対象ユーザー（FK → users.id） |
| 関連戦績ID | related_record_id | UUID | | o | | | 関連する戦績（FK → records.id, NULLABLE） |
| タスク種別 | task_type | VARCHAR(10) | | | o | | 'red'（弱点克服）/ 'blue'（基礎練習）/ 'gold'（大会準備） |
| タイトル | title | VARCHAR(200) | | | o | | タスクの短い概要タイトル |
| 詳細 | description | TEXT | | | | | AIコーチが生成した具体的なアドバイス文 |
| ステータス | status | VARCHAR(20) | | | o | | 'pending' / 'in_progress' / 'completed'（DEFAULT 'pending'） |
| 期限 | due_date | DATE | | | | | AIが推奨する実施期限 |
| 生成日時 | generated_at | TIMESTAMPTZ | | | o | | AIがタスクを生成した日時 |
| 完了日時 | completed_at | TIMESTAMPTZ | | | | | ユーザーがタスクを完了にした日時 |
| 作成日時 | created_at | TIMESTAMPTZ | | | o | | レコード作成日時（DEFAULT NOW()） |
| 更新日時 | updated_at | TIMESTAMPTZ | | | o | | レコード最終更新日時（DEFAULT NOW()） |

**制約**:
- CHECK(task_type IN ('red', 'blue', 'gold')) -- タスク種別の値を制限
- CHECK(status IN ('pending', 'in_progress', 'completed')) -- ステータスの値を制限

**参照関係**:
- tasks N --- 1 users（タスクの対象ユーザー）
- tasks N --- 1 records（タスク生成のきっかけとなった戦績、NULLABLE）

---

### 3.6 ENT-0006: input_templates（入力テンプレート）

| 属性 | 物理名 | データ型 | PK | FK | NOT NULL | UNIQUE | 説明 |
|------|--------|---------|:--:|:--:|:--------:|:------:|------|
| テンプレートID | id | UUID | o | | o | o | テンプレートの一意識別子（UUID v4） |
| ユーザーID | user_id | UUID | | o | o | | 作成したユーザー（FK → users.id） |
| ジャンルID | genre_id | UUID | | o | o | | 紐づくジャンル（FK → genres.id） |
| ゲームID | game_id | UUID | | o | | | 紐づくゲーム（FK → games.id, NULLABLE） |
| テンプレート名 | template_name | VARCHAR(100) | | | o | | テンプレートの識別名 |
| 選択肢セット | options_schema | JSONB | | | o | | ピン入力用の選択肢定義JSON |
| 作成日時 | created_at | TIMESTAMPTZ | | | o | | レコード作成日時（DEFAULT NOW()） |
| 更新日時 | updated_at | TIMESTAMPTZ | | | o | | レコード最終更新日時（DEFAULT NOW()） |

**非正規化方針**:
- options_schema（JSONB）: カテゴリ・選択肢の構造をJSON形式で柔軟に定義する。ゲームごとに異なる選択肢構造を持つため、正規化するとテーブル数が増大し、柔軟性が失われる。非正規化を許容する。

**参照関係**:
- input_templates N --- 1 users（テンプレートを作成したユーザー）
- input_templates N --- 1 genres（テンプレートが属するジャンル）
- input_templates N --- 1 games（テンプレートが対象とするゲーム、NULLABLE）

---

### 3.7 ENT-0007: focus_points（意識ポイント）

| 属性 | 物理名 | データ型 | PK | FK | NOT NULL | UNIQUE | 説明 |
|------|--------|---------|:--:|:--:|:--------:|:------:|------|
| ID | id | UUID | o | | o | o | 意識ポイントの一意識別子（UUID v4） |
| ユーザーID | user_id | UUID | | o | o | | 登録したユーザー（FK → users.id） |
| ゲームID | game_id | UUID | | o | o | | 紐づくゲーム（FK → games.id） |
| テキスト | text | TEXT | | | o | | 意識ポイントの内容 |
| 優先度 | priority | VARCHAR(10) | | | o | | 'high' / 'medium' / 'low' |
| ソース | source | VARCHAR(10) | | | o | | 'AI' / '自分' |
| 完了フラグ | completed | BOOLEAN | | | o | | 完了状態（DEFAULT false） |
| 作成日時 | created_at | TIMESTAMPTZ | | | o | | レコード作成日時（DEFAULT NOW()） |
| 更新日時 | updated_at | TIMESTAMPTZ | | | o | | レコード最終更新日時（DEFAULT NOW()） |

**制約**:
- CHECK(priority IN ('high', 'medium', 'low'))
- CHECK(source IN ('AI', '自分'))

**参照関係**:
- focus_points N --- 1 users（意識ポイントを登録したユーザー）
- focus_points N --- 1 games（意識ポイントが紐づくゲーム）

---

### 3.8 ENT-0008: game_resources（ゲームリソース）

| 属性 | 物理名 | データ型 | PK | FK | NOT NULL | UNIQUE | 説明 |
|------|--------|---------|:--:|:--:|:--------:|:------:|------|
| ID | id | UUID | o | | o | o | リソースの一意識別子（UUID v4） |
| ユーザーID | user_id | UUID | | o | o | | 登録したユーザー（FK → users.id） |
| ゲームID | game_id | UUID | | o | o | | 紐づくゲーム（FK → games.id） |
| タイトル | title | VARCHAR(100) | | | o | | リソースのタイトル |
| URL | url | TEXT | | | o | | リソースのURL |
| カテゴリ | category | VARCHAR(20) | | | o | | '攻略サイト' / 'ビルドツール' / '動画' / 'コミュニティ' / 'その他' |
| ピン留め | pinned | BOOLEAN | | | o | | ピン留め状態（DEFAULT false） |
| 絵文字 | emoji | VARCHAR(10) | | | | | ピン留めアイテム用の絵文字アイコン |
| 表示順 | sort_order | INTEGER | | | | | 表示順序 |
| 作成日時 | created_at | TIMESTAMPTZ | | | o | | レコード作成日時（DEFAULT NOW()） |
| 更新日時 | updated_at | TIMESTAMPTZ | | | o | | レコード最終更新日時（DEFAULT NOW()） |

**制約**:
- CHECK(category IN ('攻略サイト', 'ビルドツール', '動画', 'コミュニティ', 'その他'))

**参照関係**:
- game_resources N --- 1 users（リソースを登録したユーザー）
- game_resources N --- 1 games（リソースが紐づくゲーム）

---

### 3.9 ENT-0009: game_strategies（ゲーム戦略）

| 属性 | 物理名 | データ型 | PK | FK | NOT NULL | UNIQUE | 説明 |
|------|--------|---------|:--:|:--:|:--------:|:------:|------|
| ID | id | UUID | o | | o | o | 戦略の一意識別子（UUID v4） |
| ユーザーID | user_id | UUID | | o | o | | 登録したユーザー（FK → users.id） |
| ゲームID | game_id | UUID | | o | o | | 紐づくゲーム（FK → games.id） |
| タイトル | title | VARCHAR(200) | | | o | | 戦略のタイトル |
| コンテンツ | content | TEXT | | | o | | 戦略の内容・メモ |
| タグ | tags | JSONB | | | | | カテゴリ分け用タグ |
| 作成日時 | created_at | TIMESTAMPTZ | | | o | | レコード作成日時（DEFAULT NOW()） |
| 更新日時 | updated_at | TIMESTAMPTZ | | | o | | レコード最終更新日時（DEFAULT NOW()） |

**非正規化方針**:
- tags（JSONB）: 戦略をカテゴリ分けするためのタグをJSON配列として格納する。タグの種類がユーザー/ゲームごとに異なるため、非正規化を許容する。

**参照関係**:
- game_strategies N --- 1 users（戦略を登録したユーザー）
- game_strategies N --- 1 games（戦略が紐づくゲーム）

---

### 3.10 ENT-0010: parties（パーティ/デッキ）

| 属性 | 物理名 | データ型 | PK | FK | NOT NULL | UNIQUE | 説明 |
|------|--------|---------|:--:|:--:|:--------:|:------:|------|
| ID | id | UUID | o | | o | o | パーティ/デッキの一意識別子（UUID v4） |
| ユーザーID | user_id | UUID | | o | o | | 登録したユーザー（FK → users.id） |
| ゲームID | game_id | UUID | | o | o | | 紐づくゲーム（FK → games.id） |
| 名前 | name | VARCHAR(100) | | | o | | パーティ/デッキの名称 |
| 説明 | description | TEXT | | | | | 短い説明文 |
| 勝率 | win_rate | NUMERIC(5,2) | | | | | 勝率パーセンテージ（NULLABLE） |
| 対戦数 | match_count | INTEGER | | | o | | 対戦回数（DEFAULT 0） |
| タグ | tags | JSONB | | | | | タグ配列 |
| 画像URL | image_url | TEXT | | | | | パーティ/デッキの画像URL |
| デッキコード | deck_code | VARCHAR(100) | | | | | デッキコード（カードゲーム用） |
| 詳細メモ | detailed_memo | TEXT | | | | | 詳細な戦略メモ |
| 表示順 | sort_order | INTEGER | | | | | 表示順序 |
| 作成日時 | created_at | TIMESTAMPTZ | | | o | | レコード作成日時（DEFAULT NOW()） |
| 更新日時 | updated_at | TIMESTAMPTZ | | | o | | レコード最終更新日時（DEFAULT NOW()） |

**非正規化方針**:
- tags（JSONB）: パーティ/デッキの分類タグをJSON配列として格納する。

**参照関係**:
- parties N --- 1 users（パーティ/デッキを登録したユーザー）
- parties N --- 1 games（パーティ/デッキが紐づくゲーム）
- parties 1 --- N records（当該パーティ/デッキを使用した戦績）

---

### 3.11 ENT-0011: game_events（大会/イベント）

| 属性 | 物理名 | データ型 | PK | FK | NOT NULL | UNIQUE | 説明 |
|------|--------|---------|:--:|:--:|:--------:|:------:|------|
| ID | id | UUID | o | | o | o | イベントの一意識別子（UUID v4） |
| ユーザーID | user_id | UUID | | o | o | | 登録したユーザー（FK → users.id） |
| ゲームID | game_id | UUID | | o | o | | 紐づくゲーム（FK → games.id） |
| イベント名 | event_name | VARCHAR(200) | | | o | | 大会/イベントの名称 |
| イベント日 | event_date | DATE | | | o | | 開催日 |
| 会場 | location | VARCHAR(200) | | | | | 開催場所 |
| メモ | memo | TEXT | | | | | イベントに関するメモ |
| 作成日時 | created_at | TIMESTAMPTZ | | | o | | レコード作成日時（DEFAULT NOW()） |
| 更新日時 | updated_at | TIMESTAMPTZ | | | o | | レコード最終更新日時（DEFAULT NOW()） |

**参照関係**:
- game_events N --- 1 users（イベントを登録したユーザー）
- game_events N --- 1 games（イベントが紐づくゲーム）
- game_events 1 --- N records（当該イベントに属する戦績）

---

### 3.12 ENT-0012: archive_entries（アーカイブ）

| 属性 | 物理名 | データ型 | PK | FK | NOT NULL | UNIQUE | 説明 |
|------|--------|---------|:--:|:--:|:--------:|:------:|------|
| ID | id | UUID | o | | o | o | アーカイブエントリの一意識別子（UUID v4） |
| ユーザーID | user_id | UUID | | o | o | | 登録したユーザー（FK → users.id） |
| ゲームID | game_id | UUID | | o | o | | 紐づくゲーム（FK → games.id） |
| タイトル | title | VARCHAR(200) | | | o | | エントリのタイトル |
| タイプ | type | VARCHAR(20) | | | o | | 'メモ' / 'スクショ' / 'リプレイ' / '分析' |
| 日付 | date | DATE | | | o | | エントリの日付 |
| サマリ | summary | TEXT | | | | | サマリテキスト |
| 作成日時 | created_at | TIMESTAMPTZ | | | o | | レコード作成日時（DEFAULT NOW()） |
| 更新日時 | updated_at | TIMESTAMPTZ | | | o | | レコード最終更新日時（DEFAULT NOW()） |

**制約**:
- CHECK(type IN ('メモ', 'スクショ', 'リプレイ', '分析'))

**参照関係**:
- archive_entries N --- 1 users（アーカイブを登録したユーザー）
- archive_entries N --- 1 games（アーカイブが紐づくゲーム）

---

## 4. リレーションシップ一覧

| # | 親エンティティ | 子エンティティ | カーディナリティ | FK列 | ON DELETE | 説明 |
|---|--------------|--------------|:---------------:|------|-----------|------|
| R-01 | users | genres | 1:N | genres.user_id | CASCADE | ユーザー削除時にジャンルも削除 |
| R-02 | users | games | 1:N | games.user_id | CASCADE | ユーザー削除時にゲームも削除 |
| R-03 | users | records | 1:N | records.user_id | CASCADE | ユーザー削除時に戦績も削除 |
| R-04 | users | tasks | 1:N | tasks.user_id | CASCADE | ユーザー削除時にタスクも削除 |
| R-05 | users | input_templates | 1:N | input_templates.user_id | CASCADE | ユーザー削除時にテンプレートも削除 |
| R-06 | genres | games | 1:N | games.genre_id | CASCADE | ジャンル削除時にゲームも削除 |
| R-07 | genres | records | 1:N | records.genre_id | RESTRICT | 戦績が存在するジャンルは削除不可 |
| R-08 | genres | input_templates | 1:N | input_templates.genre_id | CASCADE | ジャンル削除時にテンプレートも連動削除 |
| R-09 | games | records | 1:N | records.game_id | RESTRICT | 戦績が存在するゲームは削除不可 |
| R-10 | games | input_templates | 1:N | input_templates.game_id | CASCADE | ゲーム削除時にテンプレートも連動削除 |
| R-11 | records | tasks | 1:N | tasks.related_record_id | SET NULL | 戦績削除時にタスクの関連は解除（タスク自体は残す） |
| R-12 | games | focus_points | 1:N | focus_points.game_id | CASCADE | ゲーム削除時に意識ポイントも削除 |
| R-13 | games | game_resources | 1:N | game_resources.game_id | CASCADE | ゲーム削除時にリソースも削除 |
| R-14 | games | game_strategies | 1:N | game_strategies.game_id | CASCADE | ゲーム削除時に戦略も削除 |
| R-15 | games | parties | 1:N | parties.game_id | CASCADE | ゲーム削除時にパーティ/デッキも削除 |
| R-16 | games | game_events | 1:N | game_events.game_id | CASCADE | ゲーム削除時にイベントも削除 |
| R-17 | games | archive_entries | 1:N | archive_entries.game_id | CASCADE | ゲーム削除時にアーカイブも削除 |
| R-18 | parties | records | 1:N | records.party_id | SET NULL | パーティ削除時に戦績の関連は解除 |
| R-19 | game_events | records | 1:N | records.event_id | SET NULL | イベント削除時に戦績の関連は解除 |

---

## 5. 正規化方針

| 項目 | 方針 | 理由 |
|------|------|------|
| 基本方針 | 第3正規形（3NF）を原則とする | データの一貫性・整合性を確保する |
| context_tags（JSONB） | 非正規化を許容 | ピンUIの選択結果はテンプレート構造に依存し、柔軟性を優先する。検索用途はGINインデックスで補完する |
| options_schema（JSONB） | 非正規化を許容 | ゲームごとに異なるカテゴリ・選択肢構造を持つため、正規化するとテーブル数が増大し保守性が低下する |
| score | 単一VARCHAR | DAT-0004ではmy_score/opponent_scoreに分離されているが、表示・入力の簡便性を優先し単一カラムに統合する |

---

## 6. DAT-ID → ENT-ID トレーサビリティ

| DAT-ID | エンティティ（DAT） | ENT-ID | エンティティ（ENT） | マッピング状況 |
|--------|-------------------|--------|-------------------|-------------|
| DAT-0001 | ユーザー | ENT-0001 | users | 全属性マッピング済み |
| DAT-0002 | ジャンル | ENT-0002 | genres | 全属性マッピング済み |
| DAT-0003 | ゲーム/競技 | ENT-0003 | games | 全属性マッピング済み |
| DAT-0004 | 戦績 | ENT-0004 | records | 全属性マッピング済み。my_score/opponent_scoreをscoreに統合 |
| DAT-0005 | タスク | ENT-0005 | tasks | 全属性マッピング済み |
| DAT-0006 | 入力テンプレート | ENT-0006 | input_templates | 全属性マッピング済み |
| DAT-0007 | 意識ポイント | ENT-0007 | focus_points | 全属性マッピング済み（プロトタイプで発見） |
| DAT-0008 | ゲームリソース | ENT-0008 | game_resources | 全属性マッピング済み（プロトタイプで発見） |
| DAT-0009 | ゲーム戦略 | ENT-0009 | game_strategies | 全属性マッピング済み（プロトタイプで発見） |
| DAT-0010 | パーティ/デッキ | ENT-0010 | parties | 全属性マッピング済み（プロトタイプで発見） |
| DAT-0011 | 大会/イベント | ENT-0011 | game_events | 全属性マッピング済み（プロトタイプで発見） |
| DAT-0012 | アーカイブ | ENT-0012 | archive_entries | 全属性マッピング済み（プロトタイプで発見） |

---

## 改訂履歴

| 版数 | 日付 | 変更内容 | 担当エージェント | ユーザー確認 |
|------|------|----------|------------------|--------------|
| 1.0 | 2026-03-07 | 初版作成 | data-designer | |
| 1.1 | 2026-03-08 | プロトタイプ反映: ENT-0007〜ENT-0012追加（focus_points, game_resources, game_strategies, parties, game_events, archive_entries）、records にparty_id/event_id追加、R-12〜R-19追加 | data-designer | |
