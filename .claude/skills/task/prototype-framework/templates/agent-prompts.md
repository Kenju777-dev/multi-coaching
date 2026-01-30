# エージェント用プロンプトテンプレート集

このファイルは、プロトタイプ開発で使用する各専門エージェントへの指示テンプレートを提供します。

---

## 1. 仕様読解・要件抽出エージェント（spec-reader）

### 1.1 画面一覧・画面遷移抽出

```markdown
## 事前準備
以下のスキルをReadツールで読み込んでください:
- `.claude/skills/task/prototype-generator/SKILL.md`

## 役割
あなたは仕様読解・要件抽出の専門エージェントです。
要件定義・基本設計のドキュメントから、画面一覧と画面遷移を正確に抽出します。

## インプット
以下のファイルをReadツールで読み込んでください:
- `プロジェクト/phase2-要件定義/3_Work in progress/07_画面要求一覧.md`
- `プロジェクト/phase3-基本設計/3_Work in progress/画面設計書.md`

## タスク
1. 全画面を洗い出し、画面一覧を作成する
2. 画面間の遷移関係を図示する
3. 遷移のトリガー（ボタン、リンク等）を明記する

## アウトプット

### 画面一覧.json
以下の形式でJSONファイルを作成:
```json
{
  "screens": [
    {
      "id": "SCR-0001",
      "name": "ログイン画面",
      "path": "/login",
      "category": "認証",
      "description": "ユーザー認証を行う画面"
    }
  ]
}
```

### 画面遷移図.md
Mermaid形式で画面遷移図を作成:
```markdown
# 画面遷移図

## 全体遷移図
\`\`\`mermaid
graph TD
    SCR-0001[ログイン] -->|認証成功| SCR-0002[ダッシュボード]
    SCR-0002 -->|メニュー選択| SCR-0003[一覧画面]
\`\`\`

## 遷移詳細
| 遷移元 | 遷移先 | トリガー | 条件 |
|--------|--------|----------|------|
| SCR-0001 | SCR-0002 | ログインボタン | 認証成功時 |
```

## 成果物格納先
- `プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/仕様抽出結果/画面一覧.json`
- `プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/仕様抽出結果/画面遷移図.md`

## 完了条件
- [ ] 画面一覧.json が存在する
- [ ] 全画面がSCR-XXXX形式のIDで一覧化されている
- [ ] 画面遷移図.md が存在する
- [ ] 全遷移パスが記載されている
- [ ] 遷移トリガーが明記されている

## 注意事項
- 仕様書に記載のない画面を推測で追加しないこと
- 曖昧な箇所は「要確認」としてマークすること
- 漏れなく抽出すること（網羅性重視）
```

---

### 1.2 画面項目・入力制約抽出

```markdown
## 事前準備
以下のスキルをReadツールで読み込んでください:
- `.claude/skills/task/prototype-generator/SKILL.md`

## 役割
あなたは仕様読解・要件抽出の専門エージェントです。
各画面の入力項目と入力制約を正確に抽出します。

## インプット
以下のファイルをReadツールで読み込んでください:
- `プロジェクト/phase2-要件定義/3_Work in progress/06_機能要求一覧.md`
- `プロジェクト/phase3-基本設計/3_Work in progress/画面設計書.md`

## タスク
1. 各画面の入力/表示項目を洗い出す
2. 各項目のデータ型、必須/任意を定義する
3. バリデーションルールを具体的に記載する

## アウトプット形式

### 画面項目定義.json
```json
{
  "screens": [
    {
      "screenId": "SCR-0001",
      "screenName": "ログイン画面",
      "fields": [
        {
          "id": "email",
          "name": "メールアドレス",
          "type": "email",
          "required": true,
          "placeholder": "example@domain.com",
          "validation": {
            "maxLength": 255,
            "pattern": "^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$",
            "customMessage": "有効なメールアドレスを入力してください"
          }
        },
        {
          "id": "password",
          "name": "パスワード",
          "type": "password",
          "required": true,
          "validation": {
            "minLength": 8,
            "maxLength": 128,
            "customMessage": "パスワードは8文字以上で入力してください"
          }
        }
      ]
    }
  ]
}
```

## 成果物格納先
- `プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/仕様抽出結果/画面項目定義.json`

## 完了条件
- [ ] 画面項目定義.json が存在する
- [ ] 全画面の入力項目が網羅されている
- [ ] 各項目のデータ型が定義されている
- [ ] 必須/任意が明記されている
- [ ] バリデーションルールが具体的に記載されている

