# タスク指示書（SalesQuest システム開発）

## メタデータ
- タスクID: Task-DEV-001
- プロジェクト名: SalesQuest（SFA営業支援システム）
- 発行元: NickQ-system
- タスク種別: development
- タイムアウト: 1800000
- 発行日時: 2026-02-03 19:19:00

---

## タスク内容

Phase 3/4（基本設計・詳細設計）の成果物に基づき、SalesQuest（SFA営業支援システム）を開発してください。

### プロジェクト概要

| 項目 | 内容 |
|------|------|
| 顧客 | 株式会社クオンティア |
| 業種 | コンサルティング事業 |
| システム利用者数 | 100名程度 |
| システム種別 | internal（社内向けシステム） |
| 認証方式 | ローカル認証（ID/パスワード） |

### 開発目的

- 営業担当者の案件管理・商談管理の効率化
- 月次売上実績の可視化
- プロジェクトアサイン管理の最適化

### 開発範囲（10サブシステム）

| サブシステムID | 名称 | 概要 |
|---------------|------|------|
| AUTH | 認証 | ログイン/ログアウト、パスワード変更 |
| DASH | ダッシュボード | KPIサマリー、グラフ表示 |
| ACC | 取引先管理 | 取引先・組織CRUD |
| LEAD | リード管理 | リードCRUD、商談化 |
| OPP | 商談管理 | 商談CRUD、明細・月次稼働管理 |
| PRJ | プロジェクト管理 | プロジェクトCRUD、明細・月次稼働管理 |
| ASN | アサイン管理 | 担当者アサイン |
| MST | マスタ管理 | 部署・役職・商談フェーズ等 |
| PERM | 権限管理 | ユーザー・ロール管理 |
| TGT | 売上目標 | 部署・月次売上目標 |

---

## コンテキストファイル

### Phase 3（基本設計）

| ファイル | 説明 |
|---------|------|
| `プロジェクト/phase3-基本設計/3_承認済み成果物/architecture-design.md` | 方式設計（技術スタック、アーキテクチャ） |
| `プロジェクト/phase3-基本設計/3_承認済み成果物/api-design.md` | API基本仕様書 |
| `プロジェクト/phase3-基本設計/3_承認済み成果物/table-definition.md` | テーブル定義書 |
| `プロジェクト/phase3-基本設計/3_承認済み成果物/er-model.md` | ER図・論理モデル |
| `プロジェクト/phase3-基本設計/3_承認済み成果物/screen-transition.md` | 画面遷移図 |
| `プロジェクト/phase3-基本設計/3_承認済み成果物/security-design.md` | セキュリティ設計 |
| `プロジェクト/phase3-基本設計/3_承認済み成果物/subsystem-list.md` | サブシステム一覧 |
| `プロジェクト/phase3-基本設計/3_承認済み成果物/operation-design.md` | 運用設計 |
| `プロジェクト/phase3-基本設計/3_承認済み成果物/data-migration-prep.md` | データ移行準備 |

### Phase 4（詳細設計）

| ファイル | 説明 |
|---------|------|
| `プロジェクト/phase4-詳細設計/3_承認済み成果物/design-policy.md` | 設計方針（命名規則等） |
| `プロジェクト/phase4-詳細設計/3_承認済み成果物/package-structure.md` | パッケージ構成 |
| `プロジェクト/phase4-詳細設計/3_承認済み成果物/class-specification.md` | クラス仕様書 |
| `プロジェクト/phase4-詳細設計/3_承認済み成果物/physical-db-design.md` | 物理DB設計（CREATE TABLE文） |
| `プロジェクト/phase4-詳細設計/3_承認済み成果物/data-migration-design.md` | データ移行設計 |
| `プロジェクト/phase4-詳細設計/3_承認済み成果物/security-detailed-design.md` | セキュリティ詳細設計 |
| `プロジェクト/phase4-詳細設計/3_承認済み成果物/ut-specification.md` | UT仕様書 |

---

## 技術スタック（Phase 3 方式設計書より）

### フロントエンド
- React 18.x + TypeScript
- Material-UI (MUI) 5
- React Router DOM 6.x
- React Query（データフェッチング）
- React Hook Form + Zod（フォーム・バリデーション）

