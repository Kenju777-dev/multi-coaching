# フロントエンドコードレビュー結果

**レビュー日時**: 2026-02-04
**レビュー対象**: SalesQuest/apps/web/app/ 配下のTypeScript/TSXファイル
**レビューファイル数**: 14ファイル

---

## レビュー方式

### 形式レビュー（第1層）
- コーディング規約準拠: PASS
- TypeScript型定義: PASS（重複あり、軽微）
- コンポーネント構造: PASS
- ファイル命名規則: PASS

### 内容レビュー（第2層）
- UI/UX仕様準拠: PASS
- セキュリティ対策: FAIL（localStorage トークン保存）
- アクセシビリティ: PASS（改善点あり）
- レスポンシブ対応: PASS

---

## サマリー

- **総合評価**: B
- **重大な問題**: 3件
- **軽微な問題**: 8件
- **推奨改善**: 10件

---

## 重大な問題（修正必須）

### 1. [セキュリティ] localStorage への認証トークン保存

**該当ファイル**: 全ページコンポーネント

**問題内容**:
```typescript
const token = localStorage.getItem('accessToken');
```

認証トークンを `localStorage` に保存している。これはXSS攻撃に対して脆弱であり、悪意のあるスクリプトがトークンを窃取できる可能性がある。

**リスクレベル**: 高

**推奨対応**:
- HttpOnly Cookie を使用してトークンを管理する
- または、セッションストレージと適切なCSP (Content Security Policy) を組み合わせる
- バックエンド側でトークンをHttpOnlyクッキーとして返却するように変更

---

### 2. [セキュリティ] API URLのクライアントサイド露出

**該当ファイル**: `page.tsx` (ルート)

**問題内容**:
```typescript
<p>
  API URL: <code>{process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'}</code>
</p>
```

開発用の情報がプロダクションでも表示される可能性がある。内部APIエンドポイントの露出はセキュリティリスク。

**リスクレベル**: 中

**推奨対応**:
- この表示を削除するか、開発環境でのみ表示するように条件分岐を追加
- `process.env.NODE_ENV === 'development'` でガード

---

### 3. [セキュリティ] XSS対策の不備 - dangerouslySetInnerHTML未使用だが注意

**該当ファイル**: 全コンポーネント

**問題内容**:
現状では `dangerouslySetInnerHTML` は使用されていないが、ユーザー入力（`description`、`remarks`等）を表示する際に、将来的にリッチテキストを導入した場合のリスクがある。

また、`mailto:` リンクの生成においてメールアドレスのバリデーションが不十分:
```typescript
{contact.email ? <a href={`mailto:${contact.email}`}>{contact.email}</a> : '-'}
```

**リスクレベル**: 中

**推奨対応**:
- メールアドレスの形式バリデーションを追加
- 将来的なリッチテキスト導入時のサニタイズ処理を検討

---

## 軽微な問題（推奨修正）

### 1. [コード品質] 言語の不統一

**該当ファイル**: `opportunities/page.tsx`, `opportunities/[opportunityNo]/page.tsx`, `projects/page.tsx`, `projects/[projectNo]/page.tsx`

**問題内容**:
一部のファイルで英語のUIテキストが使用されている（"Loading...", "Delete", "Search"等）のに対し、他のファイルでは日本語が使用されている。

**推奨対応**:
- 国際化(i18n)ライブラリの導入を検討（next-intl等）
- または統一的に日本語化

---

### 2. [コード品質] 型定義の重複

**該当ファイル**: 複数のページコンポーネント

**問題内容**:
`Account`, `Lead`, `Member`等のインターフェースが各ファイルで個別に定義されており、同じ型が複数箇所に存在する。

```typescript
// accounts/page.tsx
interface Account {
  accountCode: string;
  name: string;
  // ...
}

// accounts/[accountCode]/page.tsx
interface Account {
  accountCode: string;
  name: string;
  // ... (より詳細なプロパティ)
}
```

**推奨対応**:
- `types/` または `interfaces/` ディレクトリを作成し、共通の型定義を一元管理
- APIレスポンス型はバックエンドと共有するか、自動生成を検討

