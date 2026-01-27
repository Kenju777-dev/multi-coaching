---
name: ui-design
description: 業務システムのUIデザインスキル。要件に最適なデザインフレームワークを選択し、ガイドラインに基づいてデザインを実施する。
---

# 業務システムUIデザインスキル

業務システムのUIデザインを行う際、ユーザー要件に最適なデザインフレームワークを選択し、そのガイドラインに基づいてデザインを実施するスキルです。

## スキル実行フロー

### Step 1: 要件ヒアリング

以下の観点でユーザー要件を確認する：

1. **対象プラットフォーム**
   - Web（デスクトップ優先 / モバイル優先）
   - ネイティブアプリ（iOS / Android / Windows / macOS）
   - クロスプラットフォーム

2. **業務システムの種類**
   - 社内業務システム（ERP、CRM、人事、経理等）
   - 顧客向けポータル
   - ダッシュボード・分析ツール
   - データ入力・管理システム

3. **ユーザー層**
   - ITリテラシー（高 / 中 / 低）
   - 使用頻度（毎日 / 週数回 / 月数回）
   - 年齢層

4. **デザインの優先事項**
   - 生産性・効率性重視
   - 親しみやすさ・学習容易性重視
   - ブランド一貫性重視
   - アクセシビリティ重視

5. **技術スタック・制約**
   - 使用フレームワーク（React, Vue, Angular等）
   - 既存のUIライブラリ有無
   - 対応ブラウザ要件

---

### Step 2: デザインフレームワーク選択

要件に基づき、以下のマトリクスから最適なフレームワークを選択・推奨する：

| フレームワーク | 最適なケース | 特徴 |
|--------------|-------------|------|
| **Material Design** | Android連携、Google Workspace統合、モダンなWebアプリ | 直感的、豊富なコンポーネント、アニメーション重視 |
| **Human Interface Guidelines** | iOS/macOS連携、Apple製品ユーザー向け | 洗練、一貫性、ネイティブ感 |
| **Fluent Design** | Microsoft 365連携、Windows環境、Office統合 | 深度表現、アクリル効果、エンタープライズ向け |
| **Ant Design** | 中〜大規模業務システム、React環境、データ重視 | 実用的、豊富な業務コンポーネント、中国発 |
| **IBM Carbon** | 大規模エンタープライズ、厳格なガバナンス | 厳格、アクセシビリティ、プロフェッショナル |
| **Salesforce Lightning** | CRM、営業支援、Salesforce連携 | CRM特化、ダッシュボード、モバイル対応 |
| **SAP Fiori** | ERP、基幹システム、SAP連携 | 業務プロセス特化、ロールベース |
| **Atlassian Design** | プロジェクト管理、開発チーム向け、コラボレーション | チーム協業、Jira/Confluence連携 |
| **Bootstrap** | 汎用、小〜中規模、素早い開発 | シンプル、広く普及、学習容易 |
| **Tailwind UI** | カスタマイズ重視、ユーティリティ優先 | 柔軟、軽量、独自性 |

#### 選択基準の詳細

**エンタープライズ・大規模向け（厳格さ重視）**
→ IBM Carbon, SAP Fiori

**一般的な業務システム（バランス重視）**
→ Ant Design, Material Design, Fluent Design

**プラットフォーム連携重視**
- Apple環境 → Human Interface Guidelines
- Microsoft環境 → Fluent Design
- Google環境 → Material Design

**開発スピード重視**
→ Bootstrap, Ant Design

**カスタマイズ性重視**
→ Tailwind UI

---

### Step 3: デザイン実施

選択したフレームワークの公式ドキュメントを参照しながら、以下を実施：

#### 3.1 カラーシステム設計
- プライマリカラー、セカンダリカラーの定義
- セマンティックカラー（成功、警告、エラー、情報）
- ダークモード対応（必要に応じて）

#### 3.2 タイポグラフィ設計
- フォントファミリー選定
- タイプスケール定義
- 見出し、本文、キャプションの階層

#### 3.3 コンポーネント設計
- ボタン（プライマリ、セカンダリ、ターシャリー）
- フォーム要素（入力、セレクト、チェックボックス等）
- ナビゲーション（サイドバー、ヘッダー、パンくず）
- データ表示（テーブル、カード、リスト）
- フィードバック（通知、モーダル、トースト）

