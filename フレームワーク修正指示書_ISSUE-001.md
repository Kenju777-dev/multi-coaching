# フレームワーク修正指示書 ISSUE-001

## インシデント概要

- **発生日**: 2026-02-08
- **発生プロジェクト**: SalesQuest 営業支援システム（Phase 5 開発テスト）
- **影響**: NickQ-devがフルパイプライン（Step 1-7）を実行せず、Step 2-3（TDD開発+ユニットテスト）で停止。結合テスト・システムテスト（Playwright）・データ移行が未実行のまま「completed」として報告された。

---

## 根本原因

**オーケストレーター（NickQ-system）がTask-DEV-001のハンドオフファイルを作成する際に、必要なコンテキストファイルと完了条件が不完全だった（連携ミス）。**

テスト仕様書テンプレート、移行データ仕様書は全てPhase 3/4の成果物として存在し、.mesh/specsにも登録済みだった。NickQ-devもフルパイプラインを実行する能力がある。問題はオーケストレーターがハンドオフ時にこれらを渡さなかったこと。

### 直接原因（3点）

| # | 原因 | 詳細 |
|---|------|------|
| 1 | **コンテキストファイルの渡し漏れ** | テスト基本設計(12)、移行対象データ一覧(17)、データマッピング表(18)、移行プログラム設計書(20)、データ移行手順書(21)、結合テスト仕様書テンプレート、システムテスト仕様書テンプレートが Task-DEV-001.md のコンテキストファイルに含まれていなかった |
| 2 | **完了条件の不備** | `npm build/test成功`・`カバレッジ80%以上` のみ記載。結合テスト、システムテスト（Playwright）、mandatory-screenshots、データ移行、NickQ-devフルパイプライン（Gate 1-8全通過）が完了条件に含まれていなかった |
| 3 | **結果検証の欠如** | NickQ-devの結果JSON（Task-DEV-001.json）に integrationTests / systemTests / mandatoryScreenshots セクションがないことを検証せず「completed」を鵜呑みにした |

### 構造的原因（なぜオーケストレーターがミスしたか）

| # | 構造的原因 | 詳細 |
|---|-----------|------|
| A | **タスク指示書テンプレートの不完全性** | `.claude/templates/external-framework/task-instruction-development.md` にテスト仕様書・移行データの参照欄がない |
| B | **invoke-external-framework.js の結果検証不足** | 結果JSONに `integrationTests` / `systemTests` がなくてもエラーにならない |
| C | **external-fw-complete.js の検証範囲** | NickQ-dev の state.json でフェーズ完了を確認するが、結合テスト・システムテスト・Playwright実行の有無までは検証しない |
| D | **Gate 5-B の検証が甘い** | Playwrightキーワードは警告のみ（FAILしない）、スクリーンショットはファイル存在のみ（手動撮影でも通る） |

---

## 修正対象ファイル

| # | ファイル | 修正対象FW | 修正種別 |
|---|---------|-----------|---------|
| M1 | `.claude/templates/external-framework/task-instruction-development.md` | NickQ-system | テンプレート修正 |
| M2 | `.claude/scripts/invoke-external-framework.js` | NickQ-system | 結果検証強化 |
| M3 | `.claude/scripts/external-fw-complete.js` | NickQ-system | TDD証跡検証強化 |
| M4 | `.claude/scripts/gate5-browser-test.js` | NickQ-system | ブラウザテスト検証強化 |
| M5 | `.claude/skills/task/external-framework/SKILL.md` | NickQ-system | スキルガイド更新 |

---

## 修正内容

### M1: task-instruction-development.md（タスク指示書テンプレート）

#### M1-1: コンテキストファイルにテスト・移行仕様を追加

**現状**: Phase 3/4の設計書のみリスト（方式設計書、API仕様、クラス設計、DB物理設計等）

**修正**: 以下のセクションを「コンテキストファイル」に追加する

