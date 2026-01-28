# ドメインスキル一覧

プロジェクトに適用可能なドメイン知識の一覧。

---

## 利用可能なドメイン

| ドメインID | 名称 | スキルパス | 適用キーワード |
|-----------|------|-----------|---------------|
| DOM-SFA | 営業支援システム（SFA） | `.claude/skills/domain/domain-sfa/SKILL.md` | SFA, 営業管理, 商談管理, パイプライン, 案件管理, 営業活動, 見込み客 |
| DOM-CRM | 顧客管理システム（CRM） | `.claude/skills/domain/domain-crm/SKILL.md` | CRM, 顧客管理, 顧客ライフサイクル, LTV, 顧客体験, ロイヤルティ |
| DOM-TM | タレントマネジメント | `.claude/skills/domain/domain-talentmanagement/SKILL.md` | タレマネ, タレントマネジメント, 人材管理, 評価, 目標管理, MBO, 1on1, スキル管理 |
| DOM-ATS | 採用管理システム（ATS） | `.claude/skills/domain/domain-ats/SKILL.md` | ATS, 採用管理, 応募者管理, 採用, 求人, 選考, 面接管理 |
| DOM-ACC | 会計システム | `.claude/skills/domain/domain-accounting/SKILL.md` | 会計, 経理, 仕訳, 財務諸表, 決算, 勘定科目, 元帳, B/S, P/L |
| DOM-EXP | 経費精算システム | `.claude/skills/domain/domain-expense/SKILL.md` | 経費精算, 立替精算, 出張精算, 交通費, 領収書, 承認ワークフロー |
| DOM-SALES | 販売管理システム | `.claude/skills/domain/domain-sales/SKILL.md` | 販売管理, 受注, 出荷, 請求, 売掛, 入金, Order to Cash |
| DOM-INV | 在庫管理システム | `.claude/skills/domain/domain-inventory/SKILL.md` | 在庫管理, WMS, 入出庫, 棚卸, ロケーション, 在庫引当, 倉庫管理 |
| DOM-PROD | 生産管理システム | `.claude/skills/domain/domain-production/SKILL.md` | 生産管理, MRP, 製造, 工程管理, BOM, 部品表, 生産計画, 製造指示 |
| DOM-EC | ECサイト | `.claude/skills/domain/domain-EC/SKILL.md` | EC, ECサイト, ネットショップ, オンラインショップ, カート, 決済, B2C, D2C |
| DOM-RSV | 予約管理システム | `.claude/skills/domain/domain-reservation/SKILL.md` | 予約管理, 予約システム, スケジューリング, 空き枠, リソース管理, 予約台帳 |
| DOM-BI | BI・経営ダッシュボード | `.claude/skills/domain/domain-bi/SKILL.md` | BI, ダッシュボード, 経営管理, KPI, 分析, レポート, 可視化, データ分析 |
| DOM-COM | コミュニティサイト | `.claude/skills/domain/domain-community/SKILL.md` | コミュニティ, フォーラム, Q&A, ユーザーコミュニティ, ファンサイト, UGC |

---

## ドメイン判定ルール

### 判定タイミング

Phase 1開始時（ヒアリングシート確認後、WBS作成前）

### 判定手順

```
1. ヒアリングシートの「システム概要」「対象業務」「目的」を確認
2. 上記キーワードと照合
3. 該当ドメインをPROJECT_STATUS.mdの「適用ドメイン」に記録
4. 該当なしの場合は「なし（汎用）」と記録
5. ユーザーに判定結果を報告し、確認を得る
```

### 複数ドメイン該当時

- 該当するドメインをすべて記録（カンマ区切り）
- 記録順序：関連度の高い順
- 例：`DOM-SFA, DOM-TM`（SFAが主、TMが副）

### タスク単位のドメイン指定

- WBSの各タスクで「使用ドメイン」を指定
- タスク内容に応じて必要なドメインのみ参照
- 複数ドメインの知識を組み合わせる場合は両方を指定
- 該当なしの場合は「-」

---

## ドメイン追加時の手順

1. `.claude/skills/domain/` 配下に `domain-xxx/SKILL.md` を作成
2. 本ファイルの「利用可能なドメイン」表に追記
3. 適用キーワードを十分に列挙（判定精度向上のため）
