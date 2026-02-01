# タスク指示書（システム開発）

## メタデータ
- タスクID: Task-DEV-XXX
- 発行元: NickQ-system
- タスク種別: development
- タイムアウト: 900000
- 発行日時: YYYY-MM-DD HH:MM:SS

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
- E2Eテスト

---

## コンテキストファイル

### Phase 3（基本設計）
| ファイル | 説明 |
|---------|------|
| `phase3-基本設計/3_承認済み成果物/01_システム構成図.md` | 全体アーキテクチャ |
| `phase3-基本設計/3_承認済み成果物/05_画面仕様書.md` | 画面設計 |
| `phase3-基本設計/3_承認済み成果物/07_API基本仕様書.md` | API設計 |

### Phase 4（詳細設計）
| ファイル | 説明 |
|---------|------|
| `phase4-詳細設計/3_承認済み成果物/01_API詳細仕様書.md` | API詳細設計 |
| `phase4-詳細設計/3_承認済み成果物/02_DB詳細設計書.md` | DB設計 |
| `phase4-詳細設計/3_承認済み成果物/03_画面詳細仕様書.md` | 画面詳細設計 |

---

## 成果物

| パス | 説明 |
|------|------|
| `src/api/**/*.ts` | APIエンドポイント |
| `src/services/**/*.ts` | ビジネスロジック |
| `src/repositories/**/*.ts` | データアクセス |
| `src/components/**/*.tsx` | UIコンポーネント |
| `src/pages/**/*.tsx` | 画面 |
| `tests/unit/**/*.test.ts` | ユニットテスト |
| `tests/e2e/**/*.spec.ts` | E2Eテスト |
| `prisma/schema.prisma` | DBスキーマ |

---

## 完了条件

- [ ] 全APIエンドポイントが実装されている
- [ ] 全画面が実装されている
- [ ] `npm install` が成功する
- [ ] `npm run build` が成功する
- [ ] `npm run test` が成功する（カバレッジ80%以上）
- [ ] `npm run test:e2e` が成功する
- [ ] API仕様書とエンドポイントが一致する

---

## 技術スタック

- Next.js 14+（App Router）
- TypeScript
- Prisma（ORM）
- PostgreSQL
- Tailwind CSS
- shadcn/ui
- Vitest（ユニットテスト）
- Playwright（E2Eテスト）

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
4. 完了後は必ず `node .claude/scripts/output-result.js` を実行すること
