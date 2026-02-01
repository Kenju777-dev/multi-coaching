# 外部フレームワーク連携テスト統合 詳細設計書

| 項目 | 内容 |
|------|------|
| 作成日 | 2026-02-01 |
| 版数 | 1.0 |
| 目的 | NickQ-devで結合テスト・システムテストを品質保証付きで実行する連携設計 |

---

## 1. 概要

### 1.1 背景と課題

| 現状の課題 | 詳細 |
|-----------|------|
| テスト品質の不一致 | NickQ-devの自動生成テスト仕様書（17-42行）とNickQ-systemの詳細テンプレート（389-617行）に大きな差 |
| テスト信頼性の欠如 | NickQ-devのL4/L5テストは「ユニットテストの拡張」であり、業務シナリオベースの検証ではない |
| バグ管理機能の不在 | NickQ-devにバグ管理（Open→Fixed→Verified→Closed）のループがない |
| エビデンス検証の欠如 | mandatory-screenshots等の機械的検証がNickQ-devで未実装 |
| 修正フローの未定義 | テストでバグ発見後の修正→再テストフローが定義されていない |

### 1.2 設計方針

```
【原則】テスト仕様はNickQ-system、テスト実行はNickQ-dev

NickQ-system（品質管理）          NickQ-dev（開発・テスト実行）
┌────────────────────┐           ┌────────────────────┐
│ 1. テスト仕様書作成  │           │                    │
│    （詳細テンプレート）│    ──→   │ 2. 仕様書を受領     │
│                    │           │                    │
│ 3. 移行データ作成   │    ──→   │ 4. 移行データ受領   │
│                    │           │                    │
│ 5. タスク委譲      │    ──→   │ 6. TDD開発         │
│                    │           │                    │
│                    │           │ 7. 結合テスト実行   │
│                    │           │    （仕様書に従う）  │
│                    │           │                    │
│                    │           │ 8. バグ管理        │
│                    │           │    （修正→再テスト）│
│                    │           │                    │
│                    │           │ 9. システムテスト   │
│                    │           │    （仕様書に従う）  │
│                    │           │                    │
│ 10. エビデンス検証  │    ←──   │ 11. 成果物出力     │
│     （Gate 5-B）    │           │                    │
│                    │           │                    │
│ 12. deliverables/  │           │                    │
│     へコピー        │           │                    │
└────────────────────┘           └────────────────────┘
```

---

## 2. ファイル構造設計

### 2.1 NickQ-system → NickQ-dev ハンドオフ構造

タスク委譲時にNickQ-devへ渡すファイル群：

```
.task-handoff/Task-EXT-XXX/
├── task-instruction.md          ← タスク指示書（拡張版）
├── specs/
│   ├── 結合テスト仕様書.md       ← NickQ-systemで作成済み
│   └── システムテスト仕様書.md   ← NickQ-systemで作成済み
├── test-data/
│   ├── 移行データ/               ← システムテスト用（存在する場合）
│   │   ├── master/
│   │   └── transaction/
│   └── システムテストデータ/     ← 移行データがない場合
│       └── ...
└── context/
    ├── 要件定義書.md             ← 参照用
    ├── 基本設計書.md             ← 参照用
    └── 詳細設計書.md             ← 参照用
```

### 2.2 NickQ-dev → NickQ-system 成果物構造

NickQ-devが出力する成果物：

```
.task-results/Task-EXT-XXX/
├── Task-EXT-XXX.json             ← 結果JSON（拡張版）
├── src/                          ← ソースコード
│   └── ...
├── tests/                        ← ユニットテスト（L1-L3）
│   └── ...
├── test-results/
│   ├── 結合テスト/
│   │   ├── 結合テスト結果報告書.md
│   │   ├── evidence/
│   │   │   └── IT-XXX-001/
│   │   │       └── *.png
│   │   └── バグ一覧.md
│   └── システムテスト/
│       ├── システムテスト結果報告書.md
│       ├── evidence/
│       │   ├── mandatory-screenshots/  ← Gate 5-B検証対象
│       │   │   ├── root.png
│       │   │   ├── login-page.png
│       │   │   └── after-login.png
│       │   └── ST-FNC-001/
│       │       └── *.png
│       └── バグ一覧.md
└── .mesh/                        ← The Mesh使用証跡
    └── specs/
```

