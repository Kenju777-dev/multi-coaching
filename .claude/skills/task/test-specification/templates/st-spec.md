# システムテスト仕様書(強化版)

| 項目 | 内容 |
|------|------|
| プロジェクト | [プロジェクト名] |
| 作成日 | YYYY-MM-DD |
| 作成者 | test-writer |
| レビュー | test-reviewer |
| レビュー結果 | 未実施 / PASS / FAIL |

---

## メタデータ（下流エージェント向け）

> **目的**: test-executor が元の仕様書を再読みしなくても、テストの背景を理解できるようにする。

| キー | 値 |
|------|-----|
| 対応仕様書 | `${SPECS_PHASE3}/03_画面設計書.md`, `${SPECS_PHASE3}/12_テスト基本設計.md` |
| 対応機能 | [機能名一覧] |
| 機能タイプ | CRUD / 検索・フィルタ / 集計 等 |
| テスト範囲 | 機能テスト（ST-FNC）/ 非機能テスト（ST-NFR）/ 両方 |
| 前提ゲート | Gate 5-6（システムテスト入口） |
| 使用ツール | Playwright MCP（画面テスト）、k6（パフォーマンス） |

---

## 0. CUD操作テストの検証強度

> **重要**: 全てのCUD(Create/Update/Delete)操作テストケースに検証強度レベルを割り当てること。

### 検証強度レベル表

| Level | 内容 | CUD操作 | 認証系 | 参照系 |
|-------|------|---------|-------|-------|
| Level 1 | UI表面確認のみ | **不可** | **不可** | 可 |
| Level 2 | UI + リロード検証 | **不可** | **不可** | 可 |
| Level 3 | UI + リロード + API検証 | **最低** | **不可** | 可 |
| Level 4 | Level 3 + DB直接検証 | 推奨 | **最低** | 可 |
| Level 5 | Level 4 + 破壊テスト | 理想 | 推奨 | - |

> CUD操作は **Level 3以上** が必須。認証系は **Level 4以上** が必須。

---

## 0-2. リロード検証セクション

> **全てのCUD操作テストにリロード検証を含めること。**

### リロード検証の手順

```
1. CUD操作を実行する
2. 操作直後の画面状態をスクリーンショットで取得する
3. ページをリロードする(F5 または browser_navigate で同一URLに再アクセス)
4. リロード後の画面状態をスクリーンショットで取得する(after-reload-*.png)
5. 操作結果がリロード後も維持されていることを確認する
```

### 必須スクリーンショット

| ファイル名パターン | 内容 | 取得タイミング |
|-------------------|------|---------------|
| `after-reload-create-[entity].png` | 作成操作後のリロード画面 | Create後リロード |
| `after-reload-update-[entity].png` | 更新操作後のリロード画面 | Update後リロード |
| `after-reload-delete-[entity].png` | 削除操作後のリロード画面 | Delete後リロード |

### FAIL条件

- リロード後にデータが消失した場合: **FAIL**
- リロード後にUI状態が操作前に戻った場合: **FAIL**
- リロード後にエラーが表示された場合: **FAIL**

---

## 0-3. 破壊テストセクション

> **最低1件の破壊テストを必ず含めること。**

### 破壊テストパターン

| パターン | 内容 | 検証目的 |
|---------|------|---------|
| パターンA | localStorage消去テスト | FEがlocalStorageに依存していないことの確認 |
| パターンB | バックエンド停止テスト | APIが実際に呼ばれていることの確認 |
| パターンC | 不正トークンテスト | セキュリティ機構が機能していることの確認 |

### パターンA: localStorage消去テスト
1. 正常にデータを作成する
2. ブラウザのlocalStorageを全消去する
3. ページをリロードする
4. **期待結果**: データがバックエンドAPIから再取得され、表示される
5. **FAIL条件**: データが消失した場合 -> FEがlocalStorageに依存している証拠

### パターンB: バックエンド停止テスト
1. バックエンドサーバーを停止する
2. UIから保存操作を行う
3. **期待結果**: エラーメッセージが表示される
4. **FAIL条件**: 成功メッセージが表示された場合 -> APIを呼んでいない証拠

### パターンC: 不正トークンテスト
1. CSRFトークンまたは認証トークンを無効化する
2. UIから保存操作を行う
3. **期待結果**: 認証エラーまたはCSRFエラーが表示される
4. **FAIL条件**: 正常に保存された場合 -> セキュリティ機構が機能していない

---

## 0-4. 必須スクリーンショット(拡張版)

> Gate 5B で機械的に検証される。全て Playwright MCP で取得すること。

