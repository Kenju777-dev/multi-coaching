"""
Markdownテンプレートパーサー
要件定義・基本設計のMarkdownファイルからデータを抽出
"""
import re
from pathlib import Path
from typing import Dict, List, Any, Optional


def parse_markdown_table(content: str) -> List[Dict[str, str]]:
    """Markdownテーブルをパースしてリストに変換"""
    lines = content.strip().split('\n')
    result = []
    headers = []

    for i, line in enumerate(lines):
        line = line.strip()
        if not line.startswith('|'):
            continue

        # セルを分割
        cells = [cell.strip() for cell in line.split('|')[1:-1]]

        if not headers:
            headers = cells
            continue

        # 区切り行をスキップ
        if all(re.match(r'^[-:]+$', cell) for cell in cells):
            continue

        # データ行を辞書に変換
        if len(cells) == len(headers):
            row = {headers[j]: cells[j] for j in range(len(headers))}
            if any(v for v in row.values()):  # 空行をスキップ
                result.append(row)

    return result


def extract_section(content: str, section_pattern: str) -> str:
    """特定セクションの内容を抽出"""
    pattern = rf'##\s*\d*\.?\s*{section_pattern}.*?\n(.*?)(?=\n##|\Z)'
    match = re.search(pattern, content, re.DOTALL | re.IGNORECASE)
    return match.group(1) if match else ""


def parse_requirements(base_path: Path) -> Dict[str, Any]:
    """要件定義フォルダからすべての要件を抽出"""
    result = {
        'project_name': '',
        'entities': [],
        'screens': [],
        'functions': [],
        'use_cases': [],
        'actors': []
    }

    req_path = base_path / '02_要件定義'
    design_path = base_path / '03_基本設計'

    # 機能要件・画面帳票一覧
    func_file = req_path / '機能要件・画面帳票一覧.md'
    if func_file.exists():
        content = func_file.read_text(encoding='utf-8')

        # プロジェクト名
        header_match = re.search(r'\|\s*プロジェクト名\s*\|\s*(.+?)\s*\|', content)
        if header_match and header_match.group(1).strip():
            result['project_name'] = header_match.group(1).strip()

        # 機能要件一覧
        func_section = extract_section(content, r'機能要件一覧')
        result['functions'] = parse_markdown_table(func_section)

        # 画面一覧
        screen_section = extract_section(content, r'画面一覧')
        result['screens'] = parse_markdown_table(screen_section)

    # ユースケース記述
    uc_file = req_path / 'ユースケース記述.md'
    if uc_file.exists():
        content = uc_file.read_text(encoding='utf-8')

        # ユースケース一覧
        uc_section = extract_section(content, r'ユースケース一覧')
        result['use_cases'] = parse_markdown_table(uc_section)

        # アクター一覧
        actor_section = extract_section(content, r'アクター一覧')
        result['actors'] = parse_markdown_table(actor_section)

    # 論理ER・データ定義
    er_file = design_path / '論理ER・データ定義.md'
    if er_file.exists():
        content = er_file.read_text(encoding='utf-8')

        # エンティティ一覧
        entity_section = extract_section(content, r'エンティティ一覧')
        entities = parse_markdown_table(entity_section)

        # 各エンティティの属性を抽出
        for entity in entities:
            entity_name = entity.get('エンティティ名', '')
            if not entity_name:
                continue

            # エンティティ詳細セクションを探す
            pattern = rf'###\s*{re.escape(entity.get("エンティティID", ""))}.*?{re.escape(entity_name)}.*?#### \d+\.\d+ 属性一覧(.*?)(?=####|\Z|###)'
            attr_match = re.search(pattern, content, re.DOTALL)

            if attr_match:
                attributes = parse_markdown_table(attr_match.group(1))
                entity['attributes'] = attributes
            else:
                entity['attributes'] = []

            result['entities'].append(entity)

    # 画面設計書
    ui_file = design_path / '画面設計書（UI）.md'
    if ui_file.exists():
        content = ui_file.read_text(encoding='utf-8')

        # 画面詳細を各画面に追加
        for screen in result['screens']:
            screen_id = screen.get('画面ID', '')
            if not screen_id:
                continue

            # 入力項目を抽出
            pattern = rf'###\s*{re.escape(screen_id)}.*?入力項目詳細(.*?)(?=####|\Z|###)'
            input_match = re.search(pattern, content, re.DOTALL)
            if input_match:
                screen['input_fields'] = parse_markdown_table(input_match.group(1))
            else:
                screen['input_fields'] = []

    return result


def parse_entity_attributes(entity_data: Dict) -> List[Dict[str, str]]:
    """エンティティの属性を正規化"""
    normalized = []
    for attr in entity_data.get('attributes', []):
        normalized.append({
            'name': attr.get('属性名（論理）', attr.get('属性名', '')),
            'physical_name': attr.get('属性名（物理）', ''),
            'type': attr.get('データ型', 'VARCHAR'),
            'length': attr.get('桁数', ''),
            'required': attr.get('必須', '') == '○',
            'default': attr.get('デフォルト', ''),
            'note': attr.get('備考', '')
        })
    return normalized


def get_python_type(db_type: str) -> str:
    """データベース型からPython型を推定"""
    db_type = db_type.upper()
    if 'INT' in db_type:
        return 'Integer'
    elif 'DECIMAL' in db_type or 'FLOAT' in db_type or 'DOUBLE' in db_type:
        return 'Float'
    elif 'BOOL' in db_type:
        return 'Boolean'
    elif 'DATE' in db_type or 'TIME' in db_type:
        return 'DateTime'
    elif 'TEXT' in db_type:
        return 'Text'
    else:
        return 'String'


def get_html_input_type(db_type: str, field_name: str) -> str:
    """データベース型からHTML入力タイプを推定"""
    db_type = db_type.upper()
    field_name = field_name.lower()

    if 'password' in field_name or 'パスワード' in field_name:
        return 'password'
    elif 'email' in field_name or 'メール' in field_name:
        return 'email'
    elif 'INT' in db_type or 'DECIMAL' in db_type:
        return 'number'
    elif 'DATE' in db_type:
        return 'date'
    elif 'TIME' in db_type:
        return 'datetime-local'
    elif 'BOOL' in db_type:
        return 'checkbox'
    elif 'TEXT' in db_type:
        return 'textarea'
    else:
        return 'text'


if __name__ == '__main__':
    # テスト用
    import json
    base = Path(__file__).parent.parent
    data = parse_requirements(base)
    print(json.dumps(data, ensure_ascii=False, indent=2))
