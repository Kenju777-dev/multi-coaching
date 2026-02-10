---
name: prototype-generator
description: Claude Codeを活用した高速・高品質プロトタイプ開発フレームワーク
---

# プロトタイプ開発フレームワーク

## 概要

本フレームワークは、Claude Codeを活用して人間の開発者を凌駕するスピードとクオリティでWebアプリケーションのプロトタイプを開発するための体系化されたガイドである。

---

## 呼び出し方法

### フェーズ3（基本設計）からの呼び出し

**タイミング**: `phase3-basic-design-guide` の Step 16（暫定品質ゲート通過）完了後、Step 17として**必須実行**

**前提条件**:
- Phase 2（要件定義）の成果物が完成している
- Phase 3（基本設計）の画面設計書・API契約が完成している

> **重要**: プロトタイプ作成はPhase 3の必須工程です。スキップは原則禁止。

**手順**:
```
1. ユーザーに「プロトタイプ作成を開始します」と通知
2. 本スキル（SKILL.md）を読み込む
3. templates/wbs-template.md をコピーして WBS を作成
4. Phase 1〜4 のタスクを順次実行
5. 完成後、4_ユーザ確認フォルダに格納
6. Step 18（最終レビュー）へ直行
```

> **ノンストップ実行**: デモ・フィードバック収集は行わない。プロトタイプ完成後は成果物を格納し、Step 18へ直行する。

### 簡易版と詳細版の選択

| 版 | タスク数 | 用途 | テンプレート |
|----|----------|------|--------------|
| 簡易版 | 18 | 小〜中規模、迅速な検証 | `templates/wbs-template.md` |
| 詳細版 | 22 | 大規模、品質重視 | 本SKILL.md内のWBS |

**選択基準**:
| 条件 | 推奨版 |
|------|--------|
| 画面数 ≤ 10 | 簡易版 |
| 画面数 > 10 | 詳細版 |
| 動的処理が複雑（CRUD + 条件分岐 + 状態管理） | 詳細版 |
| デザインパターン選択が必要 | 詳細版 |
| 迅速なPoCが目的 | 簡易版 |

### テンプレート・サンプルコードの活用

| ファイル | 用途 |
|----------|------|
| `templates/wbs-template.md` | WBS作成時にコピーして使用 |
| `templates/agent-prompts.md` | サブエージェントへの指示テンプレート |
| `templates/sample-code/setup-commands.md` | プロジェクト初期セットアップ手順 |
| `templates/sample-code/components.tsx` | UIコンポーネント実装サンプル |
| `templates/sample-code/layout-pages.tsx` | レイアウト・ページ実装サンプル |

---

### プロトタイプの定義

- **目的**: ユーザーが画面遷移および各画面内での操作を具体的に確認できるようにする
- **完成基準**:
  - すべての画面が実装されていること
  - 各画面内の動作が仕様書どおりに再現されていること（モックAPI・スタブ利用可）
  - **動的処理（フォーム送信、データCRUD、バリデーション、状態変化）が仕様どおりに動作すること**

---

## 1. 全体アーキテクチャ概要

> **詳細**: エージェント役割図・情報フロー・入力ファイル一覧の詳細は NickQ-prototype の以下を参照:
> - `.claude/rules/prototype-rules.md` セクション 2（技術スタック）、9（入力ファイル）
> - `.claude/skills/prototype/prototype-framework/SKILL.md`（実行フレームワーク全体）

**構成概要**:

| エージェント | 役割 |
|-------------|------|
| 親AI（オーケストレーター） | WBS管理・タスク割り当て・品質ゲート・トレーサビリティ |
| spec-reader | 仕様読解・要件抽出（Phase 1） |
| ui/ux-designer | デザインパターン作成・コンポーネント設計（Phase 2） |
| frontend-dev | Template/Page分離実装・モックAPI（Phase 3） |
| tester | トレーサビリティ検証・動的処理テスト（Phase 4） |