| # | ファイル名 | 内容 | 取得タイミング | 必須 |
|---|-----------|------|---------------|:----:|
| 1 | `mandatory-screenshots/root.png` | ルートページ(/)の表示 | テスト開始時 | 必須 |
| 2 | `mandatory-screenshots/login-page.png` | ログイン画面の表示 | ログイン前 | 必須 |
| 3 | `mandatory-screenshots/after-login.png` | ログイン後のメイン画面 | ログイン直後 | 必須 |
| 4 | `mandatory-screenshots/after-reload-*.png` | CUD操作後のリロード検証画面 | 各CUD操作後 | 必須 |
| 5 | `mandatory-screenshots/destructive-test-*.png` | 破壊テスト実行結果 | 破壊テスト時 | 必須 |

> Playwright MCP 以外での取得は無効。curl等でのショートカット禁止。

> **パス指定ルール**: `browser_take_screenshot` の `filename` には、**プロジェクトルートからの相対パス**を指定すること。
> 本テンプレート内の `mandatory-screenshots/` や `evidence/` は、システムテストディレクトリからの相対パス表記である。
> 実際の呼び出し時はプロジェクト構造に合わせてフルパスを組み立てること。
>
> ```
> # 正しい例
> browser_take_screenshot filename="{プロジェクト}/phase5-開発テスト/3_Work in progress/3_システムテスト/evidence/mandatory-screenshots/root.png"
>
> # 禁止（ワークスペースルート直下に保存されてしまう）
> browser_take_screenshot filename="root.png"
> browser_take_screenshot  ← filename省略
> ```

---

## 1. テスト概要

| 項目 | 内容 |
|------|------|
| テスト対象 | [システム全体] |
| テストデータ | 移行データ(移行あり) / 本番相当データ(移行なし) |
| 入口ゲート | Gate 5-6 PASS |
| 出口ゲート | Gate 5-7 PASS |
| 参照仕様 | Phase 2 `09_ユースケース記述.md`、Phase 3 `03_画面設計書.md`、`04_画面遷移図.md` |

---

## 2. 機能テスト

### ST-FNC-001 -- [テスト名]

| 項目 | 内容 |
|------|------|
| テストケースID | ST-FNC-001 |
| テスト観点 | [ユースケース / 画面操作 / CRUD / 業務シナリオ] |
| 優先度 | High / Medium / Low |
| 前提条件 | [前提条件] |
| **使用ツール** | **Playwright MCP** |
| **検証強度レベル** | **Level [1-5]** (CUD操作の場合はLevel 3以上必須) |
| 要件トレース | [REQ-ID / UC-ID] |

**手順:**

| # | 操作 | Playwright コマンド | 入力データ | 期待結果 |
|---|------|-------------------|-----------|---------|
| 1 | 対象画面へ遷移 | `browser_navigate` url="[URL]" | - | 画面が表示される |
| 2 | データ入力 | `browser_fill_form` | [入力値] | フィールドに値が入力される |
| 3 | ボタン操作 | `browser_click` | - | [期待される動作] |
| 4 | 結果確認 | `browser_snapshot` / `browser_take_screenshot` | - | [期待される画面状態] |

**CUD操作の場合の追加検証手順:**

| # | 検証ステップ | 確認方法 | 期待結果 | 結果 |
|---|------------|---------|---------|:----:|
| S2 | 即時確認 | スクリーンショット + スナップショット | [期待値] | - |
| S3 | リロード検証 | ページリロード + スクリーンショット取得 | データが永続化されている | - |
| S4 | APIリクエスト検証 | `browser_network_requests` | 正しいエンドポイントが呼ばれた | - |
| S5 | レスポンス検証 | ネットワークログ解析 | 期待フォーマット一致 | - |

**エビデンス:**

| エビデンス種別 | 取得方法 | 保存先 |
|--------------|---------|--------|
| スクリーンショット | `browser_take_screenshot` | `evidence/ST-FNC-001/screenshot.png` |
| リロード後スクリーンショット | `browser_take_screenshot` | `evidence/ST-FNC-001/after-reload.png` |
| ネットワークログ | `browser_network_requests` | `evidence/ST-FNC-001/network.txt` |
| 実行ログ | Playwright ログ | `evidence/ST-FNC-001/log.txt` |

---

## 3. 非機能テスト

### 3-1. パフォーマンステスト

#### ST-PRF-001 -- レスポンスタイム測定

| 項目 | 内容 |
|------|------|
| テストケースID | ST-PRF-001 |
| テスト観点 | レスポンスタイム |
| **使用ツール** | **k6** |
| 基準値 | INFRASTRUCTURE.md の非機能要件を参照 |