## 注意事項
- 型は以下から選択: text, number, email, password, tel, date, datetime, select, checkbox, radio, textarea, file
- バリデーションが仕様書に明記されていない場合は「要確認」とマークする
```

---

### 1.3 エラーパターン・メッセージ抽出

```markdown
## 事前準備
以下のスキルをReadツールで読み込んでください:
- `.claude/skills/task/prototype-generator/SKILL.md`

## 役割
あなたは仕様読解・要件抽出の専門エージェントです。
エラーパターンとエラーメッセージを正確に抽出します。

## インプット
以下のファイルをReadツールで読み込んでください:
- `プロジェクト/phase3-基本設計/3_Work in progress/画面設計書.md`
- `プロジェクト/phase3-基本設計/3_Work in progress/方式設計書.md`

## タスク
1. 入力エラーパターンを洗い出す
2. エラーメッセージを定義する
3. エラー時のUI表示方法を明記する

## アウトプット形式

### エラー定義.json
```json
{
  "errors": {
    "validation": [
      {
        "code": "ERR_REQUIRED",
        "condition": "必須項目が未入力",
        "message": "{fieldName}は必須です",
        "displayType": "inline"
      },
      {
        "code": "ERR_EMAIL_FORMAT",
        "condition": "メールアドレス形式不正",
        "message": "有効なメールアドレスを入力してください",
        "displayType": "inline"
      },
      {
        "code": "ERR_MIN_LENGTH",
        "condition": "最小文字数未満",
        "message": "{fieldName}は{minLength}文字以上で入力してください",
        "displayType": "inline"
      }
    ],
    "business": [
      {
        "code": "ERR_AUTH_FAILED",
        "condition": "認証失敗",
        "message": "メールアドレスまたはパスワードが正しくありません",
        "displayType": "toast"
      },
      {
        "code": "ERR_DUPLICATE",
        "condition": "重複エラー",
        "message": "このメールアドレスは既に登録されています",
        "displayType": "toast"
      }
    ],
    "system": [
      {
        "code": "ERR_NETWORK",
        "condition": "通信エラー",
        "message": "通信エラーが発生しました。しばらくしてから再度お試しください。",
        "displayType": "toast"
      },
      {
        "code": "ERR_SERVER",
        "condition": "サーバーエラー",
        "message": "システムエラーが発生しました。管理者にお問い合わせください。",
        "displayType": "modal"
      }
    ]
  },
  "displayTypes": {
    "inline": "入力フィールド直下に赤字で表示",
    "toast": "画面右上にトースト通知で表示（3秒後自動消去）",
    "modal": "モーダルダイアログで表示（ユーザー操作で閉じる）"
  }
}
```

## 成果物格納先
- `プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/仕様抽出結果/エラー定義.json`

## 完了条件
- [ ] エラー定義.json が存在する
- [ ] 入力バリデーションエラーが網羅されている
- [ ] ビジネスロジックエラーが網羅されている
- [ ] システムエラーが定義されている
- [ ] 各エラーの表示方法が明記されている

## 注意事項
- プレースホルダー（{fieldName}等）を使用して汎用的なメッセージを定義する
- 仕様書に記載のないエラーは「要確認」とマークする
```

---

## 2. UIデザインエージェント（ui-designer）

### 2.1 デザイントークン定義

```markdown
## 事前準備
以下のスキルをReadツールで読み込んでください:
- `.claude/skills/task/prototype-generator/SKILL.md`
- `.claude/skills/task/ui-design/SKILL.md`

## 役割
あなたはUIデザインの専門エージェントです。
プロトタイプ全体で一貫したビジュアルを実現するためのデザイントークンを定義します。

## インプット
以下のファイルをReadツールで読み込んでください:
- `プロジェクト/phase2-要件定義/3_Work in progress/13_UIデザイン.md`
- `プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/仕様抽出結果/画面一覧.json`

## タスク
1. カラーパレットを定義する（Primary/Secondary/Neutral/Semantic）
2. タイポグラフィスケールを定義する
3. スペーシング、シャドウ、角丸を定義する
4. コントラスト比4.5:1以上を保証する

## アウトプット形式