**入力ファイル（必須）**: Phase 1〜3 の承認済み成果物（ペルソナシート、機能要求一覧、画面要求一覧、UIデザイン方針書、ユーザーフロー図、画面設計書、画面遷移図等）

---

## 2. 実装漏れ防止：仕様トレーサビリティ

### 2.1 トレーサビリティの概念

**仕様書の各項目がプロトタイプのどの部分で実装されているかを追跡可能にする仕組み。**

```
[仕様書]                    [抽出結果]              [実装]
画面要求 SCR-0001      →   画面一覧.json         → src/app/login/page.tsx
機能要求 FUNC-0001     →   動的処理一覧.json     → src/hooks/use-auth.ts
バリデーション VAL-001 →   画面項目定義.json     → src/lib/validators.ts
```

### 2.2 トレーサビリティマトリクス（成果物）

Phase 1完了時に `projects/{slug}/specs/トレーサビリティ.md` を作成：

```markdown
# 仕様トレーサビリティマトリクス

## 画面トレース
| 仕様ID | 仕様書記載 | 抽出結果 | 実装ファイル | 実装状態 |
|--------|-----------|----------|--------------|----------|
| SCR-0001 | ログイン画面 | 画面一覧.json#SCR-0001 | src/app/login/page.tsx | 未実装 |

## 動的処理トレース
| 仕様ID | 処理内容 | 抽出結果 | 実装ファイル | 実装状態 |
|--------|---------|----------|--------------|----------|
| DYN-0001 | ログイン認証 | 動的処理一覧.json#DYN-0001 | src/hooks/use-auth.ts | 未実装 |

## バリデーショントレース
| 仕様ID | 対象項目 | ルール | 実装ファイル | 実装状態 |
|--------|---------|--------|--------------|----------|
| VAL-0001 | メールアドレス | 形式チェック | src/lib/validators.ts | 未実装 |
```

### 2.3 フェーズ間レビューポイント

```
Phase 1完了時:
  □ 全仕様項目がトレーサビリティマトリクスに登録されている
  □ 抽出漏れがないことを仕様書と突合確認

Phase 2完了時:
  □ デザインパターンがユーザー選択済み
  □ コンポーネント設計が全画面項目をカバー

Phase 3完了時:
  □ トレーサビリティマトリクスの「実装状態」が全て「実装済み」
  □ 実装ファイルパスが全て記入されている

Phase 4完了時:
  □ 全トレース項目のテストがPASS
  □ 仕様書との差異が0件または許容範囲
```

### 2.4 レビューFAIL時のフィードバックループ

```
タスク実行 → レビュー実施
  ├─ PASS → 次タスクへ
  └─ FAIL → 指摘事項記録 → 修正タスク作成（Task-PT-XXX-fix-N） → 修正 → 再レビュー
```

---

## 3. 動的処理の抽出と実装

### 3.1 動的処理の定義

プロトタイプで再現すべき動的処理：

| カテゴリ | 処理内容 | 実装方法 |
|----------|----------|----------|
| **フォーム処理** | 入力値のバインディング、リアルタイムバリデーション | React Hook Form + Zod |
| **データCRUD** | 作成・読取・更新・削除操作 | Zustand + ローカルストレージ |
| **状態管理** | ログイン状態、選択状態、フィルタ状態 | Zustand |
| **API通信** | データ取得・送信（モック） | モックAPI + 遅延シミュレーション |
| **UI状態** | ローディング、成功、エラー表示 | useState + トースト |
| **画面遷移** | 条件分岐付き遷移、パラメータ付き遷移 | Next.js Router |
| **モーダル/ダイアログ** | 確認ダイアログ、詳細表示 | 状態管理 + Portal |
| **一覧操作** | ソート、フィルタ、ページネーション | クライアントサイド処理 |

### 3.2 動的処理一覧.json（成果物フォーマット）

