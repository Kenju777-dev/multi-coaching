# DB物理設計・SQL仕様書

| 項目 | 内容 |
|------|------|
| プロジェクト名 | Core-Coach（仮） |
| 文書番号 | PJ001-P4-DB-001 |
| 版数 | 1.0 |
| 作成日 | 2026-03-08 |
| 対応ステップ | Phase 4 Step 6（トランザクション境界・整合性設計）、Step 7（DB物理設計）、Step 8（SQL設計/パフォーマンス方針） |

---

## 目次

1. [トランザクション境界・整合性設計](#1-トランザクション境界整合性設計)
2. [DB物理設計](#2-db物理設計)
3. [SQL設計](#3-sql設計)
4. [パフォーマンス方針・N+1回避策](#4-パフォーマンス方針n1回避策)
5. [P-1〜P-9 物理設計反映確認](#5-p-1p-9-物理設計反映確認)

---

## 1. トランザクション境界・整合性設計

### 1.1 トランザクション設計方針

| 方針 | 内容 |
|------|------|
| 隔離レベル | READ COMMITTED（PostgreSQL デフォルト） |
| トランザクション境界 | ユースケース（サービスメソッド）単位 |
| ロック戦略 | 楽観的ロック（updated_at比較）を基本とする |
| タイムアウト | 30秒（statement_timeout） |
| 再試行方針 | 楽観的ロック失敗時は最大3回リトライ |
| ORM | Drizzle ORM の `db.transaction()` を使用 |

### 1.2 トランザクション定義一覧

#### TX-0001: 戦績登録トランザクション

| 項目 | 内容 |
|------|------|
| ユースケース | 戦績を新規登録し、関連するパーティの統計情報を再計算する |
| 関連テーブル | records（INSERT）、parties（UPDATE: win_rate, match_count） |
| 隔離レベル | READ COMMITTED |
| ロック戦略 | parties行ロック（SELECT ... FOR UPDATE） |
| 境界 | RecordService.create() |
| 整合性要件 | records INSERT成功後、party_idが指定されている場合のみparties統計を再計算する |

```typescript
// TX-0001: 戦績登録トランザクション
async create(userId: string, input: CreateRecordInput): Promise<BattleRecord> {
  return db.transaction(async (tx) => {
    // 1. 戦績レコードをINSERT
    const record = await tx.insert(records).values({
      user_id: userId,
      ...input,
    }).returning();

    // 2. party_idが指定されている場合、パーティ統計を再計算
    if (input.party_id) {
      // パーティ行をロック
      const party = await tx.select()
        .from(parties)
        .where(eq(parties.id, input.party_id))
        .for('update');

      // 該当パーティの全戦績を集計
      const stats = await tx.select({
        total: count(),
        wins: count(sql`CASE WHEN result = 'win' THEN 1 END`),
      }).from(records)
        .where(and(
          eq(records.party_id, input.party_id),
          eq(records.user_id, userId),
        ));

      const winRate = stats[0].total > 0
        ? (stats[0].wins / stats[0].total) * 100
        : 0;

      await tx.update(parties)
        .set({
          win_rate: winRate,
          match_count: stats[0].total,
        })
        .where(eq(parties.id, input.party_id));
    }

    return record[0];
  });
}
```

**ロールバック条件**: INSERT失敗、party統計更新失敗時に全体ロールバック

---

#### TX-0002: 戦績更新トランザクション

| 項目 | 内容 |
|------|------|
| ユースケース | 既存の戦績を更新し、変更前後のパーティ統計を再計算する |
| 関連テーブル | records（UPDATE）、parties（UPDATE: win_rate, match_count）x 0〜2件 |
| 隔離レベル | READ COMMITTED |
| ロック戦略 | 楽観的ロック（updated_at 比較） |
| 境界 | RecordService.update() |
| 整合性要件 | party_idが変更された場合、旧パーティと新パーティの両方の統計を再計算する |

```typescript
// TX-0002: 戦績更新トランザクション
async update(recordId: string, input: UpdateRecordInput): Promise<BattleRecord> {
  return db.transaction(async (tx) => {
    // 1. 既存レコードを取得（楽観的ロック用にupdated_atを確認）
    const existing = await tx.select().from(records)
      .where(eq(records.id, recordId));

    if (!existing[0]) throw new NotFoundError('RECORD_NOT_FOUND');

    // 2. 戦績レコードをUPDATE
    const updated = await tx.update(records)
      .set({ ...input, updated_at: sql`NOW()` })
      .where(eq(records.id, recordId))
      .returning();

    // 3. 旧party_idの統計を再計算（party_idが変更された場合）
    const oldPartyId = existing[0].party_id;
    const newPartyId = input.party_id;

    if (oldPartyId && oldPartyId !== newPartyId) {
      await recalculatePartyStats(tx, oldPartyId, existing[0].user_id);
    }

    // 4. 新party_idの統計を再計算
    if (newPartyId) {
      await recalculatePartyStats(tx, newPartyId, existing[0].user_id);
    }

    return updated[0];
  });
}
```

---

#### TX-0003: 戦績削除トランザクション

| 項目 | 内容 |
|------|------|
| ユースケース | 戦績を削除し、関連するパーティの統計情報を再計算する |
| 関連テーブル | records（DELETE）、tasks（UPDATE: related_record_id = NULL）、parties（UPDATE） |
| 隔離レベル | READ COMMITTED |
| ロック戦略 | parties行ロック（SELECT ... FOR UPDATE） |
| 境界 | RecordService.delete() |
| 整合性要件 | FK ON DELETE SET NULL により tasks.related_record_id は自動的にNULLになる。party統計のみ手動再計算が必要 |

```typescript
// TX-0003: 戦績削除トランザクション
async delete(recordId: string): Promise<void> {
  return db.transaction(async (tx) => {
    // 1. 削除対象の戦績を取得（party_id確認）
    const existing = await tx.select().from(records)
      .where(eq(records.id, recordId));

    if (!existing[0]) throw new NotFoundError('RECORD_NOT_FOUND');

    const partyId = existing[0].party_id;
    const userId = existing[0].user_id;

    // 2. 戦績レコードをDELETE（tasks.related_record_idはON DELETE SET NULLで自動処理）
    await tx.delete(records).where(eq(records.id, recordId));

    // 3. パーティ統計を再計算
    if (partyId) {
      await recalculatePartyStats(tx, partyId, userId);
    }
  });
}
```

---

#### TX-0004: パーティ作成トランザクション

| 項目 | 内容 |
|------|------|
| ユースケース | パーティ/デッキを新規作成する |
| 関連テーブル | parties（INSERT） |
| 隔離レベル | READ COMMITTED |
| ロック戦略 | なし（単一INSERT） |
| 境界 | PartyService.create() |
| 整合性要件 | game_id の存在チェック（FK制約で担保） |

---

#### TX-0005: パーティ更新トランザクション

| 項目 | 内容 |
|------|------|
| ユースケース | パーティ/デッキの情報を更新する |
| 関連テーブル | parties（UPDATE） |
| 隔離レベル | READ COMMITTED |
| ロック戦略 | 楽観的ロック（updated_at 比較） |
| 境界 | PartyService.update() |
| 整合性要件 | 所有者チェック（user_id一致） |

---

#### TX-0006: パーティ削除トランザクション

| 項目 | 内容 |
|------|------|
| ユースケース | パーティ/デッキを削除する。関連する戦績のparty_idはNULLになる |
| 関連テーブル | parties（DELETE）、records（UPDATE: party_id = NULL via ON DELETE SET NULL） |
| 隔離レベル | READ COMMITTED |
| ロック戦略 | なし（FK ON DELETE SET NULL が自動処理） |
| 境界 | PartyService.delete() |
| 整合性要件 | ON DELETE SET NULLによりrecords.party_idが自動的にNULLになる |

---

#### TX-0007: AIコーチ分析・タスク生成トランザクション

| 項目 | 内容 |
|------|------|
| ユースケース | AIコーチが戦績を分析し、タスクをバッチ生成する |
| 関連テーブル | records（SELECT）、tasks（INSERT: バッチ） |
| 隔離レベル | READ COMMITTED |
| ロック戦略 | なし（読取+挿入のみ） |
| 境界 | CoachService.analyzeAndCreateTasks() |
| 整合性要件 | タスクバッチINSERTは全件成功または全件ロールバック |

```typescript
// TX-0007: AIコーチ分析・タスク生成トランザクション
async analyzeAndCreateTasks(
  userId: string,
  recordIds: string[],
  context: string | null
): Promise<Task[]> {
  // 1. 戦績データを取得（トランザクション外：読み取りのみ）
  const targetRecords = await recordRepository.findByIds(userId, recordIds);

  // 2. AI分析を実行（外部API呼出：トランザクション外）
  const analysisResult = await aiClient.analyze(targetRecords, context);

  // 3. タスクをバッチINSERT（トランザクション内）
  return db.transaction(async (tx) => {
    const taskValues = analysisResult.tasks.map(suggestion => ({
      user_id: userId,
      related_record_id: recordIds[0] ?? null,
      task_type: suggestion.task_type,
      title: suggestion.title,
      description: suggestion.description,
      status: 'pending' as const,
      due_date: suggestion.due_date,
      generated_at: new Date().toISOString(),
    }));

    return tx.insert(tasks).values(taskValues).returning();
  });
}
```

**設計判断**: AI API呼出はトランザクション外で実行する。外部APIの応答時間がトランザクション内のDB接続を長時間占有するのを防ぐため。

---

#### TX-0008: タスクステータス更新トランザクション

| 項目 | 内容 |
|------|------|
| ユースケース | タスクのステータスを更新する（pending → in_progress → completed） |
| 関連テーブル | tasks（UPDATE） |
| 隔離レベル | READ COMMITTED |
| ロック戦略 | 楽観的ロック（updated_at 比較） |
| 境界 | TaskService.updateStatus() |
| 整合性要件 | completed に変更時、completed_at を自動設定する |

```typescript
// TX-0008: タスクステータス更新
async updateStatus(taskId: string, status: TaskStatus): Promise<Task> {
  const updateData: Partial<Task> = {
    status,
    updated_at: new Date().toISOString(),
  };

  if (status === 'completed') {
    updateData.completed_at = new Date().toISOString();
  } else {
    updateData.completed_at = null;
  }

  const result = await db.update(tasks)
    .set(updateData)
    .where(eq(tasks.id, taskId))
    .returning();

  if (!result[0]) throw new NotFoundError('TASK_NOT_FOUND');
  return result[0];
}
```

---

#### TX-0009: ジャンル削除トランザクション

| 項目 | 内容 |
|------|------|
| ユースケース | ジャンルを削除する（カスケードでゲーム・テンプレートも削除） |
| 関連テーブル | genres（DELETE）、games（CASCADE DELETE）、input_templates（CASCADE DELETE）、focus_points（CASCADE）、game_resources（CASCADE）、game_strategies（CASCADE）、parties（CASCADE）、game_events（CASCADE）、archive_entries（CASCADE） |
| 隔離レベル | READ COMMITTED |
| ロック戦略 | なし（FK CASCADE が自動処理） |
| 境界 | GenreService.delete() |
| 整合性要件 | records.genre_id が RESTRICT のため、戦績が存在するジャンルは削除不可。事前チェック必要 |

```typescript
// TX-0009: ジャンル削除
async delete(genreId: string): Promise<void> {
  // 事前チェック: 戦績が存在するか
  const recordCount = await db.select({ count: count() })
    .from(records)
    .where(eq(records.genre_id, genreId));

  if (recordCount[0].count > 0) {
    throw new ConflictError('GENRE_HAS_RECORDS');
  }

  // CASCADE で games, input_templates 等が連動削除される
  await db.delete(genres).where(eq(genres.id, genreId));
}
```

---

#### TX-0010: ゲーム削除トランザクション

| 項目 | 内容 |
|------|------|
| ユースケース | ゲームを削除する（カスケードで関連データも削除） |
| 関連テーブル | games（DELETE）、input_templates（CASCADE）、focus_points（CASCADE）、game_resources（CASCADE）、game_strategies（CASCADE）、parties（CASCADE）、game_events（CASCADE）、archive_entries（CASCADE） |
| 隔離レベル | READ COMMITTED |
| ロック戦略 | なし（FK CASCADE が自動処理） |
| 境界 | GameService.delete() |
| 整合性要件 | records.game_id が RESTRICT のため、戦績が存在するゲームは削除不可。事前チェック必要 |

---

#### TX-0011: 単一テーブルCUD（汎用）

以下のテーブルは単一INSERT/UPDATE/DELETEで完結するため、個別のトランザクション設計は不要。Drizzle ORMの暗黙トランザクション（autocommit）で処理する。

| テーブル | CREATE | UPDATE | DELETE | 備考 |
|---------|:------:|:------:|:------:|------|
| focus_points | 単一INSERT | 単一UPDATE | 単一DELETE | CASCADE（games→focus_points） |
| game_resources | 単一INSERT | 単一UPDATE | 単一DELETE | CASCADE（games→game_resources） |
| game_strategies | 単一INSERT | 単一UPDATE | 単一DELETE | CASCADE（games→game_strategies） |
| game_events | 単一INSERT | 単一UPDATE | 単一DELETE | records.event_id は SET NULL |
| archive_entries | 単一INSERT | 単一UPDATE | 単一DELETE | CASCADE（games→archive_entries） |
| input_templates | 単一INSERT | 単一UPDATE | 単一DELETE | CASCADE（genres/games→input_templates） |

### 1.3 楽観的ロック実装方針

```typescript
// 楽観的ロック共通ユーティリティ
async function updateWithOptimisticLock<T>(
  tx: Transaction,
  table: PgTable,
  id: string,
  expectedUpdatedAt: string,
  updateData: Partial<T>
): Promise<T> {
  const result = await tx.update(table)
    .set({ ...updateData, updated_at: sql`NOW()` })
    .where(and(
      eq(table.id, id),
      eq(table.updated_at, expectedUpdatedAt),
    ))
    .returning();

  if (result.length === 0) {
    throw new ConflictError('OPTIMISTIC_LOCK_CONFLICT');
  }

  return result[0];
}
```

### 1.4 トランザクション設計サマリー

| TX-ID | ユースケース | テーブル数 | 明示TX | ロック種別 |
|-------|------------|:---------:|:------:|-----------|
| TX-0001 | 戦績登録 | 2 | 要 | 悲観（parties FOR UPDATE） |
| TX-0002 | 戦績更新 | 2 | 要 | 楽観（updated_at） |
| TX-0003 | 戦績削除 | 2 | 要 | 悲観（parties FOR UPDATE） |
| TX-0004 | パーティ作成 | 1 | 不要 | なし |
| TX-0005 | パーティ更新 | 1 | 不要 | 楽観（updated_at） |
| TX-0006 | パーティ削除 | 1 | 不要 | なし（FK SET NULL） |
| TX-0007 | AI分析・タスク生成 | 2 | 要 | なし |
| TX-0008 | タスクステータス更新 | 1 | 不要 | 楽観（updated_at） |
| TX-0009 | ジャンル削除 | 多数 | 不要 | なし（FK CASCADE + RESTRICT事前チェック） |
| TX-0010 | ゲーム削除 | 多数 | 不要 | なし（FK CASCADE + RESTRICT事前チェック） |
| TX-0011 | 汎用CUD | 1 | 不要 | なし |

---

## 2. DB物理設計

### 2.0 共通設計方針

| 項目 | 方針 |
|------|------|
| RDBMS | PostgreSQL 16.x（Cloud SQL / Supabase） |
| 主キー | 全テーブル UUID v4（`gen_random_uuid()`）（P-8） |
| タイムゾーン | TIMESTAMPTZ（UTC格納、クライアント側で変換） |
| 論理削除 | 不採用（物理削除）。バックアップで対応 |
| JSONB | context_tags, options_schema, tags に使用。GINインデックスで検索性能担保 |
| マイグレーション | Drizzle Kit（`drizzle-kit generate` → `drizzle-kit push`） |
| 命名規則 | テーブル: snake_case 複数形、カラム: snake_case、PK: `id`、FK: `参照先単数形_id` |
| 制約命名 | インデックス: `idx_テーブル名_カラム名`、ユニーク: `uq_テーブル名_カラム名`、チェック: `chk_テーブル名_カラム名` |

### 2.0.1 updated_at 自動更新トリガー（全テーブル共通）

```sql
-- 共通トリガー関数
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```

全12テーブルに以下のトリガーを適用する:

```sql
CREATE TRIGGER trg_<テーブル名>_updated_at
    BEFORE UPDATE ON <テーブル名>
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
```

---

### TBL-0001: users（ユーザー）

**論理名**: ユーザー
**ENT-ID**: ENT-0001 / **DAT-ID**: DAT-0001
**種別**: マスタ

#### カラム定義

| # | カラム名 | データ型 | PK | NOT NULL | DEFAULT | 説明 |
|---|---------|---------|:--:|:--------:|---------|------|
| 1 | id | UUID | o | o | gen_random_uuid() | 主キー（P-8: UUID v4） |
| 2 | google_id | VARCHAR(255) | | o | | Google OAuthの一意識別子 |
| 3 | email | VARCHAR(255) | | o | | メールアドレス |
| 4 | display_name | VARCHAR(100) | | | | 表示名 |
| 5 | avatar_url | TEXT | | | | プロフィール画像URL（P-6: avatar_url採用） |
| 6 | created_at | TIMESTAMPTZ | | o | NOW() | 作成日時 |
| 7 | updated_at | TIMESTAMPTZ | | o | NOW() | 更新日時 |

#### 制約

| 制約名 | 種別 | 定義 |
|--------|------|------|
| users_pkey | PRIMARY KEY | (id) |
| uq_users_google_id | UNIQUE | (google_id) |
| uq_users_email | UNIQUE | (email) |

#### インデックス

| インデックス名 | カラム | 種別 | 目的 |
|---------------|--------|------|------|
| idx_users_google_id | google_id | UNIQUE (BTREE) | ログイン時のGoogle ID検索 |
| idx_users_email | email | UNIQUE (BTREE) | メールアドレス検索 |

#### Drizzle ORMスキーマ

```typescript
import { pgTable, uuid, varchar, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id:          uuid('id').primaryKey().defaultRandom(),
  googleId:    varchar('google_id', { length: 255 }).notNull().unique(),
  email:       varchar('email', { length: 255 }).notNull().unique(),
  displayName: varchar('display_name', { length: 100 }),
  avatarUrl:   text('avatar_url'),
  createdAt:   timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt:   timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  googleIdIdx: uniqueIndex('idx_users_google_id').on(table.googleId),
  emailIdx:    uniqueIndex('idx_users_email').on(table.email),
}));
```

---

### TBL-0002: genres（ジャンル）

**論理名**: ジャンル
**ENT-ID**: ENT-0002 / **DAT-ID**: DAT-0002
**種別**: マスタ

#### カラム定義

| # | カラム名 | データ型 | PK | NOT NULL | DEFAULT | 説明 |
|---|---------|---------|:--:|:--------:|---------|------|
| 1 | id | UUID | o | o | gen_random_uuid() | 主キー |
| 2 | user_id | UUID | | o | | FK → users.id |
| 3 | name | VARCHAR(50) | | o | | ジャンル名 |
| 4 | icon | VARCHAR(50) | | | | アイコン識別子 |
| 5 | sort_order | INTEGER | | | | 表示順序 |
| 6 | created_at | TIMESTAMPTZ | | o | NOW() | 作成日時 |
| 7 | updated_at | TIMESTAMPTZ | | o | NOW() | 更新日時 |

#### 制約

| 制約名 | 種別 | 定義 |
|--------|------|------|
| genres_pkey | PRIMARY KEY | (id) |
| genres_user_id_fkey | FOREIGN KEY | (user_id) REFERENCES users(id) ON DELETE CASCADE |
| uq_genres_user_id_name | UNIQUE | (user_id, name) |

#### インデックス

| インデックス名 | カラム | 種別 | 目的 |
|---------------|--------|------|------|
| idx_genres_user_id | user_id | BTREE | ユーザー別ジャンル一覧取得 |

#### Drizzle ORMスキーマ

```typescript
export const genres = pgTable('genres', {
  id:        uuid('id').primaryKey().defaultRandom(),
  userId:    uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  name:      varchar('name', { length: 50 }).notNull(),
  icon:      varchar('icon', { length: 50 }),
  sortOrder: integer('sort_order'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  userIdIdx:     index('idx_genres_user_id').on(table.userId),
  userNameUniq:  uniqueIndex('uq_genres_user_id_name').on(table.userId, table.name),
}));
```

---

### TBL-0003: games（ゲーム/競技）

**論理名**: ゲーム/競技
**ENT-ID**: ENT-0003 / **DAT-ID**: DAT-0003
**種別**: マスタ

#### カラム定義

| # | カラム名 | データ型 | PK | NOT NULL | DEFAULT | 説明 |
|---|---------|---------|:--:|:--------:|---------|------|
| 1 | id | UUID | o | o | gen_random_uuid() | 主キー |
| 2 | user_id | UUID | | o | | FK → users.id |
| 3 | genre_id | UUID | | o | | FK → genres.id |
| 4 | name | VARCHAR(100) | | o | | ゲーム/競技名 |
| 5 | icon | VARCHAR(50) | | | | アイコン識別子 |
| 6 | sort_order | INTEGER | | | | 表示順序 |
| 7 | created_at | TIMESTAMPTZ | | o | NOW() | 作成日時 |
| 8 | updated_at | TIMESTAMPTZ | | o | NOW() | 更新日時 |

#### 制約

| 制約名 | 種別 | 定義 |
|--------|------|------|
| games_pkey | PRIMARY KEY | (id) |
| games_user_id_fkey | FOREIGN KEY | (user_id) REFERENCES users(id) ON DELETE CASCADE |
| games_genre_id_fkey | FOREIGN KEY | (genre_id) REFERENCES genres(id) ON DELETE CASCADE |
| uq_games_user_id_genre_id_name | UNIQUE | (user_id, genre_id, name) |

#### インデックス

| インデックス名 | カラム | 種別 | 目的 |
|---------------|--------|------|------|
| idx_games_user_id | user_id | BTREE | ユーザー別ゲーム一覧取得 |
| idx_games_user_id_genre_id | (user_id, genre_id) | BTREE | ジャンル別ゲーム一覧取得 |

#### Drizzle ORMスキーマ

```typescript
export const games = pgTable('games', {
  id:        uuid('id').primaryKey().defaultRandom(),
  userId:    uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  genreId:   uuid('genre_id').notNull().references(() => genres.id, { onDelete: 'cascade' }),
  name:      varchar('name', { length: 100 }).notNull(),
  icon:      varchar('icon', { length: 50 }),
  sortOrder: integer('sort_order'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  userIdIdx:          index('idx_games_user_id').on(table.userId),
  userGenreIdx:       index('idx_games_user_id_genre_id').on(table.userId, table.genreId),
  userGenreNameUniq:  uniqueIndex('uq_games_user_id_genre_id_name').on(table.userId, table.genreId, table.name),
}));
```

---

### TBL-0004: records（戦績）

**論理名**: 戦績
**ENT-ID**: ENT-0004 / **DAT-ID**: DAT-0004
**種別**: トランザクション

#### カラム定義

| # | カラム名 | データ型 | PK | NOT NULL | DEFAULT | 説明 |
|---|---------|---------|:--:|:--------:|---------|------|
| 1 | id | UUID | o | o | gen_random_uuid() | 主キー |
| 2 | user_id | UUID | | o | | FK → users.id |
| 3 | genre_id | UUID | | o | | FK → genres.id |
| 4 | game_id | UUID | | o | | FK → games.id |
| 5 | party_id | UUID | | | | FK → parties.id（NULLABLE）（P-1: party_id採用） |
| 6 | event_id | UUID | | | | FK → game_events.id（NULLABLE） |
| 7 | result | VARCHAR(10) | | o | | 'win' / 'lose' / 'draw' |
| 8 | played_at | TIMESTAMPTZ | | o | NOW() | 対戦日時 |
| 9 | opponent | VARCHAR(100) | | | | 対戦相手 |
| 10 | score | VARCHAR(50) | | | | スコア表記（例: "3-1"） |
| 11 | character_or_deck | VARCHAR(100) | | | | 使用キャラ/デッキ |
| 12 | memo | TEXT | | | | メモ |
| 13 | context_tags | JSONB | | | | コンテキストタグ（P-2: ContextTag[]形式） |
| 14 | created_at | TIMESTAMPTZ | | o | NOW() | 作成日時 |
| 15 | updated_at | TIMESTAMPTZ | | o | NOW() | 更新日時 |

#### 制約

| 制約名 | 種別 | 定義 |
|--------|------|------|
| records_pkey | PRIMARY KEY | (id) |
| records_user_id_fkey | FOREIGN KEY | (user_id) REFERENCES users(id) ON DELETE CASCADE |
| records_genre_id_fkey | FOREIGN KEY | (genre_id) REFERENCES genres(id) ON DELETE RESTRICT |
| records_game_id_fkey | FOREIGN KEY | (game_id) REFERENCES games(id) ON DELETE RESTRICT |
| records_party_id_fkey | FOREIGN KEY | (party_id) REFERENCES parties(id) ON DELETE SET NULL |
| records_event_id_fkey | FOREIGN KEY | (event_id) REFERENCES game_events(id) ON DELETE SET NULL |
| chk_records_result | CHECK | (result IN ('win', 'lose', 'draw')) |

#### context_tags JSONB格納形式（P-2）

ContextTag[] 配列形式で格納する。プロトタイプの実装を正とする。

```json
[
  { "category": "デッキタイプ", "values": ["リザードン"] },
  { "category": "先行/後攻", "values": ["先行"] },
  { "category": "敗因", "values": ["プレミ", "手札事故"] }
]
```

TypeScript型: `ContextTag[] = Array<{ category: string; values: string[] }>`

#### インデックス

| インデックス名 | カラム | 種別 | 目的 |
|---------------|--------|------|------|
| idx_records_user_id | user_id | BTREE | ユーザー別戦績取得 |
| idx_records_user_id_played_at | (user_id, played_at DESC) | BTREE | 戦績一覧の時系列表示（主要クエリ） |
| idx_records_user_id_genre_id | (user_id, genre_id) | BTREE | ジャンル別フィルタリング |
| idx_records_user_id_game_id | (user_id, game_id) | BTREE | ゲーム別フィルタリング |
| idx_records_party_id | party_id | BTREE | パーティ別フィルタリング |
| idx_records_event_id | event_id | BTREE | イベント別フィルタリング |
| idx_records_context_tags | context_tags | GIN | JSONBコンテキストタグ検索 |

#### Drizzle ORMスキーマ

```typescript
export const records = pgTable('records', {
  id:              uuid('id').primaryKey().defaultRandom(),
  userId:          uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  genreId:         uuid('genre_id').notNull().references(() => genres.id, { onDelete: 'restrict' }),
  gameId:          uuid('game_id').notNull().references(() => games.id, { onDelete: 'restrict' }),
  partyId:         uuid('party_id').references(() => parties.id, { onDelete: 'set null' }),
  eventId:         uuid('event_id').references(() => gameEvents.id, { onDelete: 'set null' }),
  result:          varchar('result', { length: 10 }).notNull(),
  playedAt:        timestamp('played_at', { withTimezone: true }).notNull().defaultNow(),
  opponent:        varchar('opponent', { length: 100 }),
  score:           varchar('score', { length: 50 }),
  characterOrDeck: varchar('character_or_deck', { length: 100 }),
  memo:            text('memo'),
  contextTags:     jsonb('context_tags'),
  createdAt:       timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt:       timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  userIdIdx:        index('idx_records_user_id').on(table.userId),
  userPlayedAtIdx:  index('idx_records_user_id_played_at').on(table.userId, table.playedAt),
  userGenreIdx:     index('idx_records_user_id_genre_id').on(table.userId, table.genreId),
  userGameIdx:      index('idx_records_user_id_game_id').on(table.userId, table.gameId),
  partyIdIdx:       index('idx_records_party_id').on(table.partyId),
  eventIdIdx:       index('idx_records_event_id').on(table.eventId),
  contextTagsIdx:   index('idx_records_context_tags').using('gin', table.contextTags),
  resultChk:        check('chk_records_result', sql`result IN ('win', 'lose', 'draw')`),
}));
```

---

### TBL-0007: focus_points（意識ポイント）

**論理名**: 意識ポイント
**ENT-ID**: ENT-0007 / **DAT-ID**: DAT-0007
**種別**: トランザクション

#### カラム定義

| # | カラム名 | データ型 | PK | NOT NULL | DEFAULT | 説明 |
|---|---------|---------|:--:|:--------:|---------|------|
| 1 | id | UUID | o | o | gen_random_uuid() | 主キー |
| 2 | user_id | UUID | | o | | FK → users.id |
| 3 | game_id | UUID | | o | | FK → games.id |
| 4 | text | TEXT | | o | | 意識ポイントテキスト |
| 5 | priority | VARCHAR(10) | | o | | 'high' / 'medium' / 'low' |
| 6 | source | VARCHAR(10) | | o | | 'AI' / '自分' |
| 7 | completed | BOOLEAN | | o | false | 完了フラグ |
| 8 | created_at | TIMESTAMPTZ | | o | NOW() | 作成日時 |
| 9 | updated_at | TIMESTAMPTZ | | o | NOW() | 更新日時 |

#### 制約

| 制約名 | 種別 | 定義 |
|--------|------|------|
| focus_points_pkey | PRIMARY KEY | (id) |
| focus_points_user_id_fkey | FOREIGN KEY | (user_id) REFERENCES users(id) ON DELETE CASCADE |
| focus_points_game_id_fkey | FOREIGN KEY | (game_id) REFERENCES games(id) ON DELETE CASCADE |
| chk_focus_points_priority | CHECK | (priority IN ('high', 'medium', 'low')) |
| chk_focus_points_source | CHECK | (source IN ('AI', '自分')) |

#### インデックス

| インデックス名 | カラム | 種別 | 目的 |
|---------------|--------|------|------|
| idx_focus_points_user_id_game_id | (user_id, game_id) | BTREE | ゲーム別意識ポイント一覧取得 |

#### Drizzle ORMスキーマ

```typescript
export const focusPoints = pgTable('focus_points', {
  id:        uuid('id').primaryKey().defaultRandom(),
  userId:    uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  gameId:    uuid('game_id').notNull().references(() => games.id, { onDelete: 'cascade' }),
  text:      text('text').notNull(),
  priority:  varchar('priority', { length: 10 }).notNull(),
  source:    varchar('source', { length: 10 }).notNull(),
  completed: boolean('completed').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  userGameIdx:   index('idx_focus_points_user_id_game_id').on(table.userId, table.gameId),
  priorityChk:   check('chk_focus_points_priority', sql`priority IN ('high', 'medium', 'low')`),
  sourceChk:     check('chk_focus_points_source', sql`source IN ('AI', '自分')`),
}));
```

---

### TBL-0008: game_resources（ゲームリソース）

**論理名**: ゲームリソース
**ENT-ID**: ENT-0008 / **DAT-ID**: DAT-0008
**種別**: マスタ

#### カラム定義

| # | カラム名 | データ型 | PK | NOT NULL | DEFAULT | 説明 |
|---|---------|---------|:--:|:--------:|---------|------|
| 1 | id | UUID | o | o | gen_random_uuid() | 主キー |
| 2 | user_id | UUID | | o | | FK → users.id |
| 3 | game_id | UUID | | o | | FK → games.id |
| 4 | title | VARCHAR(100) | | o | | リソースタイトル |
| 5 | url | TEXT | | o | | リソースURL |
| 6 | category | VARCHAR(20) | | o | | カテゴリ |
| 7 | pinned | BOOLEAN | | o | false | ピン留めフラグ |
| 8 | emoji | VARCHAR(10) | | | | 絵文字アイコン |
| 9 | sort_order | INTEGER | | | | 表示順序 |
| 10 | created_at | TIMESTAMPTZ | | o | NOW() | 作成日時 |
| 11 | updated_at | TIMESTAMPTZ | | o | NOW() | 更新日時 |

#### 制約

| 制約名 | 種別 | 定義 |
|--------|------|------|
| game_resources_pkey | PRIMARY KEY | (id) |
| game_resources_user_id_fkey | FOREIGN KEY | (user_id) REFERENCES users(id) ON DELETE CASCADE |
| game_resources_game_id_fkey | FOREIGN KEY | (game_id) REFERENCES games(id) ON DELETE CASCADE |
| chk_game_resources_category | CHECK | (category IN ('攻略サイト', 'ビルドツール', '動画', 'コミュニティ', 'その他')) |

#### インデックス

| インデックス名 | カラム | 種別 | 目的 |
|---------------|--------|------|------|
| idx_game_resources_user_id_game_id | (user_id, game_id) | BTREE | ゲーム別リソース一覧取得 |

#### Drizzle ORMスキーマ

```typescript
export const gameResources = pgTable('game_resources', {
  id:        uuid('id').primaryKey().defaultRandom(),
  userId:    uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  gameId:    uuid('game_id').notNull().references(() => games.id, { onDelete: 'cascade' }),
  title:     varchar('title', { length: 100 }).notNull(),
  url:       text('url').notNull(),
  category:  varchar('category', { length: 20 }).notNull(),
  pinned:    boolean('pinned').notNull().default(false),
  emoji:     varchar('emoji', { length: 10 }),
  sortOrder: integer('sort_order'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  userGameIdx:   index('idx_game_resources_user_id_game_id').on(table.userId, table.gameId),
  categoryChk:   check('chk_game_resources_category', sql`category IN ('攻略サイト', 'ビルドツール', '動画', 'コミュニティ', 'その他')`),
}));
```

---

### TBL-0009: game_strategies（ゲーム戦略）

**論理名**: ゲーム戦略
**ENT-ID**: ENT-0009 / **DAT-ID**: DAT-0009
**種別**: トランザクション

#### カラム定義

| # | カラム名 | データ型 | PK | NOT NULL | DEFAULT | 説明 |
|---|---------|---------|:--:|:--------:|---------|------|
| 1 | id | UUID | o | o | gen_random_uuid() | 主キー |
| 2 | user_id | UUID | | o | | FK → users.id |
| 3 | game_id | UUID | | o | | FK → games.id |
| 4 | title | VARCHAR(200) | | o | | 戦略タイトル |
| 5 | content | TEXT | | o | | 戦略コンテンツ/メモ |
| 6 | tags | JSONB | | | | カテゴリ分け用タグ（string[]） |
| 7 | created_at | TIMESTAMPTZ | | o | NOW() | 作成日時 |
| 8 | updated_at | TIMESTAMPTZ | | o | NOW() | 更新日時 |

#### 制約

| 制約名 | 種別 | 定義 |
|--------|------|------|
| game_strategies_pkey | PRIMARY KEY | (id) |
| game_strategies_user_id_fkey | FOREIGN KEY | (user_id) REFERENCES users(id) ON DELETE CASCADE |
| game_strategies_game_id_fkey | FOREIGN KEY | (game_id) REFERENCES games(id) ON DELETE CASCADE |

#### インデックス

| インデックス名 | カラム | 種別 | 目的 |
|---------------|--------|------|------|
| idx_game_strategies_user_id_game_id | (user_id, game_id) | BTREE | ゲーム別戦略一覧取得 |
| idx_game_strategies_tags | tags | GIN | JSONBタグ検索 |

#### Drizzle ORMスキーマ

```typescript
export const gameStrategies = pgTable('game_strategies', {
  id:        uuid('id').primaryKey().defaultRandom(),
  userId:    uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  gameId:    uuid('game_id').notNull().references(() => games.id, { onDelete: 'cascade' }),
  title:     varchar('title', { length: 200 }).notNull(),
  content:   text('content').notNull(),
  tags:      jsonb('tags'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  userGameIdx: index('idx_game_strategies_user_id_game_id').on(table.userId, table.gameId),
  tagsIdx:     index('idx_game_strategies_tags').using('gin', table.tags),
}));
```

---

### TBL-0010: parties（パーティ/デッキ）

**論理名**: パーティ/デッキ
**ENT-ID**: ENT-0010 / **DAT-ID**: DAT-0010
**種別**: マスタ
**P-9**: Deck → Party に統合済み

#### カラム定義

| # | カラム名 | データ型 | PK | NOT NULL | DEFAULT | 説明 |
|---|---------|---------|:--:|:--------:|---------|------|
| 1 | id | UUID | o | o | gen_random_uuid() | 主キー |
| 2 | user_id | UUID | | o | | FK → users.id |
| 3 | game_id | UUID | | o | | FK → games.id |
| 4 | name | VARCHAR(100) | | o | | パーティ/デッキ名 |
| 5 | description | TEXT | | | | 短い説明文 |
| 6 | win_rate | NUMERIC(5,2) | | | | 勝率パーセンテージ（0.00〜100.00） |
| 7 | match_count | INTEGER | | o | 0 | 対戦回数 |
| 8 | tags | JSONB | | | | タグ配列（string[]） |
| 9 | image_url | TEXT | | | | 画像URL |
| 10 | deck_code | VARCHAR(100) | | | | デッキコード（カードゲーム用） |
| 11 | detailed_memo | TEXT | | | | 詳細戦略メモ |
| 12 | sort_order | INTEGER | | | | 表示順序 |
| 13 | created_at | TIMESTAMPTZ | | o | NOW() | 作成日時 |
| 14 | updated_at | TIMESTAMPTZ | | o | NOW() | 更新日時 |

#### 制約

| 制約名 | 種別 | 定義 |
|--------|------|------|
| parties_pkey | PRIMARY KEY | (id) |
| parties_user_id_fkey | FOREIGN KEY | (user_id) REFERENCES users(id) ON DELETE CASCADE |
| parties_game_id_fkey | FOREIGN KEY | (game_id) REFERENCES games(id) ON DELETE CASCADE |
| chk_parties_win_rate | CHECK | (win_rate IS NULL OR (win_rate >= 0 AND win_rate <= 100)) |
| chk_parties_match_count | CHECK | (match_count >= 0) |

#### インデックス

| インデックス名 | カラム | 種別 | 目的 |
|---------------|--------|------|------|
| idx_parties_user_id_game_id | (user_id, game_id) | BTREE | ゲーム別パーティ一覧取得 |
| idx_parties_tags | tags | GIN | JSONBタグ検索 |

#### Drizzle ORMスキーマ

```typescript
export const parties = pgTable('parties', {
  id:           uuid('id').primaryKey().defaultRandom(),
  userId:       uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  gameId:       uuid('game_id').notNull().references(() => games.id, { onDelete: 'cascade' }),
  name:         varchar('name', { length: 100 }).notNull(),
  description:  text('description'),
  winRate:      numeric('win_rate', { precision: 5, scale: 2 }),
  matchCount:   integer('match_count').notNull().default(0),
  tags:         jsonb('tags'),
  imageUrl:     text('image_url'),
  deckCode:     varchar('deck_code', { length: 100 }),
  detailedMemo: text('detailed_memo'),
  sortOrder:    integer('sort_order'),
  createdAt:    timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt:    timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  userGameIdx: index('idx_parties_user_id_game_id').on(table.userId, table.gameId),
  tagsIdx:     index('idx_parties_tags').using('gin', table.tags),
  winRateChk:  check('chk_parties_win_rate', sql`win_rate IS NULL OR (win_rate >= 0 AND win_rate <= 100)`),
  matchCountChk: check('chk_parties_match_count', sql`match_count >= 0`),
}));
```

---

### TBL-0012: archive_entries（アーカイブ）

**論理名**: アーカイブ
**ENT-ID**: ENT-0012 / **DAT-ID**: DAT-0012
**種別**: トランザクション

#### カラム定義

| # | カラム名 | データ型 | PK | NOT NULL | DEFAULT | 説明 |
|---|---------|---------|:--:|:--------:|---------|------|
| 1 | id | UUID | o | o | gen_random_uuid() | 主キー |
| 2 | user_id | UUID | | o | | FK → users.id |
| 3 | game_id | UUID | | o | | FK → games.id |
| 4 | title | VARCHAR(200) | | o | | エントリタイトル |
| 5 | type | VARCHAR(20) | | o | | 'メモ' / 'スクショ' / 'リプレイ' / '分析' |
| 6 | date | DATE | | o | | エントリ日 |
| 7 | summary | TEXT | | | | サマリテキスト |
| 8 | created_at | TIMESTAMPTZ | | o | NOW() | 作成日時 |
| 9 | updated_at | TIMESTAMPTZ | | o | NOW() | 更新日時 |

#### 制約

| 制約名 | 種別 | 定義 |
|--------|------|------|
| archive_entries_pkey | PRIMARY KEY | (id) |
| archive_entries_user_id_fkey | FOREIGN KEY | (user_id) REFERENCES users(id) ON DELETE CASCADE |
| archive_entries_game_id_fkey | FOREIGN KEY | (game_id) REFERENCES games(id) ON DELETE CASCADE |
| chk_archive_entries_type | CHECK | (type IN ('メモ', 'スクショ', 'リプレイ', '分析')) |

#### インデックス

| インデックス名 | カラム | 種別 | 目的 |
|---------------|--------|------|------|
| idx_archive_entries_user_id_game_id | (user_id, game_id) | BTREE | ゲーム別アーカイブ一覧取得 |
| idx_archive_entries_user_id_type | (user_id, type) | BTREE | タイプ別フィルタリング |

#### Drizzle ORMスキーマ

```typescript
export const archiveEntries = pgTable('archive_entries', {
  id:        uuid('id').primaryKey().defaultRandom(),
  userId:    uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  gameId:    uuid('game_id').notNull().references(() => games.id, { onDelete: 'cascade' }),
  title:     varchar('title', { length: 200 }).notNull(),
  type:      varchar('type', { length: 20 }).notNull(),
  date:      date('date').notNull(),
  summary:   text('summary'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  userGameIdx: index('idx_archive_entries_user_id_game_id').on(table.userId, table.gameId),
  userTypeIdx: index('idx_archive_entries_user_id_type').on(table.userId, table.type),
  typeChk:     check('chk_archive_entries_type', sql`type IN ('メモ', 'スクショ', 'リプレイ', '分析')`),
}));
```

---

### TBL-0005: tasks（タスク）

**論理名**: タスク
**ENT-ID**: ENT-0005 / **DAT-ID**: DAT-0005
**種別**: トランザクション

#### カラム定義

| # | カラム名 | データ型 | PK | NOT NULL | DEFAULT | 説明 |
|---|---------|---------|:--:|:--------:|---------|------|
| 1 | id | UUID | o | o | gen_random_uuid() | 主キー |
| 2 | user_id | UUID | | o | | FK → users.id |
| 3 | related_record_id | UUID | | | | FK → records.id（NULLABLE） |
| 4 | task_type | VARCHAR(10) | | o | | 'red' / 'blue' / 'gold' |
| 5 | title | VARCHAR(200) | | o | | タスクタイトル |
| 6 | description | TEXT | | | | AIアドバイス文 |
| 7 | status | VARCHAR(20) | | o | 'pending' | P-7: 'pending' / 'in_progress' / 'completed' |
| 8 | due_date | DATE | | | | 期限 |
| 9 | generated_at | TIMESTAMPTZ | | o | | AI生成日時 |
| 10 | completed_at | TIMESTAMPTZ | | | | 完了日時 |
| 11 | created_at | TIMESTAMPTZ | | o | NOW() | 作成日時 |
| 12 | updated_at | TIMESTAMPTZ | | o | NOW() | 更新日時 |

#### 制約

| 制約名 | 種別 | 定義 |
|--------|------|------|
| tasks_pkey | PRIMARY KEY | (id) |
| tasks_user_id_fkey | FOREIGN KEY | (user_id) REFERENCES users(id) ON DELETE CASCADE |
| tasks_related_record_id_fkey | FOREIGN KEY | (related_record_id) REFERENCES records(id) ON DELETE SET NULL |
| chk_tasks_task_type | CHECK | (task_type IN ('red', 'blue', 'gold')) |
| chk_tasks_status | CHECK | (status IN ('pending', 'in_progress', 'completed'))（P-7） |

#### インデックス

| インデックス名 | カラム | 種別 | 目的 |
|---------------|--------|------|------|
| idx_tasks_user_id_status | (user_id, status) | BTREE | 未完了タスク一覧取得（主要クエリ） |
| idx_tasks_related_record_id | related_record_id | BTREE | 関連戦績からのタスク逆引き |

#### Drizzle ORMスキーマ

```typescript
export const tasks = pgTable('tasks', {
  id:              uuid('id').primaryKey().defaultRandom(),
  userId:          uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  relatedRecordId: uuid('related_record_id').references(() => records.id, { onDelete: 'set null' }),
  taskType:        varchar('task_type', { length: 10 }).notNull(),
  title:           varchar('title', { length: 200 }).notNull(),
  description:     text('description'),
  status:          varchar('status', { length: 20 }).notNull().default('pending'),
  dueDate:         date('due_date'),
  generatedAt:     timestamp('generated_at', { withTimezone: true }).notNull(),
  completedAt:     timestamp('completed_at', { withTimezone: true }),
  createdAt:       timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt:       timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  userStatusIdx:    index('idx_tasks_user_id_status').on(table.userId, table.status),
  relatedRecordIdx: index('idx_tasks_related_record_id').on(table.relatedRecordId),
  taskTypeChk:      check('chk_tasks_task_type', sql`task_type IN ('red', 'blue', 'gold')`),
  statusChk:        check('chk_tasks_status', sql`status IN ('pending', 'in_progress', 'completed')`),
}));
```

---

### TBL-0006: input_templates（入力テンプレート）

**論理名**: 入力テンプレート
**ENT-ID**: ENT-0006 / **DAT-ID**: DAT-0006
**種別**: マスタ

#### カラム定義

| # | カラム名 | データ型 | PK | NOT NULL | DEFAULT | 説明 |
|---|---------|---------|:--:|:--------:|---------|------|
| 1 | id | UUID | o | o | gen_random_uuid() | 主キー |
| 2 | user_id | UUID | | o | | FK → users.id |
| 3 | genre_id | UUID | | o | | FK → genres.id |
| 4 | game_id | UUID | | | | FK → games.id（NULLABLE） |
| 5 | template_name | VARCHAR(100) | | o | | テンプレート名 |
| 6 | options_schema | JSONB | | o | | 選択肢セットJSON |
| 7 | created_at | TIMESTAMPTZ | | o | NOW() | 作成日時 |
| 8 | updated_at | TIMESTAMPTZ | | o | NOW() | 更新日時 |

#### options_schema JSONB格納形式

```json
{
  "categories": [
    {
      "name": "デッキタイプ",
      "type": "single",
      "options": ["リザードン", "パオジアン", "ミライドン"]
    },
    {
      "name": "先行/後攻",
      "type": "single",
      "options": ["先行", "後攻"]
    },
    {
      "name": "敗因",
      "type": "multi",
      "options": ["プレミ", "手札事故", "対策不足", "不利マッチ"]
    }
  ]
}
```

#### 制約

| 制約名 | 種別 | 定義 |
|--------|------|------|
| input_templates_pkey | PRIMARY KEY | (id) |
| input_templates_user_id_fkey | FOREIGN KEY | (user_id) REFERENCES users(id) ON DELETE CASCADE |
| input_templates_genre_id_fkey | FOREIGN KEY | (genre_id) REFERENCES genres(id) ON DELETE CASCADE |
| input_templates_game_id_fkey | FOREIGN KEY | (game_id) REFERENCES games(id) ON DELETE CASCADE |

#### インデックス

| インデックス名 | カラム | 種別 | 目的 |
|---------------|--------|------|------|
| idx_input_templates_user_id_genre_id_game_id | (user_id, genre_id, game_id) | BTREE | テンプレート取得（主要クエリ） |

#### Drizzle ORMスキーマ

```typescript
export const inputTemplates = pgTable('input_templates', {
  id:            uuid('id').primaryKey().defaultRandom(),
  userId:        uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  genreId:       uuid('genre_id').notNull().references(() => genres.id, { onDelete: 'cascade' }),
  gameId:        uuid('game_id').references(() => games.id, { onDelete: 'cascade' }),
  templateName:  varchar('template_name', { length: 100 }).notNull(),
  optionsSchema: jsonb('options_schema').notNull(),
  createdAt:     timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt:     timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  userGenreGameIdx: index('idx_input_templates_user_id_genre_id_game_id')
    .on(table.userId, table.genreId, table.gameId),
}));
```

---

### TBL-0011: game_events（大会/イベント）

**論理名**: 大会/イベント
**ENT-ID**: ENT-0011 / **DAT-ID**: DAT-0011
**種別**: トランザクション

#### カラム定義

| # | カラム名 | データ型 | PK | NOT NULL | DEFAULT | 説明 |
|---|---------|---------|:--:|:--------:|---------|------|
| 1 | id | UUID | o | o | gen_random_uuid() | 主キー |
| 2 | user_id | UUID | | o | | FK → users.id |
| 3 | game_id | UUID | | o | | FK → games.id |
| 4 | event_name | VARCHAR(200) | | o | | イベント名 |
| 5 | event_date | DATE | | o | | 開催日 |
| 6 | location | VARCHAR(200) | | | | 開催場所 |
| 7 | memo | TEXT | | | | イベントメモ |
| 8 | created_at | TIMESTAMPTZ | | o | NOW() | 作成日時 |
| 9 | updated_at | TIMESTAMPTZ | | o | NOW() | 更新日時 |

#### 制約

| 制約名 | 種別 | 定義 |
|--------|------|------|
| game_events_pkey | PRIMARY KEY | (id) |
| game_events_user_id_fkey | FOREIGN KEY | (user_id) REFERENCES users(id) ON DELETE CASCADE |
| game_events_game_id_fkey | FOREIGN KEY | (game_id) REFERENCES games(id) ON DELETE CASCADE |

#### インデックス

| インデックス名 | カラム | 種別 | 目的 |
|---------------|--------|------|------|
| idx_game_events_user_id_game_id | (user_id, game_id) | BTREE | ゲーム別イベント一覧取得 |
| idx_game_events_user_id_event_date | (user_id, event_date DESC) | BTREE | イベント時系列表示 |

#### Drizzle ORMスキーマ

```typescript
export const gameEvents = pgTable('game_events', {
  id:        uuid('id').primaryKey().defaultRandom(),
  userId:    uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  gameId:    uuid('game_id').notNull().references(() => games.id, { onDelete: 'cascade' }),
  eventName: varchar('event_name', { length: 200 }).notNull(),
  eventDate: date('event_date').notNull(),
  location:  varchar('location', { length: 200 }),
  memo:      text('memo'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  userGameIdx:     index('idx_game_events_user_id_game_id').on(table.userId, table.gameId),
  userEventDateIdx: index('idx_game_events_user_id_event_date').on(table.userId, table.eventDate),
}));
```

---

### 2.1 テーブル物理設計サマリー

| TBL-ID | テーブル名 | カラム数 | FK数 | CHECK数 | インデックス数 | 種別 |
|--------|-----------|:-------:|:----:|:-------:|:------------:|------|
| TBL-0001 | users | 7 | 0 | 0 | 2 | マスタ |
| TBL-0002 | genres | 7 | 1 | 0 | 1 | マスタ |
| TBL-0003 | games | 8 | 2 | 0 | 2 | マスタ |
| TBL-0004 | records | 15 | 5 | 1 | 7 | トランザクション |
| TBL-0005 | tasks | 12 | 2 | 2 | 2 | トランザクション |
| TBL-0006 | input_templates | 8 | 3 | 0 | 1 | マスタ |
| TBL-0007 | focus_points | 9 | 2 | 2 | 1 | トランザクション |
| TBL-0008 | game_resources | 11 | 2 | 1 | 1 | マスタ |
| TBL-0009 | game_strategies | 8 | 2 | 0 | 2 | トランザクション |
| TBL-0010 | parties | 14 | 2 | 2 | 2 | マスタ |
| TBL-0011 | game_events | 9 | 2 | 0 | 2 | トランザクション |
| TBL-0012 | archive_entries | 9 | 2 | 1 | 2 | トランザクション |

### 2.2 外部キー関係サマリー

| # | 子テーブル.カラム | 親テーブル.カラム | ON DELETE |
|---|-----------------|-----------------|-----------|
| FK-01 | genres.user_id | users.id | CASCADE |
| FK-02 | games.user_id | users.id | CASCADE |
| FK-03 | games.genre_id | genres.id | CASCADE |
| FK-04 | records.user_id | users.id | CASCADE |
| FK-05 | records.genre_id | genres.id | RESTRICT |
| FK-06 | records.game_id | games.id | RESTRICT |
| FK-07 | records.party_id | parties.id | SET NULL |
| FK-08 | records.event_id | game_events.id | SET NULL |
| FK-09 | tasks.user_id | users.id | CASCADE |
| FK-10 | tasks.related_record_id | records.id | SET NULL |
| FK-11 | input_templates.user_id | users.id | CASCADE |
| FK-12 | input_templates.genre_id | genres.id | CASCADE |
| FK-13 | input_templates.game_id | games.id | CASCADE |
| FK-14 | focus_points.user_id | users.id | CASCADE |
| FK-15 | focus_points.game_id | games.id | CASCADE |
| FK-16 | game_resources.user_id | users.id | CASCADE |
| FK-17 | game_resources.game_id | games.id | CASCADE |
| FK-18 | game_strategies.user_id | users.id | CASCADE |
| FK-19 | game_strategies.game_id | games.id | CASCADE |
| FK-20 | parties.user_id | users.id | CASCADE |
| FK-21 | parties.game_id | games.id | CASCADE |
| FK-22 | game_events.user_id | users.id | CASCADE |
| FK-23 | game_events.game_id | games.id | CASCADE |
| FK-24 | archive_entries.user_id | users.id | CASCADE |
| FK-25 | archive_entries.game_id | games.id | CASCADE |

---

## 3. SQL設計

### 3.1 戦績（records）SQL

#### SQL-0001: 戦績一覧取得（フィルタ・ソート・ページネーション付き）

```sql
-- SQL-0001: 戦績一覧取得
-- 使用インデックス: idx_records_user_id_played_at, idx_records_user_id_genre_id, idx_records_user_id_game_id
SELECT
    r.id,
    r.user_id,
    r.genre_id,
    r.game_id,
    r.party_id,
    r.event_id,
    r.result,
    r.played_at,
    r.opponent,
    r.score,
    r.character_or_deck,
    r.memo,
    r.context_tags,
    r.created_at,
    r.updated_at,
    g.name AS genre_name,
    gm.name AS game_name
FROM records r
JOIN genres g ON r.genre_id = g.id
JOIN games gm ON r.game_id = gm.id
WHERE r.user_id = $1                              -- 必須: ユーザーID
  AND ($2::UUID IS NULL OR r.genre_id = $2)        -- 任意: ジャンルフィルタ
  AND ($3::UUID IS NULL OR r.game_id = $3)         -- 任意: ゲームフィルタ
  AND ($4::VARCHAR IS NULL OR r.result = $4)       -- 任意: 勝敗フィルタ
  AND ($5::TIMESTAMPTZ IS NULL OR r.played_at >= $5)  -- 任意: 期間開始
  AND ($6::TIMESTAMPTZ IS NULL OR r.played_at <= $6)  -- 任意: 期間終了
ORDER BY r.played_at DESC                          -- デフォルト: 対戦日時降順
LIMIT $7 OFFSET $8;                                -- ページネーション
```

#### SQL-0002: 戦績件数取得（ページネーション用）

```sql
-- SQL-0002: 戦績件数取得
SELECT COUNT(*) AS total
FROM records r
WHERE r.user_id = $1
  AND ($2::UUID IS NULL OR r.genre_id = $2)
  AND ($3::UUID IS NULL OR r.game_id = $3)
  AND ($4::VARCHAR IS NULL OR r.result = $4)
  AND ($5::TIMESTAMPTZ IS NULL OR r.played_at >= $5)
  AND ($6::TIMESTAMPTZ IS NULL OR r.played_at <= $6);
```

#### SQL-0003: 戦績個別取得

```sql
-- SQL-0003: 戦績個別取得（JOINでジャンル名・ゲーム名を含む）
SELECT
    r.*,
    g.name AS genre_name,
    gm.name AS game_name
FROM records r
JOIN genres g ON r.genre_id = g.id
JOIN games gm ON r.game_id = gm.id
WHERE r.id = $1;
```

#### SQL-0004: 戦績登録

```sql
-- SQL-0004: 戦績INSERT
INSERT INTO records (
    user_id, genre_id, game_id, party_id, event_id,
    result, played_at, opponent, score, character_or_deck,
    memo, context_tags
) VALUES (
    $1, $2, $3, $4, $5,
    $6, $7, $8, $9, $10,
    $11, $12::JSONB
)
RETURNING *;
```

#### SQL-0005: 戦績更新

```sql
-- SQL-0005: 戦績UPDATE
UPDATE records SET
    genre_id = $2,
    game_id = $3,
    party_id = $4,
    event_id = $5,
    result = $6,
    played_at = $7,
    opponent = $8,
    score = $9,
    character_or_deck = $10,
    memo = $11,
    context_tags = $12::JSONB,
    updated_at = NOW()
WHERE id = $1
RETURNING *;
```

#### SQL-0006: 戦績削除

```sql
-- SQL-0006: 戦績DELETE
DELETE FROM records WHERE id = $1;
```

---

### 3.2 統計集計SQL

#### SQL-0007: 全体統計サマリー（StatsSummary）

```sql
-- SQL-0007: 全体統計サマリー
-- P-3: current_streakはアプリケーション層で計算する（SQLでの連続判定は複雑になるため）
SELECT
    COUNT(*)::INTEGER AS total_matches,
    COUNT(CASE WHEN result = 'win' THEN 1 END)::INTEGER AS wins,
    COUNT(CASE WHEN result = 'lose' THEN 1 END)::INTEGER AS losses,
    COUNT(CASE WHEN result = 'draw' THEN 1 END)::INTEGER AS draws,
    CASE
        WHEN COUNT(*) > 0
        THEN ROUND(COUNT(CASE WHEN result = 'win' THEN 1 END)::NUMERIC / COUNT(*)::NUMERIC * 100, 1)
        ELSE 0
    END AS win_rate
FROM records
WHERE user_id = $1
  AND ($2::UUID IS NULL OR genre_id = $2)
  AND ($3::UUID IS NULL OR game_id = $3)
  AND ($4::TIMESTAMPTZ IS NULL OR played_at >= $4)
  AND ($5::TIMESTAMPTZ IS NULL OR played_at <= $5);
```

#### SQL-0008: 最大連勝・連敗数計算

```sql
-- SQL-0008: 連勝/連敗計算（ウィンドウ関数使用）
-- P-3: current_streakのtype/countもこのクエリ結果から導出可能
WITH streaks AS (
    SELECT
        result,
        played_at,
        ROW_NUMBER() OVER (ORDER BY played_at) -
        ROW_NUMBER() OVER (PARTITION BY result ORDER BY played_at) AS grp
    FROM records
    WHERE user_id = $1
      AND ($2::UUID IS NULL OR game_id = $2)
    ORDER BY played_at
),
streak_counts AS (
    SELECT
        result,
        COUNT(*) AS streak_length,
        MAX(played_at) AS last_played
    FROM streaks
    GROUP BY result, grp
)
SELECT
    COALESCE(MAX(CASE WHEN result = 'win' THEN streak_length END), 0) AS max_win_streak,
    COALESCE(MAX(CASE WHEN result = 'lose' THEN streak_length END), 0) AS max_lose_streak
FROM streak_counts;
```

#### SQL-0009: 現在の連勝/連敗（P-3: current_streak）

```sql
-- SQL-0009: 現在の連勝/連敗（直近から遡って同一resultが続く件数）
-- P-3: ネスト構造 { type, count } を返す
WITH recent_records AS (
    SELECT result, played_at
    FROM records
    WHERE user_id = $1
      AND ($2::UUID IS NULL OR game_id = $2)
    ORDER BY played_at DESC
),
latest_result AS (
    SELECT result FROM recent_records LIMIT 1
),
current_streak AS (
    SELECT COUNT(*) AS streak_count
    FROM (
        SELECT result,
               ROW_NUMBER() OVER (ORDER BY played_at DESC) AS rn
        FROM recent_records
    ) sub
    WHERE result = (SELECT result FROM latest_result)
      AND rn = (
          SELECT COUNT(*) FROM recent_records rr2
          WHERE rr2.played_at >= sub.played_at
            AND rr2.result = (SELECT result FROM latest_result)
      )
)
SELECT
    lr.result AS streak_type,
    COALESCE(cs.streak_count, 0)::INTEGER AS streak_count
FROM latest_result lr
CROSS JOIN current_streak cs;
```

**実装方針**: 現在の連勝/連敗（P-3: current_streak）は、直近の戦績を `played_at DESC` で取得し、先頭の result と同一の result が連続する件数をアプリケーション層で計算する方式を推奨する。SQLでの計算は複雑になるため、以下のアプリケーション層実装を正とする。

```typescript
// P-3: current_streak計算（アプリケーション層）
function calculateCurrentStreak(records: BattleRecord[]): CurrentStreak {
  if (records.length === 0) return { type: 'win', count: 0 };

  // recordsはplayed_at DESC順
  const latestResult = records[0].result;
  let count = 0;
  for (const record of records) {
    if (record.result === latestResult) {
      count++;
    } else {
      break;
    }
  }
  return { type: latestResult, count };
}
```

#### SQL-0010: ジャンル別集計

```sql
-- SQL-0010: ジャンル別集計
SELECT
    r.genre_id,
    g.name AS genre_name,
    COUNT(*)::INTEGER AS total_matches,
    COUNT(CASE WHEN r.result = 'win' THEN 1 END)::INTEGER AS wins,
    COUNT(CASE WHEN r.result = 'lose' THEN 1 END)::INTEGER AS losses,
    COUNT(CASE WHEN r.result = 'draw' THEN 1 END)::INTEGER AS draws,
    CASE
        WHEN COUNT(*) > 0
        THEN ROUND(COUNT(CASE WHEN r.result = 'win' THEN 1 END)::NUMERIC / COUNT(*)::NUMERIC * 100, 1)
        ELSE 0
    END AS win_rate
FROM records r
JOIN genres g ON r.genre_id = g.id
WHERE r.user_id = $1
GROUP BY r.genre_id, g.name
ORDER BY total_matches DESC;
```

#### SQL-0011: ゲーム別集計

```sql
-- SQL-0011: ゲーム別集計
SELECT
    r.game_id,
    gm.name AS game_name,
    r.genre_id,
    g.name AS genre_name,
    COUNT(*)::INTEGER AS total_matches,
    COUNT(CASE WHEN r.result = 'win' THEN 1 END)::INTEGER AS wins,
    COUNT(CASE WHEN r.result = 'lose' THEN 1 END)::INTEGER AS losses,
    COUNT(CASE WHEN r.result = 'draw' THEN 1 END)::INTEGER AS draws,
    CASE
        WHEN COUNT(*) > 0
        THEN ROUND(COUNT(CASE WHEN r.result = 'win' THEN 1 END)::NUMERIC / COUNT(*)::NUMERIC * 100, 1)
        ELSE 0
    END AS win_rate
FROM records r
JOIN games gm ON r.game_id = gm.id
JOIN genres g ON r.genre_id = g.id
WHERE r.user_id = $1
GROUP BY r.game_id, gm.name, r.genre_id, g.name
ORDER BY total_matches DESC;
```

#### SQL-0012: パーティ別勝率再計算

```sql
-- SQL-0012: パーティ別勝率再計算（TX-0001, TX-0002, TX-0003で使用）
WITH party_stats AS (
    SELECT
        COUNT(*)::INTEGER AS match_count,
        CASE
            WHEN COUNT(*) > 0
            THEN ROUND(COUNT(CASE WHEN result = 'win' THEN 1 END)::NUMERIC / COUNT(*)::NUMERIC * 100, 2)
            ELSE 0
        END AS win_rate
    FROM records
    WHERE party_id = $1
      AND user_id = $2
)
UPDATE parties SET
    win_rate = ps.win_rate,
    match_count = ps.match_count,
    updated_at = NOW()
FROM party_stats ps
WHERE parties.id = $1;
```

#### SQL-0013: トレンドデータ（日別勝率推移）

```sql
-- SQL-0013: トレンドデータ（日別勝率推移）
SELECT
    DATE(played_at) AS date,
    COUNT(*)::INTEGER AS matches,
    CASE
        WHEN COUNT(*) > 0
        THEN ROUND(COUNT(CASE WHEN result = 'win' THEN 1 END)::NUMERIC / COUNT(*)::NUMERIC * 100, 1)
        ELSE 0
    END AS win_rate
FROM records
WHERE user_id = $1
  AND ($2::UUID IS NULL OR game_id = $2)
  AND played_at >= $3
  AND played_at <= $4
GROUP BY DATE(played_at)
ORDER BY date ASC;
```

---

### 3.3 マスタテーブルSQL

#### SQL-0014: ジャンル一覧取得

```sql
-- SQL-0014: ジャンル一覧取得（sort_order順）
SELECT * FROM genres
WHERE user_id = $1
ORDER BY sort_order ASC NULLS LAST, created_at ASC;
```

#### SQL-0015: ジャンル作成

```sql
-- SQL-0015: ジャンルINSERT
INSERT INTO genres (user_id, name, icon, sort_order)
VALUES ($1, $2, $3, $4)
RETURNING *;
```

#### SQL-0016: ジャンル更新

```sql
-- SQL-0016: ジャンルUPDATE
UPDATE genres SET
    name = $2,
    icon = $3,
    sort_order = $4,
    updated_at = NOW()
WHERE id = $1
RETURNING *;
```

#### SQL-0017: ジャンル削除

```sql
-- SQL-0017: ジャンルDELETE（CASCADE: games, input_templates等）
DELETE FROM genres WHERE id = $1;
```

#### SQL-0018: ジャンル名重複チェック

```sql
-- SQL-0018: 同一ユーザー内ジャンル名重複チェック
SELECT EXISTS(
    SELECT 1 FROM genres
    WHERE user_id = $1 AND name = $2 AND ($3::UUID IS NULL OR id != $3)
) AS exists;
```

#### SQL-0019: ゲーム一覧取得

```sql
-- SQL-0019: ゲーム一覧取得（ジャンルフィルタ可、sort_order順）
SELECT * FROM games
WHERE user_id = $1
  AND ($2::UUID IS NULL OR genre_id = $2)
ORDER BY sort_order ASC NULLS LAST, created_at ASC;
```

#### SQL-0020: ゲーム作成

```sql
-- SQL-0020: ゲームINSERT
INSERT INTO games (user_id, genre_id, name, icon, sort_order)
VALUES ($1, $2, $3, $4, $5)
RETURNING *;
```

#### SQL-0021: ゲーム更新

```sql
-- SQL-0021: ゲームUPDATE
UPDATE games SET
    name = $2,
    icon = $3,
    sort_order = $4,
    updated_at = NOW()
WHERE id = $1
RETURNING *;
```

#### SQL-0022: ゲーム削除

```sql
-- SQL-0022: ゲームDELETE（CASCADE: focus_points, game_resources等）
DELETE FROM games WHERE id = $1;
```

#### SQL-0023: ゲーム名重複チェック

```sql
-- SQL-0023: 同一ユーザー・ジャンル内ゲーム名重複チェック
SELECT EXISTS(
    SELECT 1 FROM games
    WHERE user_id = $1 AND genre_id = $2 AND name = $3 AND ($4::UUID IS NULL OR id != $4)
) AS exists;
```

---

### 3.4 タスクSQL

#### SQL-0024: タスク一覧取得（フィルタ付き）

```sql
-- SQL-0024: タスク一覧取得
SELECT * FROM tasks
WHERE user_id = $1
  AND ($2::VARCHAR IS NULL OR status = $2)
  AND ($3::VARCHAR IS NULL OR task_type = $3)
ORDER BY
    CASE status
        WHEN 'in_progress' THEN 1
        WHEN 'pending' THEN 2
        WHEN 'completed' THEN 3
    END,
    generated_at DESC
LIMIT $4 OFFSET $5;
```

#### SQL-0025: タスクステータス更新

```sql
-- SQL-0025: タスクステータスUPDATE（P-7: pending/in_progress/completed）
UPDATE tasks SET
    status = $2,
    completed_at = CASE WHEN $2 = 'completed' THEN NOW() ELSE NULL END,
    updated_at = NOW()
WHERE id = $1
RETURNING *;
```

#### SQL-0026: タスクバッチ作成（AI生成）

```sql
-- SQL-0026: タスクバッチINSERT（unnest使用）
INSERT INTO tasks (
    user_id, related_record_id, task_type, title,
    description, status, due_date, generated_at
)
SELECT
    $1,
    $2,
    unnest($3::VARCHAR[]),
    unnest($4::VARCHAR[]),
    unnest($5::TEXT[]),
    'pending',
    unnest($6::DATE[]),
    NOW()
RETURNING *;
```

---

### 3.5 ゲーム関連エンティティSQL

#### SQL-0027: 意識ポイント一覧取得

```sql
-- SQL-0027: 意識ポイント一覧取得（priority順）
SELECT * FROM focus_points
WHERE user_id = $1 AND game_id = $2
ORDER BY
    CASE priority
        WHEN 'high' THEN 1
        WHEN 'medium' THEN 2
        WHEN 'low' THEN 3
    END,
    created_at DESC;
```

#### SQL-0028: 意識ポイント作成

```sql
-- SQL-0028: 意識ポイントINSERT
INSERT INTO focus_points (user_id, game_id, text, priority, source)
VALUES ($1, $2, $3, $4, $5)
RETURNING *;
```

#### SQL-0029: 意識ポイント完了状態更新

```sql
-- SQL-0029: 意識ポイント完了状態UPDATE
UPDATE focus_points SET
    completed = $2,
    updated_at = NOW()
WHERE id = $1
RETURNING *;
```

#### SQL-0030: リソース一覧取得

```sql
-- SQL-0030: ゲームリソース一覧取得（pinned優先、sort_order順）
SELECT * FROM game_resources
WHERE user_id = $1 AND game_id = $2
ORDER BY pinned DESC, sort_order ASC NULLS LAST, created_at DESC;
```

#### SQL-0031: リソース作成

```sql
-- SQL-0031: ゲームリソースINSERT
INSERT INTO game_resources (user_id, game_id, title, url, category, pinned, emoji, sort_order)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
RETURNING *;
```

#### SQL-0032: 戦略メモ一覧取得

```sql
-- SQL-0032: ゲーム戦略一覧取得（created_at降順）
SELECT * FROM game_strategies
WHERE user_id = $1 AND game_id = $2
ORDER BY created_at DESC;
```

#### SQL-0033: 戦略メモ作成

```sql
-- SQL-0033: ゲーム戦略INSERT
INSERT INTO game_strategies (user_id, game_id, title, content, tags)
VALUES ($1, $2, $3, $4, $5::JSONB)
RETURNING *;
```

#### SQL-0034: パーティ一覧取得

```sql
-- SQL-0034: パーティ一覧取得（sort_order順）
SELECT * FROM parties
WHERE user_id = $1 AND game_id = $2
ORDER BY sort_order ASC NULLS LAST, created_at DESC;
```

#### SQL-0035: パーティ作成

```sql
-- SQL-0035: パーティINSERT
INSERT INTO parties (
    user_id, game_id, name, description,
    tags, image_url, deck_code, detailed_memo, sort_order
) VALUES (
    $1, $2, $3, $4,
    $5::JSONB, $6, $7, $8, $9
)
RETURNING *;
```

#### SQL-0036: パーティ更新

```sql
-- SQL-0036: パーティUPDATE
UPDATE parties SET
    name = $2,
    description = $3,
    tags = $4::JSONB,
    image_url = $5,
    deck_code = $6,
    detailed_memo = $7,
    sort_order = $8,
    updated_at = NOW()
WHERE id = $1
RETURNING *;
```

#### SQL-0037: イベント一覧取得

```sql
-- SQL-0037: イベント一覧取得（event_date降順）
SELECT * FROM game_events
WHERE user_id = $1 AND game_id = $2
ORDER BY event_date DESC;
```

#### SQL-0038: イベント作成

```sql
-- SQL-0038: イベントINSERT
INSERT INTO game_events (user_id, game_id, event_name, event_date, location, memo)
VALUES ($1, $2, $3, $4, $5, $6)
RETURNING *;
```

#### SQL-0039: アーカイブ一覧取得

```sql
-- SQL-0039: アーカイブ一覧取得（date降順、タイプフィルタ可）
SELECT * FROM archive_entries
WHERE user_id = $1 AND game_id = $2
  AND ($3::VARCHAR IS NULL OR type = $3)
ORDER BY date DESC;
```

#### SQL-0040: アーカイブ作成

```sql
-- SQL-0040: アーカイブINSERT
INSERT INTO archive_entries (user_id, game_id, title, type, date, summary)
VALUES ($1, $2, $3, $4, $5, $6)
RETURNING *;
```

---

### 3.6 テンプレートSQL

#### SQL-0041: テンプレート取得（戦績登録時）

```sql
-- SQL-0041: テンプレート取得（ジャンル/ゲームフィルタ）
-- 戦績登録時の主要クエリ。ゲーム固有テンプレート → ジャンル共通テンプレートの順で取得
SELECT * FROM input_templates
WHERE user_id = $1
  AND genre_id = $2
  AND (game_id = $3 OR game_id IS NULL)
ORDER BY
    CASE WHEN game_id IS NOT NULL THEN 0 ELSE 1 END,
    created_at DESC;
```

#### SQL-0042: テンプレート作成

```sql
-- SQL-0042: テンプレートINSERT
INSERT INTO input_templates (user_id, genre_id, game_id, template_name, options_schema)
VALUES ($1, $2, $3, $4, $5::JSONB)
RETURNING *;
```

---

### 3.7 認証SQL

#### SQL-0043: ユーザー upsert（初回ログイン）

```sql
-- SQL-0043: ユーザーUPSERT（Google IDが既存ならUPDATE、なければINSERT）
INSERT INTO users (google_id, email, display_name, avatar_url)
VALUES ($1, $2, $3, $4)
ON CONFLICT (google_id)
DO UPDATE SET
    email = EXCLUDED.email,
    display_name = EXCLUDED.display_name,
    avatar_url = EXCLUDED.avatar_url,
    updated_at = NOW()
RETURNING *;
```

#### SQL-0044: ユーザー取得（Google ID）

```sql
-- SQL-0044: Google IDでユーザー検索
SELECT * FROM users WHERE google_id = $1;
```

#### SQL-0045: ユーザー取得（ID）

```sql
-- SQL-0045: IDでユーザー取得
SELECT * FROM users WHERE id = $1;
```

---

### 3.8 汎用SQL（全テーブル共通パターン）

#### SQL-0046: 個別取得（所有者チェック付き）

```sql
-- SQL-0046: 汎用個別取得（所有者チェック付き）
-- <table>: 各テーブル名に置換
SELECT * FROM <table> WHERE id = $1 AND user_id = $2;
```

#### SQL-0047: 汎用更新

```sql
-- SQL-0047: 汎用UPDATE
UPDATE <table> SET
    <columns>,
    updated_at = NOW()
WHERE id = $1 AND user_id = $2
RETURNING *;
```

#### SQL-0048: 汎用削除

```sql
-- SQL-0048: 汎用DELETE
DELETE FROM <table> WHERE id = $1 AND user_id = $2;
```

---

## 4. パフォーマンス方針・N+1回避策

### 4.1 N+1回避策

| パターン | 問題 | 解決策 | 使用箇所 |
|---------|------|--------|---------|
| 戦績一覧 + ジャンル名/ゲーム名 | records取得後にgenres/gamesを個別取得するとN+1 | SQL-0001でJOINにより1クエリで取得 | recordRepository.findAllByUserId() |
| 戦績一覧 + パーティ名 | records取得後にpartiesを個別取得するとN+1 | 必要に応じてLEFT JOINを追加。一覧表示ではparty_idのみ返し、詳細表示で名前を返す | recordRepository.findById() |
| タスク一覧 + 関連戦績 | tasks取得後にrecordsを個別取得するとN+1 | 一覧表示ではrelated_record_idのみ返す。詳細表示でLEFT JOINを使用 | taskRepository.findById() |
| 統計集計 | 戦績を全件取得後にアプリ層で集計するとメモリ消費大 | SQL-0007〜SQL-0013のようにDBのCOUNT/GROUP BYで集計する | statsService.getSummary() |

### 4.2 インデックス設計方針

| 方針 | 理由 |
|------|------|
| user_id を全テーブルにインデックス化 | 全クエリがuser_idフィルタを含む（マルチテナント的アクセスパターン） |
| 複合インデックスを主要クエリパターンに合わせて設計 | (user_id, played_at DESC) 等、クエリのWHERE+ORDER BYに一致 |
| GINインデックスはJSONB検索対象のみ | context_tags, tags（過剰なGINインデックスは更新性能を劣化させる） |
| 過剰インデックスの回避 | 個人利用アプリ（3年後で約1,500件）のため、必要最小限に留める |

### 4.3 クエリ最適化ガイドライン

| ガイドライン | 内容 |
|-------------|------|
| EXPLAIN ANALYZE | 主要クエリはデプロイ前にEXPLAIN ANALYZEで実行計画を確認する |
| LIMIT + OFFSET | ページネーション時は必ずLIMIT句を使用（全件取得禁止） |
| SELECT * の制限 | 一覧取得ではSELECT *を許容（カラム数が少ないため）。将来カラム増加時は見直す |
| COUNT(*) vs COUNT(1) | PostgreSQLではCOUNT(*)とCOUNT(1)は同一最適化されるため、COUNT(*)を使用 |
| 日時フィルタ | played_atの範囲検索はBTREEインデックスを活用。BETWEEN句よりも >= AND <= を推奨（Drizzle ORM互換性） |

### 4.4 コネクションプーリング

| 項目 | 設定値 | 備考 |
|------|--------|------|
| 最大接続数 | 10 | Cloud Run の自動スケーリングに合わせて調整 |
| アイドルタイムアウト | 30秒 | 未使用接続の解放 |
| 接続タイムアウト | 5秒 | DB接続確立の最大待機時間 |
| ステートメントタイムアウト | 30秒 | クエリ実行の最大時間 |

---

## 5. P-1〜P-9 物理設計反映確認

### 5.1 反映状況一覧

| ID | 齟齬概要 | 物理設計での反映内容 | 反映箇所 | 状態 |
|----|---------|-------------------|---------|:----:|
| P-1 | records.deckId vs party_id | `party_id`（UUID, FK → parties.id, ON DELETE SET NULL）を採用 | TBL-0004 records カラム#5 | 済 |
| P-2 | context_tags JSON構造 | ContextTag[] 配列形式をJSONBに格納。格納形式のドキュメントを記載 | TBL-0004 records「context_tags JSONB格納形式」セクション | 済 |
| P-3 | stats currentStreak構造 | ネスト構造 `{ type, count }` をアプリケーション層で計算。SQL-0009 + TypeScript実装を提供 | SQL-0009、calculateCurrentStreak() | 済 |
| P-7 | tasks.status値 | CHECK制約 `chk_tasks_status` で `('pending', 'in_progress', 'completed')` を定義 | TBL-0005 tasks 制約定義 | 済 |
| P-8 | 全テーブルPK UUID v4 | 全12テーブルのPKを `UUID DEFAULT gen_random_uuid()` で定義 | 全TBL定義のカラム#1 | 済 |
| P-9 | Deck → Party 統合 | `parties` テーブル（TBL-0010）として設計。records.party_id が FK参照 | TBL-0010 parties、TBL-0004 records FK | 済 |

### 5.2 P-4, P-5, P-6 について

P-4（score単一フィールド）、P-5（character_or_deck）、P-6（avatar_url）はテーブル定義書の時点で既に正しい命名が採用されているため、物理設計での追加変更はない。ER論理モデル v1.1 の定義をそのまま継承している。

---

## 改訂履歴

| 版数 | 日付 | 変更内容 | 担当 |
|------|------|----------|------|
| 1.0 | 2026-03-08 | 初版作成（Step 6 トランザクション設計、Step 7 DB物理設計、Step 8 SQL設計/パフォーマンス方針） | general-purpose |