**測定対象と基準:**

| 対象 | 基準値(P95) | 測定条件 |
|------|-------------|---------|
| 画面遷移 | 3秒以内 | 初回表示 |
| 一覧画面表示 | 2秒以内 | 100件表示 |
| 検索処理 | 2秒以内 | 全件対象 |
| 登録・更新 | 1秒以内 | 単一レコード |
| CSV出力 | 10秒以内 | 1000件 |

**エビデンス:**

| エビデンス種別 | 保存先 |
|--------------|--------|
| k6 レポート | `evidence/ST-PRF-001/k6-report.html` |
| 実行ログ | `evidence/ST-PRF-001/log.txt` |

### 3-2. セキュリティテスト

#### ST-SEC-001 -- OWASP Top 10 チェック

| 項目 | 内容 |
|------|------|
| テストケースID | ST-SEC-001 |
| テスト観点 | OWASP Top 10 脆弱性 |
| **使用ツール** | **npm audit + 手動確認** |
| 基準 | Critical/High = 0件 |

**OWASP チェックリスト:**

| # | カテゴリ | チェック項目 | 確認方法 | 結果 |
|---|---------|-------------|---------|:----:|
| A01-1 | アクセス制御 | 全エンドポイントに認証チェック | curl(Authヘッダーなし) | - |
| A01-2 | アクセス制御 | ロール別アクセス制御 | curl(各ロールトークン) | - |
| A01-3 | アクセス制御 | 水平権限昇格不可 | curl(他ユーザーリソースアクセス) | - |
| A01-4 | アクセス制御 | 垂直権限昇格不可 | curl(低権限で管理API) | - |
| A02-1 | 暗号化 | パスワードがハッシュ化されている | DB直接確認 | - |
| A02-2 | 暗号化 | HTTPS強制 | curl(HTTPアクセス) | - |
| A03-1 | インジェクション | SQLインジェクション | curl(`' OR 1=1 --`) | - |
| A03-2 | インジェクション | XSS | curl(`<script>alert(1)</script>`) | - |
| A03-3 | インジェクション | パストラバーサル | curl(`../../../etc/passwd`) | - |
| A05-1 | 設定ミス | デバッグモード無効 | 環境変数確認 | - |
| A05-2 | 設定ミス | セキュリティヘッダー設定 | curl(レスポンスヘッダー) | - |
| A05-3 | 設定ミス | 不要HTTPメソッド無効 | curl(TRACE/OPTIONS) | - |
| A06-1 | 脆弱なコンポーネント | npm audit | `npm audit` | - |
| A07-1 | 認証 | ブルートフォース対策 | curl(連続失敗ログイン) | - |
| A07-2 | 認証 | セッション管理 | cookie 属性確認(httpOnly, SameSite) | - |
| A07-3 | 認証 | CSRF対策 | curl(CSRFトークンなしPOST) | - |
| A08-1 | 整合性 | サーバーサイドバリデーション | curl(不正データ送信) | - |
| A09-1 | ログ・監視 | 認証イベントログ | ログファイル確認 | - |
| A09-2 | ログ・監視 | ログに機密情報なし | ログファイル grep | - |
| A09-3 | ログ・監視 | エラー時内部情報非漏洩 | curl(異常リクエスト) | - |
| A10-1 | SSRF | 外部URL取得バリデーション | curl(内部IPアクセス) | - |

### 3-3. 回復性テスト

#### ST-RCV-001 -- 異常終了後の復旧確認

| 項目 | 内容 |
|------|------|
| テストケースID | ST-RCV-001 |
| テスト観点 | 障害復旧 |
| **使用ツール** | **手動確認 + Playwright MCP** |

---

## 4. 破壊テスト

> **最低1件の破壊テストを実施すること。** 以下のパターンから選択して実施する。

### ST-DST-001 -- [破壊テスト名]

| 項目 | 内容 |
|------|------|
| テストケースID | ST-DST-001 |
| テスト観点 | [パターンA/B/C] |
| テストパターン | [localStorage消去 / バックエンド停止 / 不正トークン] |
| 優先度 | High |
| **使用ツール** | **Playwright MCP + browser_evaluate** |
| **検証強度レベル** | **Level 5** |

**手順(パターンA: localStorage消去テストの場合):**

| # | 操作 | Playwright コマンド | 期待結果 |
|---|------|-------------------|---------|
| 1 | 正常にデータを作成する | `browser_fill_form` + `browser_click` | データが作成される |
| 2 | 作成後の画面をスクリーンショット | `browser_take_screenshot` | 作成結果が表示される |
| 3 | localStorageを全消去 | `browser_evaluate` function="() => localStorage.clear()" | localStorage消去 |
| 4 | ページをリロード | `browser_navigate` (同一URL) | - |
| 5 | リロード後の画面をスクリーンショット | `browser_take_screenshot` | データがAPIから再取得され表示される |