```json
{
  "dynamicProcesses": [
    {
      "id": "DYN-0001",
      "name": "ログイン認証",
      "category": "フォーム処理",
      "trigger": "ログインボタンクリック",
      "screen": "SCR-0001",
      "input": { "fields": ["email", "password"] },
      "process": {
        "steps": [
          "入力バリデーション実行",
          "認証API呼び出し（モック）",
          "認証成功時: トークン保存、ダッシュボードへ遷移",
          "認証失敗時: エラーメッセージ表示"
        ]
      },
      "output": {
        "success": "ダッシュボード画面へ遷移",
        "failure": "エラートースト表示"
      },
      "relatedSpecs": ["FUNC-0001", "VAL-0001", "VAL-0002"]
    }
  ]
}
```

### 3.3 動的処理実装ガイド

#### 3.3.1 フォーム処理の実装パターン

```typescript
// src/hooks/use-form-with-validation.ts
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

// 仕様書のバリデーションルールをZodスキーマに変換
const loginSchema = z.object({
  email: z.string().min(1, 'メールアドレスは必須です').email('有効なメールアドレスを入力してください'),
  password: z.string().min(8, 'パスワードは8文字以上で入力してください'),
});

export function useLoginForm() {
  const form = useForm({ resolver: zodResolver(loginSchema), mode: 'onBlur' });
  const onSubmit = async (data) => { /* ローディング → モックAPI → 成功/失敗 */ };
  return { form, onSubmit };
}
```

#### 3.3.2 データCRUDの実装パターン

```typescript
// src/stores/items-store.ts
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface ItemsStore {
  items: Item[];
  isLoading: boolean;
  fetchItems: () => Promise<void>;
  addItem: (item: Omit<Item, 'id'>) => Promise<void>;
  updateItem: (id: string, updates: Partial<Item>) => Promise<void>;
  deleteItem: (id: string) => Promise<void>;
}

export const useItemsStore = create<ItemsStore>()(
  persist(
    (set, get) => ({
      items: [],
      isLoading: false,
      fetchItems: async () => {
        set({ isLoading: true });
        await new Promise(r => setTimeout(r, 300)); // モック遅延
        set({ isLoading: false });
      },
      addItem: async (item) => {
        set({ isLoading: true });
        await new Promise(r => setTimeout(r, 300));
        const newItem = { ...item, id: crypto.randomUUID() };
        set(state => ({ items: [...state.items, newItem], isLoading: false }));
      },
      // ... 他のCRUD操作
    }),
    { name: 'items-storage' }
  )
);
```

#### 3.3.3 条件分岐付き画面遷移

```typescript
// src/app/order/confirm/page.tsx
'use client';
import { useRouter } from 'next/navigation';
import { useOrderStore } from '@/stores/order-store';

export default function OrderConfirmPage() {
  const router = useRouter();
  const { order, submitOrder } = useOrderStore();

  const handleSubmit = async () => {
    const result = await submitOrder();
    // 仕様書の遷移条件に基づく分岐
    if (result.requiresApproval) router.push('/order/approval');
    else if (result.paymentRequired) router.push(`/payment?orderId=${result.orderId}`);
    else router.push(`/order/complete/${result.orderId}`);
  };

  return (/* ... */);
}
```

---

## 4. UI/UXデザイン品質確保

> **詳細**: デザインパターン選択プロセス・レビューチェックリスト（視覚設計・インタラクション・ニールセン10原則）は以下を参照:
> - `ui-design` スキル（デザイン品質基準）
> - `ux-design` スキル（UX品質基準）
> - NickQ-prototype `.claude/docs/prototype-rules-reference.md`

**要点**:
- 複数パターン（2〜3案）を作成し、ユーザーに選択してもらう
- 選択パターンで全画面を展開
- Phase 4 で品質チェックリストに基づくレビューを実施

---

## 5. タスク分解（WBS）

### 5.1 フェーズ別タスク概要

