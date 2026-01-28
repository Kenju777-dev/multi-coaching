---
name: deliverable-storage
description: 成果物のフォルダ構造と格納先
---

# 成果物格納スキル

## フォルダ構造

### プロジェクト開始時（初期状態）

> **重要**: プロジェクト開始時は phase0-初期インプット/ のみ存在。phase1〜7 のフォルダは各フェーズ開始時に作成する。

```
プロジェクト/
├── PROJECT_STATUS.md        ← プロジェクト状態管理
└── phase0-初期インプット/
    ├── システム開発ヒアリングシート.md
    └── 参考ドキュメント/    ← 参考資料（ユーザーが格納）
```

### フェーズ開始時のフォルダ作成

各フェーズ開始時に、該当フェーズのフォルダを作成する。

```bash
# Phase 1 開始時
mkdir -p "プロジェクト/phase1-構想策定/Work in progress"
mkdir -p "プロジェクト/phase1-構想策定/ユーザ確認"

# Phase 2 開始時
mkdir -p "プロジェクト/phase2-要件定義/Work in progress"
mkdir -p "プロジェクト/phase2-要件定義/ユーザ確認"

# Phase 3 開始時
mkdir -p "プロジェクト/phase3-基本設計/Work in progress"
mkdir -p "プロジェクト/phase3-基本設計/ユーザ確認"

# Phase 4 開始時
mkdir -p "プロジェクト/phase4-詳細設計/Work in progress"
mkdir -p "プロジェクト/phase4-詳細設計/ユーザ確認"

# Phase 5 開始時
mkdir -p "プロジェクト/phase5-開発テスト/Work in progress"
mkdir -p "プロジェクト/phase5-開発テスト/ユーザ確認"

# Phase 6 開始時
mkdir -p "プロジェクト/phase6-UAT/Work in progress"
mkdir -p "プロジェクト/phase6-UAT/ユーザ確認"

# Phase 7 開始時
mkdir -p "プロジェクト/phase7-本番移行/Work in progress"
mkdir -p "プロジェクト/phase7-本番移行/ユーザ確認"
```

### フェーズ進行中（全フェーズ完了時のイメージ）

```
プロジェクト/
├── PROJECT_STATUS.md        ← プロジェクト状態管理
├── phase0-初期インプット/
│   ├── システム開発ヒアリングシート.md
│   └── 参考ドキュメント/           ← 参考資料
├── phase1-構想策定/         ← Phase 1 開始時に作成
│   ├── Work in progress/    ← フェーズ開始時に作成
│   │   ├── 01_企画憲章.md
│   │   ├── 02_スコープ定義.md
│   │   └── 03_リスク登録票.md
│   ├── プロジェクト管理/    ← WBS作成時に作成
│   ├── 参考ドキュメント/    ← 参考資料振り分け時に作成（該当あれば）
│   └── ユーザ確認/          ← フェーズ開始時に作成
├── phase2-要件定義/         ← Phase 2 開始時に作成
│   ├── Work in progress/
│   │   ├── 01_業務フロー.md
│   │   └── ...
│   ├── プロジェクト管理/
│   ├── 参考ドキュメント/
│   └── ユーザ確認/
├── phase3-基本設計/         ← Phase 3 開始時に作成
│   ├── Work in progress/
│   │   ├── 01_方式設計書.md
│   │   └── ...
│   ├── プロジェクト管理/
│   ├── 参考ドキュメント/
│   └── ユーザ確認/
├── phase4-詳細設計/         ← Phase 4 開始時に作成
│   ├── Work in progress/
│   │   ├── 01_クラス設計.md
│   │   └── ...
│   ├── プロジェクト管理/
│   ├── 参考ドキュメント/
│   └── ユーザ確認/
├── phase5-開発テスト/       ← Phase 5 開始時に作成
│   ├── Work in progress/
│   │   ├── システム一式/
│   │   ├── 結合テスト結果報告書.md
│   │   ├── システムテスト結果報告書.md
│   │   └── テスト結果サマリー.md
│   ├── プロジェクト管理/
│   ├── 参考ドキュメント/
│   └── ユーザ確認/
├── phase6-UAT/              ← Phase 6 開始時に作成
│   ├── Work in progress/
│   │   ├── 01_UAT計画書.md
│   │   ├── 02_テストシナリオ一覧.md
│   │   ├── 03_UAT結果報告書.md
│   │   └── 04_課題一覧.md
│   ├── プロジェクト管理/
│   ├── 参考ドキュメント/
│   └── ユーザ確認/
└── phase7-本番移行/         ← Phase 7 開始時に作成
    ├── Work in progress/
    │   ├── 01_移行計画書.md
    │   ├── 02_リハーサル結果報告.md
    │   ├── 03_移行結果報告書.md
    │   └── 04_運用引継書.md
    ├── プロジェクト管理/
    ├── 参考ドキュメント/
    └── ユーザ確認/
```