**手順(パターンB: バックエンド停止テストの場合):**

| # | 操作 | 方法 | 期待結果 |
|---|------|------|---------|
| 1 | バックエンドサーバーを停止する | プロセス停止 | サーバー停止 |
| 2 | UIから保存操作を行う | Playwright MCP | エラーメッセージが表示される |
| 3 | エラー画面をスクリーンショット | `browser_take_screenshot` | エラー表示の証跡 |
| 4 | バックエンドサーバーを再起動する | プロセス起動 | サーバー復旧 |

**手順(パターンC: 不正トークンテストの場合):**

| # | 操作 | Playwright コマンド | 期待結果 |
|---|------|-------------------|---------|
| 1 | 認証トークンを無効化 | `browser_evaluate` function="() => { ... }" | トークン無効化 |
| 2 | UIから保存操作を行う | `browser_click` | 認証エラーが表示される |
| 3 | エラー画面をスクリーンショット | `browser_take_screenshot` | エラー表示の証跡 |

**エビデンス:**

| エビデンス種別 | 取得方法 | 保存先 |
|--------------|---------|--------|
| 操作前スクリーンショット | `browser_take_screenshot` | `evidence/ST-DST-001/before.png` |
| 操作後スクリーンショット | `browser_take_screenshot` | `evidence/ST-DST-001/after.png` |
| 必須スクリーンショット | `browser_take_screenshot` | `mandatory-screenshots/destructive-test-001.png` |

---

## 5. 画面カバレッジマトリクス

| 画面名 | 表示 | 入力 | 遷移 | 権限(ADMIN) | 権限(USER) | 権限(VIEWER) |
|--------|:----:|:----:|:----:|:----------:|:----------:|:-----------:|
| [画面1] | - | - | - | - | - | - |
| [画面2] | - | - | - | - | - | - |

---

## 6. 要件トレーサビリティ

| 要件ID | ユースケースID | テストケースID | カバー状態 |
|--------|--------------|--------------|:---------:|
| [REQ-001] | [UC-001] | ST-FNC-001 | - |
| [REQ-002] | [UC-002] | ST-FNC-002, ST-FNC-003 | - |

> Phase 2 `10_RTM.md`(要件トレーサビリティマトリクス)と整合していること。

---

## 7. テストケースサマリー

| 種別 | ID範囲 | ケース数 | うちCUD操作 |
|------|--------|:--------:|:----------:|
| 機能テスト | ST-FNC-xxx | X | X |
| パフォーマンス | ST-PRF-xxx | X | - |
| セキュリティ | ST-SEC-xxx | X | - |
| 回復性 | ST-RCV-xxx | X | - |
| 破壊テスト | ST-DST-xxx | X (最低1件) | - |
| **合計** | | **X** | **X** |

### テスト結果集計(テスト実行後に記入)

| 結果 | 件数 | 備考 |
|------|:----:|------|
| PASS | - | |
| FAIL | - | |
| BLOCKED | **0件であること** | BLOCKEDテストは許容しない。原因を解消してから再実行すること。 |
| 未実施 | - | |
| **合計** | **X** | |

> **BLOCKED 0件ルール**: テスト環境の問題等でBLOCKEDとなったテストケースは、原因を解消した上で必ず再実行すること。BLOCKEDのまま完了報告することは禁止。

---

## 付録A. 記入例（テストケースの具体性基準）

> **重要**: 以下の記入例は「このレベルの具体性が最低限必要」という基準を示す。
> プレースホルダー（`[操作1]`、`[入力値]`等）をそのまま残してはならない。

---

### A-1. NG例（抽象的すぎる ← 禁止）

```markdown
### ST-FNC-001 -- 取引先登録テスト

| # | 操作 | Playwright コマンド | 入力データ | 期待結果 |
|---|------|-------------------|-----------|---------|
| 1 | 画面を開く | browser_navigate | URL | 画面が表示される |
| 2 | データを入力 | browser_fill_form | テストデータ | 入力される |
| 3 | 保存する | browser_click | - | 保存される |
| 4 | 結果確認 | browser_snapshot | - | 正しい |
```

**なぜNG**: 「URL」「テストデータ」「保存される」「正しい」では何も検証できない。Playwright MCPの具体的なrefやfield定義、URLパス、入力値、画面上の期待表示がすべて不明。

---

### A-2. OK例 -- 機能テスト: 取引先新規登録（CUD: Create）