---

## 3. タスク指示書フォーマット（拡張版）

### 3.1 拡張タスク指示書

```markdown
# タスク指示書

## メタデータ
- タスクID: Task-EXT-XXX
- 発行元: NickQ-system
- タスク種別: development
- タイムアウト: 3600000
- **テスト実行モード**: full  ← 新規追加

## テスト実行設定
| 項目 | 設定値 | 備考 |
|------|--------|------|
| 結合テスト | 必須 | specs/結合テスト仕様書.md に従う |
| システムテスト | 必須 | specs/システムテスト仕様書.md に従う |
| バグ管理 | 必須 | バグ一覧.md形式で管理 |
| 品質ゲート | Critical=0, Major=0 | テスト完了条件 |

## ハンドオフファイル
| ファイル | パス | 用途 |
|---------|------|------|
| 結合テスト仕様書 | specs/結合テスト仕様書.md | 結合テスト実行の根拠 |
| システムテスト仕様書 | specs/システムテスト仕様書.md | システムテスト実行の根拠 |
| 移行データ | test-data/移行データ/ | システムテスト用データ |
| 要件定義書 | context/要件定義書.md | 参照用 |

## タスク内容
[具体的な開発内容]

## 成果物
| パス | 説明 |
|------|------|
| src/xxx.ts | [説明] |
| test-results/結合テスト/ | 結合テスト結果一式 |
| test-results/システムテスト/ | システムテスト結果一式 |

## 完了条件
- [ ] 全ユニットテストPASS
- [ ] 結合テスト全ケースPASS（バグ0件）
- [ ] システムテスト全ケースPASS（バグ0件）
- [ ] mandatory-screenshots/ に必須スクリーンショット3枚以上
- [ ] 品質ゲート: Critical=0, Major=0
```

---

## 4. 結果JSONフォーマット（拡張版）

### 4.1 拡張結果JSON

`.task-results/Task-EXT-XXX/Task-EXT-XXX.json`:

```json
{
  "taskId": "Task-EXT-XXX",
  "status": "completed",
  "artifacts": [
    "src/components/LoginForm.tsx",
    "src/pages/Dashboard.tsx"
  ],
  "summary": "タスク完了のサマリー",
  "errors": [],
  "warnings": [],
  "timestamp": "2026-02-01T12:00:00.000Z",

  "testResults": {
    "unitTests": {
      "passed": 45,
      "failed": 0,
      "skipped": 2
    },
    "integrationTests": {
      "specFile": "specs/結合テスト仕様書.md",
      "totalCases": 25,
      "passed": 25,
      "failed": 0,
      "bugSummary": {
        "critical": 0,
        "major": 0,
        "minor": 0,
        "trivial": 0
      },
      "evidencePath": "test-results/結合テスト/evidence/"
    },
    "systemTests": {
      "specFile": "specs/システムテスト仕様書.md",
      "totalCases": 18,
      "passed": 18,
      "failed": 0,
      "bugSummary": {
        "critical": 0,
        "major": 0,
        "minor": 0,
        "trivial": 0
      },
      "evidencePath": "test-results/システムテスト/evidence/",
      "mandatoryScreenshots": {
        "path": "test-results/システムテスト/evidence/mandatory-screenshots/",
        "files": ["root.png", "login-page.png", "after-login.png"],
        "count": 3
      }
    }
  },

  "qualityGate": {
    "passed": true,
    "criteria": {
      "criticalBugs": { "threshold": 0, "actual": 0, "passed": true },
      "majorBugs": { "threshold": 0, "actual": 0, "passed": true },
      "mandatoryScreenshots": { "threshold": 3, "actual": 3, "passed": true }
    }
  }
}
```