### ユーザー承認後

```
phase1-構想策定/
├── 最終成果物/              ← Work in progress/ からリネーム
│   ├── 01_企画憲章.md
│   ├── 02_スコープ定義.md
│   └── 03_リスク登録票.md
├── プロジェクト管理/
├── 参考ドキュメント/
└── ユーザ確認/
```

## フォルダ用途

| フォルダ | 用途 | 格納するもの |
|----------|------|--------------|
| Work in progress/ | 作業中の成果物 | 設計書、仕様書、要求一覧等（フェーズ進行中） |
| 最終成果物/ | 承認済み成果物 | 設計書、仕様書、要求一覧等（ユーザー承認後） |
| プロジェクト管理/ | 管理系文書 | WBS, 変更管理, 意思決定記録, 品質ゲート |
| 参考ドキュメント/ | 参考資料 | 外部資料、調査結果、メモ |
| ユーザ確認/ | ユーザー確認用 | QA, AIレビュー結果（YYYYMMDD_xxx形式） |

## 成果物フォルダのライフサイクル

```
フェーズ開始
    ↓
Step 1: フェーズフォルダを作成（例: phase1-構想策定/）
    ↓
Step 2: Work in progress/, ユーザ確認/ を作成
    ↓
Step 3: 参考資料の振り分け → 該当あれば 参考ドキュメント/ を作成してコピー
    ↓
Step 4: WBS作成 → プロジェクト管理/ を作成
    ↓
成果物作成 → Work in progress/ に格納
    ↓
QA/レビュー → ユーザ確認/ に格納
    ↓
レビュー・修正（Work in progress/ 内で作業）
    ↓
ユーザー承認取得
    ↓
Work in progress/ → 最終成果物/ にリネーム
    ↓
次フェーズへ（次フェーズは 最終成果物/ を参照）
```

### 重要ルール

- **フェーズ開始時**: フェーズフォルダ、Work in progress/、ユーザ確認/ を作成
- **参考資料振り分け時**: 該当資料があれば 参考ドキュメント/ を作成
- **WBS作成時**: プロジェクト管理/ を作成
- **フェーズ進行中**: 成果物は `Work in progress/` に格納
- **QA/レビュー時**: 結果は `ユーザ確認/` に格納
- **ユーザー承認後**: `Work in progress/` を `最終成果物/` にリネーム
- **次フェーズからの参照**: 前フェーズの `最終成果物/` を参照
- **リネームは承認取得後に即時実行**

### フォルダ作成タイミング

| フォルダ | 作成タイミング |
|----------|---------------|
| phaseX-xxx/ | フェーズ開始時 |
| Work in progress/ | フェーズ開始時 |
| ユーザ確認/ | フェーズ開始時 |
| 参考ドキュメント/ | 参考資料振り分け時（該当資料がある場合） |
| プロジェクト管理/ | WBS作成時 |

## 共通管理文書（全フェーズ共通）