---

### 3. [UX] ローディング状態の表示が単純

**該当ファイル**: 全ページコンポーネント

**問題内容**:
```typescript
{loading ? (
  <p>読み込み中...</p>
) : // ...
```

シンプルなテキスト表示のみで、ユーザー体験として改善の余地がある。

**推奨対応**:
- スピナーやスケルトンUIの導入
- 共通のローディングコンポーネントを作成

---

### 4. [アクセシビリティ] フォームのラベル関連付け不足

**該当ファイル**: 複数のモーダルコンポーネント

**問題内容**:
一部のフォーム要素で `<label>` と `<input>` の関連付けが `htmlFor` / `id` 属性で行われていない。

```typescript
<label style={{ display: 'block', marginBottom: '0.5rem' }}>
  取引先コード <span style={{ color: 'red' }}>*</span>
</label>
<input type="text" value={accountCode} ... />
```

**推奨対応**:
- `htmlFor` と `id` 属性を追加してアクセシビリティを向上

---

### 5. [コード品質] インラインスタイルの多用

**該当ファイル**: 全ページコンポーネント

**問題内容**:
ほぼ全てのスタイリングがインラインスタイルで記述されている。

```typescript
style={{
  padding: '0.5rem 1rem',
  backgroundColor: '#007bff',
  color: 'white',
  border: 'none',
  borderRadius: '4px',
  cursor: 'pointer',
}}
```

これにより:
- コードの冗長性が高い
- スタイルの再利用性が低い
- 保守性が低下

**推奨対応**:
- CSS Modules または Tailwind CSS の導入
- または styled-components / emotion の導入

---

### 6. [UX] エラーメッセージのユーザーフレンドリー化

**該当ファイル**: 全ページコンポーネント

**問題内容**:
エラーメッセージがAPIからのレスポンスをそのまま表示している場合がある。

```typescript
throw new Error(data.error?.message ?? '作成に失敗しました');
```

**推奨対応**:
- ユーザーフレンドリーなエラーメッセージへのマッピング
- エラーコードに基づいた適切なメッセージ表示

---

### 7. [パフォーマンス] useCallback の依存配列

**該当ファイル**: 複数のページコンポーネント

**問題内容**:
`fetchAccounts` などの関数で `useCallback` の依存配列に検索条件を含めているが、これにより検索条件変更のたびに関数が再生成される。

```typescript
const fetchAccounts = useCallback(async () => {
  // ...
}, [searchName, page]); // 検索条件変更で再生成
```

**推奨対応**:
- 状態管理ライブラリ（React Query, SWR等）の導入を検討
- または依存配列の設計を見直し

---

### 8. [UX] confirm/alert の使用

**該当ファイル**: 削除機能を持つ全コンポーネント

**問題内容**:
ブラウザネイティブの `confirm()` と `alert()` を使用している。

```typescript
if (!confirm('この取引先を削除しますか？')) return;
alert(err instanceof Error ? err.message : '削除に失敗しました');
```

**推奨対応**:
- カスタムモーダルダイアログの実装
- トースト通知ライブラリの導入（react-hot-toast等）

---

## 推奨改善（任意）

### 1. [コード品質] 共通コンポーネントの抽出

**内容**: 以下のパターンが繰り返し使用されており、共通コンポーネント化が有効:
- テーブルコンポーネント（ページネーション付き）
- モーダルコンポーネント
- 検索フォームコンポーネント
- ステータスバッジコンポーネント

---

### 2. [コード品質] カスタムフックの抽出

**内容**: API呼び出しパターンが共通化可能:
- `useApiRequest` - 認証ヘッダー付きfetchのラッパー
- `usePagination` - ページネーションロジック
- `useAuth` - 認証状態管理

---

### 3. [パフォーマンス] React Query / SWR の導入

**内容**: データフェッチングに React Query または SWR を導入することで:
- キャッシュ管理
- 重複リクエストの排除
- バックグラウンド更新
- エラーハンドリングの標準化

---

### 4. [コード品質] エラーバウンダリの実装