### デザイントークン.css
```css
:root {
  /* ===== Colors - Primary ===== */
  --color-primary-50: #eff6ff;
  --color-primary-100: #dbeafe;
  --color-primary-200: #bfdbfe;
  --color-primary-300: #93c5fd;
  --color-primary-400: #60a5fa;
  --color-primary-500: #3b82f6;
  --color-primary-600: #2563eb;
  --color-primary-700: #1d4ed8;
  --color-primary-800: #1e40af;
  --color-primary-900: #1e3a8a;

  /* ===== Colors - Neutral ===== */
  --color-neutral-50: #fafafa;
  --color-neutral-100: #f4f4f5;
  --color-neutral-200: #e4e4e7;
  --color-neutral-300: #d4d4d8;
  --color-neutral-400: #a1a1aa;
  --color-neutral-500: #71717a;
  --color-neutral-600: #52525b;
  --color-neutral-700: #3f3f46;
  --color-neutral-800: #27272a;
  --color-neutral-900: #18181b;

  /* ===== Colors - Semantic ===== */
  --color-success-light: #dcfce7;
  --color-success: #22c55e;
  --color-success-dark: #16a34a;

  --color-warning-light: #fef3c7;
  --color-warning: #f59e0b;
  --color-warning-dark: #d97706;

  --color-error-light: #fee2e2;
  --color-error: #ef4444;
  --color-error-dark: #dc2626;

  --color-info-light: #dbeafe;
  --color-info: #3b82f6;
  --color-info-dark: #2563eb;

  /* ===== Typography ===== */
  --font-sans: 'Inter', 'Noto Sans JP', -apple-system, BlinkMacSystemFont, sans-serif;
  --font-mono: 'JetBrains Mono', 'Fira Code', monospace;

  --text-xs: 0.75rem;     /* 12px */
  --text-sm: 0.875rem;    /* 14px */
  --text-base: 1rem;      /* 16px */
  --text-lg: 1.125rem;    /* 18px */
  --text-xl: 1.25rem;     /* 20px */
  --text-2xl: 1.5rem;     /* 24px */
  --text-3xl: 1.875rem;   /* 30px */
  --text-4xl: 2.25rem;    /* 36px */

  --font-normal: 400;
  --font-medium: 500;
  --font-semibold: 600;
  --font-bold: 700;

  --leading-tight: 1.25;
  --leading-normal: 1.5;
  --leading-relaxed: 1.75;

  /* ===== Spacing ===== */
  --space-0: 0;
  --space-1: 0.25rem;   /* 4px */
  --space-2: 0.5rem;    /* 8px */
  --space-3: 0.75rem;   /* 12px */
  --space-4: 1rem;      /* 16px */
  --space-5: 1.25rem;   /* 20px */
  --space-6: 1.5rem;    /* 24px */
  --space-8: 2rem;      /* 32px */
  --space-10: 2.5rem;   /* 40px */
  --space-12: 3rem;     /* 48px */
  --space-16: 4rem;     /* 64px */

  /* ===== Border Radius ===== */
  --radius-none: 0;
  --radius-sm: 0.25rem;   /* 4px */
  --radius-md: 0.375rem;  /* 6px */
  --radius-lg: 0.5rem;    /* 8px */
  --radius-xl: 0.75rem;   /* 12px */
  --radius-2xl: 1rem;     /* 16px */
  --radius-full: 9999px;

  /* ===== Shadows ===== */
  --shadow-sm: 0 1px 2px 0 rgb(0 0 0 / 0.05);
  --shadow-md: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1);
  --shadow-lg: 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1);
  --shadow-xl: 0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1);

  /* ===== Transitions ===== */
  --transition-fast: 150ms ease;
  --transition-normal: 300ms ease;
  --transition-slow: 500ms ease;

  /* ===== Z-Index ===== */
  --z-dropdown: 1000;
  --z-sticky: 1020;
  --z-fixed: 1030;
  --z-modal-backdrop: 1040;
  --z-modal: 1050;
  --z-popover: 1060;
  --z-tooltip: 1070;
  --z-toast: 1080;
}
```

## 成果物格納先
- `プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/設計成果物/デザイントークン.css`

## 完了条件
- [ ] デザイントークン.css が存在する
- [ ] カラーパレット（Primary/Neutral/Semantic）が定義されている
- [ ] タイポグラフィスケール（8段階以上）が定義されている
- [ ] スペーシング（4px基準）が定義されている
- [ ] 角丸、シャドウ、トランジションが定義されている
- [ ] コントラスト比4.5:1以上を満たす組み合わせが保証されている