---

## 5. NickQ-dev側修正設計

### 5.1 削除対象

| ファイル/機能 | 理由 |
|-------------|------|
| テスト仕様書自動生成機能 | NickQ-systemから受け取るため不要 |
| L4/L5テスト「仕様書」出力 | 同上 |

### 5.2 新規追加：テスト実行ルール

**ファイル**: `.claude/rules/nickq-dev-test-execution.md`

```markdown
---
description: "外部から受け取ったテスト仕様書に従ってテストを実行するルール"
globs:
  - ".task-handoff/**"
  - "specs/*テスト仕様書.md"
---

# テスト実行ルール

## 原則

**テスト仕様書はNickQ-systemから受け取り、そのまま実行する。独自の仕様書は作成しない。**

## 結合テスト実行フロー

### Step 1: 仕様書確認
```bash
# specs/結合テスト仕様書.md を読み込み
```

### Step 2: テストケース実行
1. 仕様書の各テストケース（IT-XXX-YYY）を順番に実行
2. **「使用ツール」列に記載されたツールをそのまま使用**
   - Playwright指定 → Playwright MCP使用
   - curl指定 → curl使用
3. 各ステップでエビデンス取得

### Step 3: バグ検出時
```
バグ発見
   ↓
バグ一覧.mdにBUG-XXX形式で起票
   ↓
修正実装
   ↓
再テスト
   ↓
PASS → Closed
FAIL → 修正に戻る
```

### Step 4: 品質ゲート確認
- Critical = 0件
- Major = 0件
- 上記を満たすまで修正→再テストを繰り返す

## システムテスト実行フロー

### Step 1: 移行データ投入（存在する場合）
```bash
# test-data/移行データ/ からテストDBに投入
```

### Step 2: 仕様書確認
```bash
# specs/システムテスト仕様書.md を読み込み
```

### Step 3: mandatory-screenshots取得（必須）
以下の3つは**必ず**取得：
1. `root.png` - ルート画面
2. `login-page.png` - ログイン画面
3. `after-login.png` - ログイン後画面

### Step 4: テストケース実行
- 機能テスト（ST-FNC-XXX）
- 非機能テスト（ST-PRF-XXX, ST-SEC-XXX）

### Step 5: バグ検出時
結合テストと同様のバグ管理フロー

### Step 6: 品質ゲート確認
- Critical = 0件
- Major = 0件
- mandatory-screenshots 3枚以上

## 禁止事項

| 禁止 | 理由 |
|------|------|
| テスト仕様書の独自作成 | 品質基準の不一致を防ぐ |
| Playwright指定のステップでcurl使用 | 画面テストの証跡が取れない |
| mandatory-screenshotsの省略 | Gate 5-Bでブロックされる |
| バグ検出を無視して完了報告 | 品質ゲート違反 |
```

### 5.3 新規追加：バグ管理エージェント

**ファイル**: `.claude/agents/bug-manager.md`

```markdown
---
name: bug-manager
description: テスト実行中のバグを管理し、修正→再テストループを制御
tools: Read, Write, Edit, Glob, Grep
model: sonnet
---

# Bug Manager

バグの起票、追跡、修正確認を行う。

## 役割

1. バグの起票（BUG-XXX形式）
2. Severity判定（Critical/Major/Minor/Trivial）
3. 修正追跡
4. 再テスト結果記録
5. 品質ゲート判定

## バグ一覧.md生成

### 初期化
```markdown
# バグ一覧

| 項目 | 内容 |
|------|------|
| プロジェクト名 | {{projectName}} |
| テスト種別 | 結合テスト / システムテスト |
| 更新日 | YYYY-MM-DD |

---

## サマリー

