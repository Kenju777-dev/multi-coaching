
# 詳細設計（内部設計）の手順（コピペ用）

## 0. 位置づけ（社内定義の確認）
- **内部設計＝詳細設計**は、開発者視点の仕様（**モジュール構造、DB、ロジック**）を具体化する工程です。 [1](https://teams.microsoft.com/l/message/19:vcyjRjUCbESVJW_bD2SxUTo2DwIKZrYWjFcbrhHZP4M1@thread.tacv2/1756866168336?tenantId=2df10069-2df6-46d6-b214-5945b7413612&groupId=2aa56015-132c-4f90-ae79-337f4cc54a9a&parentMessageId=1755754039477&teamName=PJ0015_INTERNAL_%E3%83%87%E3%83%AA%E3%83%90%E3%83%AA%E3%83%BC%E5%93%81%E8%B3%AA&channelName=General&createdTime=1756866168336)[2](https://teams.microsoft.com/l/meeting/details?eventId=AAMkADU4ODVjOGM3LTBiNjUtNDI3Zi05YTVhLThjYTUyMGU4MzQzYQFRAAgI3mkAf_fAAEYAAAAACj6JI63430_kPD-3IMcGmAcAjyQpsJGSWkOK4v7kSQIWHwAAAAABDQAAjyQpsJGSWkOK4v7kSQIWHwACD59yqwAAEA%3d%3d)
- 社内の考え方としては、詳細設計で「設計標準の妥当性」「基本設計との整合」「成果物と管理プロセス」を評価する、という観点が示されています。 [2](https://teams.microsoft.com/l/meeting/details?eventId=AAMkADU4ODVjOGM3LTBiNjUtNDI3Zi05YTVhLThjYTUyMGU4MzQzYQFRAAgI3mkAf_fAAEYAAAAACj6JI63430_kPD-3IMcGmAcAjyQpsJGSWkOK4v7kSQIWHwAAAAABDQAAjyQpsJGSWkOK4v7kSQIWHwACD59yqwAAEA%3d%3d)

> 以降は **実務で使える“標準的な進め方（提案）”** として、手戻りを抑える順に並べています。

---

## 1. 詳細設計の進め方（推奨ステップ）

### Step 1) インプット確定（基本設計の凍結点を決める）
- 基本設計（外部設計）から、詳細化対象を棚卸し  
  - 画面/帳票/外部IF/バッチ/業務ルール/非機能（性能・セキュリティ・運用）など
- “未確定”は **課題/変更管理** に切り出し、設計に混ぜない（後で破綻しやすい）

### Step 2) 設計の前提をそろえる（標準・規約・設計方針）
- 設計標準（章立て、記述粒度、用語、命名規約）
- コーディング規約（命名、例外、ログ、トランザクション、DIなど）
- アーキテクチャ/技術スタック前提（層構造、フレームワーク、共通部品方針）
- 例外/エラー/リトライの全体方針（先に“共通”を決める）

### Step 3) 構造設計（モジュール・コンポーネント分割）
- 機能→サブ機能→コンポーネント（サービス/ユースケース/ドメイン/DAO等）に分割
- 依存方向（層、循環参照禁止、共通化ポイント）を定義
- “共通化する処理”と“個別に持つ処理”を明確化

### Step 4) データ設計（物理DB/詳細データ構造）
- **テーブル定義**（型、桁、NULL、制約、PK/FK、インデックス、デフォルト、履歴）
- **DB更新/参照方針**（ロック、排他、論理削除、監査列、採番）
- **DB↔処理マッピング**（どの処理がどのテーブル/カラムを読む・書く）
- （必要なら）性能観点の設計（索引、クエリ方針、N+1対策）

> 参考：詳細設計の成果物例として、**テーブル定義書（詳細DBスキーマ、カラム定義、インデックス）** が挙げられています。 [3](https://quontier.sharepoint.com/sites/PJ0035_NKSOL_AI_/_layouts/15/Doc.aspx?sourcedoc=%7BCAC69C3C-8115-42F0-B0F1-E0E8EF74FD05%7D&file=%E3%80%90NKSOL%E6%A7%98%E3%80%91%E6%A4%9C%E8%A8%BC%E3%83%86%E3%83%B3%E3%83%97%E3%83%AC%E3%83%BC%E3%83%88_%E3%83%AA%E3%83%90%E3%83%BC%E3%82%B9%E3%82%A8%E3%83%B3%E3%82%B8%E3%83%8B%E3%82%A2%E3%83%AA%E3%83%B3%E3%82%B0_v0.2.xlsx&action=default&mobileredirect=true&DefaultItemOpen=1)

### Step 5) I/F詳細設計（API・ファイル・メッセージ）
- エンドポイント/ファイル形式/メッセージ形式の確定
- リクエスト/レスポンス（項目、型、必須、制約、コード体系）
- 認証・認可、冪等性、タイムアウト、リトライ、エラーコード体系
- 外部IFの異常系（再送、補正、運用手順）まで書く

> 参考：成果物例として **インターフェース設計書（API仕様、メッセージ仕様）** が挙げられています。 [3](https://quontier.sharepoint.com/sites/PJ0035_NKSOL_AI_/_layouts/15/Doc.aspx?sourcedoc=%7BCAC69C3C-8115-42F0-B0F1-E0E8EF74FD05%7D&file=%E3%80%90NKSOL%E6%A7%98%E3%80%91%E6%A4%9C%E8%A8%BC%E3%83%86%E3%83%B3%E3%83%97%E3%83%AC%E3%83%BC%E3%83%88_%E3%83%AA%E3%83%90%E3%83%BC%E3%82%B9%E3%82%A8%E3%83%B3%E3%82%B8%E3%83%8B%E3%82%A2%E3%83%AA%E3%83%B3%E3%82%B0_v0.2.xlsx&action=default&mobileredirect=true&DefaultItemOpen=1)

### Step 6) 処理設計（ロジック：ユースケース/シーケンス/状態）
- 機能ごとに以下を定義（“誰が実装しても同じコードになる粒度”）
  - 正常系フロー（前提→入力→処理→出力→後処理）
  - 分岐条件（if条件を判定可能な形に）
  - 例外系フロー（業務エラー/システムエラー/外部失敗）
  - トランザクション境界（開始/コミット/ロールバック条件）
- 図の推奨：シーケンス図、アクティビティ図、状態遷移（必要なところだけ）

### Step 7) クラス/関数設計（実装単位への落とし込み）
- クラス責務、公開メソッド、引数/戻り値、例外、依存関係
- DTO/VO/Entityの役割分担、バリデーション配置
- 重要処理は疑似コード（または処理手順）まで書く
- 変更に強い“境界”を決める（Controller/Usecase/Domain/Infra 等）

> 参考：詳細設計の観点として、設計情報から「クラス候補」「メソッド候補」を出しやすい、という示唆が資料内にあります。 [4](https://quontier-my.sharepoint.com/personal/r-komazawa_quontier_com/_layouts/15/Doc.aspx?sourcedoc=%7B725E2845-4507-45C3-9701-94AC6833916E%7D&file=20250829_%E3%80%90NKSOL%E3%80%91Jitera%E6%B4%BB%E7%94%A8PJ%E3%83%8A%E3%83%AC%E3%83%83%E3%82%B8%E5%85%B1%E6%9C%89%202.pptx&action=edit&mobileredirect=true&DefaultItemOpen=1)

### Step 8) 横断設計（運用・非機能を“実装可能な仕様”にする）
- ログ設計（出力項目、レベル、相関ID、保管/検索）
- 監査設計（監査ログ、改ざん対策、保管期間）
- セキュリティ詳細（認可粒度、権限、暗号化、秘密情報の扱い）
- 性能/キャパ（ボトルネック予測、キャッシュ方針、バッチ時間）
- エラーハンドリング（例外変換、再試行、ユーザ通知、終了コード）

> 参考：成果物例として、**ログ・監査設計書／セキュリティ設計書／パフォーマンス設計書／エラーハンドリング設計書** 等が挙げられています。 [3](https://quontier.sharepoint.com/sites/PJ0035_NKSOL_AI_/_layouts/15/Doc.aspx?sourcedoc=%7BCAC69C3C-8115-42F0-B0F1-E0E8EF74FD05%7D&file=%E3%80%90NKSOL%E6%A7%98%E3%80%91%E6%A4%9C%E8%A8%BC%E3%83%86%E3%83%B3%E3%83%97%E3%83%AC%E3%83%BC%E3%83%88_%E3%83%AA%E3%83%90%E3%83%BC%E3%82%B9%E3%82%A8%E3%83%B3%E3%82%B8%E3%83%8B%E3%82%A2%E3%83%AA%E3%83%B3%E3%82%B0_v0.2.xlsx&action=default&mobileredirect=true&DefaultItemOpen=1)

### Step 9) バッチ/ジョブネット詳細（ある場合）
- スケジュール、依存関係、入力/出力、リカバリ、再実行、終了コード
- 運用監視（アラート条件、リトライ回数、手動介入ポイント）

> 参考：成果物例として **バッチ設計書（処理フロー、スケジュール）** が挙げられています。 [3](https://quontier.sharepoint.com/sites/PJ0035_NKSOL_AI_/_layouts/15/Doc.aspx?sourcedoc=%7BCAC69C3C-8115-42F0-B0F1-E0E8EF74FD05%7D&file=%E3%80%90NKSOL%E6%A7%98%E3%80%91%E6%A4%9C%E8%A8%BC%E3%83%86%E3%83%B3%E3%83%97%E3%83%AC%E3%83%BC%E3%83%88_%E3%83%AA%E3%83%90%E3%83%BC%E3%82%B9%E3%82%A8%E3%83%B3%E3%82%B8%E3%83%8B%E3%82%A2%E3%83%AA%E3%83%B3%E3%82%B0_v0.2.xlsx&action=default&mobileredirect=true&DefaultItemOpen=1)

### Step 10) 単体テスト観点の先出し（設計とセットで固める）
- テスト観点（境界値、異常系、権限、並行、外部失敗）
- モック方針、テストデータ方針、観測ポイント（ログ等）
- “テスト可能性”が低い設計はこの時点で修正（後だと高コスト）

### Step 11) レビュー→整合→完了（品質ゲート）
- レビュー観点（後述チェックリスト）で、**基本設計との整合** と **標準遵守** を確認
- 設計書の更新履歴、未決事項、決定事項を残し、製造へ引き渡し

---

## 2. 詳細設計の成果物（例）
以下は「詳細設計で作りがちな成果物」の代表例です（プロジェクトにより取捨選択）：
- 詳細設計書（論理設計書・物理設計書）
- 画面設計書（詳細：入力チェック、イベント、遷移条件）
- 画面遷移図
- 帳票設計書（詳細）
- テーブル定義書（詳細DB、カラム定義、インデックス）
- インターフェース設計書（API/メッセージ）
- バッチ設計書
- セキュリティ設計書 / パフォーマンス設計書
- ログ・監査設計書
- エラーハンドリング設計書
- 詳細データ移行設計書 など [3](https://quontier.sharepoint.com/sites/PJ0035_NKSOL_AI_/_layouts/15/Doc.aspx?sourcedoc=%7BCAC69C3C-8115-42F0-B0F1-E0E8EF74FD05%7D&file=%E3%80%90NKSOL%E6%A7%98%E3%80%91%E6%A4%9C%E8%A8%BC%E3%83%86%E3%83%B3%E3%83%97%E3%83%AC%E3%83%BC%E3%83%88_%E3%83%AA%E3%83%90%E3%83%BC%E3%82%B9%E3%82%A8%E3%83%B3%E3%82%B8%E3%83%8B%E3%82%A2%E3%83%AA%E3%83%B3%E3%82%B0_v0.2.xlsx&action=default&mobileredirect=true&DefaultItemOpen=1)

---

## 3. レビュー観点（チェックリスト）

### 整合性（上流とのつながり）
- [ ] 基本設計の仕様（画面/IF/帳票/業務ルール）と矛盾がない
- [ ] 要件ID/機能IDが詳細設計の実装単位にトレースできる
- [ ] “未確定”が設計本文に混ざっていない（課題として分離）

### 実装可能性（迷わず作れる）
- [ ] 正常系/異常系が書かれている（外部失敗、権限、入力不正など）
- [ ] 分岐条件が判定可能な形（あいまい語がない）
- [ ] トランザクション境界（開始/コミット/ロールバック条件）が明確
- [ ] 例外の握りつぶしがない（ログ/通知/復旧方針がある）

### データ（DB/整合/性能）
- [ ] 制約、キー、インデックス、履歴/監査列が明確
- [ ] CRUDの整合が取れている（どの処理がどのデータを更新するか）
- [ ] 性能リスク（巨大テーブル、頻繁更新、検索条件）が織り込まれている

### 横断（運用・セキュリティ）
- [ ] ログに“運用に必要な情報”が出る（相関ID/重要イベント/失敗理由）
- [ ] 認可が“どの単位で”効くか明確（画面/API/データ）
- [ ] 秘密情報の扱いが明確（マスク、暗号化、保管）

---

## 4. 完了基準（Definition of Done：例）
- [ ] 基本設計との整合がレビューでOK（指摘0 or 収束）
- [ ] 実装単位（クラス/関数/API/SQL）が一意に決まる粒度になっている
- [ ] 主要な異常系（入力/権限/外部失敗/DB失敗）の方針が定義済み
- [ ] 成果物が標準に沿って格納・版管理されている（検索/追跡可能）
- [ ] 製造・単体テストへ“迷わず着手できる”引継ぎ状態になっている

---

## 5. 使い分けメモ（外部設計→内部設計の翻訳）
- 外部設計（ユーザー視点）：「何を・どう見せるか（UI/帳票/業務フロー/外部IF）」
- 内部設計（開発者視点）：「それをどう実現するか（モジュール/DB/ロジック）」 [1](https://teams.microsoft.com/l/message/19:vcyjRjUCbESVJW_bD2SxUTo2DwIKZrYWjFcbrhHZP4M1@thread.tacv2/1756866168336?tenantId=2df10069-2df6-46d6-b214-5945b7413612&groupId=2aa56015-132c-4f90-ae79-337f4cc54a9a&parentMessageId=1755754039477&teamName=PJ0015_INTERNAL_%E3%83%87%E3%83%AA%E3%83%90%E3%83%AA%E3%83%BC%E5%93%81%E8%B3%AA&channelName=General&createdTime=1756866168336)[2](https://teams.microsoft.com/l/meeting/details?eventId=AAMkADU4ODVjOGM3LTBiNjUtNDI3Zi05YTVhLThjYTUyMGU4MzQzYQFRAAgI3mkAf_fAAEYAAAAACj6JI63430_kPD-3IMcGmAcAjyQpsJGSWkOK4v7kSQIWHwAAAAABDQAAjyQpsJGSWkOK4v7kSQIWHwACD59yqwAAEA%3d%3d)