#### 3.4 レイアウト設計
- グリッドシステム
- スペーシングルール
- レスポンシブブレークポイント

#### 3.5 インタラクション設計
- ホバー、フォーカス、アクティブ状態
- トランジション・アニメーション
- ローディング状態

---

## 主要デザインフレームワーク参照リンク

| フレームワーク | 公式ドキュメント |
|--------------|-----------------|
| Material Design | https://m3.material.io/ |
| Human Interface Guidelines | https://developer.apple.com/design/human-interface-guidelines/ |
| Fluent Design | https://fluent2.microsoft.design/ |
| Ant Design | https://ant.design/ |
| IBM Carbon | https://carbondesignsystem.com/ |
| Salesforce Lightning | https://www.lightningdesignsystem.com/ |
| SAP Fiori | https://experience.sap.com/fiori-design/ |
| Atlassian Design | https://atlassian.design/ |
| Bootstrap | https://getbootstrap.com/ |
| Tailwind UI | https://tailwindui.com/ |

---

## 出力成果物

1. **デザイントークン定義** - カラー、タイポグラフィ、スペーシングのCSS変数
2. **コンポーネントHTML/CSS** - 主要UIコンポーネントのマークアップとスタイル
3. **ページレイアウト** - 主要画面のレイアウト構造
4. **スタイルガイド** - デザインルールのドキュメント（必要に応じて）

---

## モックアップ作成ルール

### HTMLファイルでの作成

**モックアップは必ずHTMLファイルで作成すること。**

```
プロジェクト成果物/
├── phase2-要件定義/
│   └── 成果物/
│       └── UIデザイン/
│           ├── mockup/
│           │   ├── index.html           # 画面一覧・ナビゲーション
│           │   ├── login.html           # ログイン画面
│           │   ├── dashboard.html       # ダッシュボード
│           │   ├── list.html            # 一覧画面
│           │   ├── detail.html          # 詳細画面
│           │   ├── form.html            # 入力フォーム
│           │   └── assets/
│           │       ├── css/
│           │       │   └── style.css    # 共通スタイル
│           │       └── js/
│           │           └── common.js    # 共通スクリプト（必要に応じて）
│           └── design-tokens.css        # デザイントークン定義
```

### モックアップ作成方針

| 項目 | 方針 |
|------|------|
| ファイル形式 | HTML + CSS（JavaScriptは必要最小限） |
| 単一ファイル | 各画面は単一HTMLファイルで完結させる（CDN利用可） |
| 動作確認 | ブラウザで直接開いて確認可能な状態にする |
| レスポンシブ | 対応が必要な場合はメディアクエリで実装 |
| フレームワーク | 選択したデザインフレームワークのCDNを利用 |

### CDN利用例

```html
<!-- Bootstrap -->
<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">

<!-- Ant Design -->
<link href="https://cdn.jsdelivr.net/npm/antd@5/dist/reset.css" rel="stylesheet">

<!-- Material Design (MUI) -->
<link href="https://fonts.googleapis.com/css?family=Roboto:300,400,500,700&display=swap" rel="stylesheet">
```

---

## QAファイルの格納先

UIデザインに関するQAは、該当フェーズの「ユーザ確認」フォルダに格納する。

```
プロジェクト成果物/
└── phase2-要件定義/
    └── ユーザ確認/
        ├── YYYYMMDD_UIデザインQA/
        │   ├── QA.md                    # QAドキュメント本体
        │   └── 参考画像/                # 参考画像（必要に応じて）
        └── YYYYMMDD_モックアップレビュー/
            ├── レビュー依頼.md
            └── 確認対象画面リスト.md
```

### QA実施タイミング

| タイミング | QA内容 | 格納先 |
|------------|--------|--------|
| デザイン方針決定前 | フレームワーク選定、デザイン優先事項の確認 | `phase2-要件定義/ユーザ確認/YYYYMMDD_UIデザイン方針QA/` |
| モックアップ作成後 | 画面レイアウト、操作性の確認 | `phase2-要件定義/ユーザ確認/YYYYMMDD_モックアップレビュー/` |