```markdown
### ST-FNC-001 -- 取引先の新規登録

| 項目 | 内容 |
|------|------|
| テストケースID | ST-FNC-001 |
| テスト観点 | CRUD - Create |
| 優先度 | High |
| 前提条件 | 管理者ユーザーでログイン済み、取引先一覧画面表示中 |
| **使用ツール** | **Playwright MCP** |
| **検証強度レベル** | **Level 4**（CUD操作: Create） |
| 要件トレース | REQ-ACC-001 / UC-ACC-01 |

**手順:**

| # | 操作 | Playwright コマンド | 入力データ | 期待結果 |
|---|------|-------------------|-----------|---------|
| 1 | 取引先一覧画面へ遷移 | `browser_navigate` url="http://localhost:3000/accounts" | - | 取引先一覧テーブルが表示され、「新規作成」ボタンが存在する |
| 2 | 「新規作成」ボタンをクリック | `browser_click` ref="新規作成"ボタンのref値 | - | 取引先作成フォームがモーダルまたは新画面で表示される。name, industry, phone フィールドが空欄で存在する |
| 3 | フォームに入力 | `browser_fill_form` fields=[{name:"取引先名", type:"textbox", value:"株式会社サンプル"}, {name:"業種", type:"combobox", value:"IT"}, {name:"電話番号", type:"textbox", value:"03-9999-8888"}] | name="株式会社サンプル", industry="IT", phone="03-9999-8888" | 各フィールドに値が正しく入力されている |
| 4 | 「保存」ボタンをクリック | `browser_click` ref="保存"ボタンのref値 | - | 「保存しました」または「登録しました」のトースト/メッセージが表示される |
| 5 | ネットワークログ確認 | `browser_network_requests` includeStatic=false | - | `POST /api/accounts` が送信され、ステータス `201` で完了している |
| 6 | ページリロード | `browser_navigate` url="http://localhost:3000/accounts" | - | 取引先一覧画面が再表示される |
| 7 | リロード後のスクリーンショット | `browser_take_screenshot` filename="mandatory-screenshots/after-reload-create-account.png" | - | 一覧テーブル内に「株式会社サンプル」が行として表示されている |
| 8 | リロード後の一覧確認 | `browser_snapshot` | - | snapshot内に「株式会社サンプル」「IT」のテキストが存在する |

**CUD操作の追加検証手順:**

| # | 検証ステップ | 確認方法 | 期待結果 | 結果 |
|---|------------|---------|---------|:----:|
| S2 | 即時確認 | Step 4: トースト表示 + snapshot で一覧に行追加 | 「保存しました」表示 + 一覧に「株式会社サンプル」行 | - |
| S3 | リロード検証 | Step 6-8: リロード後にsnapshotで「株式会社サンプル」存在確認 | リロード後も一覧に表示されている（消えていない） | - |
| S4 | APIリクエスト検証 | Step 5: network_requestsで POST /api/accounts を確認 | POST /api/accounts → 201 Created | - |
| S5 | レスポンス検証 | Step 5: レスポンスに id, name フィールドが含まれる | `{ "id": "...", "name": "株式会社サンプル" }` | - |

**エビデンス:**

| エビデンス種別 | 取得方法 | 保存先 |
|--------------|---------|--------|
| 操作後スクリーンショット | `browser_take_screenshot` | `evidence/ST-FNC-001/after-create.png` |
| リロード後スクリーンショット | `browser_take_screenshot` | `evidence/ST-FNC-001/after-reload.png` + `mandatory-screenshots/after-reload-create-account.png` |
| ネットワークログ | `browser_network_requests` | `evidence/ST-FNC-001/network.txt` |
```

---

### A-3. OK例 -- 機能テスト: 取引先削除（CUD: Delete）

