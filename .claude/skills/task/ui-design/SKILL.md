---
name: ui-design
description: UIデザインプロセス全体を統括。方針決定からデザインシステム適用、品質レビューまで
---

# UIデザインスキル

## 概要

本スキルは、既存の優れたデザイン方法論（Material Design、Human Interface Guidelines等）を**正しく深く適用**し、高品質なUIデザインを実現するためのガイドである。

---

## Step 1: デザイン方針決定

### 1.1 ヒアリング項目

| カテゴリ | 確認事項 |
|----------|----------|
| ブランドイメージ | 先進的 / 信頼感 / 親しみやすさ / 高級感 / ナチュラル |
| ターゲットユーザー | 年齢層 / ITリテラシー / 利用頻度 |
| 利用環境 | デスクトップ中心 / モバイル中心 / 両方 |
| 連携プラットフォーム | Google / Apple / Microsoft / なし |
| 既存ブランドガイドライン | あり / なし（ある場合は入手） |
| 参考にしたいサービス | 具体的なサービス名・URL |

### 1.2 デザインシステム選択マトリクス

| 条件 | 推奨デザインシステム |
|------|---------------------|
| Google連携 / Android / モダンWebアプリ | Material Design 3 |
| Apple連携 / iOS / macOS | Human Interface Guidelines |
| Microsoft連携 / Windows / Office系 | Fluent Design |
| 大規模業務システム / React環境 | Ant Design |
| エンタープライズ / 厳格なガバナンス | IBM Carbon / SAP Fiori |
| 高速開発 / カスタマイズ重視 | Tailwind + shadcn/ui |

### 1.3 デザイン方向性の類型

| スタイル | 特徴 | カラー傾向 | 適用例 |
|----------|------|------------|--------|
| モダン・ミニマル | 余白多め、シンプル、洗練 | 白基調、アクセント1色 | SaaS、スタートアップ |
| コーポレート | 信頼感、堅実、整然 | ブルー系、グレー | 金融、公共、大企業 |
| フレンドリー | 親しみやすい、柔らかい | パステル、暖色 | BtoC、サービス業 |
| プレミアム | 上質、ダークトーン | 黒基調、ゴールド | ハイエンド商材 |
| テック・先進的 | シャープ、ダーク | ダーク、ネオン系アクセント | IT、開発者向け |

---

## Step 2: デザインシステム別 核心原則ガイド

### Material Design 3

> 参照: https://m3.material.io/

#### 3つの設計軸

**1. Personal（パーソナライズ）**
- Dynamic Color: ブランドカラーから自動生成されるカラースキーム
- Color Roles: Primary / Secondary / Tertiary / Error / Surface
- Tonal Palette: 各色の明度バリエーション（0〜100）

**2. Expressive（表現力）**
- Motion:
  - Emphasized (500ms): 重要な遷移
  - Standard (300ms): 通常の遷移
  - Quick (150ms): 小さな変化
- Typography Scale:
  - Display (57px) → Headline (32px) → Title (22px) → Body (16px) → Label (14px)

**3. Accessible（アクセシブル）**
- 全ての状態でコントラスト4.5:1以上
- タッチターゲット48dp以上

#### 必須適用ルール

| 要素 | ルール |
|------|--------|
| Elevation | 0dp（フラット）〜 5段階で階層表現 |
| State Layer | Hover(8%) / Focus(12%) / Press(12%) / Drag(16%) |
| Container | 関連要素をSurface Containerでグルーピング |
| Shape | Small(4dp) / Medium(12dp) / Large(16dp) / Extra Large(28dp) |

---

### Human Interface Guidelines (Apple)

> 参照: https://developer.apple.com/design/human-interface-guidelines/

#### 3つの設計原則

**1. Clarity（明瞭性）**
- テキストは読みやすいサイズ（本文17pt以上推奨）
- アイコンは明確で認識しやすい（SF Symbols使用）
- 機能に集中した装飾（不要な装飾を排除）

**2. Deference（控えめさ）**
- コンテンツが主役、UIは脇役
- 半透明・ブラー（Vibrancy）で奥行きを表現
- 流動的なモーションで文脈を補助

**3. Depth（深度）**
- レイヤーで視覚的階層を作る
- リアルなモーションで空間を演出
- タッチ/ジェスチャーで直接操作感

#### 必須適用ルール

| 要素 | ルール |
|------|--------|
| Safe Area | 画面端から最低16pt（ノッチ考慮） |
| SF Symbols | アイコンは必ずSF Symbols体系を使用 |
| Dynamic Type | ユーザー設定に応じたフォントサイズ対応 |
| Semantic Colors | System Colors（label, background等）を使用 |
| Haptics | 重要な操作にはHaptic Feedbackを設計 |

---

### Fluent Design System (Microsoft)

