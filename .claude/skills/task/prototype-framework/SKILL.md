---
name: prototype-framework
description: 要件定義・基本設計のMarkdownからFlaskプロトタイプを自動生成するスキル。
---

# プロトタイプ生成スキル

要件定義・基本設計のMarkdownファイルからFlaskアプリケーションを自動生成する。

---

## 概要

このフレームワークは以下の機能を提供する：
- Markdownテーブルからエンティティ・画面情報を抽出
- Flask + SQLAlchemy + Bootstrap5 のCRUDアプリを自動生成
- 一覧・詳細・登録・編集・削除画面を自動構築

---

## 使用方法

### 1. プロトタイプ生成

```bash
cd .claude/skills/task/prototype-framework
python generator.py --clean
```

### 2. プロトタイプ起動

```bash
cd generated_app
pip install -r requirements.txt
python app.py
```

アクセスURL: http://localhost:5000

---

## 入力ファイル

以下のMarkdownファイルからデータを抽出：

| ファイル | 抽出内容 |
|---------|---------|
| `02_要件定義/機能要件・画面帳票一覧.md` | プロジェクト名、機能一覧、画面一覧 |
| `02_要件定義/ユースケース記述.md` | ユースケース、アクター |
| `03_基本設計/論理ER・データ定義.md` | エンティティ、属性 |
| `03_基本設計/画面設計書（UI）.md` | 画面入力項目詳細 |

---

## 出力ファイル

```
generated_app/
├── app.py              # メインアプリケーション
├── models.py           # SQLAlchemyモデル
├── requirements.txt    # 依存パッケージ
├── static/             # 静的ファイル
└── templates/          # HTMLテンプレート
    ├── base.html       # ベーステンプレート
    ├── index.html      # トップページ
    └── {entity}/       # エンティティ別テンプレート
        ├── list.html   # 一覧
        ├── detail.html # 詳細
        └── form.html   # 登録・編集
```

---

## 生成されるCRUD機能

各エンティティに対して以下のルートを自動生成：

| HTTP | パス | 機能 |
|------|------|------|
| GET | `/{entity}` | 一覧表示 |
| GET | `/{entity}/new` | 新規登録フォーム |
| POST | `/{entity}/new` | 新規登録実行 |
| GET | `/{entity}/{id}` | 詳細表示 |
| GET | `/{entity}/{id}/edit` | 編集フォーム |
| POST | `/{entity}/{id}/edit` | 編集実行 |
| POST | `/{entity}/{id}/delete` | 削除実行 |

---

## 技術スタック

- **フレームワーク**: Flask 2.x
- **ORM**: Flask-SQLAlchemy
- **データベース**: SQLite（デフォルト）
- **フロントエンド**: Bootstrap 5.3 + Bootstrap Icons

---

## 実行タイミング

| フェーズ | タイミング |
|---------|-----------|
| 要件定義完了後 | 画面・データ要件の妥当性確認 |
| 基本設計完了後 | UI設計・ER設計の検証 |

---

## 注意事項

- プロトタイプは検証用であり、本番コードではない
- セキュリティ対策は最小限（認証なし）
- パフォーマンス最適化は未実施