```markdown
### テスト関連仕様（Phase 3/4）
| ファイル | 説明 |
|---------|------|
| `${PHASE3_APPROVED}/12_テスト基本設計.md` | テスト方針・品質基準 |
| `${PHASE4_APPROVED}/16_UT仕様.md` | ユニットテスト仕様 |

### テスト仕様書テンプレート
| ファイル | 説明 |
|---------|------|
| `.claude/docs/成果物テンプレート/05_開発テスト/結合テスト仕様書.md` | 結合テスト仕様書テンプレート（ITa/ITb） |
| `.claude/docs/成果物テンプレート/05_開発テスト/システムテスト仕様書.md` | システムテスト仕様書テンプレート（Playwright MCP必須） |

### データ移行仕様（Phase 4）※移行対象がある場合
| ファイル | 説明 |
|---------|------|
| `${PHASE4_APPROVED}/17_移行対象データ一覧.md` | 移行対象ファイル・テーブル定義 |
| `${PHASE4_APPROVED}/18_データマッピング表.md` | データマッピング詳細 |
| `${PHASE4_APPROVED}/20_移行プログラム設計書.md` | ETLパイプライン設計 |
| `${PHASE4_APPROVED}/21_データ移行手順書.md` | 移行手順・検証SQL |
```

#### M1-2: 完了条件をフルパイプラインに対応

**現状**:
```markdown
- [ ] npm install/build/test 成功
- [ ] テストカバレッジ80%以上
- [ ] E2Eテスト成功
```

**修正**: 以下に置き換え

```markdown
## 完了条件

### 開発（Step 2）
- [ ] 全APIエンドポイントが実装されている
- [ ] 全画面が実装されている
- [ ] npm install / npm run build が成功する
- [ ] ユニットテスト全PASS（カバレッジ: 行80%以上、ブランチ70%以上）

### コードレビュー（Step 3）
- [ ] code-reviewer: Critical/Major指摘 = 0件
- [ ] security-reviewer: Critical/Major指摘 = 0件

### データ移行（Step 4）※移行対象がある場合
- [ ] 移行プログラム実装・実行成功
- [ ] 検証SQL: 件数一致、金額整合性、FK整合性エラー = 0件

### 結合テスト（Step 5）
- [ ] ITa（DB結合テスト）全PASS
- [ ] ITb（業務フロー結合テスト）全PASS
- [ ] Critical/Major不具合 = 0件

### システムテスト（Step 6）
- [ ] 機能テスト: Playwright MCPで全画面テスト実行
- [ ] mandatory-screenshots取得（root.png, login-page.png, after-login.png）
- [ ] 非機能テスト実行（パフォーマンス、セキュリティ）
- [ ] Critical/Major不具合 = 0件

### 最終品質（Step 7）
- [ ] NickQ-dev Gate 1-8 全PASS
```

#### M1-3: 成果物にテスト・移行成果物を追加

**現状**: src/ と tests/unit, tests/e2e のみ

**修正**: 以下を追加

```markdown
## 成果物

### 開発成果物
| パス | 説明 |
|------|------|
| ... | （既存のまま） |

### テスト成果物
| パス | 説明 |
|------|------|
| `2_結合テスト/結合テスト計画書.md` | 結合テスト計画 |
| `2_結合テスト/結合テスト仕様書.md` | 結合テストケース詳細 |
| `2_結合テスト/evidence/` | 結合テストエビデンス |
| `3_システムテスト/システムテスト計画書.md` | システムテスト計画 |
| `3_システムテスト/システムテスト仕様書.md` | システムテストケース詳細 |
| `3_システムテスト/evidence/mandatory-screenshots/` | 必須スクリーンショット（3枚以上） |
| `test-summary.md` | テスト結果サマリー |
| `bug-ledger.md` | バグ台帳 |

### データ移行成果物（※移行対象がある場合）
| パス | 説明 |
|------|------|
| `migration/` | 移行プログラム一式 |
| `migration/output/` | 移行実行結果 |
```