**内容**: 予期せぬエラーでアプリ全体がクラッシュしないよう、エラーバウンダリを実装。

---

### 5. [UX] フォームバリデーションライブラリの導入

**内容**: React Hook Form + Zod の導入により:
- クライアントサイドバリデーションの強化
- フォーム状態管理の簡素化
- 型安全なバリデーション

---

### 6. [アクセシビリティ] キーボードナビゲーションの改善

**内容**:
- モーダルでのフォーカストラップ
- Escキーでのモーダルクローズ
- テーブル行へのキーボードアクセス

---

### 7. [UX] 楽観的更新 (Optimistic Update)

**内容**: 削除やステータス変更時に、サーバーレスポンスを待たずにUIを更新し、失敗時にロールバックする実装。

---

### 8. [コード品質] 環境変数の型定義

**内容**: `env.d.ts` ファイルを作成し、環境変数の型を定義:
```typescript
declare namespace NodeJS {
  interface ProcessEnv {
    NEXT_PUBLIC_API_URL: string;
  }
}
```

---

### 9. [テスト] コンポーネントテストの追加

**内容**: Jest + React Testing Library によるユニットテストの追加を推奨。

---

### 10. [UX] レスポンシブデザインの強化

**内容**: 現状のスタイリングはデスクトップ中心。モバイル対応を強化することを推奨。

---

## 良い点

### 1. 一貫したコンポーネント構造
- 各ページで一覧表示、詳細表示、作成モーダルの構造が統一されている
- CRUD操作のパターンが一貫している

### 2. TypeScriptの活用
- 適切にインターフェースが定義されている
- 型安全性が確保されている

### 3. エラーハンドリング
- try-catch による適切なエラーハンドリング
- 認証エラー(401)、Not Found(404)の個別対応

### 4. ローディング状態の管理
- 各API呼び出しでローディング状態を適切に管理
- 連続クリック防止（ボタンのdisabled制御）

### 5. ページネーションの実装
- 一覧ページに適切なページネーションが実装されている
- ページ数とトータル件数の表示

### 6. 日本語ローカライズ
- 多くのページで日本語UIが実装されている
- 日付・通貨のフォーマットが日本向けに設定されている

### 7. 条件付きレンダリング
- 権限やステータスに応じた適切なUI制御
  - 例: クローズした商談では編集・削除ボタンを非表示

### 8. フォームバリデーション
- HTML5の`required`、`maxLength`、`min`属性の活用
- 必須項目の視覚的表示（赤いアスタリスク）

---

## レビュー対象ファイル一覧

| ファイルパス | LOC | 主な機能 |
|------------|-----|---------|
| layout.tsx | 19 | ルートレイアウト |
| page.tsx | 12 | ホームページ |
| accounts/page.tsx | 401 | 取引先一覧・作成 |
| accounts/[accountCode]/page.tsx | 875 | 取引先詳細・編集 |
| leads/page.tsx | 528 | リード一覧・作成 |
| leads/[id]/page.tsx | 664 | リード詳細・編集・転換 |
| dashboard/page.tsx | 633 | ダッシュボード |
| opportunities/page.tsx | 502 | 商談一覧・作成 |
| opportunities/[opportunityNo]/page.tsx | 819 | 商談詳細・編集 |
| members/page.tsx | 612 | メンバー一覧・作成 |
| members/[id]/page.tsx | 884 | メンバー詳細・編集 |
| sales-targets/page.tsx | 686 | 売上目標管理 |
| projects/page.tsx | 541 | 案件一覧・作成 |
| projects/[projectNo]/page.tsx | 833 | 案件詳細・編集 |

---

## 結論

SalesQuestのフロントエンドコードは、基本的な機能が適切に実装されており、一貫したコーディングパターンが維持されています。しかし、セキュリティ面（特にトークン管理）については早急な対応が必要です。

また、長期的な保守性とスケーラビリティの観点から、共通コンポーネントの抽出、状態管理ライブラリの導入、スタイリング手法の標準化を検討することを強く推奨します。

---

**レビュアー**: Claude Code Review
**レビュー完了日**: 2026-02-04