| Severity | Open | Fixed | Verified | Closed | 合計 |
|----------|------|-------|----------|--------|------|
| Critical | 0 | 0 | 0 | 0 | 0 |
| Major | 0 | 0 | 0 | 0 | 0 |
| Minor | 0 | 0 | 0 | 0 | 0 |
| Trivial | 0 | 0 | 0 | 0 | 0 |
| **合計** | 0 | 0 | 0 | 0 | 0 |

## 品質ゲート状況

| 項目 | 基準 | 現状 | 判定 |
|------|------|------|:----:|
| Critical不具合 | 0件 | 0件 | PASS |
| Major不具合 | 0件 | 0件 | PASS |
```

### バグ起票
```markdown
### BUG-XXX: [タイトル]

| 項目 | 内容 |
|------|------|
| **バグID** | BUG-XXX |
| **Severity** | Critical / Major / Minor / Trivial |
| **ステータス** | Open |
| **検出日** | YYYY-MM-DD |
| **検出テストケース** | IT-XXX-001 / ST-FNC-001 |

#### 概要
[不具合の概要]

#### 再現手順
1. ...

#### 期待結果
[本来の動作]

#### 実際の結果
[発生した問題]

#### 原因分析
（修正後に記載）

#### 修正内容
（修正後に記載）

#### 再テスト結果
| 実行日 | テストケース | 結果 | 備考 |
|--------|-------------|:----:|------|
| YYYY-MM-DD | IT-XXX-001 | PASS/FAIL | |
```

## ステータス遷移

```
Open → Fixed → Verified → Closed
  ↑      ↓
  └──────┘（再テストFAIL時）
```

## Severity判定基準

| Severity | 定義 |
|----------|------|
| Critical | システム停止、データ破損、セキュリティ脆弱性 |
| Major | 主要機能が動作しない |
| Minor | 動作するが不便 |
| Trivial | UIの軽微な問題、誤字 |

## 品質ゲート

テスト完了条件：
- Critical = 0件
- Major = 0件

上記を満たさない場合、タスク完了報告を**禁止**。
```

### 5.4 新規追加：mandatory-screenshots出力

**ファイル**: `.claude/rules/nickq-dev-mandatory-screenshots.md`

```markdown
---
description: "システムテスト時の必須スクリーンショット出力ルール"
globs:
  - "test-results/システムテスト/**"
---

# Mandatory Screenshots ルール

## 概要

NickQ-systemのGate 5-Bで機械的に検証されるスクリーンショット。
これらがないとNickQ-systemでブロックされる。

## 必須ファイル

| ファイル名 | 内容 | 取得タイミング |
|-----------|------|---------------|
| root.png | ルート画面（/）| テスト開始時 |
| login-page.png | ログイン画面 | ログイン前 |
| after-login.png | ログイン後の画面 | ログイン直後 |

## 保存先

```
test-results/システムテスト/evidence/mandatory-screenshots/
├── root.png
├── login-page.png
└── after-login.png
```

## 取得方法

```typescript
// Playwright MCP使用
await playwright_navigate({ url: '/' });
await playwright_screenshot({
  name: 'root.png',
  fullPage: true
});

await playwright_navigate({ url: '/login' });
await playwright_screenshot({
  name: 'login-page.png',
  fullPage: true
});

// ログイン実行後
await playwright_screenshot({
  name: 'after-login.png',
  fullPage: true
});
```

## 検証

結果JSON出力時に以下を含める：

```json
{
  "mandatoryScreenshots": {
    "path": "test-results/システムテスト/evidence/mandatory-screenshots/",
    "files": ["root.png", "login-page.png", "after-login.png"],
    "count": 3
  }
}
```

## 注意

- **最低3ファイル必須**
- ファイル名パターンが重要（root, login, after-login/dashboard）
- curl等でのショートカットは**禁止**（Playwright使用必須）
```

---

## 6. NickQ-system側修正設計

### 6.1 invoke-external-framework.js 修正

**修正内容**: ハンドオフファイルのコピー機能追加