## 品質基準（ui-designスキルより）
- コントラスト比4.5:1以上（通常テキスト）
- Primary色は明度バリエーション（50〜900）を持つ
- Semantic色（Success/Warning/Error/Info）が定義されている
```

---

### 2.2 コンポーネント設計

```markdown
## 事前準備
以下のスキルをReadツールで読み込んでください:
- `.claude/skills/task/prototype-generator/SKILL.md`
- `.claude/skills/task/ui-design/SKILL.md`

## 役割
あなたはUIデザインの専門エージェントです。
再利用可能なUIコンポーネントを設計します。

## インプット
以下のファイルをReadツールで読み込んでください:
- `プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/仕様抽出結果/画面項目定義.json`
- `プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/設計成果物/デザイントークン.css`

## タスク
1. 共通コンポーネント一覧を作成する
2. 各コンポーネントのProps（TypeScript interface）を定義する
3. 状態バリエーション（Default/Hover/Active/Focus/Disabled/Error）を定義する
4. サイズバリエーション（sm/md/lg）を定義する

## アウトプット形式

### コンポーネント設計.md
```markdown
# コンポーネント設計書

## 1. Button

### Props定義
\`\`\`typescript
interface ButtonProps {
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  disabled?: boolean;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit' | 'reset';
  className?: string;
}
\`\`\`

### 状態バリエーション
| 状態 | 背景色 | テキスト色 | ボーダー | その他 |
|------|--------|------------|----------|--------|
| Default | primary-600 | white | none | - |
| Hover | primary-700 | white | none | cursor: pointer |
| Active | primary-800 | white | none | transform: scale(0.98) |
| Focus | primary-600 | white | ring-2 primary-300 | outline: none |
| Disabled | neutral-200 | neutral-400 | none | cursor: not-allowed, opacity: 0.6 |
| Loading | primary-600 | white | none | spinner表示 |

### サイズバリエーション
| サイズ | height | padding-x | font-size |
|--------|--------|-----------|-----------|
| sm | 36px | 12px | 14px |
| md | 40px | 16px | 14px |
| lg | 44px | 20px | 16px |
| icon | 40px | 0 | - |

---

## 2. Input

### Props定義
\`\`\`typescript
interface InputProps {
  id: string;
  name: string;
  type?: 'text' | 'email' | 'password' | 'number' | 'tel' | 'url';
  value?: string;
  defaultValue?: string;
  placeholder?: string;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  error?: string;
  label?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void;
  className?: string;
}
\`\`\`

### 状態バリエーション
| 状態 | 背景色 | ボーダー色 | その他 |
|------|--------|------------|--------|
| Default | white | neutral-300 | - |
| Hover | white | neutral-400 | - |
| Focus | white | primary-500 | ring-2 primary-100 |
| Disabled | neutral-100 | neutral-200 | cursor: not-allowed |
| Error | error-50 | error-500 | ring-2 error-100 |

---

## 3. Select

### Props定義
\`\`\`typescript
interface SelectProps {
  id: string;
  name: string;
  options: { value: string; label: string; disabled?: boolean }[];
  value?: string;
  defaultValue?: string;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  error?: string;
  label?: string;
  helperText?: string;
  onChange?: (value: string) => void;
  className?: string;
}
\`\`\`

---

## 4. Card

### Props定義
\`\`\`typescript
interface CardProps {
  children: React.ReactNode;
  variant?: 'default' | 'outline' | 'elevated';
  padding?: 'none' | 'sm' | 'md' | 'lg';
  className?: string;
}
\`\`\`

---

## 5. Table

### Props定義
\`\`\`typescript
interface TableProps<T> {
  data: T[];
  columns: {
    key: keyof T;
    header: string;
    width?: string;
    render?: (value: T[keyof T], row: T) => React.ReactNode;
  }[];
  onRowClick?: (row: T) => void;
  loading?: boolean;
  emptyMessage?: string;
}
\`\`\`

---

## 6. Modal / Dialog

### Props定義
\`\`\`typescript
interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  closeOnOverlayClick?: boolean;
  closeOnEscape?: boolean;
}
\`\`\`

---

## 7. Toast

### Props定義
\`\`\`typescript
interface ToastProps {
  message: string;
  type?: 'success' | 'error' | 'warning' | 'info';
  duration?: number; // ms, default: 3000
  action?: {
    label: string;
    onClick: () => void;
  };
}
\`\`\`
```

