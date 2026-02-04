# SalesQuest

## 開発ルール

このプロジェクトは **the-mesh** の TDD ワークフローで開発します。

機能開発・テスト作成・コード変更を行う際は、必ず `the-mesh` スキルを使用してください。

```bash
mesh status   # 現在の状態を確認
mesh --help   # コマンド一覧
```

## 禁止事項

- **`.mesh/state.json` を直接編集しない** - 必ず `mesh` コマンドを使う
- **テストなしで作業完了しない** - `mesh work --tests "tests/..."` で開始する
- **テストを書く前に実装しない** - TDD: テスト → 実装 → リファクタ

## ワークフロー

```bash
mesh work --tests "tests/api/xxx.test.ts"  # 作業開始（テスト指定必須）
# 1. テストを書く（RED）
# 2. 実装する（GREEN）
# 3. リファクタする
mesh work --done                            # 完了（テスト実行）
```