```javascript
// 追加: ハンドオフファイルのコピー
async function prepareHandoffFiles(taskId, outputDir, config) {
  const handoffDir = path.join(outputDir, '.task-handoff', taskId);

  // specs/ コピー
  const specsDir = path.join(handoffDir, 'specs');
  await fs.mkdir(specsDir, { recursive: true });

  // 結合テスト仕様書コピー
  const integrationSpecPath = findDeliverable('結合テスト仕様書.md');
  if (integrationSpecPath) {
    await fs.copyFile(integrationSpecPath, path.join(specsDir, '結合テスト仕様書.md'));
  }

  // システムテスト仕様書コピー
  const systemSpecPath = findDeliverable('システムテスト仕様書.md');
  if (systemSpecPath) {
    await fs.copyFile(systemSpecPath, path.join(specsDir, 'システムテスト仕様書.md'));
  }

  // test-data/ コピー（移行データ）
  const migrationDataPath = findDeliverable('移行データ');
  if (migrationDataPath) {
    await copyDir(migrationDataPath, path.join(handoffDir, 'test-data', '移行データ'));
  }

  // context/ コピー
  await copyContextFiles(handoffDir);

  return handoffDir;
}
```

### 6.2 external-fw-complete.js 修正

**修正内容**: 拡張結果JSONの検証追加

```javascript
// 追加: テスト結果の検証
function verifyTestResults(resultJson) {
  const results = {
    valid: true,
    errors: []
  };

  // 結合テスト結果検証
  if (resultJson.testResults?.integrationTests) {
    const it = resultJson.testResults.integrationTests;
    if (it.bugSummary.critical > 0) {
      results.valid = false;
      results.errors.push(`結合テスト: Critical不具合 ${it.bugSummary.critical}件`);
    }
    if (it.bugSummary.major > 0) {
      results.valid = false;
      results.errors.push(`結合テスト: Major不具合 ${it.bugSummary.major}件`);
    }
  }

  // システムテスト結果検証
  if (resultJson.testResults?.systemTests) {
    const st = resultJson.testResults.systemTests;
    if (st.bugSummary.critical > 0) {
      results.valid = false;
      results.errors.push(`システムテスト: Critical不具合 ${st.bugSummary.critical}件`);
    }
    if (st.bugSummary.major > 0) {
      results.valid = false;
      results.errors.push(`システムテスト: Major不具合 ${st.bugSummary.major}件`);
    }

    // mandatory-screenshots検証（事前チェック）
    const ms = st.mandatoryScreenshots;
    if (!ms || ms.count < 3) {
      results.valid = false;
      results.errors.push(`mandatory-screenshots不足: ${ms?.count || 0}枚（3枚必要）`);
    }
  }

  return results;
}
```

### 6.3 gate5-browser-test.js 修正不要

現行の`gate5-browser-test.js`はすでに`mandatory-screenshots/`を検証する機能を持っているため、NickQ-devが正しい場所に出力すれば検証可能。

---

## 7. 状態管理拡張

### 7.1 external-fw-state.json 拡張

```json
{
  "activeLinks": [
    {
      "taskId": "Task-EXT-002",
      "framework": "nickq-dev",
      "outputPath": "...",
      "status": "in_progress",
      "startedAt": "2026-02-01T12:00:00.000Z",
      "handoffFiles": {
        "specsDir": ".task-handoff/Task-EXT-002/specs/",
        "testDataDir": ".task-handoff/Task-EXT-002/test-data/"
      },
      "testPhase": "integration",
      "testProgress": {
        "integration": {
          "totalCases": 25,
          "executed": 15,
          "passed": 14,
          "failed": 1,
          "bugsOpen": 1
        }
      }
    }
  ],
  "completedLinks": [
    {
      "taskId": "Task-EXT-001",
      "status": "verified",
      "testResults": {
        "integration": { "passed": 25, "failed": 0 },
        "system": { "passed": 18, "failed": 0 }
      },
      "qualityGate": {
        "passed": true
      }
    }
  ]
}
```

---

## 8. 実行フロー（完全版）