以下の文書は**フェーズ1〜7すべて**で作成し、各フェーズのフォルダに格納する。

### プロジェクト管理/（各フェーズ）

| 成果物 | ファイル名 | 格納先 |
|--------|-----------|--------|
| WBS | wbs.md | phaseX-xxx/プロジェクト管理/ |
| 変更管理 | 変更管理.md | phaseX-xxx/プロジェクト管理/ |
| 意思決定記録 | 意思決定記録.md | phaseX-xxx/プロジェクト管理/ |
| 品質ゲート | 品質ゲート.md | phaseX-xxx/プロジェクト管理/ |

### ユーザ確認/（各フェーズ）

| 成果物 | フォルダ名形式 | 格納先 |
|--------|---------------|--------|
| QA | YYYYMMDD_phaseX_qa/ | phaseX-xxx/ユーザ確認/ |
| AIレビュー結果 | YYYYMMDD_phaseX_ai_review/ | phaseX-xxx/ユーザ確認/ |
| 変更確認 | YYYYMMDD_chgXXX_confirm/ | phaseX-xxx/ユーザ確認/ |
| 中間確認 | YYYYMMDD_xxx_confirm/ | phaseX-xxx/ユーザ確認/ |

---

## フェーズ別成果物

### フェーズ0：初期インプット

| 成果物 | ファイル名 | 格納先 | テンプレート |
|--------|-----------|--------|--------------|
| ヒアリングシート | システム開発ヒアリングシート.md | phase0-初期インプット/ | - |

※ フェーズ0は Work in progress / 最終成果物 の対象外

### フェーズ1：構想策定

| 成果物 | ファイル名 | 格納先 | テンプレート |
|--------|-----------|--------|--------------|
| 企画憲章 | 01_企画憲章.md | phase1-構想策定/Work in progress/ | 01_構想策定/プロジェクト憲章.md |
| スコープ定義 | 02_スコープ定義.md | phase1-構想策定/Work in progress/ | - |
| リスク登録票 | 03_リスク登録票.md | phase1-構想策定/Work in progress/ | 01_構想策定/リスク登録簿.md |
| ステークホルダー登録簿 | 04_ステークホルダー登録簿.md | phase1-構想策定/Work in progress/ | 01_構想策定/ステークホルダー登録簿.md |
| ペルソナシート | 05_ペルソナシート.md | phase1-構想策定/Work in progress/ | 01_構想策定/ペルソナシート.md |

※ プロジェクト管理/, ユーザ確認/ は「共通管理文書」参照

### フェーズ2：要件定義

| 成果物 | ファイル名 | 格納先 | テンプレート |
|--------|-----------|--------|--------------|
| 業務フロー（AS-IS/TO-BE） | 01_業務フロー.md | phase2-要件定義/Work in progress/ | 02_要件定義/業務フロー図（BPMN）.md |
| ビジネス要件定義書 | 02_ビジネス要件定義書.md | phase2-要件定義/Work in progress/ | 02_要件定義/ビジネス要件定義書.md |
| 機能要求一覧 | 03_機能要求一覧.md | phase2-要件定義/Work in progress/ | 02_要件定義/機能要件・画面帳票一覧.md |
| 画面要求一覧 | 04_画面要求一覧.md | phase2-要件定義/Work in progress/ | 02_要件定義/機能要件・画面帳票一覧.md |
| IF要求一覧 | 05_IF要求一覧.md | phase2-要件定義/Work in progress/ | - |
| 非機能要求一覧 | 06_非機能要求一覧.md | phase2-要件定義/Work in progress/ | 02_要件定義/非機能要件定義書.md |
| データ要求一覧 | 07_データ要求一覧.md | phase2-要件定義/Work in progress/ | - |
| ユースケース記述 | 08_ユースケース記述.md | phase2-要件定義/Work in progress/ | 02_要件定義/ユースケース記述.md |
| RTM（トレーサビリティ） | 09_RTM.md | phase2-要件定義/Work in progress/ | 02_要件定義/RTM（要件トレーサビリティ）.md |
| UIデザイン方針書 | 10_UIデザイン方針書.md | phase2-要件定義/Work in progress/ | - |
| UIデザインモックアップ | UIデザイン/ | phase2-要件定義/Work in progress/ | - |
| ユーザージャーニーマップ | 11_ユーザージャーニーマップ.md | phase2-要件定義/Work in progress/ | 02_要件定義/ユーザージャーニーマップ.md |
| ユーザーフロー図 | 12_ユーザーフロー図.md | phase2-要件定義/Work in progress/ | 02_要件定義/ユーザーフロー図.md |
| 情報設計書 | 13_情報設計書.md | phase2-要件定義/Work in progress/ | 02_要件定義/情報設計書.md |