> 参照: https://fluent2.microsoft.design/

#### 5つの基本要素

| 要素 | 説明 | 適用方法 |
|------|------|----------|
| Light（光） | 操作箇所を照らす | Reveal Highlight効果 |
| Depth（深度） | レイヤーで階層表現 | Shadow + Layering |
| Motion（動き） | 自然で意味のあるアニメーション | Connected Animation |
| Material（素材） | すりガラス効果 | Acrylic / Mica |
| Scale（スケール） | あらゆるデバイスに対応 | Responsive Layout |

#### 必須適用ルール

| 要素 | ルール |
|------|--------|
| Type Ramp | Caption(12px) → Body(14px) → Subtitle(20px) → Title(28px) → Display(68px) |
| Spacing | Base unit 4px、8px / 12px / 16px / 24px / 32px |
| Corner Radius | 0px / 2px / 4px / 8px / circular |
| Color Tokens | Brand / Neutral / Status colors を使用 |

---

### Ant Design

> 参照: https://ant.design/

#### 設計原則

| 原則 | 説明 |
|------|------|
| 近接性 | 関連情報をグループ化 |
| 整列 | 視覚的な秩序を作る |
| 対比 | 重要な要素を際立たせる |
| 反復 | 一貫したパターンで学習コストを下げる |

#### 必須適用ルール

| 要素 | ルール |
|------|--------|
| Grid | 24カラムグリッド、gutter 16px/24px |
| Font | -apple-system, "Segoe UI", Roboto, "Noto Sans JP" |
| Color | @primary-color を起点に自動生成 |
| Space | 8px基準（mini:4, small:8, middle:16, large:24） |

---

## Step 3: 共通デザイン品質基準

**どのデザインシステムを選択しても、以下の品質基準を必ず満たすこと。**

### 3.1 視覚設計の原則

| 原則 | 基準 | チェックポイント |
|------|------|------------------|
| 階層 | 3段階以内で重要度を表現 | 見出し→本文→補足 が明確か |
| 整列 | グリッドシステムに沿った配置 | 左端・中央・右端が揃っているか |
| 近接 | 関連要素は16px以内、非関連は24px以上 | グルーピングが論理的か |
| 反復 | 同じ意味は同じスタイル | ボタン・リンクが統一されているか |
| コントラスト | 重要な差異は明確に | 主要CTAが目立っているか |
| 余白 | 詰め込みすぎない | 呼吸感があるか |

### 3.2 タイポグラフィの原則

| 項目 | 基準 |
|------|------|
| フォントファミリー | 日本語・英語で最大2種類まで |
| サイズ段階 | 最大5段階（Display/Heading/Title/Body/Caption） |
| 行間 | 1.5〜1.8（日本語は1.7〜2.0推奨） |
| 文字間 | 見出しは詰め気味、本文は標準 |
| 最小サイズ | 本文12px以上、キャプション10px以上 |

### 3.3 カラーの原則

| 項目 | 基準 |
|------|------|
| メインカラー | 3色以内（Primary / Secondary / Accent） |
| ニュートラル | グレースケール5段階以上 |
| セマンティック | Success(緑) / Warning(黄) / Error(赤) / Info(青) |
| コントラスト比 | 通常テキスト4.5:1以上、大文字3:1以上 |
| ダークモード | 対応する場合はカラートークンで管理 |

### 3.4 インタラクションの原則

| 項目 | 基準 |
|------|------|
| フィードバック | 操作後100ms以内に視覚的反応 |
| 状態表示 | Default / Hover / Active / Focus / Disabled を明示 |
| ローディング | 1秒以上の待機はスピナー or プログレス表示 |
| トランジション | 150ms〜300ms（長すぎず短すぎず） |
| エラー | 問題箇所をハイライト＋解決方法を提示 |

### 3.5 アクセシビリティの原則

| 項目 | 基準 |
|------|------|
| 色コントラスト | WCAG AA準拠（4.5:1以上） |
| タッチターゲット | 44px × 44px 以上 |
| キーボード操作 | 全機能がキーボードで操作可能 |
| フォーカス表示 | 視認可能なフォーカスリング |
| 代替テキスト | 画像にはalt属性を設定 |
| aria属性 | 動的コンテンツにはaria-live等を設定 |

---

## Step 4: 複数デザインパターンによるモックアップ作成

### 4.1 Phase 2（要件定義）でのモックアップ

**必ず複数のデザインパターンを作成し、ユーザーに選択してもらう。**

#### 作成パターン数

| プロジェクト規模 | パターン数 |
|------------------|------------|
| 小規模（画面10未満） | 2パターン |
| 中規模（画面10〜30） | 2〜3パターン |
| 大規模（画面30以上） | 3パターン |

#### パターンの差別化軸