```
Phase 5 開始
    ↓
Step 1: check-external-fw.js --type development
    ├─ 終了コード 0 → 外部FW使用
    └─ 終了コード 1 → 従来スキル使用（本設計外）
    ↓
Step 2: NickQ-systemでテスト仕様書作成
    - test-case-writerエージェントが作成
    - 結合テスト仕様書.md（詳細テンプレート使用）
    - システムテスト仕様書.md（詳細テンプレート使用）
    ↓
Step 3: NickQ-systemで移行データ準備（該当時）
    - 移行データ/ フォルダに配置
    ↓
Step 4: invoke-external-framework.js 実行
    - タスク指示書作成（拡張版）
    - ハンドオフファイルコピー
    - NickQ-dev起動
    - external-fw-state.json更新（status: in_progress）
    ↓
Step 5: NickQ-devでTDD開発
    - Design → Test → Implement → Refactor
    - ユニットテスト（L1-L3）作成・実行
    ↓
Step 6: NickQ-devで結合テスト実行
    - specs/結合テスト仕様書.md に従う
    - バグ発見時: バグ一覧.md起票 → 修正 → 再テスト
    - Critical/Major = 0になるまでループ
    ↓
Step 7: NickQ-devでシステムテスト実行
    - specs/システムテスト仕様書.md に従う
    - mandatory-screenshots取得（必須）
    - バグ発見時: 結合テストと同様
    ↓
Step 8: NickQ-dev結果出力
    - 結果JSON出力（拡張版）
    - output-result.js実行
    ↓
Step 9: external-fw-complete.js 実行
    - TDD証跡検証
    - テスト結果検証
    - 品質ゲート事前チェック
    - external-fw-state.json更新（status: verified）
    ↓
Step 10: deliverables/ へコピー
    - ソースコード
    - テスト結果
    - エビデンス（mandatory-screenshots含む）
    ↓
Step 11: Gate 5実行
    - Gate 5-A: 基本品質チェック
    - Gate 5-B: mandatory-screenshots検証
    ↓
Phase 5 完了
```

---

## 9. 修正対象ファイル一覧

### 9.1 NickQ-system側

| ファイル | 修正内容 | 優先度 |
|---------|---------|:-----:|
| `.claude/scripts/invoke-external-framework.js` | ハンドオフファイルコピー機能追加 | High |
| `.claude/scripts/external-fw-complete.js` | 拡張結果JSON検証追加 | High |
| `.claude/skills/task/external-framework/SKILL.md` | ハンドオフ手順追加 | Medium |
| `.claude/rules/project-rules.md` | テスト連携フロー追記 | Medium |

### 9.2 NickQ-dev側

| ファイル | 修正内容 | 優先度 |
|---------|---------|:-----:|
| `.claude/rules/nickq-dev-test-execution.md` | **新規作成** | High |
| `.claude/agents/bug-manager.md` | **新規作成** | High |
| `.claude/rules/nickq-dev-mandatory-screenshots.md` | **新規作成** | High |
| `.claude/rules/task-receiver.md` | タスク指示書フォーマット拡張 | High |
| `.claude/scripts/output-result.js` | 拡張結果JSON出力 | High |
| 結合テスト自動生成機能 | **削除** | Medium |
| システムテスト自動生成機能 | **削除** | Medium |

---

## 10. テスト計画

### 10.1 統合テストシナリオ

| # | シナリオ | 期待結果 |
|---|---------|---------|
| 1 | ハンドオフファイルが正しくコピーされる | specs/, test-data/, context/が存在 |
| 2 | NickQ-devが仕様書に従ってテスト実行 | 仕様書のケースIDと結果が一致 |
| 3 | バグ検出→修正→再テストループ動作 | バグ一覧.mdのステータス遷移が正しい |
| 4 | mandatory-screenshots出力 | 3ファイル以上、正しいパス |
| 5 | 拡張結果JSON生成 | testResults, qualityGate含む |
| 6 | Gate 5-Bで検証PASS | mandatory-screenshotsチェックPASS |
| 7 | 品質ゲート違反時にブロック | Critical/Major > 0でタスク完了拒否 |

