# SQL設計メモ

| 項目 | 内容 |
|------|------|
| プロジェクト名 | SalesQuest（SFA営業支援システム） |
| 文書番号 | SQ-P4-SQL-001 |
| 版数 | 1.0 |
| 作成日 | 2026-02-03 |

---

## 1. 概要

### 1.1 目的

本ドキュメントは、SalesQuestのSQL設計方針とパフォーマンス対策を定義する。

### 1.2 ORM選定

| 項目 | 選定 |
|------|------|
| ORM | Prisma 5.x |
| 理由 | 型安全、マイグレーション機能、N+1対策 |

---

## 2. CRUD分解

### 2.1 商談（opportunities）

**CREATE**:
```sql
INSERT INTO opportunities (
  id, opportunity_no, name, account_id, sector_id,
  phase_id, amount, close_date, created_at, updated_at, version
) VALUES (
  :id, :opportunityNo, :name, :accountId, :sectorId,
  :phaseId, :amount, :closeDate, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 1
);
```

**READ（単一取得）**:
```sql
SELECT
  o.*,
  a.name as account_name,
  s.name as sector_name,
  p.name as phase_name
FROM opportunities o
LEFT JOIN accounts a ON o.account_id = a.id
LEFT JOIN sectors s ON o.sector_id = s.id
LEFT JOIN phases p ON o.phase_id = p.id
WHERE o.id = :id;
```

**UPDATE**:
```sql
UPDATE opportunities
SET
  name = :name,
  amount = :amount,
  close_date = :closeDate,
  updated_at = CURRENT_TIMESTAMP,
  version = version + 1
WHERE id = :id AND version = :currentVersion;
```

**DELETE**:
```sql
-- 関連明細は CASCADE で自動削除
DELETE FROM opportunities WHERE id = :id;
```

### 2.2 商談検索（複合条件）

```sql
SELECT
  o.id,
  o.opportunity_no,
  o.name,
  o.amount,
  o.close_date,
  a.name as account_name,
  s.name as sector_name,
  p.name as phase_name,
  m.name as account_manager_name
FROM opportunities o
LEFT JOIN accounts a ON o.account_id = a.id
LEFT JOIN sectors s ON o.sector_id = s.id
LEFT JOIN phases p ON o.phase_id = p.id
LEFT JOIN members m ON o.account_manager_id = m.id
WHERE 1=1
  AND (:keyword IS NULL OR o.name ILIKE '%' || :keyword || '%'
       OR a.name ILIKE '%' || :keyword || '%')
  AND (:accountId IS NULL OR o.account_id = :accountId)
  AND (:sectorId IS NULL OR o.sector_id = :sectorId)
  AND (:phaseIds IS NULL OR o.phase_id = ANY(:phaseIds))
  AND (:closeDateFrom IS NULL OR o.close_date >= :closeDateFrom)
  AND (:closeDateTo IS NULL OR o.close_date <= :closeDateTo)
ORDER BY
  CASE WHEN :sortField = 'name' AND :sortOrder = 'ASC' THEN o.name END ASC,
  CASE WHEN :sortField = 'name' AND :sortOrder = 'DESC' THEN o.name END DESC,
  CASE WHEN :sortField = 'amount' AND :sortOrder = 'ASC' THEN o.amount END ASC,
  CASE WHEN :sortField = 'amount' AND :sortOrder = 'DESC' THEN o.amount END DESC,
  o.created_at DESC
LIMIT :limit OFFSET :offset;
```

---

## 3. JOIN/サブクエリ設計

### 3.1 JOIN方針

| パターン | 使用場面 | 例 |
|---------|---------|-----|
| LEFT JOIN | 関連データが任意 | 商談→セクター |
| INNER JOIN | 関連データが必須 | 商談明細→商談 |
| サブクエリ | 集計結果を参照 | 商談金額合計 |

### 3.2 ダッシュボード集計

```sql
-- パイプライン集計（月別・フェーズ別）
SELECT
  DATE_TRUNC('month', o.close_date) as month,
  p.name as phase_name,
  p.sort_order,
  SUM(o.amount) as total_amount,
  COUNT(*) as count
FROM opportunities o
JOIN phases p ON o.phase_id = p.id
WHERE o.close_date >= :startDate
  AND o.close_date <= :endDate
  AND (:sectorId IS NULL OR o.sector_id = :sectorId)
GROUP BY DATE_TRUNC('month', o.close_date), p.id, p.name, p.sort_order
ORDER BY month, p.sort_order;
```

### 3.3 アサイン状況マトリクス

```sql
SELECT
  m.id as member_id,
  m.name as member_name,
  m.class_id,
  c.name as class_name,
  s.name as sector_name,
  months.month,
  COALESCE(SUM(pm.work_rate), 0) as total_work_rate
FROM members m
JOIN classes c ON m.class_id = c.id
JOIN sectors s ON m.sector_id = s.id
CROSS JOIN (
  SELECT generate_series(
    :startMonth::date,
    :endMonth::date,
    '1 month'::interval
  )::date as month
) months
LEFT JOIN project_members pm ON pm.member_id = m.id
  AND pm.project_id IN (
    SELECT id FROM projects
    WHERE status IN ('PLANNING', 'IN_PROGRESS')
  )
LEFT JOIN project_member_work_rates pmwr ON pmwr.project_member_id = pm.id
  AND DATE_TRUNC('month', pmwr.month) = months.month
WHERE (:sectorId IS NULL OR m.sector_id = :sectorId)
  AND (:classId IS NULL OR m.class_id = :classId)
GROUP BY m.id, m.name, m.class_id, c.name, s.name, months.month
ORDER BY m.name, months.month;
```