#### M1-4: NickQ-devフルパイプライン実行の明示

テンプレート冒頭の「タスク内容」セクションに以下を追記:

```markdown
## 実行範囲

本タスクはNickQ-devのフルパイプライン（Step 1〜7、Gate 1〜8）を全て実行してください。
途中のステップで停止せず、最終品質ゲート（Gate 8）まで完遂すること。

```

---

### M2: invoke-external-framework.js（結果検証強化）

#### M2-1: 結果JSON検証の追加

`collectResults()` 関数（L669-754付近）に、NickQ-devの結果JSONの完全性チェックを追加する。

**追加ロジック**:

```javascript
// NickQ-dev結果の完全性チェック（collectResults内、結果JSON読み込み後）
function validateNickqDevResult(result) {
  const warnings = [];
  const errors = [];

  // テスト結果の完全性チェック
  if (!result.testResults) {
    errors.push('testResults セクションが存在しません');
  } else {
    // unitTests は必須
    if (result.testResults.totalTests === 0) {
      errors.push('ユニットテストが実行されていません（totalTests = 0）');
    }
  }

  // 結合テスト結果の存在チェック
  if (!result.integrationTests) {
    errors.push('integrationTests セクションが存在しません（結合テスト未実行の可能性）');
  }

  // システムテスト結果の存在チェック
  if (!result.systemTests) {
    errors.push('systemTests セクションが存在しません（システムテスト未実行の可能性）');
  }

  // mandatory-screenshots の存在チェック
  if (!result.mandatoryScreenshots && !result.systemTests?.mandatoryScreenshots) {
    errors.push('mandatoryScreenshots セクションが存在しません（Playwrightテスト未実行の可能性）');
  }

  // Gate結果の完全性チェック
  if (result.qualityGate?.checks) {
    const expectedGates = ['gate1', 'gate2', 'gate3', 'gate5', 'gate6', 'gate7', 'gate8'];
    // gate4 はデータ移行がある場合のみ
    for (const gate of expectedGates) {
      if (!result.qualityGate.checks[gate]) {
        warnings.push(`${gate} の結果が報告されていません`);
      }
    }
  }

  // エラーがある場合、statusを"partial"に降格
  if (errors.length > 0 && result.status === 'completed') {
    console.log('⚠ NickQ-dev結果の完全性チェックでエラーを検出。status を "partial" に降格します。');
    result.status = 'partial';
    result.warnings = [...(result.warnings || []), ...warnings];
    result.errors = [...(result.errors || []), ...errors];
  }

  return { errors, warnings };
}
```

**呼び出し箇所**: 結果JSON読み込み後（L687付近）、`return result;` の前に `validateNickqDevResult(result)` を挿入。

#### M2-2: partial ステータス時の警告出力

結果出力部分で、`partial`の場合にオーケストレーターに明確な警告を表示:

```javascript
if (result.status === 'partial') {
  console.log('\n========================================');
  console.log('⚠ 警告: NickQ-devの実行が不完全です');
  console.log('以下のステップが未完了の可能性があります:');
  result.errors.forEach(e => console.log(`  - ${e}`));
  console.log('タスクを再投入するか、不足分を追加実行してください。');
  console.log('========================================\n');
}
```

---

### M3: external-fw-complete.js（TDD証跡検証強化）

#### M3-1: NickQ-dev検証にパイプラインステップ確認を追加

`verifyNickqDevTdd()` 関数（L37-164付近）に、以下の追加チェックを入れる:

```javascript
// パイプラインステップの完了チェック
const expectedPhaseNames = ['development', 'integration-test', 'system-test'];
// NickQ-devのstate.jsonのphasesに上記が含まれているか確認

const completedPhaseNames = state.phases
  .filter(p => p.status === 'done')
  .map(p => p.name || p.id);

const missingPhases = expectedPhaseNames.filter(
  name => !completedPhaseNames.some(cp => cp.toLowerCase().includes(name))
);

if (missingPhases.length > 0) {
  console.log(`⚠ 以下のパイプラインフェーズが完了していません: ${missingPhases.join(', ')}`);
  warnings.push(`未完了フェーズ: ${missingPhases.join(', ')}`);
}
```