---

---

## 11. 機能移行チェックリスト

### 11.1 NickQ-system → NickQ-dev 移行対象

| # | 機能 | 移行元（NickQ-system） | 移行先（NickQ-dev） | 状態 |
|---|------|----------------------|-------------------|:----:|
| 1 | 結合テスト実行 | test-executor.md | nickq-dev-test-execution.md | □ |
| 2 | システムテスト実行 | test-executor.md | nickq-dev-test-execution.md | □ |
| 3 | Playwright MCP使用ガイド | test-executor.md | nickq-dev-test-execution.md | □ |
| 4 | mandatory-screenshots取得 | test-executor.md | nickq-dev-mandatory-screenshots.md | □ |
| 5 | パフォーマンステスト実行 | test-executor.md | nickq-dev-test-execution.md | □ |
| 6 | セキュリティテスト実行 | test-executor.md | nickq-dev-test-execution.md | □ |
| 7 | バグ管理フロー | test-executor.md + バグ一覧.md | bug-manager.md | □ |
| 8 | テスト結果報告書作成 | test-executor.md | nickq-dev-test-execution.md | □ |
| 9 | 回帰テスト実行 | test-executor.md | nickq-dev-test-execution.md | □ |
| 10 | **セキュリティレビューエージェント** | security-reviewer.md | security-reviewer.md | □ |
| 11 | **セキュリティレビュースキル** | security-review/SKILL.md | security-review/SKILL.md | □ |
| 12 | **OWASP Top 10チェック** | security-reviewer.md | security-reviewer.md | □ |
| 13 | **npm audit実行** | security-reviewer.md | security-reviewer.md | □ |
| 14 | **シークレット検出** | security-reviewer.md | security-reviewer.md | □ |
| 15 | **セキュリティレビュー報告書作成** | security-reviewer.md | security-reviewer.md | □ |

### 11.2 NickQ-system に残す機能

| # | 機能 | ファイル | 理由 |
|---|------|---------|------|
| 1 | 結合テスト仕様書作成 | test-case-writer.md | 品質基準はNickQ-systemで管理 |
| 2 | システムテスト仕様書作成 | test-case-writer.md | 同上 |
| 3 | テストデータ設計 | test-case-writer.md | 同上 |
| 4 | Gate 5（品質ゲート検証） | gate5-*.js | エビデンス検証はNickQ-system |
| 5 | テンプレート一式 | 成果物テンプレート/05_開発テスト/ | テンプレートは変更なし |

### 11.3 NickQ-system から削除/変更する機能

| # | 機能 | ファイル | 対応 |
|---|------|---------|------|
| 1 | テスト実行ロジック | test-executor.md | 委譲説明に書き換え |
| 2 | セキュリティレビューエージェント | security-reviewer.md | 委譲説明に書き換え |
| 3 | セキュリティレビュースキル | security-review/SKILL.md | 委譲説明に書き換え |

> **注意**:
> - test-executor.md → 「NickQ-devにテスト実行を委譲する」という説明に書き換え
> - security-reviewer.md → 「NickQ-devにセキュリティレビューを委譲する」という説明に書き換え
> - security-review/SKILL.md → 「NickQ-devで使用」という説明に書き換え

### 11.4 NickQ-dev に新規追加するファイル一覧

| # | ファイル | 用途 | 元ファイル |
|---|---------|------|----------|
| 1 | `.claude/rules/nickq-dev-test-execution.md` | テスト実行ルール | test-executor.md |
| 2 | `.claude/rules/nickq-dev-mandatory-screenshots.md` | 必須スクリーンショット | test-executor.md |
| 3 | `.claude/agents/bug-manager.md` | バグ管理エージェント | test-executor.md + バグ一覧.md |
| 4 | `.claude/agents/security-reviewer.md` | セキュリティレビュー | security-reviewer.md |
| 5 | `.claude/skills/security-review/SKILL.md` | セキュリティチェック | security-review/SKILL.md |
| 6 | `.claude/skills/security-review/cloud-infrastructure-security.md` | クラウドセキュリティ | 同名ファイル |