```markdown
### ST-FNC-003 -- 取引先の削除

| 項目 | 内容 |
|------|------|
| テストケースID | ST-FNC-003 |
| テスト観点 | CRUD - Delete |
| 優先度 | High |
| 前提条件 | 「株式会社サンプル」が一覧に存在、管理者でログイン済み |
| **使用ツール** | **Playwright MCP** |
| **検証強度レベル** | **Level 4**（CUD操作: Delete） |

**手順:**

| # | 操作 | Playwright コマンド | 入力データ | 期待結果 |
|---|------|-------------------|-----------|---------|
| 1 | 「株式会社サンプル」行の「削除」ボタンをクリック | `browser_click` ref=該当行の削除ボタン | - | 確認ダイアログ「本当に削除しますか？」が表示される |
| 2 | 確認ダイアログで「OK」 | `browser_handle_dialog` accept=true | - | ダイアログが閉じ、「削除しました」トースト表示 |
| 3 | ネットワークログ確認 | `browser_network_requests` | - | `DELETE /api/accounts/{id}` が 200 または 204 で完了 |
| 4 | ページリロード | `browser_navigate` url="http://localhost:3000/accounts" | - | 取引先一覧が再表示される |
| 5 | リロード後のスクリーンショット | `browser_take_screenshot` filename="mandatory-screenshots/after-reload-delete-account.png" | - | 一覧から「株式会社サンプル」が消えている |
| 6 | リロード後の一覧確認 | `browser_snapshot` | - | snapshot内に「株式会社サンプル」が**存在しない** |

**FAIL条件（Sales Quest教訓）:**

| # | 状況 | 判定 | 理由 |
|---|------|:----:|------|
| 1 | 「削除しました」トーストが出たが、リロード後に復活 | **FAIL** | APIが呼ばれていない（FEのみの削除） |
| 2 | ネットワークログにDELETEリクエストがない | **FAIL** | FEがlocalStorageやstateからのみ削除している |
| 3 | DELETEリクエストが500エラーだがUIは成功表示 | **FAIL** | エラーハンドリング不備 |
```

---

### A-4. OK例 -- 破壊テスト: localStorage消去

```markdown
### ST-DST-001 -- localStorage消去テスト（取引先データ）

| 項目 | 内容 |
|------|------|
| テストケースID | ST-DST-001 |
| テスト観点 | パターンA: FEがlocalStorageに依存していないことの確認 |
| 優先度 | High |
| 前提条件 | 取引先「株式会社テスト破壊」を正常に作成済み |
| **使用ツール** | **Playwright MCP + browser_evaluate** |
| **検証強度レベル** | **Level 5** |

**手順:**

| # | 操作 | Playwright コマンド | 期待結果 |
|---|------|-------------------|---------|
| 1 | 取引先一覧画面で「株式会社テスト破壊」が表示されていることを確認 | `browser_snapshot` | 「株式会社テスト破壊」がsnapshot内に存在する |
| 2 | 操作前スクリーンショット取得 | `browser_take_screenshot` filename="evidence/ST-DST-001/before-clear.png" | 「株式会社テスト破壊」が表示された画面 |
| 3 | localStorageを全消去 | `browser_evaluate` function="() => { const count = localStorage.length; localStorage.clear(); return count + ' items cleared'; }" | localStorageのアイテム数 + 消去完了 |
| 4 | ページリロード | `browser_navigate` url="http://localhost:3000/accounts" | 一覧画面が再表示される |
| 5 | リロード後スクリーンショット取得 | `browser_take_screenshot` filename="mandatory-screenshots/destructive-test-001.png" | - |
| 6 | リロード後の一覧確認 | `browser_snapshot` | 「株式会社テスト破壊」がsnapshot内に**まだ存在する**（APIから再取得されたため） |

**FAIL条件:**

| # | 状況 | 判定 | 意味 |
|---|------|:----:|------|
| 1 | リロード後に「株式会社テスト破壊」が消失 | **FAIL** | **FEがlocalStorageのみに保存しており、BEのAPIを呼んでいない（Sales Quest再発）** |
| 2 | リロード後にエラー画面が表示 | **FAIL** | セッション/トークン管理がlocalStorage依存 |
| 3 | リロード後にデータが表示される | **PASS** | データがAPIから正常に再取得された |
```

---

### A-5. 具体性チェックリスト（全テストケースに適用）

> テストケース作成後、全ケースが以下を満たすことを確認すること。
> 1つでも「いいえ」があるテストケースは**書き直し**。

| # | チェック項目 | 基準 |
|---|------------|------|
| 1 | URLが具体的か | `http://localhost:3000/accounts` のような完全URL（`[URL]`は不可） |
| 2 | Playwrightコマンドのパラメータが書かれているか | `browser_fill_form` の fields 配列に name, type, value が全て指定されている |
| 3 | 入力値が具体的か | `"株式会社サンプル"` のような実際の値（`[入力値]`は不可） |
| 4 | 期待結果が画面上で確認可能な形か | 「snapshot内に'株式会社サンプル'が存在する」のように具体テキスト指定 |
| 5 | ネットワーク検証でエンドポイントとステータスコードが書かれているか | `POST /api/accounts → 201` のように具体的 |
| 6 | CUD操作でリロード後のスクリーンショットパスが書かれているか | `mandatory-screenshots/after-reload-*.png` 形式 |
| 7 | FAIL条件がSales Quest教訓を含んでいるか（CUD操作の場合） | 「リロード後にデータ消失→FAIL」が明記されている |
| 8 | テスト観点カタログの該当カテゴリを網羅しているか | 機能タイプに応じた必須カテゴリの観点がカバーされている |

