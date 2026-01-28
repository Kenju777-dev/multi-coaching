---
name: prototype-framework
description: Markdownから Flask プロトタイプを自動生成
---

# プロトタイプ生成スキル

要件定義・基本設計のMarkdownファイルからFlaskアプリケーションを自動生成。

## 概要

- Markdownテーブルからエンティティ・画面情報を抽出
- Flask + SQLAlchemy + Bootstrap5 のCRUDアプリを自動生成
- 一覧・詳細・登録・編集・削除画面を自動構築

## 使用方法

```bash
cd .claude/skills/task/prototype-framework
python generator.py --clean

cd generated_app
pip install -r requirements.txt
python app.py
# アクセス: http://localhost:5000
```

## 入力ファイル

| ファイル | 抽出内容 |
|---------|---------|
| 機能要件・画面帳票一覧.md | プロジェクト名、機能一覧、画面一覧 |
| ユースケース記述.md | ユースケース、アクター |
| 論理ER・データ定義.md | エンティティ、属性 |
| 画面設計書（UI）.md | 画面入力項目詳細 |

## 出力ファイル

```
generated_app/
├── app.py              # メインアプリケーション
├── models.py           # SQLAlchemyモデル
├── requirements.txt
├── static/
└── templates/
    ├── base.html
    ├── index.html
    └── {entity}/       # エンティティ別
        ├── list.html
        ├── detail.html
        └── form.html
```

## 生成されるCRUD機能

| HTTP | パス | 機能 |
|------|------|------|
| GET | `/{entity}` | 一覧 |
| GET | `/{entity}/new` | 新規登録フォーム |
| POST | `/{entity}/new` | 新規登録実行 |
| GET | `/{entity}/{id}` | 詳細 |
| GET | `/{entity}/{id}/edit` | 編集フォーム |
| POST | `/{entity}/{id}/edit` | 編集実行 |
| POST | `/{entity}/{id}/delete` | 削除 |

## 技術スタック

- Flask 2.x / Flask-SQLAlchemy / SQLite / Bootstrap 5.3

## 実行タイミング

| フェーズ | 目的 |
|---------|-----|
| 構想策定完了後 | 早期の方向性確認、ステークホルダーへのデモ |
| 要件定義完了後 | 画面・データ要件の妥当性確認 |
| 基本設計完了後 | UI設計・ER設計の検証 |

### フェーズ完了時のプロトタイプ開発

各フェーズ完了時に、ユーザーの希望に応じてプロトタイプを生成できる。

```
フェーズ完了 & ユーザー承認
    ↓
プロトタイプ生成の希望確認（任意）
    ↓
希望あり → プロトタイプ生成
    ↓
動作確認 → フィードバック取得
```

**注意**: プロトタイプ生成は任意であり、必須ではない。

## 注意事項

- 検証用であり本番コードではない
- 認証・セキュリティ対策は最小限
- パフォーマンス最適化なし