#### M3-2: mandatory-screenshots存在チェック

`verifyNickqDevTdd()` の検証ロジックに追加:

```javascript
// mandatory-screenshots の存在確認
const mandatoryScreenshotsPatterns = [
  path.join(outputPath, '**', 'mandatory-screenshots'),
  path.join(outputPath, '3_システムテスト', 'evidence', 'mandatory-screenshots'),
];

let hasMandatoryScreenshots = false;
for (const pattern of mandatoryScreenshotsPatterns) {
  // glob or fs.existsSync で確認
  if (fs.existsSync(pattern)) {
    const files = fs.readdirSync(pattern).filter(f => /\.(png|jpg|jpeg)$/i.test(f));
    if (files.length >= 3) {
      hasMandatoryScreenshots = true;
      console.log(`✓ mandatory-screenshots: ${files.length}枚確認`);
    }
  }
}

if (!hasMandatoryScreenshots) {
  console.log('⚠ mandatory-screenshots が見つかりません（Playwright画面テスト未実行の可能性）');
  warnings.push('mandatory-screenshots未検出');
}
```

---

### M4: gate5-browser-test.js（ブラウザテスト検証強化）

#### M4-1: Playwrightキーワードを警告からFAILに変更

**現状** (L201-208付近):
```javascript
if (hasPlaywright) {
  console.log('✓ Playwright キーワード存在');
} else {
  console.log('⚠ Playwright キーワードが見つかりません');
  warnings.push('...');  // 警告のみ
}
```

**修正**:
```javascript
if (hasPlaywright) {
  console.log('✓ Playwright キーワード存在（ブラウザテスト実行の証跡）');
} else {
  console.log('✗ Playwright キーワードが見つかりません');
  errors.push('テスト結果報告書に Playwright の使用記録がありません。Playwright MCPによる画面テストは必須です。');
  // 警告ではなくエラーに変更
}
```

#### M4-2: スクリーンショットファイルサイズチェック追加

**追加ロジック**:
```javascript
// スクリーンショットの最小サイズチェック（空ファイル防止）
const MIN_SCREENSHOT_SIZE = 1024; // 1KB以上

for (const file of screenshotFiles) {
  const filePath = path.join(mandatoryScreenshotsDir, file);
  const stats = fs.statSync(filePath);
  if (stats.size < MIN_SCREENSHOT_SIZE) {
    errors.push(`スクリーンショット "${file}" のファイルサイズが${MIN_SCREENSHOT_SIZE}バイト未満です（${stats.size}バイト）。空ファイルまたは不正なファイルの可能性があります。`);
  }
}
```

---

### M5: external-framework/SKILL.md（スキルガイド更新）

オーケストレーター向けのスキルガイドに、以下のチェックリストセクションを追加:

```markdown
## タスク指示書作成チェックリスト（必須）

NickQ-devにタスクを投入する前に、以下を全て確認すること。

### コンテキストファイル完全性チェック
- [ ] Phase 3 基本設計書（方式設計書、アーキテクチャ、画面設計、API仕様、ER図、セキュリティ方針）
- [ ] Phase 3 テスト基本設計（12_テスト基本設計.md）
- [ ] Phase 4 詳細設計書（クラス設計、API内部仕様、DB物理設計、SQL設計等）
- [ ] Phase 4 UT仕様（16_UT仕様.md）
- [ ] Phase 4 移行仕様（17, 18, 20, 21）※移行対象がある場合
- [ ] テスト仕様書テンプレート（結合テスト仕様書.md、システムテスト仕様書.md）
- [ ] プロトタイプソース

### 完了条件チェック
- [ ] フルパイプライン実行（Step 1-7）が明記されている
- [ ] 結合テスト（ITa/ITb）要件が含まれている
- [ ] システムテスト（Playwright MCP）要件が含まれている
- [ ] mandatory-screenshots要件（3枚以上）が含まれている
- [ ] データ移行要件が含まれている（※該当する場合）

### NickQ-dev結果受領後チェック
- [ ] 結果JSONに integrationTests セクションがある
- [ ] 結果JSONに systemTests セクションがある
- [ ] 結果JSONに mandatoryScreenshots セクションがある
- [ ] qualityGate に Gate 1-8 の全結果がある
- [ ] status が "completed"（"partial" の場合は再投入が必要）
```

