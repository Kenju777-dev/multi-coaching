# 外部フレームワーク連携テンプレート

このフォルダには、外部フレームワーク連携に必要なテンプレートファイルが含まれています。

## ファイル一覧

### NickQ-system 側で使用

| ファイル | 用途 |
|---------|------|
| `task-instruction-prototype.md` | プロトタイプ作成タスク指示書テンプレート |
| `task-instruction-modification.md` | プロトタイプ修正タスク指示書テンプレート |

### 外部フレームワーク側に配置

| ファイル | 配置先 | 用途 |
|---------|--------|------|
| `task-receiver.md` | `.claude/rules/task-receiver.md` | タスク受信ルール |
| `output-result.js` | `.claude/scripts/output-result.js` | 結果JSON出力スクリプト |

## 使用方法

### 1. タスク指示書作成

```bash
# プロトタイプ作成の場合
cp .claude/templates/external-framework/task-instruction-prototype.md .task-handoff/Task-PROTO-001.md

# プロトタイプ修正の場合
cp .claude/templates/external-framework/task-instruction-modification.md .task-handoff/Task-CHG-0001-PROTO.md
```

### 2. 外部フレームワーク準備

NickQ-prototype や NickQ-dev に以下をコピー：

```bash
# task-receiver.md をコピー
cp .claude/templates/external-framework/task-receiver.md [外部FWパス]/.claude/rules/

# output-result.js をコピー
cp .claude/templates/external-framework/output-result.js [外部FWパス]/.claude/scripts/
```

### 3. 外部フレームワーク呼び出し

```bash
node .claude/scripts/invoke-external-framework.js \
  --framework NickQ-prototype \
  --task .task-handoff/Task-PROTO-001.md
```

## 成果物管理ルール

### フォルダ命名規則

外部フレームワーク（NickQ-prototype等）での成果物は、以下の命名規則でフォルダ管理する：

```
[外部FW]/outputs/
├── {タスクID}_{プロジェクト名}/
│   ├── src/
│   ├── package.json
│   └── ...
```

**例：**
```
NickQ-prototype/outputs/
├── Task-PROTO-001_TaskFlow/
├── Task-PROTO-002_ECサイト/
└── Task-PROTO-003_予約システム/
```

### 成果物の流れ

```
【初回作成】
1. NickQ-system → 外部FW: タスク指示書を渡す
2. 外部FW: outputs/{タスクID}_{プロジェクト名}/ に成果物作成
3. 外部FW → NickQ-system: 成果物をコピー（deliverables/へ）

【修正作業】
- 軽微な修正: NickQ-system側で直接修正
- 大幅な作り直し: 外部FWを再度呼び出し
```

### 役割分担

| 作業 | 担当 |
|------|------|
| 初回プロトタイプ作成 | 外部フレームワーク |
| 軽微な修正・バグ修正 | NickQ-system側で直接 |
| 大幅な作り直し | 外部フレームワークを再呼び出し |

## 関連ファイル

- `.claude/config/external-frameworks.json` - 連携設定
- `.claude/scripts/invoke-external-framework.js` - 呼び出しスクリプト
- `.claude/skills/task/external-framework/SKILL.md` - 連携手順スキル