---

### A-6. OK例 -- 検索画面テスト（カタログカテゴリ5: 検索・フィルタ）

> テスト観点カタログ カテゴリ5 の観点を画面テストとして設計する例。

```markdown
### ST-FNC-010 -- 取引先検索画面テスト

| 項目 | 内容 |
|------|------|
| テストケースID | ST-FNC-010 |
| テスト観点 | 検索条件入力 → 件数確認 → 表示内容確認 |
| 優先度 | High |
| 前提条件 | テストデータ5件投入済み、管理者でログイン済み |
| **使用ツール** | **Playwright MCP** |
| **検証強度レベル** | **Level 2**（参照系） |
| 要件トレース | REQ-SEARCH-001 |

**テストデータ（前提）:**
ID=1: 株式会社AAA (IT/東京), ID=2: 株式会社BBB (IT/大阪), ID=3: 合同会社CCC (製造/東京), ID=4: 株式会社DDD (製造/名古屋), ID=5: 株式会社AAAサービス (サービス/東京)

**手順:**

| # | 操作 | Playwright コマンド | 入力データ | 期待結果 |
|---|------|-------------------|-----------|---------|
| 1 | 取引先一覧画面へ遷移 | `browser_navigate` url="http://localhost:3000/accounts" | - | 一覧に5件表示、検索パネルが存在 |
| 2 | 「業種」プルダウンで「IT」を選択 | `browser_select_option` ref=業種プルダウン values=["IT"] | industry="IT" | プルダウンに「IT」が選択されている |
| 3 | 「検索」ボタンをクリック | `browser_click` ref=検索ボタン | - | 一覧が絞り込まれる |
| 4 | 件数確認 | `browser_snapshot` | - | 件数表示が「2件」、「株式会社AAA」「株式会社BBB」のみ表示 |
| 5 | 「株式会社DDD」が表示されていないこと確認 | `browser_snapshot` | - | snapshot内に「株式会社DDD」が**存在しない** |
| 6 | 検索条件クリア | `browser_click` ref=クリアボタン | - | 一覧が5件に戻る |
| 7 | 0件検索テスト | `browser_select_option` ref=業種プルダウン values=["金融"] → 検索 | industry="金融" | 「該当データがありません」メッセージ表示、件数表示「0件」 |

**スクリーンショット:**
| エビデンス | 保存先 |
|-----------|--------|
| IT絞り込み結果 | `evidence/ST-FNC-010/search-result-it.png` |
| 0件結果 | `evidence/ST-FNC-010/search-result-zero.png` |
```

---

### A-7. OK例 -- レポート画面テスト（カタログカテゴリ6: 集計）

```markdown
### ST-FNC-020 -- 月次売上レポート画面テスト

| 項目 | 内容 |
|------|------|
| テストケースID | ST-FNC-020 |
| テスト観点 | 集計表示値と手計算値の一致 |
| 優先度 | High |
| 前提条件 | 売上明細4件投入済み（案件A:¥100,000, B:¥200,000, C:¥150,000, D:¥300,000） |
| **使用ツール** | **Playwright MCP** |
| **検証強度レベル** | **Level 2**（参照系） |

**手計算値（2024年1月分）:**
- 合計: ¥100,000 + ¥200,000 + ¥150,000 = **¥450,000**
- 新規: ¥300,000, 既存: ¥150,000
- 件数: **3件**, 平均: **¥150,000**

**手順:**

| # | 操作 | Playwright コマンド | 入力データ | 期待結果 |
|---|------|-------------------|-----------|---------|
| 1 | レポート画面へ遷移 | `browser_navigate` url="http://localhost:3000/reports/sales" | - | レポート画面が表示される |
| 2 | 期間選択 | `browser_select_option` ref=期間 values=["2024-01"] | period="2024-01" | 「2024年1月」が選択されている |
| 3 | 「集計」ボタンクリック | `browser_click` ref=集計ボタン | - | 集計結果が表示される |
| 4 | 合計値確認 | `browser_snapshot` | - | 「売上合計」欄に「¥450,000」と表示 |
| 5 | 件数確認 | `browser_snapshot` | - | 「件数」欄に「3件」と表示 |
| 6 | 平均確認 | `browser_snapshot` | - | 「平均」欄に「¥150,000」と表示 |
| 7 | 内訳確認 | `browser_snapshot` | - | 「新規: ¥300,000」「既存: ¥150,000」と表示 |
| 8 | 内訳合計=合計の検証 | - | - | ¥300,000 + ¥150,000 = ¥450,000（合計と一致） |
```

