# 外部フレームワーク連携スキル

> **対象**: オーケストレーター（親Claude）
> **目的**: 別のClaude Codeベースフレームワークにタスクを委譲する

---

## 概要

NickQ-system から外部フレームワーク（NickQ-prototype, NickQ-dev）にタスクを委譲し、結果を受け取る手順を定義する。

### 対応タスク種別

| タスク種別 | フレームワーク | 呼び出しタイミング |
|-----------|---------------|------------------|
| プロトタイプ作成 | NickQ-prototype | Phase 3 Step 17 |
| システム開発 | NickQ-dev | Phase 5 |
| システム修正 | NickQ-dev | 開発以降 |

---

## 前提条件

### 設定ファイル

`.claude/config/external-frameworks.json` に連携先フレームワークが設定されていること。

```json
{
  "frameworks": {
    "NickQ-prototype": {
      "enabled": true,
      "source": {
        "type": "local",
        "localPath": "C:\\Users\\吉沢耕太\\Desktop\\claude\\NickQ-prototype"
      }
    }
  }
}
```

### 外部フレームワーク要件

連携先フレームワークに以下のファイルが存在すること：

- `.claude/rules/task-receiver.md` - タスク受信ルール
- `.claude/scripts/output-result.js` - 結果出力スクリプト

---

## 実行手順

### Step 1: 実行モード判定

1. `.claude/config/external-frameworks.json` を読み込む
2. 対象フレームワークの `enabled` 値を確認
   - `true` → 外部フレームワーク使用（Step 2 へ）
   - `false` または設定なし → 従来スキル使用（フォールバック）

```javascript
// 判定ロジック
const config = require('.claude/config/external-frameworks.json');
const framework = config.frameworks['NickQ-prototype'];

if (framework && framework.enabled) {
  // 外部フレームワーク使用
} else {
  // 従来スキル使用（フォールバック）
}
```

### Step 2: タスク指示書作成

`.task-handoff/` フォルダにタスク指示書を作成する。

```markdown
# タスク指示書

## メタデータ
- タスクID: Task-EXT-001
- 発行元: NickQ-system
- タスク種別: prototype
- タイムアウト: 600000

## タスク内容
[具体的な作業内容を記載]

## コンテキストファイル
以下のファイルを参照してプロトタイプを作成すること（絶対パスで指定）:
- phase1-構想策定/3_承認済み成果物/01_プロジェクト憲章.md
- phase2-要件定義/3_承認済み成果物/07_画面要求一覧.md
- phase3-基本設計/3_承認済み成果物/05_画面仕様書.md
- phase3-基本設計/3_承認済み成果物/03_画面遷移図.md
- phase3-基本設計/3_承認済み成果物/07_API基本仕様書.md

## グローバルナビゲーション構造（必須）
以下のメニュー構成をSidebar.tsxに正確に実装すること。メニュー項目の追加・削除・順序変更は禁止。
※ 画面遷移図のナビゲーション構造定義セクションからそのまま転記すること。

| 順序 | アイコン | ラベル | リンク先 | 表示条件 |
|------|---------|--------|---------|---------|
| [画面遷移図から転記] | | | | |

## URL体系（必須）
以下のURL体系をapp/ルーティングに正確に反映すること。
※ 画面遷移図のURL一覧からそのまま転記すること。独自のURL体系を作らない。

| 画面ID | URL | 画面名 |
|--------|-----|--------|
| [画面遷移図から転記] | | |

## 成果物
| パス | 説明 |
|------|------|
| projects/{slug}/src/components/*.tsx | UIコンポーネント |
| projects/{slug}/src/templates/*.tsx | 画面テンプレート |

## 完了条件
- [ ] 全画面のプロトタイプが作成されている
- [ ] npm run build が成功する
- [ ] npm run test が成功する
- [ ] ブラウザで動作確認が完了している
```

### Step 3: 外部フレームワーク呼び出し

```bash
node .claude/scripts/invoke-external-framework.js \
  --framework NickQ-prototype \
  --task .task-handoff/Task-EXT-001.md
```