| フェーズ | タスク数 | 主な成果物 | 並列実行 | レビューポイント |
|----------|---------|-----------|---------|----------------|
| Phase 1: 仕様理解 | 7 | specs/（仕様抽出結果）、トレーサビリティ.md | Task 1〜6並列可 | Phase 1完了レビュー |
| Phase 2: 画面設計 | 5 | 設計成果物/（デザインパターン、コンポーネント設計） | 一部並列可 | デザインパターン選択（ブロッキング） |
| Phase 3: 実装 | 6 | src/（Template/Page/Components）、package.json | Task 16-17並列可 | - |
| Phase 4: 動作確認 | 4 | テスト結果/（トレース検証、動的処理テスト、最終レポート） | 順次実行 | 最終レビュー |

> **詳細WBS**: 各タスク（Task-PT-001〜022）の入力・出力・完了条件・レビュー観点は `templates/wbs-template.md`（簡易版18タスク）を参照。詳細版（22タスク）が必要な場合は大規模プロジェクト向けに拡張する。

### 5.2 依存関係と並列実行

```
Phase 1（仕様理解）:
  Task-PT-001〜006 → 全て並列実行可能
         ↓
  Task-PT-007（トレーサビリティ作成）
         ↓
  [Phase 1完了レビュー]
         ↓
Phase 2（画面設計）:
  Task-PT-008（デザインパターン作成）
         ↓
  Task-PT-009（ユーザー選択）★ブロッキング
         ↓
  Task-PT-010 → ─────────────┐
  Task-PT-011 → ─────────────┼→ Task-PT-012
                            ─┘
         ↓
Phase 3（実装）:
  Task-PT-013 → Task-PT-014 → Task-PT-015 → Task-PT-016 ─┐
                               Task-PT-017（並列可） ─────┼→ Task-PT-018
                                                        ─┘
         ↓
Phase 4（動作確認）:
  Task-PT-019 → Task-PT-020 → Task-PT-021 → Task-PT-022
```

---

## 6. 実装標準・ベストプラクティス

### 6.1 技術スタック

> **注意**: デフォルト技術スタックは NickQ-prototype `.claude/rules/prototype-rules.md` セクション 2 が正本。プロジェクト仕様で別ライブラリが指定された場合はそちらを優先。

| カテゴリ | 採用技術 | 理由 |
|----------|----------|------|
| フレームワーク | Next.js 14+ (App Router) | 高速開発、ファイルベースルーティング |
| 言語 | TypeScript | 型安全性、エディタサポート |
| UIライブラリ | MUI 5.x (@mui/material) | 豊富なコンポーネント、アクセシビリティ |
| スタイリング | MUI Theme (sx prop) | 統一されたデザインシステム |
| アイコン | @mui/icons-material | UI統一 |
| 状態管理 | React hooks | NickQ-prototype標準（プロトタイプでは軽量に保つ） |
| フォーム | React Hook Form + Zod（表示のみ） | バリデーション統合、型安全 |

### 6.2 ディレクトリ構成（Presentational/Container パターン）

> **重要**: プロトタイプは **Template層（UI）** と **Page層（ロジック）** を分離して実装する。
> Phase 5 連携時は Template層のみ引き継ぎ、ロジック層は本番で再実装する。

```
projects/{slug}/
│
├── design/                    ← 【連携対象】デザイントークン
│   └── theme.ts               # MUI テーマ設定
│
├── specs/                     ← 【連携対象】仕様抽出結果
│   ├── 画面一覧.json
│   ├── 画面遷移図.md
│   ├── 画面項目定義.json
│   ├── 動的処理一覧.json
│   ├── 状態遷移図.md
│   ├── エラー定義.json
│   ├── データモデル.json
│   ├── API定義.json
│   └── トレーサビリティ.md
│
├── 設計成果物/                # Phase 2 成果物
│   ├── デザイン方針.md
│   ├── デザインパターン/
│   │   ├── pattern-A/
│   │   ├── pattern-B/
│   │   └── selected/
│   ├── コンポーネント設計.md
│   └── インタラクション定義.md
│
├── src/
│   ├── templates/             ← 【連携対象】★全画面のUIテンプレート
│   ├── components/            ← 【連携対象】共通UIコンポーネント
│   │   ├── layout/            # Header, Sidebar, Footer
│   │   └── features/          # 機能別コンポーネント
│   ├── app/                   ← 【連携しない】Next.js App Router（ロジック層）
│   ├── hooks/                 ← 【連携しない】カスタムフック
│   ├── stores/                ← 【連携しない】状態管理
│   ├── mocks/                 ← 【連携しない】モックAPI
│   ├── lib/                   ← 【連携しない】ユーティリティ
│   └── types/                 ← 【連携対象】型定義（エンティティ型、API型）
│
├── テスト結果/                # Phase 4 成果物
│   ├── トレース検証結果.md
│   ├── 動的処理テスト.md
│   └── 最終レポート.md
│
├── WBS.md
└── package.json
```