---

### A-8. OK例 -- 画面間データ連携テスト（カタログカテゴリ12: 画面間連携）

```markdown
### ST-FNC-030 -- 案件登録→ダッシュボード反映テスト

| 項目 | 内容 |
|------|------|
| テストケースID | ST-FNC-030 |
| テスト観点 | 画面間データ連携（登録→ダッシュボード更新） |
| 優先度 | High |
| 前提条件 | ログイン済み、ダッシュボードに「進行中案件: 5件」と表示 |
| **使用ツール** | **Playwright MCP** |
| **検証強度レベル** | **Level 3**（CUD操作: Create） |

**手順:**

| # | 操作 | Playwright コマンド | 入力データ | 期待結果 |
|---|------|-------------------|-----------|---------|
| 1 | ダッシュボード確認 | `browser_navigate` url="http://localhost:3000/dashboard" | - | 「進行中案件: 5件」と表示（事前状態記録） |
| 2 | スクリーンショット（事前） | `browser_take_screenshot` filename="evidence/ST-FNC-030/before.png" | - | 5件の状態を記録 |
| 3 | 案件一覧画面に遷移 | `browser_navigate` url="http://localhost:3000/deals" | - | 案件一覧表示 |
| 4 | 「新規作成」→フォーム入力→「保存」 | `browser_click` + `browser_fill_form` + `browser_click` | name="新規テスト案件", amount=500000 | 「保存しました」トースト |
| 5 | ネットワーク確認 | `browser_network_requests` | - | `POST /api/deals → 201` |
| 6 | ダッシュボードに戻る | `browser_navigate` url="http://localhost:3000/dashboard" | - | ダッシュボード表示 |
| 7 | 件数確認 | `browser_snapshot` | - | 「進行中案件: **6件**」に更新（5件→6件） |
| 8 | リロード後確認 | `browser_navigate` url="http://localhost:3000/dashboard" | - | リロード後も「6件」のまま |
| 9 | スクリーンショット（事後） | `browser_take_screenshot` filename="mandatory-screenshots/after-reload-dashboard.png" | - | 6件の状態を記録 |

**FAIL条件:**

| # | 状況 | 判定 | 意味 |
|---|------|:----:|------|
| 1 | ダッシュボードが5件のまま | **FAIL** | 画面間連携が実装されていない |
| 2 | リロード後に5件に戻る | **FAIL** | FEのキャッシュのみで更新されていた |
```

---

### A-9. OK例 -- ブラウザバック/二重送信テスト（カタログカテゴリ3: 画面遷移・操作）

```markdown
### ST-FNC-040 -- ブラウザバック/二重送信防止テスト

| 項目 | 内容 |
|------|------|
| テストケースID | ST-FNC-040 |
| テスト観点 | 画面遷移の安全性（ブラウザバック + 二重送信防止） |
| 優先度 | Medium |
| 前提条件 | ログイン済み、取引先作成フォーム表示中 |
| **使用ツール** | **Playwright MCP** |
| **検証強度レベル** | **Level 3** |

**テスト1: 登録完了後のブラウザバック**

| # | 操作 | Playwright コマンド | 期待結果 |
|---|------|-------------------|---------|
| 1 | 取引先作成フォームに入力 | `browser_fill_form` fields=[{name:"取引先名", value:"バックテスト社"}] | フォーム入力済み |
| 2 | 「保存」クリック | `browser_click` ref=保存ボタン | 「保存しました」トースト + 一覧に遷移 |
| 3 | ネットワーク確認 | `browser_network_requests` | `POST /api/accounts → 201` |
| 4 | ブラウザバック | `browser_navigate_back` | 前の画面に遷移 |
| 5 | 再度「保存」を試行 | `browser_click` ref=保存ボタン（存在する場合） | 二重登録されない（409 or ボタン非活性 or 空フォーム） |
| 6 | 一覧で件数確認 | `browser_navigate` url="http://localhost:3000/accounts" | 「バックテスト社」が**1件のみ**（2件ではない） |

**テスト2: 保存ボタン連打**

| # | 操作 | Playwright コマンド | 期待結果 |
|---|------|-------------------|---------|
| 1 | フォーム入力 | `browser_fill_form` | 入力済み |
| 2 | 保存ボタンを素早く2回クリック | `browser_click` + `browser_click` | 1件のみ登録 |
| 3 | ネットワーク確認 | `browser_network_requests` | POSTリクエストが1回のみ |
| 4 | 一覧確認 | `browser_snapshot` | 登録データが**1件のみ** |
```