### Step 4: 結果検証

`projects/{slug}/.tasks/Task-EXT-001/result.json`（新方式）または `.task-results/Task-EXT-001.json`（レガシー）の内容を確認する。

```json
{
  "taskId": "Task-EXT-001",
  "status": "completed",
  "artifacts": [
    "プロトタイプ/src/components/LoginForm.tsx",
    "プロトタイプ/src/templates/DashboardTemplate.tsx"
  ],
  "summary": "全12画面のプロトタイプを作成しました",
  "errors": [],
  "warnings": []
}
```

#### 検証チェックリスト

| チェック項目 | 検証方法 |
|-------------|---------|
| ステータスが completed | `status === 'completed'` |
| 成果物が存在 | `artifacts.length > 0` |
| エラーなし | `errors.length === 0` |

### Step 5: 成果物取り込み

外部フレームワークの成果物をプロジェクトに取り込む。

```bash
# プロトタイプの場合
cp -r [外部FWパス]/プロトタイプ/* [プロジェクト]/プロトタイプ/

# 開発の場合
cp -r [外部FWパス]/src/* [プロジェクト]/src/
```

### Step 6: WBS更新

タスク完了をWBSに反映する。

---

## フォールバック戦略

以下の場合は従来スキルにフォールバックする：

| 条件 | フォールバック先 |
|------|----------------|
| 設定ファイルが存在しない | 従来スキル |
| フレームワークが無効化 | 従来スキル |
| タイムアウト発生 | 従来スキル（再試行なし） |
| エラー発生 | 従来スキル |

### フォールバック手順

1. エラーログを記録
2. 従来スキルを読み込み
   - プロトタイプ: `prototype-framework/SKILL.md`
   - 開発: `system-development/SKILL.md`
3. 従来手順で実行

---

## タスク指示書作成チェックリスト（NickQ-dev 向け・必須）

NickQ-dev にタスクを投入する前に、以下を全て確認すること。

### コンテキストファイル完全性
- [ ] Phase 3: 基本設計書（システム構成図、方式設計書、画面仕様書、API基本仕様書等）
- [ ] Phase 3: テスト基本設計（12_テスト基本設計.md）
- [ ] Phase 4: 詳細設計書（API詳細仕様、DB詳細設計、画面詳細仕様等）
- [ ] Phase 4: UT仕様（16_UT仕様.md）
- [ ] Phase 4: 移行仕様（17, 18, 20, 21）※移行対象がある場合のみ
- [ ] テスト仕様書テンプレート（結合テスト仕様書.md、システムテスト仕様書.md）

### 完了条件の記載
- [ ] フルパイプライン実行（Step 1-7、Gate 5-1〜5-8）が明記されている
- [ ] 結合テスト（ITa/ITb）要件が含まれている
- [ ] システムテスト（Playwright MCP）要件が含まれている
- [ ] mandatory-screenshots 要件（3枚以上）が含まれている
- [ ] データ移行要件が含まれている（※該当する場合）

### NickQ-dev 結果受領後
- [ ] result.status が "completed"（"partial" なら再投入が必要）
- [ ] testResults.totalTests > 0（テストが実行されている）
- [ ] qualityGate.passed === true
- [ ] qualityGate.checks に gate1-gate8 の 8 項目がある（3 項目以下 = パイプライン不完全の疑い）
- [ ] coverage データが存在する

---

## タスク種別別詳細

### プロトタイプ作成（Phase 3）

**入力ファイル**:

| フェーズ | ファイル |
|---------|---------|
| Phase 1 | 01_プロジェクト憲章.md, 02_ペルソナシート.md |
| Phase 2 | 03_ユーザージャーニーマップ.md, 04_ユーザーフロー図.md, 06_機能要求一覧.md, 07_画面要求一覧.md, 08_UIデザイン方針.md, 11_データ要求一覧.md |
| Phase 3 | 03_画面遷移図.md, 04_権限マトリクス.md, 05_画面仕様書.md, 07_API基本仕様書.md |

**出力ディレクトリ**: `プロトタイプ/`

**タイムアウト**: 600000ms（10分）