### 6.3 Phase 5 連携時のレイヤー分離

| レイヤー | 内容 | 連携 | 本番での使い方 |
|---------|------|:---:|--------------|
| `design/` | テーマ設定 | ✓ | デザイントークンをそのまま使用 |
| `specs/` | 仕様抽出結果 | ✓ | 実装設計の入力として使用 |
| `src/templates/` | 全画面のUI構造（propsでデータ受け取り） | ✓ | **レイアウト・見た目を完全に引き継ぐ** |
| `src/components/` | 共通UIコンポーネント | ✓ | Button, Card等の再利用パーツ |
| `src/types/` | エンティティ型、API型 | ✓ | 型定義をそのまま使用 |
| `src/app/` | App Routerページ（ロジック層） | ✗ | 本番で実APIを使って再実装 |
| `src/hooks/` | カスタムフック | ✗ | 本番で再実装 |
| `src/stores/` | 状態管理 | ✗ | 本番で再設計 |
| `src/mocks/` | モックAPI | ✗ | 本番では実API使用 |

### 6.4 Presentational/Container パターンの実装例

**Template層（連携対象）- UIのみ:**

```tsx
// src/templates/LoginPageTemplate.tsx
export interface LoginPageTemplateProps {
  email: string;
  setEmail: (value: string) => void;
  password: string;
  setPassword: (value: string) => void;
  error: string | null;
  isLoading: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

export function LoginPageTemplate({ onSubmit, email, setEmail, password, setPassword, error, isLoading }: LoginPageTemplateProps) {
  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center' }}>
      <Card sx={{ width: 384, p: 3 }}>
        <Typography variant="h5">ログイン</Typography>
        <form onSubmit={onSubmit}>
          <TextField value={email} onChange={(e) => setEmail(e.target.value)} />
          <TextField type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          {error && <Alert severity="error">{error}</Alert>}
          <Button type="submit" variant="contained" disabled={isLoading}>ログイン</Button>
        </form>
      </Card>
    </Box>
  );
}
```

**Page層（連携しない）- プロトタイプ版:**

```tsx
// src/app/login/page.tsx
'use client';
import { useState } from 'react';
import { LoginPageTemplate } from '@/templates/LoginPageTemplate';
import { useMockAuth } from '@/hooks/use-mock-auth';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { login, isLoading, error } = useMockAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await login(email, password);
  };

  return <LoginPageTemplate email={email} setEmail={setEmail} password={password} setPassword={setPassword} error={error} isLoading={isLoading} onSubmit={handleSubmit} />;
}
```

**本番での使い方（Phase 5）**: Page層のみ `useMockAuth` → `useAuth`（実API）に差し替え。Template層はそのまま再利用。

### 6.5 スクリーンショット保存ルール

Phase 4（動作確認）で `browser_take_screenshot` を使用する際は、必ずプロジェクトルートからの相対パスを `filename` に指定すること。

| 用途 | 保存先 |
|------|--------|
| テスト証跡 | `{プロジェクト}/phase3-基本設計/3_Work in progress/プロトタイプ/テスト結果/{テスト名}.png` |

> **禁止**: `filename` 省略やファイル名のみの指定（例: `screenshot.png`）。ワークスペースルート直下にファイルが散乱する原因となる。

