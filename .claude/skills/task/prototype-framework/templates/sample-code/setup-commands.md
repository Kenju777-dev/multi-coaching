# プロトタイプ初期セットアップコマンド

## 1. プロジェクト構造作成

```bash
# プロトタイプディレクトリ作成
mkdir -p プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ/{specs,設計成果物,テスト結果}

# Next.js プロジェクト初期化
cd プロジェクト/phase3-基本設計/3_Work in progress/プロトタイプ
npx create-next-app@latest . --typescript --tailwind --app --src-dir --import-alias "@/*" --yes
```

## 2. 依存パッケージインストール

```bash
# 状態管理・フォーム・バリデーション
npm install zustand @tanstack/react-query zod react-hook-form @hookform/resolvers

# UIユーティリティ
npm install class-variance-authority clsx tailwind-merge lucide-react

# 開発用
npm install -D @types/node
```

## 3. ユーティリティ関数作成

### src/lib/utils.ts
```typescript
import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
```

## 4. Tailwind設定更新

### tailwind.config.ts
```typescript
import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/templates/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#93c5fd',
          400: '#60a5fa',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
          800: '#1e40af',
          900: '#1e3a8a',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Noto Sans JP', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
export default config;
```

## 5. グローバルスタイル更新

### src/app/globals.css
```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    --background: 0 0% 100%;
    --foreground: 240 10% 3.9%;
    --card: 0 0% 100%;
    --card-foreground: 240 10% 3.9%;
    --popover: 0 0% 100%;
    --popover-foreground: 240 10% 3.9%;
    --primary: 221.2 83.2% 53.3%;
    --primary-foreground: 210 40% 98%;
    --secondary: 210 40% 96.1%;
    --secondary-foreground: 222.2 47.4% 11.2%;
    --muted: 210 40% 96.1%;
    --muted-foreground: 215.4 16.3% 46.9%;
    --accent: 210 40% 96.1%;
    --accent-foreground: 222.2 47.4% 11.2%;
    --destructive: 0 84.2% 60.2%;
    --destructive-foreground: 210 40% 98%;
    --border: 214.3 31.8% 91.4%;
    --input: 214.3 31.8% 91.4%;
    --ring: 221.2 83.2% 53.3%;
    --radius: 0.5rem;
  }

  * {
    @apply border-border;
  }

  body {
    @apply bg-background text-foreground;
  }
}
```

## 6. ディレクトリ構造作成

```bash
# コンポーネントディレクトリ
mkdir -p src/components/{ui,layout,features}

# その他のディレクトリ
mkdir -p src/{hooks,stores,mocks,lib,types}

# 初期ファイル作成
touch src/components/ui/index.ts
touch src/stores/index.ts
touch src/types/index.ts
touch src/lib/utils.ts
```

## 7. 型定義ファイル

### src/types/index.ts
```typescript
// API Response
export interface ApiResponse<T> {
  data: T;
  message?: string;
  success: boolean;
}

// Pagination
export interface PaginationParams {
  page: number;
  limit: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// Common Entity
export interface BaseEntity {
  id: string;
  createdAt: string;
  updatedAt: string;
}
```

## 8. モックデータベース

### src/mocks/db.ts
```typescript
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface MockDbState {
  [key: string]: unknown[];
  _setCollection: (name: string, data: unknown[]) => void;
  _getCollection: <T>(name: string) => T[];
  _addItem: <T extends { id: string }>(name: string, item: T) => void;
  _updateItem: <T extends { id: string }>(name: string, id: string, updates: Partial<T>) => void;
  _deleteItem: (name: string, id: string) => void;
}

export const useMockDb = create<MockDbState>()(
  persist(
    (set, get) => ({
      _setCollection: (name, data) => set({ [name]: data }),
      _getCollection: <T>(name: string) => (get()[name] as T[]) || [],
      _addItem: <T extends { id: string }>(name: string, item: T) => {
        const collection = get()[name] as T[] || [];
        set({ [name]: [...collection, item] });
      },
      _updateItem: <T extends { id: string }>(name: string, id: string, updates: Partial<T>) => {
        const collection = get()[name] as T[] || [];
        set({
          [name]: collection.map((item) =>
            item.id === id ? { ...item, ...updates } : item
          ),
        });
      },
      _deleteItem: (name: string, id: string) => {
        const collection = get()[name] as { id: string }[] || [];
        set({ [name]: collection.filter((item) => item.id !== id) });
      },
    }),
    { name: 'mock-db-storage' }
  )
);
```

## 9. 動作確認

```bash
# 開発サーバー起動
npm run dev

# ビルド確認
npm run build

# ブラウザでアクセス
# http://localhost:3000
```