**UIデザインフォルダ構造（複数パターン必須）**

```
phase2-要件定義/Work in progress/UIデザイン/
├── design-direction.md          # デザイン方針書（10_UIデザイン方針書.mdと同内容）
├── pattern-A/                   # パターンA
│   ├── concept.md              # コンセプト説明
│   ├── design-tokens.css       # デザイントークン
│   └── mockup/
│       ├── index.html          # 画面一覧
│       ├── dashboard.html
│       ├── list.html
│       ├── detail.html
│       └── login.html
├── pattern-B/                   # パターンB
│   ├── concept.md
│   ├── design-tokens.css
│   └── mockup/
├── pattern-C/                   # パターンC（必要に応じて）
│   └── ...
└── selected/                    # ユーザー選択後の確定版
    ├── concept.md
    ├── design-tokens.css
    └── mockup/
```

※ プロジェクト管理/, ユーザ確認/ は「共通管理文書」参照

### フェーズ3：基本設計

| 成果物 | ファイル名 | 格納先 | テンプレート |
|--------|-----------|--------|--------------|
| 方式設計書 | 01_方式設計書.md | phase3-基本設計/Work in progress/ | 03_基本設計/方式設計書.md |
| アーキテクチャ設計書 | 02_アーキテクチャ設計書.md | phase3-基本設計/Work in progress/ | 03_基本設計/アーキテクチャ設計書.md |
| 画面設計書 | 03_画面設計書.md | phase3-基本設計/Work in progress/ | 03_基本設計/画面設計書（UI）.md |
| 画面遷移図 | 04_画面遷移図.md | phase3-基本設計/Work in progress/ | - |
| API基本仕様書 | 05_API基本仕様書.md | phase3-基本設計/Work in progress/ | - |
| 信頼性設計書 | 06_信頼性設計書.md | phase3-基本設計/Work in progress/ | - |
| ER論理モデル | 07_ER論理モデル.md | phase3-基本設計/Work in progress/ | 03_基本設計/論理ER・データ定義.md |
| テーブル定義草案 | 08_テーブル定義草案.md | phase3-基本設計/Work in progress/ | - |
| バッチ基本設計 | 09_バッチ基本設計.md | phase3-基本設計/Work in progress/ | - |
| セキュリティ方針 | 10_セキュリティ方針.md | phase3-基本設計/Work in progress/ | - |
| 監視・ログ方針 | 11_監視ログ方針.md | phase3-基本設計/Work in progress/ | - |
| テスト基本設計 | 12_テスト基本設計.md | phase3-基本設計/Work in progress/ | 03_基本設計/テスト基本設計.md |
| UX評価結果 | 13_UX評価結果.md | phase3-基本設計/Work in progress/ | 03_基本設計/UX評価結果.md |

※ プロジェクト管理/, ユーザ確認/ は「共通管理文書」参照

### フェーズ4：詳細設計