### 6.6 Template実装の必須ルール

1. **全画面はTemplate/Page分離で実装すること**
2. **Templateファイル命名**: `src/templates/{画面名}Template.tsx`
3. **Template実装規則**: 状態（useState）を持たない、API呼び出しをしない、全データはpropsで受け取る

**禁止**: Template内でuseState/useEffect使用、fetch/axios呼び出し、モックデータのハードコード

---

## 7. 品質保証サマリー

### 実装漏れ防止策

| 対策 | 内容 | タイミング |
|------|------|-----------|
| トレーサビリティマトリクス | 仕様ID→抽出結果→実装ファイルの紐付け | Phase 1完了時作成、Phase 3で更新 |
| フェーズ間レビュー | 各フェーズ完了時の品質ゲート | Phase 1, 4完了時 |
| トレース検証 | 全仕様項目の実装・動作確認 | Phase 4 Task-PT-019 |

### UI/UX品質確保策

| 対策 | 内容 | タイミング |
|------|------|-----------|
| デザインパターン選択 | 複数案からユーザーが選択 | Phase 2 Task-PT-009 |
| 品質チェックリスト | 視覚・インタラクション・UX観点 | Phase 4 Task-PT-021 |
| ui-design/ux-designスキル参照 | 品質基準の明文化 | 設計・レビュー時 |

### 動的処理再現策

| 対策 | 内容 | タイミング |
|------|------|-----------|
| 動的処理一覧抽出 | 全動的処理の洗い出し | Phase 1 Task-PT-003 |
| モックAPI実装 | 遅延付きモックでリアルな挙動再現 | Phase 3 Task-PT-017 |
| 動的処理テスト | 全処理のハッピーパス・例外パス検証 | Phase 4 Task-PT-020 |

---

## 8. 参照ルール・スキル

| スキル | 用途 | 参照タイミング |
|--------|------|---------------|
| `prototype-generator` | フレームワーク全体 | 常時 |
| `ui-design` | デザイン品質基準、パターン作成 | Phase 2 |
| `ux-design` | UX品質基準、ユーザーフロー設計 | Phase 2, 4 |
| `task-management` | WBS形式、タスク管理 | WBS作成時 |
| `user-confirmation` | ユーザー確認フロー | Phase 2 デザイン選択時 |
| NickQ-prototype `.claude/rules/prototype-rules.md` | 技術スタック・実装規則の正本 | 常時 |

---

## 9. 実行例

### 9.1 プロトタイプ開発開始コマンド

```bash
# プロトタイプディレクトリ作成
mkdir -p プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/{design,specs,設計成果物,テスト結果}
mkdir -p プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/設計成果物/デザインパターン/{pattern-A,pattern-B,selected}
mkdir -p プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/src/{templates,components,pages,hooks,stores,mocks}
```

### 9.2 親AIの実行フロー

```
1. 仕様ドキュメントの存在確認
   → phase2-要件定義/ と phase3-基本設計/ の存在を確認

2. Phase 1: 仕様理解タスクを並列実行
   → Task-PT-001〜006 を並列でエージェントに依頼
   → Task-PT-007 でトレーサビリティ作成
   → Phase 1完了レビュー

3. Phase 2: 画面設計タスクを順次実行
   → Task-PT-008 デザインパターン作成
   → Task-PT-009 ユーザーにパターン選択を依頼（ブロッキング）
   → Task-PT-010〜012 を順次実行

4. Phase 3: 実装タスクを実行
   → Task-PT-013〜015 を順次実行
   → Task-PT-016, 017 を並列実行
   → Task-PT-018 で統合

5. Phase 4: 動作確認タスクを実行
   → Task-PT-019〜022 を順次実行
   → 指摘事項があれば修正→再レビュー

6. 完了報告
   → プロトタイプの起動方法とアクセスURLを報告
```

### 9.3 プロトタイプ起動方法

```bash
cd プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ
npm install
npm run dev

# ブラウザで http://localhost:3000 にアクセス
```