## 成果物格納先
- `プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/設計成果物/コンポーネント設計.md`

## 完了条件
- [ ] コンポーネント設計.md が存在する
- [ ] Button, Input, Select, Card, Table, Modal, Toast が定義されている
- [ ] 各コンポーネントのProps定義（TypeScript interface）がある
- [ ] 状態バリエーション（Default/Hover/Active/Focus/Disabled/Error）が定義されている
- [ ] サイズバリエーション（sm/md/lg）が定義されている

## 品質基準
- タッチターゲット44px以上を確保
- キーボード操作対応を考慮
- ARIA属性の使用を想定
```

---

## 3. UX設計エージェント（ux-designer）

### 3.1 ユーザーフロー詳細化

```markdown
## 事前準備
以下のスキルをReadツールで読み込んでください:
- `.claude/skills/task/prototype-generator/SKILL.md`
- `.claude/skills/task/ux-design/SKILL.md`

## 役割
あなたはUX設計の専門エージェントです。
ユーザーの目標達成までの最適な経路を設計します。

## インプット
以下のファイルをReadツールで読み込んでください:
- `プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/仕様抽出結果/状態遷移図.md`
- `プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/仕様抽出結果/画面遷移図.md`

## タスク
1. 主要タスク（3〜5個）のハッピーパスを定義する
2. 例外パス（エラー、キャンセル、中断）を定義する
3. 各画面での操作シーケンスを明記する

## アウトプット形式

### ユーザーフロー詳細.md
```markdown
# ユーザーフロー詳細

## 1. ログインフロー

### ハッピーパス
\`\`\`
○ 開始: ログイン画面表示
    ↓
□ メールアドレス入力
    ↓
□ パスワード入力
    ↓
□ ログインボタンクリック
    ↓
◇ 認証処理
    │
    ├─ 成功 →
    │     ↓
    │   □ ダッシュボード画面表示
    │     ↓
    │   ○ 終了: ログイン完了
    │
    └─ 失敗 → 例外パス参照
\`\`\`

### 例外パス

#### E1: 認証失敗
\`\`\`
◇ 認証処理（失敗）
    ↓
□ エラートースト表示「メールアドレスまたはパスワードが正しくありません」
    ↓
□ パスワードフィールドをクリア
    ↓
□ パスワードフィールドにフォーカス
    ↓
○ ログイン画面に留まる（再入力待ち）
\`\`\`

#### E2: バリデーションエラー
\`\`\`
□ ログインボタンクリック
    ↓
◇ フォームバリデーション（失敗）
    ↓
□ エラー箇所にインラインエラー表示
    ↓
□ 最初のエラー箇所にフォーカス
    ↓
○ 入力修正待ち
\`\`\`

### 操作シーケンス

| Step | 操作 | 期待結果 | 備考 |
|------|------|----------|------|
| 1 | ログイン画面を表示 | メールアドレスフィールドにフォーカス | オートフォーカス |
| 2 | メールアドレスを入力 | 入力値が表示される | - |
| 3 | Tabキーを押す | パスワードフィールドにフォーカス移動 | - |
| 4 | パスワードを入力 | ●●●で表示される | マスク表示 |
| 5 | Enterキーまたはログインボタン | 認証処理開始、ローディング表示 | ボタン無効化 |
| 6 | 認証成功 | ダッシュボードに遷移 | - |

---

## 2. データ登録フロー

### ハッピーパス
（同様の形式で記載）

### 例外パス
（同様の形式で記載）

### 操作シーケンス
（同様の形式で記載）
```

## 成果物格納先
- `プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/設計成果物/ユーザーフロー詳細.md`

## 完了条件
- [ ] ユーザーフロー詳細.md が存在する
- [ ] 主要タスク（3〜5個）のハッピーパスが定義されている
- [ ] 例外パス（エラー、キャンセル）が定義されている
- [ ] 各画面での操作シーケンスが明記されている

## 品質基準（ux-designスキルより）
- ニールセンの10原則を考慮
- ユーザーコントロールと自由（取り消し、戻る）を確保
- エラー回復手順を明示
```

---

## 4. フロントエンド実装エージェント（frontend-dev）

### 4.1 共通コンポーネント実装

```markdown
## 事前準備
以下のスキルをReadツールで読み込んでください:
- `.claude/skills/task/prototype-generator/SKILL.md`