### 11.4 移行対象詳細

#### Playwright MCP使用ガイド（移行対象）

```markdown
## 移行内容
- playwright_navigate, playwright_click, playwright_fill等の使用方法
- テスト実行パターン（ログイン画面テスト、フォーム入力テスト）
- エビデンス保存ルール
```

#### パフォーマンステスト（移行対象）

```markdown
## 移行内容
- シングルユーザーレスポンス測定（curl + time）
- Lighthouse パフォーマンス測定
- Core Web Vitals基準
- 大量データ表示テスト
```

#### セキュリティテスト（移行対象）

```markdown
## 移行内容
- npm audit実行
- ESLint セキュリティルール実行
- 認証・認可テスト（Playwright MCP使用）
- 入力検証テスト
```

#### バグ管理フロー（移行対象）

```markdown
## 移行内容
- BUG-XXX形式での起票
- Severity判定（Critical/Major/Minor/Trivial）
- ステータス遷移（Open→Fixed→Verified→Closed）
- 再テスト必須ルール
- 品質ゲート（Critical=0, Major=0）
```

---

## 12. Phase 5/6 変更設計

### 12.1 Phase 5 完了条件の変更

**現状**（品質ゲート通過のみ）:
```
Phase 5完了条件：
- 全テストPASS
- Critical/Major = 0件
- Gate 5（品質ゲート）通過
- ユーザー承認不要
```

**変更後**（ユーザーレビュー追加）:
```
Phase 5完了条件：
- 全テストPASS
- Critical/Major = 0件
- Gate 5（品質ゲート）通過
- ★ユーザーレビュー（成果物確認）
- ★ユーザー承認
```

### 12.2 Phase 6 開始条件の変更

**現状**:
```
Phase 6開始時の前提：
- システムがデモ環境にデプロイ済み（Phase 5で実施）
- 移行データ投入済み（Phase 5で実施）
```

**変更後**:
```
Phase 6開始時のタスク：
- ★デモ環境へのシステムデプロイ（Phase 6で実施）
- ★移行データ投入（Phase 6で実施）
```

### 12.3 Phase 5/6 フロー変更

**現状フロー**:
```
Phase 5
├── TDD開発
├── 結合テスト
├── システムテスト
├── デモ環境デプロイ ← ここで実施
├── 移行データ投入 ← ここで実施
└── 品質ゲート通過 → Phase 6へ（承認不要）

Phase 6
├── UAT計画
├── UAT実施
└── ユーザー承認
```

**変更後フロー**:
```
Phase 5
├── TDD開発
├── 結合テスト
├── システムテスト
├── 品質ゲート通過
├── ★ユーザーレビュー（成果物確認）
└── ★ユーザー承認 → Phase 6へ

Phase 6
├── ★デモ環境へのシステムデプロイ ← ここで実施
├── ★移行データ投入 ← ここで実施
├── UAT計画
├── UAT実施
└── ユーザー承認
```

### 12.4 修正対象ファイル

| ファイル | 修正内容 |
|---------|---------|
| `.claude/rules/project-rules.md` | Phase 5の例外（ユーザー承認不要）を削除 |
| `.claude/skills/phase/phase5-system-development-guide/SKILL.md` | 完了条件にユーザーレビュー追加 |
| `.claude/skills/phase/phase6-uat-guide/SKILL.md` | デプロイ・移行データ投入をStep 1に追加 |

---

## 改訂履歴

| 版数 | 日付 | 変更内容 |
|------|------|----------|
| 1.0 | 2026-02-01 | 初版作成 |
| 1.1 | 2026-02-01 | 機能移行チェックリスト追加、Phase 5/6変更設計追加 |
