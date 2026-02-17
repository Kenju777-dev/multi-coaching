# タスク指示書（システム開発）

## メタデータ
- タスクID: Task-DEV-XXX
- プロジェクトスラッグ: <kebab-case-slug>
- プロジェクト名: <プロジェクト名>
- 発行元: NickQ-system
- タスク種別: development
- タイムアウト: 900000
- 発行日時: YYYY-MM-DD HH:MM:SS

---

## 実行範囲

本タスクは NickQ-dev のフルパイプライン（Step 1〜7、Gate 5-1〜5-8）を全て実行してください。
途中のステップで停止せず、最終品質ゲート（Gate 5-8）まで完遂すること。

### IT/ST仕様書について（v17: P4SD教訓対応）

> **重要**: 結合テスト仕様書（IT）およびシステムテスト仕様書（ST）は、NickQ-systemが Phase 3/4 設計書に基づいて作成・レビュー済みのものを提供しています。
> NickQ-dev は提供された仕様書をそのまま使用し、**独自にIT/ST仕様書を作成することは禁止**です。
> test-writer は IT仕様書のテストケースをテストコードに変換する作業のみを行ってください。
> test-executor は ST仕様書に記載されたテストケースIDの手順に忠実に従い実行してください。

| 提供済み仕様書 | 配置先（NickQ-dev） | 注意 |
|--------------|---------------------|------|
| 結合テスト計画書.md | `integration-tests/` | **読み取り専用** |
| 結合テスト仕様書.md | `integration-tests/` | **読み取り専用** |
| システムテスト計画書.md | `system-tests/` | **読み取り専用** |
| システムテスト仕様書.md | `system-tests/` | **読み取り専用** |

---

## タスク内容

Phase 3/4（基本設計・詳細設計）の成果物に基づき、システムを開発してください。

### 開発目的

- 設計書に基づく実装
- TDD（テスト駆動開発）による品質確保
- 仕様の機械的検証

### 開発範囲

- バックエンドAPI
- フロントエンド画面
- データベーススキーマ
- ユニットテスト
- 結合テスト（ITa/ITb）
- システムテスト（Playwright MCP必須）
- データ移行（※移行対象がある場合）

---

## コンテキストファイル（NickQ-dev パス）

> NickQ-system の invoke-external-framework.js が Phase 3/4 成果物を以下のパスに自動コピー済み。
> 実ファイル名はプロジェクトごとに異なる。`.project-config.json` のパス変数で解決すること。

### Phase 3（基本設計）— `specs/phase3/` 配下
| パス変数 | デフォルトファイル名 | 説明 |
|---------|---------------------|------|
| `${SCREEN_DESIGN_SPEC}` | `specs/phase3/*画面仕様書*.md` | 画面設計（SCR-ID定義） |
| `${SCREEN_TRANSITION_SPEC}` | `specs/phase3/*画面遷移*.md` | 画面遷移・URL体系 |
| — | `specs/phase3/*方式設計書*.md` | 技術スタック定義 |
| — | `specs/phase3/*テスト基本設計*.md` | テスト方針・品質基準 |

### Phase 4（詳細設計）— `specs/phase4/` 配下
| パス変数 | デフォルトファイル名 | 説明 |
|---------|---------------------|------|
| `${API_SPEC}` | `specs/phase4/*API*仕様*.md` | API詳細仕様（エンドポイント定義） |
| `${DB_DESIGN_SPEC}` | `specs/phase4/*DB*設計*.md` | DB物理設計（テーブル・カラム・制約） |
| `${CLASS_DESIGN_SPEC}` | `specs/phase4/*クラス設計*.md` | クラス設計・モジュール構成 |
| `${UT_SPEC}` | `specs/phase4/*UT仕様*.md` | ユニットテスト観点 |

### マニフェスト・仕様サマリー
| ファイル | 説明 |
|---------|------|
| `specs/phase3/development-handoff.json` | Phase 3 マニフェスト（ファイル一覧 + specFiles マッピング） |
| `specs/phase4/development-handoff.json` | Phase 4 マニフェスト（ファイル一覧 + specFiles マッピング） |
| `specs/spec-summary.json` | 仕様ID集計（SCR-/API-/TBL- の全IDと件数） |
| `specs/endpoint-spec.json` | エンドポイント定義（CUDカバレッジ検証用） |

> spec-summary.json には画面ID(SCR-)、API ID(API-)、テーブルID(TBL-)の全IDと件数が含まれる。開発完了時に全IDがカバーされていること。

### プロトタイプ — `specs/phase3/prototype/` 配下
| ファイル | 説明 |
|---------|------|
| `specs/phase3/prototype/` | プロトタイプ一式（NickQ-systemが自動コピー） |
| `specs/phase3/prototype/package.json` | プロトタイプ依存関係（技術スタック検出用） |
| `specs/phase3/prototype/src/templates/` | 画面テンプレート（流用対象） |
| `specs/phase3/prototype/design/` | デザイントークン・画面マッピング |

> **プロトタイプ流用ルール**: プロトタイプが存在する場合、そのフロントエンド資産（テンプレート、CSS、デザイントークン）を必ず流用すること。プロトタイプの技術スタックと異なるフレームワークで作り直すことは**禁止**。

### テスト仕様書テンプレート（NickQ-system 参照）
| ファイル | 説明 |
|---------|------|
| `.claude/docs/成果物テンプレート/05_開発テスト/結合テスト仕様書.md` | 結合テスト仕様書テンプレート（ITa/ITb） |
| `.claude/docs/成果物テンプレート/05_開発テスト/システムテスト仕様書.md` | システムテスト仕様書テンプレート（Playwright MCP必須） |