---

## 検証方法

修正適用後、以下の手順で検証する:

### テスト1: テンプレート完全性
1. `task-instruction-development.md` テンプレートを使用してタスク指示書を生成
2. 生成されたタスク指示書に以下が含まれていることを確認:
   - テスト関連仕様書への参照
   - 移行データ仕様書への参照
   - フルパイプライン完了条件

### テスト2: 結果検証（不完全な結果）
1. `invoke-external-framework.js` に以下のテスト結果JSONを入力:
   ```json
   {
     "status": "completed",
     "testResults": { "totalTests": 463 }
   }
   ```
2. `integrationTests` / `systemTests` がないため、status が "partial" に降格されることを確認

### テスト3: 結果検証（完全な結果）
1. 以下の完全な結果JSONで降格されないことを確認:
   ```json
   {
     "status": "completed",
     "testResults": { "totalTests": 463 },
     "integrationTests": { "totalCases": 25, "passed": 25 },
     "systemTests": { "totalCases": 18, "passed": 18, "mandatoryScreenshots": { "count": 3 } },
     "qualityGate": { "checks": { "gate1": "PASS", ..., "gate8": "PASS" } }
   }
   ```

### テスト4: Gate 5-B 強化
1. Playwright キーワードなしのテスト結果報告書で Gate 5-B が FAIL することを確認
2. 0バイトのスクリーンショットで Gate 5-B が FAIL することを確認

---

## 影響範囲

| 修正 | 影響するプロジェクト | 後方互換性 |
|------|-------------------|-----------|
| M1: テンプレート | NickQ-systemを使う全プロジェクト | 互換（追加のみ） |
| M2: invoke結果検証 | NickQ-systemを使う全プロジェクト | 互換（新フィールド検証は警告→降格） |
| M3: external-fw-complete | NickQ-systemを使う全プロジェクト | 互換（追加チェックは警告のみ） |
| M4: Gate 5-B強化 | NickQ-systemを使う全プロジェクト | **非互換**: Playwrightキーワード必須化 |
| M5: SKILLガイド | オーケストレーター向け手順 | 互換（ドキュメント追加） |

### M4の非互換性について

Gate 5-B の Playwright キーワードチェックが警告→FAILに変わるため、既存プロジェクトで「Playwright未使用だがGate 5-B PASS」だったケースがFAILになる。ただし、これは**本来FAILすべきケースが通っていたバグ修正**であり、意図した変更。

---

## 優先度

| 修正 | 優先度 | 理由 |
|------|:------:|------|
| M1 | **最高** | 根本原因の直接対策。テンプレート修正で同種ミスを構造的に防止 |
| M2 | **高** | 不完全な結果を機械的に検出。オーケストレーターの見落とし防止 |
| M4 | **高** | Gate 5-Bの甘さを修正。手動スクリーンショットによるバイパス防止 |
| M3 | **中** | 追加の安全ネット。M2と合わせて二重チェック |
| M5 | **中** | ドキュメント。構造的防止ではないが、手順の明確化に寄与 |

---

## 適用先

- **NickQ-system リポジトリ**: M1〜M5 の全修正
- **適用方法**: NickQ-system リポジトリの該当ファイルを直接修正
- **適用タイミング**: 次回の Phase 5 実行前（本プロジェクトの再実行を含む）