### システム開発（Phase 5）

**入力ファイル**:
- 詳細設計書一式
- API仕様書
- The Mesh仕様書

**出力ディレクトリ**: `src/`

**タイムアウト**: 900000ms（15分）

### システム修正（開発以降）

**入力ファイル**:
- 変更管理ファイル
- 既存コード
- 修正仕様

**タイムアウト**: 600000ms（10分）

---

## トラブルシューティング

### エラー: 設定ファイルが見つかりません

```
解決策: .claude/config/external-frameworks.json を作成する
```

### エラー: フレームワークが無効化されています

```
解決策: external-frameworks.json の enabled を true に変更
```

### エラー: ローカルパスが存在しません

```
解決策:
1. localPath の値を確認
2. フレームワークが正しい場所にクローンされているか確認
3. GitHub URL からクローンする場合は source.type を "github" に変更
```

### エラー: タイムアウト

```
解決策:
1. timeout 値を増やす
2. タスクを分割して再実行
3. 従来スキルでフォールバック
```

### エラー: 結果ファイルが見つかりません

```
原因: 外部フレームワークが output-result.js を実行していない
解決策:
1. 外部フレームワークに task-receiver.md が設定されているか確認
2. output-result.js が存在するか確認
3. 手動で結果ファイルを作成
```

---

## 関連ファイル

| ファイル | 説明 |
|---------|------|
| `.claude/config/external-frameworks.json` | 連携設定 |
| `.claude/scripts/invoke-external-framework.js` | 呼び出しスクリプト |
| `.task-handoff/` | タスク指示書格納フォルダ |
| `.task-results/` | 結果JSON格納フォルダ |
| `.claude/templates/task-receiver.md` | 被呼び出し側用テンプレート |
| `.claude/templates/output-result.js` | 被呼び出し側用スクリプト |

---

## コマンドリファレンス

```bash
# ヘルプ表示
node .claude/scripts/invoke-external-framework.js --help

# 同一画面で実行（出力が流れる）
node .claude/scripts/invoke-external-framework.js \
  --framework NickQ-prototype \
  --task .task-handoff/Task-EXT-001.md

# 別ウィンドウで実行（バックグラウンド）
node .claude/scripts/invoke-external-framework.js \
  --framework NickQ-prototype \
  --task .task-handoff/Task-EXT-001.md \
  --new-window

# 別ウィンドウで実行し、完了を待つ
node .claude/scripts/invoke-external-framework.js \
  --framework NickQ-prototype \
  --task .task-handoff/Task-EXT-001.md \
  --new-window --wait

# 結果確認のみ（別ウィンドウ実行後に使用）
node .claude/scripts/invoke-external-framework.js \
  --framework NickQ-prototype \
  --task .task-handoff/Task-EXT-001.md \
  --check-result

# ドライラン（実行せず確認のみ）
node .claude/scripts/invoke-external-framework.js \
  --framework NickQ-prototype \
  --task .task-handoff/Task-EXT-001.md \
  --dry-run

# タイムアウト指定
node .claude/scripts/invoke-external-framework.js \
  --framework NickQ-dev \
  --task .task-handoff/Task-DEV-001.md \
  --timeout 1200000
```

---

## 画面モードの選択

| オプション | 動作 | ユースケース |
|-----------|------|-------------|
| （なし） | 同一画面で実行、出力が流れる | 処理を見守りたい時 |
| `--new-window` | 別ウィンドウで実行、すぐ戻る | 並行作業したい時 |
| `--new-window --wait` | 別ウィンドウで実行、完了まで待つ | 画面は分けたいが同期したい時 |

### 別ウィンドウ実行時の結果確認

```bash
# 別ウィンドウで実行
node .claude/scripts/invoke-external-framework.js \
  -f NickQ-prototype -t .task-handoff/Task-EXT-001.md --new-window

# ... 別ウィンドウで処理が進む ...

# 完了後、結果を確認
node .claude/scripts/invoke-external-framework.js \
  -f NickQ-prototype -t .task-handoff/Task-EXT-001.md --check-result
```