| 軸 | バリエーション例 |
|----|------------------|
| カラースキーム | ライト vs ダーク / ブルー系 vs グリーン系 |
| トーン | フォーマル vs カジュアル |
| 情報密度 | コンパクト vs ゆったり |
| レイアウト | サイドナビ vs トップナビ / カード vs テーブル |

#### 作成フロー

```
Step 1: ユーザーヒアリング
    ↓
Step 2: デザインシステム選定
    ↓
Step 3: 代表画面（3〜5画面）で複数パターン作成
    - ダッシュボード/ホーム
    - 一覧画面
    - 詳細/編集画面
    - ログイン画面
    ↓
Step 4: ユーザー確認フォルダに格納
    ↓
Step 5: ユーザーにパターン選択を依頼
    ↓
Step 6: 選択パターンをベースに全画面展開
```

### 4.2 モックアップ格納構造

```
プロジェクト成果物/phase2-要件定義/成果物/UIデザイン/
├── design-direction.md          # デザイン方針書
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
│       └── ...
├── pattern-C/                   # パターンC（必要に応じて）
│   └── ...
└── selected/                    # 選択後の確定版
    └── ...
```

### 4.3 パターン比較シート

各パターンに `concept.md` を作成し、以下を記載：

```markdown
# デザインパターン [A/B/C]

## コンセプト
[このパターンのデザインコンセプトを1〜2文で]

## デザインシステム
- ベース: [Material Design 3 / HIG / Fluent / etc.]
- カスタマイズ: [適用したカスタマイズ]

## 特徴
| 項目 | 内容 |
|------|------|
| カラースキーム | |
| トーン | フォーマル / カジュアル |
| 情報密度 | コンパクト / 標準 / ゆったり |
| レイアウト | |

## カラーパレット
- Primary: #XXXXXX
- Secondary: #XXXXXX
- Background: #XXXXXX
- Surface: #XXXXXX
- Text: #XXXXXX

## 想定ユーザー体験
[このパターンがどのような印象・体験を与えるか]

## 推奨シーン
[このパターンが特に適しているユースケース]
```

---

## Step 5: デザインレビュー

### 5.1 デザインレビューチェックリスト

#### 基本品質（必須）

- [ ] 選択したデザインシステムの核心原則に沿っている
- [ ] グリッドに沿った整列になっている
- [ ] 文字サイズの階層が明確（H1 > H2 > H3 > 本文）
- [ ] コントラスト比が4.5:1以上
- [ ] ボタン・リンクのスタイルが全画面で統一
- [ ] 余白が一貫したルールで適用されている
- [ ] フォーカス状態が視認できる
- [ ] タッチターゲットが44px以上

#### デザインシステム適合性

- [ ] カラーパレットが定義通り
- [ ] タイポグラフィが定義通り
- [ ] スペーシングが定義通り
- [ ] コンポーネントの使い方がガイドライン通り
- [ ] 状態表示（Hover/Active/Disabled）が適切

#### 上級品質（差別化ポイント）

- [ ] 視線誘導が適切（F型/Z型パターン）
- [ ] ホワイトスペースが効果的に使われている
- [ ] マイクロインタラクションが心地よい
- [ ] 情報のグルーピングが論理的
- [ ] ブランドらしさが表現されている
- [ ] 細部まで丁寧に作り込まれている

### 5.2 レビュー観点（Phase別）

| Phase | レビュー観点 |
|-------|-------------|
| Phase 2 | デザイン方向性の妥当性、パターン間の差別化、ユーザー要望との整合 |
| Phase 3 | デザインシステム適合性、全画面の一貫性、インタラクション設計 |
| Phase 4 | 実装仕様の明確さ、エッジケース対応、アクセシビリティ |

---

## 参照リンク

| デザインシステム | URL |
|------------------|-----|
| Material Design 3 | https://m3.material.io/ |
| Human Interface Guidelines | https://developer.apple.com/design/human-interface-guidelines/ |
| Fluent Design | https://fluent2.microsoft.design/ |
| Ant Design | https://ant.design/ |
| IBM Carbon | https://carbondesignsystem.com/ |
| Salesforce Lightning | https://www.lightningdesignsystem.com/ |
| SAP Fiori | https://experience.sap.com/fiori-design/ |
| Atlassian Design | https://atlassian.design/ |
| shadcn/ui | https://ui.shadcn.com/ |

---

## QAの格納先

```
プロジェクト成果物/phase2-要件定義/ユーザ確認/
├── YYYYMMDD_デザイン方針QA/
├── YYYYMMDD_デザインパターン選択/
│   ├── pattern-comparison.md    # パターン比較表
│   ├── pattern-A/              # パターンAモック
│   ├── pattern-B/              # パターンBモック
│   └── pattern-C/              # パターンCモック（あれば）
└── YYYYMMDD_モックアップレビュー/
```