| 成果物 | ファイル名 | 格納先 | テンプレート |
|--------|-----------|--------|--------------|
| クラス/モジュール設計 | 01_クラス設計.md | phase4-詳細設計/Work in progress/ | 04_詳細設計/クラス・コンポーネント設計.md |
| API内部仕様 | 02_API内部仕様.md | phase4-詳細設計/Work in progress/ | - |
| トランザクション設計 | 03_トランザクション設計.md | phase4-詳細設計/Work in progress/ | - |
| DB物理設計 | 04_DB物理設計.md | phase4-詳細設計/Work in progress/ | 04_詳細設計/物理ER・テーブル定義.md |
| SQL設計 | 05_SQL設計.md | phase4-詳細設計/Work in progress/ | - |
| キャッシュ設計 | 06_キャッシュ設計.md | phase4-詳細設計/Work in progress/ | - |
| エラーハンドリング設計 | 07_エラーハンドリング設計.md | phase4-詳細設計/Work in progress/ | - |
| ログ詳細設計 | 08_ログ詳細設計.md | phase4-詳細設計/Work in progress/ | - |
| 非同期連携仕様 | 09_非同期連携仕様.md | phase4-詳細設計/Work in progress/ | - |
| バッチ詳細設計 | 10_バッチ詳細設計.md | phase4-詳細設計/Work in progress/ | 04_詳細設計/バッチ設計・ジョブネット.md |
| セキュリティ詳細設計 | 11_セキュリティ詳細設計.md | phase4-詳細設計/Work in progress/ | 04_詳細設計/セキュリティ詳細設計.md |
| 設定管理 | 12_設定管理.md | phase4-詳細設計/Work in progress/ | 04_詳細設計/設定値一覧.md |
| 外部IF内部仕様 | 13_外部IF内部仕様.md | phase4-詳細設計/Work in progress/ | - |
| 可観測性詳細設計 | 14_可観測性詳細設計.md | phase4-詳細設計/Work in progress/ | - |
| シーケンス図 | 15_シーケンス図.md | phase4-詳細設計/Work in progress/ | 04_詳細設計/シーケンス・状態遷移.md |
| UT仕様 | 16_UT仕様.md | phase4-詳細設計/Work in progress/ | - |

※ プロジェクト管理/, ユーザ確認/ は「共通管理文書」参照

### フェーズ5：開発・テスト

| 成果物 | ファイル名 | 格納先 | テンプレート |
|--------|-----------|--------|--------------|
| 開発システム一式 | システム一式/ | phase5-開発テスト/Work in progress/ | - |
| ユニットテスト結果 | ユニットテスト結果.md | phase5-開発テスト/Work in progress/ | - |
| 結合テスト計画書 | 結合テスト計画書.md | phase5-開発テスト/Work in progress/ | - |
| 結合テスト仕様書 | 結合テスト仕様書.md | phase5-開発テスト/Work in progress/ | - |
| 結合テストデータ | 結合テストデータ/ | phase5-開発テスト/Work in progress/ | - |
| 結合テスト結果報告書 | 結合テスト結果報告書.md | phase5-開発テスト/Work in progress/ | - |
| システムテスト計画書 | システムテスト計画書.md | phase5-開発テスト/Work in progress/ | - |
| システムテスト仕様書 | システムテスト仕様書.md | phase5-開発テスト/Work in progress/ | - |
| システムテストデータ | システムテストデータ/ | phase5-開発テスト/Work in progress/ | - |
| システムテスト結果報告書 | システムテスト結果報告書.md | phase5-開発テスト/Work in progress/ | - |
| テスト結果サマリー | テスト結果サマリー.md | phase5-開発テスト/Work in progress/ | - |
| API仕様（実装ベース） | API仕様.md | phase5-開発テスト/Work in progress/ | - |
| 残課題一覧 | 残課題一覧.md | phase5-開発テスト/Work in progress/ | - |

※ プロジェクト管理/, ユーザ確認/ は「共通管理文書」参照
※ 開発システム一式は The Mesh CLI によって管理されるプロジェクト構造
※ テスト関連ドキュメントは `.claude/結合テスト.md`、`.claude/システムテスト.md` を参照

