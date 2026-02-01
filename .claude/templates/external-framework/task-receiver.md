# タスク受信ルール

> **配置先**: 外部フレームワークの `.claude/rules/task-receiver.md`
> **目的**: NickQ-system からのタスク委譲を受け取り、結果を出力する

---

## タスク受信モード

このファイルが存在するフレームワークは、外部からのタスク委譲を受け付けることができる。

### 受信時の動作

1. タスク指示書の内容を解析
2. 指定されたタスクを実行
3. `.task-results/` に結果JSONを出力

---

## タスク指示書フォーマット

```markdown
# タスク指示書

## メタデータ
- タスクID: Task-EXT-XXX
- 発行元: NickQ-system
- タスク種別: prototype | development | modification
- タイムアウト: 600000

## タスク内容
[具体的な作業内容]

## コンテキストファイル
- [参照すべきファイルパス]

## 成果物
| パス | 説明 |
|------|------|
| src/xxx.ts | [説明] |

## 完了条件
- [ ] 条件1
- [ ] 条件2
```

---

## 実行手順

### Step 1: タスク内容確認

タスク指示書の以下を確認：
- タスクID
- タスク種別
- コンテキストファイル
- 成果物一覧
- 完了条件

### Step 2: コンテキスト読み込み

コンテキストファイルを読み込み、作業に必要な情報を取得。

### Step 3: タスク実行

タスク種別に応じた作業を実行：

| タスク種別 | 実行内容 |
|-----------|---------|
| prototype | プロトタイプ作成 |
| development | システム開発 |
| modification | システム修正 |

### Step 4: 完了条件確認

すべての完了条件が満たされているか確認。

### Step 5: 結果出力

```bash
node .claude/scripts/output-result.js \
  --task-id Task-EXT-XXX \
  --status completed \
  --summary "実行結果のサマリー" \
  --artifacts "成果物1.ts,成果物2.tsx"
```

---

## 結果JSONフォーマット

`.task-results/Task-EXT-XXX.json`:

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
  "timestamp": "2026-02-01T12:00:00.000Z"
}
```

### status 値

| 値 | 説明 |
|---|------|
| completed | 正常完了 |
| partial | 一部完了 |
| failed | 失敗 |
| error | エラー発生 |

---

## エラーハンドリング

エラーが発生した場合も必ず結果JSONを出力する。

```json
{
  "taskId": "Task-EXT-XXX",
  "status": "error",
  "artifacts": [],
  "summary": "エラーにより完了できませんでした",
  "errors": [
    "ビルドエラー: xxx",
    "テスト失敗: yyy"
  ],
  "warnings": [],
  "timestamp": "2026-02-01T12:00:00.000Z"
}
```

---

## 必須ファイル

外部からタスクを受け取るには、以下のファイルが必要：

| ファイル | 説明 |
|---------|------|
| `.claude/rules/task-receiver.md` | このファイル |
| `.claude/scripts/output-result.js` | 結果出力スクリプト |

---

## 注意事項

1. **タスク完了後は必ず結果JSONを出力すること**
2. **エラー時も結果JSONを出力すること**
3. **成果物パスは相対パスで記載すること**
4. **タイムアウトに注意すること**