### バックエンド
- Node.js 20 LTS
- Express 4.x
- TypeScript 5.x

### データベース
- PostgreSQL 16.x
- Prisma 5 ORM

### 認証・セキュリティ
- JWT (jsonwebtoken)
- bcrypt（パスワードハッシュ）
- RBAC（4ロール: Admin, Manager, User, Viewer）

### テスト
- Vitest（ユニットテスト）
- Testing Library（コンポーネントテスト）
- Playwright（E2Eテスト）

---

## 成果物

| パス | 説明 |
|------|------|
| `src/backend/` | バックエンドソースコード |
| `src/backend/controllers/` | APIコントローラー |
| `src/backend/services/` | ビジネスロジック |
| `src/backend/repositories/` | データアクセス層 |
| `src/backend/middleware/` | 認証・エラーハンドリング |
| `src/frontend/` | フロントエンドソースコード |
| `src/frontend/components/` | 共通コンポーネント |
| `src/frontend/pages/` | 画面コンポーネント |
| `src/frontend/hooks/` | カスタムフック |
| `src/frontend/services/` | API呼び出し |
| `prisma/schema.prisma` | Prismaスキーマ |
| `prisma/migrations/` | マイグレーションファイル |
| `tests/unit/` | ユニットテスト |
| `tests/e2e/` | E2Eテスト |

---

## DB設計ポイント

### 主キー設計（ビジネスキー採用）

| テーブル | 主キー | 型 |
|---------|-------|-----|
| Account | accountCode | VARCHAR(20) |
| Organization | (accountCode, hierarchyCode) | 複合キー |
| Opportunity | opportunityNo | VARCHAR(20) |
| OpportunityLineItem | (opportunityNo, lineItemNo) | 複合キー |
| OpportunityLineItemMonthly | (opportunityNo, lineItemNo, targetMonth) | 複合キー |
| Project | projectNo | VARCHAR(20) |
| ProjectLineItem | (projectNo, lineItemNo) | 複合キー |
| ProjectLineItemMonthly | (projectNo, lineItemNo, targetMonth) | 複合キー |

### 商談フェーズ（OpportunityPhase）

| code | phaseName |
|------|-----------|
| 10 | リード獲得 |
| 20 | 提案準備 |
| 30 | 提案済み |
| 40 | 見積提出 |
| 50 | 最終交渉 |
| 60 | 内示 |
| 70 | 受注確定 |
| 80 | 受注済み |
| 98 | 失注 |
| 99 | キャンセル |

---

## RBAC権限マトリクス

| 機能 | Admin | Manager | User | Viewer |
|------|:-----:|:-------:|:----:|:------:|
| ユーザー管理 | CRUD | R | - | - |
| マスタ管理 | CRUD | R | R | R |
| 取引先管理 | CRUD | CRUD | CRU（自部署） | R |
| 商談管理 | CRUD | CRUD | CRU（自担当） | R |
| プロジェクト管理 | CRUD | CRUD | CRU（自担当） | R |
| ダッシュボード | Full | Full | Limited | Limited |

---

## 完了条件

- [ ] 全10サブシステムが実装されている
- [ ] 全APIエンドポイントが実装されている
- [ ] 全画面が実装されている
- [ ] `npm install` が成功する
- [ ] `npm run build` が成功する
- [ ] `npm run test` が成功する（カバレッジ75%以上）
- [ ] `npm run test:e2e` が成功する
- [ ] 認証・認可が正しく動作する
- [ ] API仕様書とエンドポイントが一致する
- [ ] セキュリティルール（OWASP Top 10対策）が遵守されている

---

## TDD ワークフロー

開発は以下のワークフローで進めること：

```
1. Design: 仕様書を読み込み、型定義・インターフェースを作成
2. Test (RED): テストコードを先に作成（失敗状態）
3. Implement (GREEN): テストを通す最小実装
4. Refactor: コード品質を向上（GREENを維持）
```

---

## 注意事項

1. 設計書に忠実に従うこと
2. TDDワークフローを遵守すること
3. ハードコードされたシークレット禁止（環境変数使用）
4. SQLインジェクション・XSS・CSRF対策を実装すること
5. 完了後は必ず `node .claude/scripts/output-result.js` を実行すること