### フェーズ6：UAT

| 成果物 | ファイル名 | 格納先 | テンプレート |
|--------|-----------|--------|--------------|
| UAT計画書 | 01_UAT計画書.md | phase6-UAT/Work in progress/ | 05_UAT/UAT計画書.md |
| テストシナリオ一覧 | 02_テストシナリオ一覧.md | phase6-UAT/Work in progress/ | - |
| UAT実施記録 | 03_UAT実施記録.md | phase6-UAT/Work in progress/ | - |
| 課題一覧 | 04_課題一覧.md | phase6-UAT/Work in progress/ | - |
| UAT結果報告書 | 05_UAT結果報告書.md | phase6-UAT/Work in progress/ | 05_UAT/UAT結果報告書.md |
| 本番移行可否判定書 | 06_本番移行可否判定書.md | phase6-UAT/Work in progress/ | - |

※ プロジェクト管理/, ユーザ確認/ は「共通管理文書」参照

### フェーズ7：本番移行

| 成果物 | ファイル名 | 格納先 | テンプレート |
|--------|-----------|--------|--------------|
| 移行計画書 | 01_移行計画書.md | phase7-本番移行/Work in progress/ | 06_本番移行/移行計画書.md |
| リハーサル結果報告 | 02_リハーサル結果報告.md | phase7-本番移行/Work in progress/ | - |
| 移行作業ログ | 03_移行作業ログ.md | phase7-本番移行/Work in progress/ | - |
| 移行後検証結果 | 04_移行後検証結果.md | phase7-本番移行/Work in progress/ | - |
| 本番稼働判定書 | 05_本番稼働判定書.md | phase7-本番移行/Work in progress/ | - |
| 運用引継書 | 06_運用引継書.md | phase7-本番移行/Work in progress/ | 06_本番移行/運用引継書.md |

※ プロジェクト管理/, ユーザ確認/ は「共通管理文書」参照
※ データ移行手順書は Phase 4 のテンプレートを参照

## 格納ルール

1. **成果物は Work in progress/ に格納**（番号付きファイル名）
2. **ユーザー承認後に Work in progress/ → 最終成果物/ にリネーム**
3. **管理系文書はプロジェクト管理/に格納**（リネーム対象外）
4. **参考資料は参考ドキュメント/に格納**（リネーム対象外）
5. **ユーザー確認用はユーザ確認/に格納**（YYYYMMDD_xxx形式、リネーム対象外）
6. **テンプレートがある場合は必ず使用**

## ファイル命名規則

```
成果物: NN_成果物名.md  （NN=連番、フェーズ内でソート可能）
管理系: 固定名.md       （wbs.md, 変更管理.md等）
確認用: YYYYMMDD_目的/  （サブフォルダ形式）
```

## テンプレート参照方法

```
.claude/docs/成果物テンプレート/
├── 00_共通/
├── 01_構想策定/
├── 02_要件定義/
├── 03_基本設計/
├── 04_詳細設計/
├── 05_UAT/
└── 06_本番移行/
```

テンプレートがある成果物は、Readツールでテンプレートを読み込んでから作成する。

## 次フェーズからの参照パス

| 参照元フェーズ | 参照先 | パス |
|---------------|--------|------|
| Phase 2 | Phase 1成果物 | phase1-構想策定/最終成果物/ |
| Phase 3 | Phase 2成果物 | phase2-要件定義/最終成果物/ |
| Phase 4 | Phase 3成果物 | phase3-基本設計/最終成果物/ |
| Phase 5 | Phase 4成果物 | phase4-詳細設計/最終成果物/ |
| Phase 6 | Phase 5成果物 | phase5-開発テスト/最終成果物/ |
| Phase 7 | Phase 6成果物 | phase6-UAT/最終成果物/ |

**注意**: 前フェーズが承認済みでない場合（最終成果物/ が存在しない場合）、次フェーズを開始してはならない。