---

## 4. N+1対策

### 4.1 問題パターン

```typescript
// NG: N+1問題
const opportunities = await prisma.opportunity.findMany();
for (const opp of opportunities) {
  const account = await prisma.account.findUnique({
    where: { id: opp.accountId }
  }); // N回のクエリ発行
}
```

### 4.2 解決策

**Prisma include（Eager Loading）**:
```typescript
const opportunities = await prisma.opportunity.findMany({
  include: {
    account: true,
    sector: true,
    phase: true,
    accountManager: true,
    lines: {
      include: {
        member: true,
        class: true,
      }
    }
  }
});
```

**DataLoader（バッチロード）**:
```typescript
const accountLoader = new DataLoader(async (accountIds: string[]) => {
  const accounts = await prisma.account.findMany({
    where: { id: { in: accountIds } }
  });
  return accountIds.map(id => accounts.find(a => a.id === id));
});

// 使用時
const account = await accountLoader.load(opportunity.accountId);
```

---

## 5. 大規模データ対応

### 5.1 ページネーション

**オフセット方式**:
```sql
SELECT * FROM opportunities
ORDER BY created_at DESC
LIMIT 20 OFFSET 40;  -- 3ページ目
```

**カーソル方式（大量データ時推奨）**:
```sql
SELECT * FROM opportunities
WHERE created_at < :cursor
ORDER BY created_at DESC
LIMIT 20;
```

### 5.2 バッチ処理

```typescript
// 大量データの一括処理
const BATCH_SIZE = 1000;
let offset = 0;

while (true) {
  const batch = await prisma.opportunity.findMany({
    skip: offset,
    take: BATCH_SIZE,
  });

  if (batch.length === 0) break;

  await processBatch(batch);
  offset += BATCH_SIZE;
}
```

### 5.3 パーティション（将来検討）

```sql
-- 年度ごとのパーティション（将来対応）
CREATE TABLE opportunities (
  ...
) PARTITION BY RANGE (fiscal_year);

CREATE TABLE opportunities_2025 PARTITION OF opportunities
  FOR VALUES FROM (2025) TO (2026);
CREATE TABLE opportunities_2026 PARTITION OF opportunities
  FOR VALUES FROM (2026) TO (2027);
```

---

## 6. インデックス設計

### 6.1 主要インデックス

| テーブル | インデックス | カラム | 理由 |
|---------|------------|--------|------|
| opportunities | idx_opp_account | account_id | 取引先検索 |
| opportunities | idx_opp_sector | sector_id | セクター検索 |
| opportunities | idx_opp_phase | phase_id | フェーズ検索 |
| opportunities | idx_opp_close_date | close_date | 期間検索 |
| opportunities | idx_opp_name | name | 名前検索（部分一致用） |
| opportunity_lines | idx_opp_line_opp | opportunity_id | 明細取得 |
| projects | idx_prj_account | account_id | 取引先検索 |
| action_logs | idx_action_entity | entity_type, entity_id | 関連ログ検索 |

### 6.2 複合インデックス

```sql
-- 商談検索用複合インデックス
CREATE INDEX idx_opp_search
ON opportunities (sector_id, phase_id, close_date);

-- 監査ログ検索用複合インデックス
CREATE INDEX idx_audit_entity_date
ON audit_logs (entity_type, entity_id, created_at DESC);
```

### 6.3 部分インデックス

```sql
-- アクティブな商談のみのインデックス
CREATE INDEX idx_opp_active
ON opportunities (close_date)
WHERE phase_id NOT IN (SELECT id FROM phases WHERE name IN ('受注', '失注'));
```

---

## 7. クエリ最適化

### 7.1 EXPLAIN ANALYZE

```sql
EXPLAIN ANALYZE
SELECT * FROM opportunities o
JOIN accounts a ON o.account_id = a.id
WHERE o.sector_id = :sectorId;
```

### 7.2 最適化チェックリスト

| チェック項目 | 確認内容 |
|-------------|---------|
| Seq Scan回避 | 大量データでSeq Scanしていないか |
| インデックス使用 | 想定インデックスが使われているか |
| JOIN順序 | 小テーブルから結合しているか |
| 不要カラム排除 | SELECT * を避けているか |

---

## 8. Prismaクエリ例

### 8.1 商談検索（動的条件）

```typescript
async searchOpportunities(params: SearchParams) {
  const where: Prisma.OpportunityWhereInput = {
    ...(params.keyword && {
      OR: [
        { name: { contains: params.keyword, mode: 'insensitive' } },
        { account: { name: { contains: params.keyword, mode: 'insensitive' } } },
      ],
    }),
    ...(params.accountId && { accountId: params.accountId }),
    ...(params.sectorId && { sectorId: params.sectorId }),
    ...(params.phaseIds?.length && { phaseId: { in: params.phaseIds } }),
    ...(params.closeDateFrom && { closeDate: { gte: params.closeDateFrom } }),
    ...(params.closeDateTo && { closeDate: { lte: params.closeDateTo } }),
  };

  const [data, total] = await Promise.all([
    prisma.opportunity.findMany({
      where,
      include: {
        account: true,
        sector: true,
        phase: true,
      },
      orderBy: { [params.sortField]: params.sortOrder },
      skip: (params.page - 1) * params.limit,
      take: params.limit,
    }),
    prisma.opportunity.count({ where }),
  ]);

  return { data, total };
}
```

---

## 改訂履歴

| 版数 | 日付 | 変更内容 | 担当 |
|------|------|----------|------|
| 1.0 | 2026-02-03 | 初版作成（遡及作成） | AI |