### データ移行仕様 — `specs/phase4/` 配下（※移行対象がある場合）
| ファイル | 説明 |
|---------|------|
| `specs/phase4/*移行対象データ一覧*.md` | 移行対象定義 |
| `specs/phase4/*データマッピング表*.md` | データマッピング |
| `specs/phase4/*移行プログラム設計書*.md` | ETLパイプライン設計 |
| `specs/phase4/*データ移行手順書*.md` | 移行手順・検証SQL |

---

## 成果物（NickQ-dev 出力パス）

> パスは `.project-config.json` の変数で解決される。以下は一般的な構成。

### ソースコード
| パス | 説明 |
|------|------|
| `src/backend/src/routes/**/*.ts` | APIエンドポイント |
| `src/backend/src/services/**/*.ts` | ビジネスロジック |
| `src/backend/src/db/schema.ts` | DBスキーマ |
| `src/frontend/src/components/**/*.tsx` | UIコンポーネント |
| `src/frontend/src/app/**/*.tsx` | 画面（ページ） |
| `src/**/*.test.ts` | ユニットテスト（コロケーション） |

### テスト成果物
| パス | 説明 | 提供元 |
|------|------|:------:|
| `integration-tests/結合テスト計画書.md` | 結合テスト計画 | **NickQ-system提供** |
| `integration-tests/結合テスト仕様書.md` | 結合テストケース | **NickQ-system提供** |
| `integration-tests/結合テスト結果報告書.md` | 結合テスト結果 | NickQ-dev出力 |
| `integration-tests/evidence/` | 結合テストエビデンス | NickQ-dev出力 |
| `system-tests/システムテスト計画書.md` | システムテスト計画 | **NickQ-system提供** |
| `system-tests/システムテスト仕様書.md` | システムテストケース | **NickQ-system提供** |
| `system-tests/システムテスト結果報告書.md` | システムテスト結果 | NickQ-dev出力 |
| `system-tests/evidence/mandatory-screenshots/` | 必須スクリーンショット（3枚以上） | NickQ-dev出力 |
| `evidence/tool-usage-log.json` | Playwright MCP使用証跡 | NickQ-dev出力 |
| `evidence/spec-verification.json` | 仕様確認結果（全ID列挙） | NickQ-dev出力 |

### レビュー成果物
| パス | 説明 |
|------|------|
| `reviews/code-review-result.md` | コードレビュー結果 |
| `reviews/security-review-result.md` | セキュリティレビュー結果 |
| `reviews/test-review-result.md` | テストレビュー結果 |

### データ移行成果物（※移行対象がある場合）
| パス | 説明 |
|------|------|
| `migration/` | 移行プログラム一式 |
| `migration/output/` | 移行実行結果 |

---

## 完了条件

### 開発（Step 2）
- [ ] 全APIエンドポイントが実装されている
- [ ] 全画面が実装されている
- [ ] npm install / npm run build が成功する
- [ ] ユニットテスト全PASS（カバレッジ: 行80%以上、ブランチ70%以上）

### コードレビュー（Step 3）
- [ ] code-reviewer: Critical/Major指摘 = 0件
- [ ] security-reviewer: Critical/Major指摘 = 0件

### データ移行（Step 4）※移行対象がある場合
- [ ] 移行プログラム実装・実行成功
- [ ] 検証SQL: 件数一致、金額整合性、FK整合性エラー = 0件

### 結合テスト（Step 5）
- [ ] ITa（DB結合テスト）全PASS
- [ ] ITb（業務フロー結合テスト）全PASS
- [ ] Critical/Major不具合 = 0件

### システムテスト（Step 6）
- [ ] 機能テスト: Playwright MCPで全画面テスト実行
- [ ] mandatory-screenshots取得（root.png, login-page.png, after-login.png）
- [ ] 非機能テスト実行（パフォーマンス、セキュリティ）
- [ ] Critical/Major不具合 = 0件

### 最終品質（Step 7）
- [ ] NickQ-dev Gate 5-1〜5-8 全PASS

---

## 技術スタック

### 転記元
Phase 3「02_方式設計書.md」の「技術スタック」セクションから転記すること。
方式設計書が存在しない場合のみ、以下のデフォルトを適用する。

### デフォルト（方式設計書に記載がない場合）

| カテゴリ | 技術 | バージョン |
|---------|------|-----------|
| フレームワーク | Next.js (App Router) | 14.x |
| 言語 | TypeScript | 5.x |
| UIライブラリ | MUI | 5.x |
| API | Hono | 4.x |
| ORM | Drizzle ORM | 0.30.x |
| DB | PostgreSQL | 16.x |
| テスト | Vitest + React Testing Library + Playwright | - |

### プロジェクト固有（方式設計書から転記）

> 方式設計書に記載がある場合のみ、この表を埋める。

| カテゴリ | 技術 | 備考 |
|---------|------|------|
| （方式設計書から） | （方式設計書から） | （変更理由） |

### インフラ（方式設計書から転記）

| カテゴリ | デフォルト |
|---------|----------|
| クラウド | Azure |
| FEホスティング | Azure App Service |
| DB | Azure Database for PostgreSQL |
| CI/CD | GitHub Actions |

---

## TDD ワークフロー

開発は以下のワークフローで進めること：

```
1. Design: 仕様書を読み込み、設計を理解
2. Test: テストコードを先に作成
3. Implement: テストを通す実装
4. Refactor: リファクタリング
```

---

## 注意事項

1. 仕様書に忠実に従うこと
2. TDDワークフローを遵守すること
3. セキュリティルールを遵守すること
4. 完了後は必ず `node .claude/scripts/complete-task.js` を実行すること
