---
name: ui-design
description: 業務システムUIデザインスキル
---

# UIデザインスキル

## Step 1: 要件ヒアリング

1. **対象プラットフォーム**: Web（デスクトップ/モバイル）、ネイティブ、クロスプラットフォーム
2. **業務システム種類**: 社内業務、顧客向けポータル、ダッシュボード、データ管理
3. **ユーザー層**: ITリテラシー、使用頻度、年齢層
4. **デザイン優先事項**: 生産性、学習容易性、ブランド一貫性、アクセシビリティ
5. **技術スタック**: 使用FW、UIライブラリ、対応ブラウザ

## Step 2: デザインフレームワーク選択

| フレームワーク | 最適なケース |
|--------------|-------------|
| Material Design | Android連携、Google Workspace、モダンWebアプリ |
| Human Interface Guidelines | iOS/macOS連携、Apple製品ユーザー向け |
| Fluent Design | Microsoft 365連携、Windows環境 |
| Ant Design | 中〜大規模業務システム、React環境 |
| IBM Carbon | 大規模エンタープライズ、厳格ガバナンス |
| Salesforce Lightning | CRM、営業支援 |
| SAP Fiori | ERP、基幹システム |
| Bootstrap | 汎用、小〜中規模、素早い開発 |
| Tailwind UI | カスタマイズ重視 |

### 選択基準
- **エンタープライズ向け**: IBM Carbon, SAP Fiori
- **一般業務システム**: Ant Design, Material Design, Fluent Design
- **プラットフォーム連携**: Apple→HIG, Microsoft→Fluent, Google→Material
- **開発スピード**: Bootstrap, Ant Design

## Step 3: デザイン実施

1. **カラー**: プライマリ/セカンダリ、セマンティック、ダークモード
2. **タイポグラフィ**: フォント、タイプスケール、階層
3. **コンポーネント**: ボタン、フォーム、ナビ、データ表示、フィードバック
4. **レイアウト**: グリッド、スペーシング、レスポンシブ
5. **インタラクション**: 状態、トランジション、ローディング

## 参照リンク

| FW | URL |
|---|---|
| Material Design | https://m3.material.io/ |
| HIG | https://developer.apple.com/design/human-interface-guidelines/ |
| Fluent | https://fluent2.microsoft.design/ |
| Ant Design | https://ant.design/ |
| Carbon | https://carbondesignsystem.com/ |
| Lightning | https://www.lightningdesignsystem.com/ |
| Fiori | https://experience.sap.com/fiori-design/ |
| Atlassian | https://atlassian.design/ |
| Bootstrap | https://getbootstrap.com/ |
| Tailwind UI | https://tailwindui.com/ |

## モックアップ作成

```
プロジェクト成果物/phase2-要件定義/成果物/UIデザイン/
├── mockup/
│   ├── index.html           # 画面一覧
│   ├── login.html
│   ├── dashboard.html
│   ├── list.html
│   ├── detail.html
│   ├── form.html
│   └── assets/css/style.css
└── design-tokens.css
```

### 作成方針
- HTML + CSS（JSは必要最小限）
- ブラウザで直接開いて確認可能
- 選択したFWのCDNを利用

## QAの格納先

```
プロジェクト成果物/phase2-要件定義/ユーザ確認/
├── YYYYMMDD_UIデザインQA/
└── YYYYMMDD_モックアップレビュー/
```
