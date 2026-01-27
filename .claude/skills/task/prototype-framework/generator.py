"""
プロトタイプ生成スクリプト
要件定義Markdownからflaskアプリケーションを自動生成
"""
import os
import sys
import shutil
from pathlib import Path
from typing import Dict, List, Any

from md_parser import (
    parse_requirements, parse_entity_attributes,
    get_python_type, get_html_input_type
)


class PrototypeGenerator:
    def __init__(self, base_path: Path):
        self.base_path = base_path
        self.output_path = base_path / 'prototype-framework' / 'generated_app'
        self.requirements = {}

    def generate(self, clean: bool = False):
        """プロトタイプを生成"""
        print("=== プロトタイプ生成開始 ===")

        # クリーンアップ
        if clean and self.output_path.exists():
            print("既存ファイルを削除中...")
            shutil.rmtree(self.output_path)

        # ディレクトリ作成
        self.output_path.mkdir(parents=True, exist_ok=True)
        (self.output_path / 'templates').mkdir(exist_ok=True)
        (self.output_path / 'static').mkdir(exist_ok=True)

        # 要件定義を解析
        print("要件定義を解析中...")
        self.requirements = parse_requirements(self.base_path)

        if not self.requirements['entities'] and not self.requirements['screens']:
            print("警告: エンティティまたは画面の定義が見つかりません。")
            print("サンプルデータでプロトタイプを生成します。")
            self._use_sample_data()

        # ファイル生成
        print("Flaskアプリケーションを生成中...")
        self._generate_app_py()
        self._generate_models_py()
        self._generate_templates()
        self._generate_requirements_txt()

        print(f"\n=== 生成完了 ===")
        print(f"出力先: {self.output_path}")
        print(f"\n起動方法:")
        print(f"  cd {self.output_path}")
        print(f"  pip install -r requirements.txt")
        print(f"  python app.py")
        print(f"\nアクセスURL: http://localhost:5000")

    def _use_sample_data(self):
        """サンプルデータを設定"""
        self.requirements = {
            'project_name': 'サンプルアプリ',
            'entities': [
                {
                    'エンティティID': 'E-001',
                    'エンティティ名': 'ユーザー',
                    'エンティティ名（物理）': 'users',
                    'attributes': [
                        {'属性名（論理）': 'ID', '属性名（物理）': 'id', 'データ型': 'BIGINT', '必須': '○', '備考': '主キー'},
                        {'属性名（論理）': '名前', '属性名（物理）': 'name', 'データ型': 'VARCHAR', '桁数': '100', '必須': '○'},
                        {'属性名（論理）': 'メール', '属性名（物理）': 'email', 'データ型': 'VARCHAR', '桁数': '256', '必須': '○'},
                    ]
                }
            ],
            'screens': [
                {'画面ID': 'SC-001', '画面名': 'ユーザー一覧', '画面種別': '一覧'},
                {'画面ID': 'SC-002', '画面名': 'ユーザー登録', '画面種別': '入力'},
            ],
            'functions': [],
            'use_cases': [],
            'actors': []
        }

    def _generate_app_py(self):
        """メインアプリケーションファイルを生成"""
        project_name = self.requirements.get('project_name', 'プロトタイプ')
        entities = self.requirements.get('entities', [])

        # ルート生成
        routes = []
        for entity in entities:
            entity_name = entity.get('エンティティ名', '')
            physical_name = entity.get('エンティティ名（物理）', '') or self._to_physical_name(entity_name)
            class_name = self._to_class_name(entity_name)

            routes.append(f'''
# {entity_name}のCRUD
@app.route('/{physical_name}')
def {physical_name}_list():
    items = {class_name}.query.all()
    return render_template('{physical_name}/list.html', items=items)

@app.route('/{physical_name}/new', methods=['GET', 'POST'])
def {physical_name}_new():
    if request.method == 'POST':
        item = {class_name}()
        for key in request.form:
            if hasattr(item, key):
                setattr(item, key, request.form[key])
        db.session.add(item)
        db.session.commit()
        flash('{entity_name}を登録しました', 'success')
        return redirect(url_for('{physical_name}_list'))
    return render_template('{physical_name}/form.html', item=None)

@app.route('/{physical_name}/<int:id>')
def {physical_name}_detail(id):
    item = {class_name}.query.get_or_404(id)
    return render_template('{physical_name}/detail.html', item=item)

@app.route('/{physical_name}/<int:id>/edit', methods=['GET', 'POST'])
def {physical_name}_edit(id):
    item = {class_name}.query.get_or_404(id)
    if request.method == 'POST':
        for key in request.form:
            if hasattr(item, key):
                setattr(item, key, request.form[key])
        db.session.commit()
        flash('{entity_name}を更新しました', 'success')
        return redirect(url_for('{physical_name}_detail', id=id))
    return render_template('{physical_name}/form.html', item=item)

@app.route('/{physical_name}/<int:id>/delete', methods=['POST'])
def {physical_name}_delete(id):
    item = {class_name}.query.get_or_404(id)
    db.session.delete(item)
    db.session.commit()
    flash('{entity_name}を削除しました', 'success')
    return redirect(url_for('{physical_name}_list'))
''')

        # ナビゲーション用のエンティティリスト
        nav_items = []
        for entity in entities:
            entity_name = entity.get('エンティティ名', '')
            physical_name = entity.get('エンティティ名（物理）', '') or self._to_physical_name(entity_name)
            nav_items.append(f"    {{'name': '{entity_name}', 'url': '/{physical_name}'}},")

        content = f'''"""
{project_name} - プロトタイプアプリケーション
自動生成されたFlaskアプリケーション
"""
from flask import Flask, render_template, request, redirect, url_for, flash
from flask_sqlalchemy import SQLAlchemy
from datetime import datetime

app = Flask(__name__)
app.config['SECRET_KEY'] = 'prototype-secret-key'
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///prototype.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db = SQLAlchemy(app)

# モデルをインポート
from models import *

# ナビゲーション用のエンティティリスト
NAV_ITEMS = [
{chr(10).join(nav_items)}
]

@app.context_processor
def inject_nav():
    return dict(nav_items=NAV_ITEMS, project_name="{project_name}")

@app.route('/')
def index():
    return render_template('index.html')

{''.join(routes)}

if __name__ == '__main__':
    with app.app_context():
        db.create_all()
    app.run(debug=True, port=5000)
'''
        (self.output_path / 'app.py').write_text(content, encoding='utf-8')

    def _generate_models_py(self):
        """モデルファイルを生成"""
        entities = self.requirements.get('entities', [])
        models = []

        for entity in entities:
            entity_name = entity.get('エンティティ名', '')
            physical_name = entity.get('エンティティ名（物理）', '') or self._to_physical_name(entity_name)
            class_name = self._to_class_name(entity_name)
            attributes = parse_entity_attributes(entity)

            # カラム生成
            columns = ["    id = db.Column(db.Integer, primary_key=True)"]
            for attr in attributes:
                if attr['physical_name'].lower() in ['id', 'user_id']:
                    continue  # IDは自動生成

                py_type = get_python_type(attr['type'])
                length = f"({attr['length']})" if attr['length'] and py_type == 'String' else ""
                nullable = "" if attr['required'] else ", nullable=True"
                default = f", default='{attr['default']}'" if attr['default'] and attr['default'] not in ['AUTO', 'CURRENT_TIMESTAMP', '-'] else ""

                col_name = attr['physical_name'] or attr['name'].lower()
                columns.append(f"    {col_name} = db.Column(db.{py_type}{length}{nullable}{default})")

            # タイムスタンプ追加
            columns.append("    created_at = db.Column(db.DateTime, default=datetime.utcnow)")
            columns.append("    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)")

            models.append(f'''
class {class_name}(db.Model):
    """
    {entity_name}モデル
    """
    __tablename__ = '{physical_name}'

{chr(10).join(columns)}

    def __repr__(self):
        return f'<{class_name} {{self.id}}>'
''')

        content = f'''"""
データベースモデル定義
自動生成されたSQLAlchemyモデル
"""
from app import db
from datetime import datetime

{''.join(models)}
'''
        (self.output_path / 'models.py').write_text(content, encoding='utf-8')

    def _generate_templates(self):
        """HTMLテンプレートを生成"""
        self._generate_base_template()
        self._generate_index_template()

        for entity in self.requirements.get('entities', []):
            self._generate_entity_templates(entity)

    def _generate_base_template(self):
        """ベーステンプレートを生成"""
        content = '''<!DOCTYPE html>
<html lang="ja">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{% block title %}{{ project_name }}{% endblock %}</title>
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
    <link href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.10.0/font/bootstrap-icons.css" rel="stylesheet">
    <style>
        .sidebar { min-height: 100vh; background: #343a40; }
        .sidebar a { color: rgba(255,255,255,.8); }
        .sidebar a:hover { color: #fff; }
        .content { padding: 20px; }
    </style>
</head>
<body>
    <div class="container-fluid">
        <div class="row">
            <!-- サイドバー -->
            <nav class="col-md-2 sidebar py-3">
                <h5 class="text-white mb-4">{{ project_name }}</h5>
                <ul class="nav flex-column">
                    <li class="nav-item mb-2">
                        <a class="nav-link" href="{{ url_for('index') }}">
                            <i class="bi bi-house me-2"></i>ホーム
                        </a>
                    </li>
                    {% for item in nav_items %}
                    <li class="nav-item mb-2">
                        <a class="nav-link" href="{{ item.url }}">
                            <i class="bi bi-table me-2"></i>{{ item.name }}
                        </a>
                    </li>
                    {% endfor %}
                </ul>
            </nav>

            <!-- メインコンテンツ -->
            <main class="col-md-10 content">
                {% with messages = get_flashed_messages(with_categories=true) %}
                    {% if messages %}
                        {% for category, message in messages %}
                        <div class="alert alert-{{ category }} alert-dismissible fade show">
                            {{ message }}
                            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
                        </div>
                        {% endfor %}
                    {% endif %}
                {% endwith %}

                {% block content %}{% endblock %}
            </main>
        </div>
    </div>
    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js"></script>
</body>
</html>
'''
        (self.output_path / 'templates' / 'base.html').write_text(content, encoding='utf-8')

    def _generate_index_template(self):
        """インデックスページを生成"""
        entities = self.requirements.get('entities', [])
        cards = []
        for entity in entities:
            entity_name = entity.get('エンティティ名', '')
            physical_name = entity.get('エンティティ名（物理）', '') or self._to_physical_name(entity_name)
            cards.append(f'''
            <div class="col-md-4 mb-4">
                <div class="card h-100">
                    <div class="card-body">
                        <h5 class="card-title"><i class="bi bi-table me-2"></i>{entity_name}</h5>
                        <p class="card-text">{entity_name}の管理画面</p>
                        <a href="/{physical_name}" class="btn btn-primary">一覧を見る</a>
                    </div>
                </div>
            </div>''')

        content = f'''{{%- extends "base.html" -%}}

{{%- block title -%}}ホーム - {{{{ project_name }}}}{{%- endblock -%}}

{{%- block content -%}}
<h1 class="mb-4">{{{{ project_name }}}}</h1>

<div class="alert alert-info">
    <i class="bi bi-info-circle me-2"></i>
    このアプリケーションは要件定義から自動生成されたプロトタイプです。
</div>

<h2 class="mb-3">管理メニュー</h2>
<div class="row">
{''.join(cards)}
</div>
{{%- endblock -%}}
'''
        (self.output_path / 'templates' / 'index.html').write_text(content, encoding='utf-8')

    def _generate_entity_templates(self, entity: Dict):
        """エンティティ用のテンプレートを生成"""
        entity_name = entity.get('エンティティ名', '')
        physical_name = entity.get('エンティティ名（物理）', '') or self._to_physical_name(entity_name)
        class_name = self._to_class_name(entity_name)
        attributes = parse_entity_attributes(entity)

        # ディレクトリ作成
        template_dir = self.output_path / 'templates' / physical_name
        template_dir.mkdir(exist_ok=True)

        # 一覧テンプレート
        headers = "\n".join([f"                    <th>{attr['name']}</th>" for attr in attributes if attr['physical_name'].lower() != 'id'])
        cells = "\n".join([f"                    <td>{{{{ item.{attr['physical_name'] or attr['name'].lower()} }}}}</td>" for attr in attributes if attr['physical_name'].lower() != 'id'])

        list_content = f'''{{%- extends "base.html" -%}}

{{%- block title -%}}{entity_name}一覧{{%- endblock -%}}

{{%- block content -%}}
<div class="d-flex justify-content-between align-items-center mb-4">
    <h1>{entity_name}一覧</h1>
    <a href="{{{{ url_for('{physical_name}_new') }}}}" class="btn btn-primary">
        <i class="bi bi-plus me-1"></i>新規登録
    </a>
</div>

<div class="card">
    <div class="card-body">
        <table class="table table-striped table-hover">
            <thead>
                <tr>
                    <th>ID</th>
{headers}
                    <th>操作</th>
                </tr>
            </thead>
            <tbody>
                {{% for item in items %}}
                <tr>
                    <td>{{{{ item.id }}}}</td>
{cells}
                    <td>
                        <a href="{{{{ url_for('{physical_name}_detail', id=item.id) }}}}" class="btn btn-sm btn-outline-primary">詳細</a>
                        <a href="{{{{ url_for('{physical_name}_edit', id=item.id) }}}}" class="btn btn-sm btn-outline-secondary">編集</a>
                    </td>
                </tr>
                {{% else %}}
                <tr>
                    <td colspan="10" class="text-center text-muted">データがありません</td>
                </tr>
                {{% endfor %}}
            </tbody>
        </table>
    </div>
</div>
{{%- endblock -%}}
'''
        (template_dir / 'list.html').write_text(list_content, encoding='utf-8')

        # 詳細テンプレート
        detail_rows = "\n".join([f'''                <tr>
                    <th>{attr['name']}</th>
                    <td>{{{{ item.{attr['physical_name'] or attr['name'].lower()} }}}}</td>
                </tr>''' for attr in attributes])

        detail_content = f'''{{%- extends "base.html" -%}}

{{%- block title -%}}{entity_name}詳細{{%- endblock -%}}

{{%- block content -%}}
<div class="d-flex justify-content-between align-items-center mb-4">
    <h1>{entity_name}詳細</h1>
    <div>
        <a href="{{{{ url_for('{physical_name}_edit', id=item.id) }}}}" class="btn btn-primary">編集</a>
        <a href="{{{{ url_for('{physical_name}_list') }}}}" class="btn btn-outline-secondary">一覧に戻る</a>
    </div>
</div>

<div class="card">
    <div class="card-body">
        <table class="table">
            <tbody>
                <tr>
                    <th style="width: 200px;">ID</th>
                    <td>{{{{ item.id }}}}</td>
                </tr>
{detail_rows}
                <tr>
                    <th>作成日時</th>
                    <td>{{{{ item.created_at }}}}</td>
                </tr>
                <tr>
                    <th>更新日時</th>
                    <td>{{{{ item.updated_at }}}}</td>
                </tr>
            </tbody>
        </table>
    </div>
</div>

<div class="mt-4">
    <form action="{{{{ url_for('{physical_name}_delete', id=item.id) }}}}" method="POST"
          onsubmit="return confirm('本当に削除しますか？');">
        <button type="submit" class="btn btn-danger">
            <i class="bi bi-trash me-1"></i>削除
        </button>
    </form>
</div>
{{%- endblock -%}}
'''
        (template_dir / 'detail.html').write_text(detail_content, encoding='utf-8')

        # フォームテンプレート
        form_fields = []
        for attr in attributes:
            if attr['physical_name'].lower() in ['id', 'created_at', 'updated_at', 'deleted_at']:
                continue

            field_name = attr['physical_name'] or attr['name'].lower()
            input_type = get_html_input_type(attr['type'], attr['name'])
            required = 'required' if attr['required'] else ''

            if input_type == 'textarea':
                field = f'''        <div class="mb-3">
            <label for="{field_name}" class="form-label">{attr['name']}</label>
            <textarea class="form-control" id="{field_name}" name="{field_name}" rows="3" {required}>{{{{ item.{field_name} if item else '' }}}}</textarea>
        </div>'''
            elif input_type == 'checkbox':
                field = f'''        <div class="mb-3 form-check">
            <input type="checkbox" class="form-check-input" id="{field_name}" name="{field_name}"
                   {{{{ 'checked' if item and item.{field_name} else '' }}}}>
            <label class="form-check-label" for="{field_name}">{attr['name']}</label>
        </div>'''
            else:
                field = f'''        <div class="mb-3">
            <label for="{field_name}" class="form-label">{attr['name']}</label>
            <input type="{input_type}" class="form-control" id="{field_name}" name="{field_name}"
                   value="{{{{ item.{field_name} if item else '' }}}}" {required}>
        </div>'''
            form_fields.append(field)

        form_content = f'''{{%- extends "base.html" -%}}

{{%- block title -%}}{entity_name}{{{{ '編集' if item else '登録' }}}}{{%- endblock -%}}

{{%- block content -%}}
<div class="d-flex justify-content-between align-items-center mb-4">
    <h1>{entity_name}{{{{ '編集' if item else '登録' }}}}</h1>
    <a href="{{{{ url_for('{physical_name}_list') }}}}" class="btn btn-outline-secondary">一覧に戻る</a>
</div>

<div class="card">
    <div class="card-body">
        <form method="POST">
{chr(10).join(form_fields)}
            <div class="mt-4">
                <button type="submit" class="btn btn-primary">
                    <i class="bi bi-check me-1"></i>{{{{ '更新' if item else '登録' }}}}
                </button>
                <a href="{{{{ url_for('{physical_name}_list') }}}}" class="btn btn-outline-secondary">キャンセル</a>
            </div>
        </form>
    </div>
</div>
{{%- endblock -%}}
'''
        (template_dir / 'form.html').write_text(form_content, encoding='utf-8')

    def _generate_requirements_txt(self):
        """requirements.txtを生成"""
        content = '''flask>=2.0.0
flask-sqlalchemy>=3.0.0
'''
        (self.output_path / 'requirements.txt').write_text(content, encoding='utf-8')

    def _to_physical_name(self, name: str) -> str:
        """エンティティ名を物理名（英語スネークケース）に変換"""
        # 日本語名から英語名へのマッピング
        name_map = {
            'ユーザー': 'users',
            '注文': 'orders',
            '注文明細': 'order_details',
            '商品': 'products',
            '顧客': 'customers',
            '従業員': 'employees',
            '部門': 'departments',
            'カテゴリ': 'categories',
            'タグ': 'tags',
            'コメント': 'comments',
            '記事': 'articles',
            'プロジェクト': 'projects',
            'タスク': 'tasks',
            '在庫': 'inventories',
            '請求書': 'invoices',
            '支払い': 'payments',
            '配送': 'shipments',
            '住所': 'addresses',
            '会社': 'companies',
            'ロール': 'roles',
        }
        if name in name_map:
            return name_map[name]
        # 英語名の場合はそのまま小文字+スネークケース
        ascii_name = ''.join(c for c in name if c.isascii() and c.isalnum())
        if ascii_name:
            return ascii_name.lower()
        # フォールバック: entity_ハッシュ
        return f'entity_{abs(hash(name)) % 1000}'

    def _to_class_name(self, name: str) -> str:
        """エンティティ名をクラス名に変換"""
        # 日本語名から英語クラス名へのマッピング
        name_map = {
            'ユーザー': 'User',
            '注文': 'Order',
            '注文明細': 'OrderDetail',
            '商品': 'Product',
            '顧客': 'Customer',
            '従業員': 'Employee',
            '部門': 'Department',
            'カテゴリ': 'Category',
            'タグ': 'Tag',
            'コメント': 'Comment',
            '記事': 'Article',
            'プロジェクト': 'Project',
            'タスク': 'Task',
            '在庫': 'Inventory',
            '請求書': 'Invoice',
            '支払い': 'Payment',
            '配送': 'Shipment',
            '住所': 'Address',
            '会社': 'Company',
            'ロール': 'Role',
        }
        if name in name_map:
            return name_map[name]
        # 英語名の場合はそのままキャピタライズ
        ascii_name = ''.join(c for c in name if c.isascii() and c.isalnum())
        if ascii_name:
            return ascii_name.capitalize()
        # フォールバック
        return f'Entity{abs(hash(name)) % 1000}'


def main():
    import argparse
    parser = argparse.ArgumentParser(description='プロトタイプ生成')
    parser.add_argument('--clean', action='store_true', help='既存ファイルを削除')
    parser.add_argument('--run', action='store_true', help='生成後に起動')
    args = parser.parse_args()

    base_path = Path(__file__).parent.parent
    generator = PrototypeGenerator(base_path)
    generator.generate(clean=args.clean)

    if args.run:
        print("\nプロトタイプを起動中...")
        os.chdir(generator.output_path)
        os.system(f'{sys.executable} -m pip install -q -r requirements.txt')
        os.system(f'{sys.executable} app.py')


if __name__ == '__main__':
    main()