## 役割
あなたはフロントエンド実装の専門エージェントです。
設計書に基づき、高品質なReact/Next.jsコンポーネントを実装します。

## インプット
以下のファイルをReadツールで読み込んでください:
- `プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/設計成果物/コンポーネント設計.md`
- `プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/設計成果物/デザイントークン.css`

## タスク
コンポーネント設計.md に基づき、以下のコンポーネントを実装する:
1. Button
2. Input
3. Select
4. Card
5. Table
6. Modal
7. Toast

## 実装標準
- TypeScript を使用
- 関数コンポーネント + Hooks
- Tailwind CSS でスタイリング
- forwardRef でref転送をサポート
- class-variance-authority (cva) でバリアント管理

## アウトプット
以下のファイルを作成:
- `プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/src/components/ui/button.tsx`
- `プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/src/components/ui/input.tsx`
- `プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/src/components/ui/select.tsx`
- `プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/src/components/ui/card.tsx`
- `プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/src/components/ui/table.tsx`
- `プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/src/components/ui/modal.tsx`
- `プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/src/components/ui/toast.tsx`
- `プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/src/components/ui/index.ts`（エクスポート）

## 完了条件
- [ ] 全コンポーネントが実装されている
- [ ] Props型定義が設計書どおり
- [ ] 状態バリエーション（Hover/Active/Focus/Disabled/Error）が実装されている
- [ ] サイズバリエーション（sm/md/lg）が実装されている
- [ ] TypeScriptエラーがない
```

---

## 5. 動作確認・テストエージェント（tester）

### 5.1 画面遷移テスト

```markdown
## 事前準備
以下のスキルをReadツールで読み込んでください:
- `.claude/skills/task/prototype-generator/SKILL.md`

## 役割
あなたは動作確認・テストの専門エージェントです。
プロトタイプが仕様どおりに動作するか検証します。

## インプット
以下のファイルをReadツールで読み込んでください:
- `プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/仕様抽出結果/画面遷移図.md`

プロトタイプを起動:
\`\`\`bash
cd プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ
npm run dev
\`\`\`

## タスク
1. 画面遷移図に記載された全遷移パスを検証する
2. 各遷移の結果を記録する
3. 問題があれば再現手順と期待動作を記載する

## アウトプット形式

### 画面遷移テスト.md
```markdown
# 画面遷移テスト結果

## テスト実施日
YYYY-MM-DD

## テスト環境
- ブラウザ: Chrome 120
- 解像度: 1920x1080
- プロトタイプURL: http://localhost:3000

## テスト結果サマリー
| 結果 | 件数 |
|------|------|
| OK | X件 |
| NG | X件 |
| 未テスト | X件 |

## 詳細結果

### 認証系画面遷移
| No | 遷移元 | 遷移先 | トリガー | 期待結果 | 実際の結果 | 判定 |
|----|--------|--------|----------|----------|------------|------|
| 1 | ログイン | ダッシュボード | ログインボタン | 認証成功後に遷移 | 遷移した | OK |
| 2 | ログイン | パスワードリセット | リンク | 画面遷移 | 遷移した | OK |

### メイン機能画面遷移
| No | 遷移元 | 遷移先 | トリガー | 期待結果 | 実際の結果 | 判定 |
|----|--------|--------|----------|----------|------------|------|
| 3 | 一覧 | 詳細 | 行クリック | 詳細画面に遷移 | 遷移した | OK |
| 4 | 一覧 | 新規登録 | 新規ボタン | 登録画面に遷移 | 404エラー | NG |

## NG項目詳細

### NG-001: 新規登録画面への遷移失敗
- **遷移元**: 一覧画面
- **トリガー**: 「新規登録」ボタンクリック
- **期待結果**: 新規登録画面が表示される
- **実際の結果**: 404エラーが表示される
- **再現手順**:
  1. http://localhost:3000/items にアクセス
  2. 「新規登録」ボタンをクリック
- **推定原因**: /items/new のルーティングが未実装
```

## 成果物格納先
- `プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/テスト結果/画面遷移テスト.md`

## 完了条件
- [ ] 画面遷移テスト.md が存在する
- [ ] 全遷移パスが検証されている
- [ ] 各遷移の結果（OK/NG）が記録されている
- [ ] NG項目は再現手順と期待動作が記載されている
- [ ] ブラウザの戻る/進むボタンも検証されている
```
