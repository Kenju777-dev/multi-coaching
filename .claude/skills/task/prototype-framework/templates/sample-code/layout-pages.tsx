// ============================================
// サンプルレイアウト・ページ実装
// コピーして使用可能なテンプレートコード
// ============================================

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  Home,
  Users,
  Settings,
  Menu,
  X,
  ChevronDown,
  LogOut,
  Bell,
} from 'lucide-react';

// ============================================
// 1. サイドバーナビゲーション
// src/components/layout/sidebar.tsx
// ============================================

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  children?: NavItem[];
}

const navItems: NavItem[] = [
  { label: 'ダッシュボード', href: '/dashboard', icon: <Home className="h-5 w-5" /> },
  { label: 'ユーザー管理', href: '/users', icon: <Users className="h-5 w-5" /> },
  { label: '設定', href: '/settings', icon: <Settings className="h-5 w-5" /> },
];

export function Sidebar({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const pathname = usePathname();

  return (
    <>
      {/* Overlay (モバイル) */}
      {isOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/50 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed left-0 top-0 z-30 h-full w-64 bg-white shadow-lg transition-transform lg:translate-x-0',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Logo */}
        <div className="flex h-16 items-center justify-between border-b px-4">
          <span className="text-xl font-bold text-primary-600">AppName</span>
          <button onClick={onClose} className="lg:hidden">
            <X className="h-6 w-6" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="p-4">
          <ul className="space-y-1">
            {navItems.map((item) => {
              const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={cn(
                      'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-primary-50 text-primary-700'
                        : 'text-neutral-600 hover:bg-neutral-100'
                    )}
                    onClick={onClose}
                  >
                    {item.icon}
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>
    </>
  );
}


// ============================================
// 2. ヘッダー
// src/components/layout/header.tsx
// ============================================

interface HeaderProps {
  onMenuClick: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
  const [isUserMenuOpen, setIsUserMenuOpen] = React.useState(false);

  return (
    <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b bg-white px-4 lg:px-6">
      {/* Left: Menu button (mobile) + Title */}
      <div className="flex items-center gap-4">
        <button
          onClick={onMenuClick}
          className="rounded-md p-2 hover:bg-neutral-100 lg:hidden"
        >
          <Menu className="h-6 w-6" />
        </button>
        <h1 className="text-lg font-semibold text-neutral-900">Dashboard</h1>
      </div>

      {/* Right: Notifications + User menu */}
      <div className="flex items-center gap-2">
        {/* Notifications */}
        <button className="relative rounded-md p-2 hover:bg-neutral-100">
          <Bell className="h-5 w-5 text-neutral-600" />
          <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-red-500" />
        </button>

        {/* User menu */}
        <div className="relative">
          <button
            onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
            className="flex items-center gap-2 rounded-md px-2 py-1 hover:bg-neutral-100"
          >
            <div className="h-8 w-8 rounded-full bg-primary-100 flex items-center justify-center">
              <span className="text-sm font-medium text-primary-700">JD</span>
            </div>
            <span className="hidden text-sm font-medium text-neutral-700 md:block">
              John Doe
            </span>
            <ChevronDown className="h-4 w-4 text-neutral-500" />
          </button>

          {/* Dropdown */}
          {isUserMenuOpen && (
            <div className="absolute right-0 mt-2 w-48 rounded-md border bg-white py-1 shadow-lg">
              <Link
                href="/settings/profile"
                className="flex items-center gap-2 px-4 py-2 text-sm text-neutral-700 hover:bg-neutral-100"
              >
                <Settings className="h-4 w-4" />
                プロフィール設定
              </Link>
              <hr className="my-1" />
              <button className="flex w-full items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50">
                <LogOut className="h-4 w-4" />
                ログアウト
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}


// ============================================
// 3. メインレイアウト
// src/components/layout/main-layout.tsx
// ============================================

export function MainLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  return (
    <div className="min-h-screen bg-neutral-50">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="lg:pl-64">
        <Header onMenuClick={() => setSidebarOpen(true)} />
        <main className="p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}


// ============================================
// 4. ダッシュボードページ
// src/app/(main)/dashboard/page.tsx
// ============================================

export function DashboardPage() {
  const stats = [
    { label: '総ユーザー数', value: '1,234', change: '+12%' },
    { label: '今月の売上', value: '¥4,567,890', change: '+8%' },
    { label: 'アクティブ率', value: '78.5%', change: '+2.3%' },
    { label: '平均セッション', value: '5分32秒', change: '-1%' },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-neutral-900">ダッシュボード</h1>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-lg border bg-white p-6">
            <p className="text-sm text-neutral-500">{stat.label}</p>
            <p className="mt-2 text-2xl font-bold text-neutral-900">{stat.value}</p>
            <p className={cn(
              'mt-1 text-sm',
              stat.change.startsWith('+') ? 'text-green-600' : 'text-red-600'
            )}>
              {stat.change} 前月比
            </p>
          </div>
        ))}
      </div>

      {/* Content sections */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border bg-white p-6">
          <h2 className="text-lg font-semibold text-neutral-900">最近のアクティビティ</h2>
          <div className="mt-4 space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-4">
                <div className="h-10 w-10 rounded-full bg-primary-100" />
                <div>
                  <p className="text-sm font-medium text-neutral-900">ユーザー{i}が登録しました</p>
                  <p className="text-xs text-neutral-500">{i}時間前</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border bg-white p-6">
          <h2 className="text-lg font-semibold text-neutral-900">タスク</h2>
          <div className="mt-4 space-y-2">
            {['レポート作成', 'ミーティング準備', 'コードレビュー'].map((task) => (
              <label key={task} className="flex items-center gap-3">
                <input type="checkbox" className="rounded" />
                <span className="text-sm text-neutral-700">{task}</span>
              </label>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}


// ============================================
// 5. 一覧ページ
// src/app/(main)/users/page.tsx
// ============================================

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  status: 'active' | 'inactive';
  createdAt: string;
}

const mockUsers: User[] = [
  { id: '1', name: '山田 太郎', email: 'yamada@example.com', role: '管理者', status: 'active', createdAt: '2024-01-15' },
  { id: '2', name: '鈴木 花子', email: 'suzuki@example.com', role: '一般', status: 'active', createdAt: '2024-01-20' },
  { id: '3', name: '田中 次郎', email: 'tanaka@example.com', role: '一般', status: 'inactive', createdAt: '2024-02-01' },
];

export function UsersListPage() {
  const [searchQuery, setSearchQuery] = React.useState('');
  const [users] = React.useState<User[]>(mockUsers);

  const filteredUsers = users.filter(
    (user) =>
      user.name.includes(searchQuery) ||
      user.email.includes(searchQuery)
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-neutral-900">ユーザー管理</h1>
        <Link
          href="/users/new"
          className="rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700"
        >
          新規登録
        </Link>
      </div>

      {/* Filters */}
      <div className="flex gap-4">
        <input
          type="text"
          placeholder="検索..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full max-w-xs rounded-md border px-3 py-2 text-sm"
        />
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-lg border bg-white">
        <table className="w-full">
          <thead className="bg-neutral-50">
            <tr>
              <th className="px-4 py-3 text-left text-sm font-medium text-neutral-600">名前</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-neutral-600">メール</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-neutral-600">権限</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-neutral-600">ステータス</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-neutral-600">登録日</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-neutral-600">操作</th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.map((user) => (
              <tr key={user.id} className="border-t hover:bg-neutral-50">
                <td className="px-4 py-3 text-sm font-medium text-neutral-900">{user.name}</td>
                <td className="px-4 py-3 text-sm text-neutral-600">{user.email}</td>
                <td className="px-4 py-3 text-sm text-neutral-600">{user.role}</td>
                <td className="px-4 py-3">
                  <span
                    className={cn(
                      'inline-flex rounded-full px-2 py-1 text-xs font-medium',
                      user.status === 'active'
                        ? 'bg-green-100 text-green-700'
                        : 'bg-neutral-100 text-neutral-600'
                    )}
                  >
                    {user.status === 'active' ? '有効' : '無効'}
                  </span>
                </td>
                <td className="px-4 py-3 text-sm text-neutral-600">{user.createdAt}</td>
                <td className="px-4 py-3">
                  <div className="flex gap-2">
                    <Link
                      href={`/users/${user.id}`}
                      className="text-sm text-primary-600 hover:underline"
                    >
                      詳細
                    </Link>
                    <Link
                      href={`/users/${user.id}/edit`}
                      className="text-sm text-primary-600 hover:underline"
                    >
                      編集
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}


// ============================================
// 6. 登録/編集フォームページ
// src/app/(main)/users/[id]/edit/page.tsx
// ============================================

export function UserFormPage({ isEdit = false }: { isEdit?: boolean }) {
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formData, setFormData] = React.useState({
    name: '',
    email: '',
    role: '',
  });
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // バリデーション
    const newErrors: Record<string, string> = {};
    if (!formData.name) newErrors.name = '名前は必須です';
    if (!formData.email) newErrors.email = 'メールアドレスは必須です';
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = '有効なメールアドレスを入力してください';
    }
    if (!formData.role) newErrors.role = '権限を選択してください';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsSubmitting(true);
    // APIコール（モック）
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setIsSubmitting(false);

    // 成功時の処理
    alert('保存しました');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold text-neutral-900">
        {isEdit ? 'ユーザー編集' : 'ユーザー登録'}
      </h1>

      <form onSubmit={handleSubmit} className="space-y-6 rounded-lg border bg-white p-6">
        {/* 名前 */}
        <div>
          <label className="block text-sm font-medium text-neutral-700">
            名前 <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className={cn(
              'mt-1 w-full rounded-md border px-3 py-2 text-sm',
              errors.name ? 'border-red-500' : 'border-neutral-300'
            )}
          />
          {errors.name && <p className="mt-1 text-sm text-red-600">{errors.name}</p>}
        </div>

        {/* メールアドレス */}
        <div>
          <label className="block text-sm font-medium text-neutral-700">
            メールアドレス <span className="text-red-500">*</span>
          </label>
          <input
            type="email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            className={cn(
              'mt-1 w-full rounded-md border px-3 py-2 text-sm',
              errors.email ? 'border-red-500' : 'border-neutral-300'
            )}
          />
          {errors.email && <p className="mt-1 text-sm text-red-600">{errors.email}</p>}
        </div>

        {/* 権限 */}
        <div>
          <label className="block text-sm font-medium text-neutral-700">
            権限 <span className="text-red-500">*</span>
          </label>
          <select
            value={formData.role}
            onChange={(e) => setFormData({ ...formData, role: e.target.value })}
            className={cn(
              'mt-1 w-full rounded-md border px-3 py-2 text-sm',
              errors.role ? 'border-red-500' : 'border-neutral-300'
            )}
          >
            <option value="">選択してください</option>
            <option value="admin">管理者</option>
            <option value="user">一般ユーザー</option>
          </select>
          {errors.role && <p className="mt-1 text-sm text-red-600">{errors.role}</p>}
        </div>

        {/* ボタン */}
        <div className="flex justify-end gap-4">
          <Link
            href="/users"
            className="rounded-md border px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
          >
            キャンセル
          </Link>
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50"
          >
            {isSubmitting ? '保存中...' : '保存'}
          </button>
        </div>
      </form>
    </div>
  );
}


// ============================================
// 7. ログインページ
// src/app/(auth)/login/page.tsx
// ============================================

export function LoginPage() {
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formData, setFormData] = React.useState({
    email: '',
    password: '',
  });
  const [error, setError] = React.useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!formData.email || !formData.password) {
      setError('メールアドレスとパスワードを入力してください');
      return;
    }

    setIsSubmitting(true);
    // APIコール（モック）
    await new Promise((resolve) => setTimeout(resolve, 1000));

    // デモ用: 認証失敗
    if (formData.email !== 'demo@example.com') {
      setError('メールアドレスまたはパスワードが正しくありません');
      setIsSubmitting(false);
      return;
    }

    // 成功時: ダッシュボードへリダイレクト
    window.location.href = '/dashboard';
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-50 px-4">
      <div className="w-full max-w-md space-y-8">
        {/* Logo */}
        <div className="text-center">
          <h1 className="text-3xl font-bold text-primary-600">AppName</h1>
          <p className="mt-2 text-neutral-600">アカウントにログイン</p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-6 rounded-lg border bg-white p-8 shadow-sm">
          {error && (
            <div className="rounded-md bg-red-50 p-4 text-sm text-red-600">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-neutral-700">
              メールアドレス
            </label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="demo@example.com"
              className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-700">
              パスワード
            </label>
            <input
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              placeholder="••••••••"
              className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2">
              <input type="checkbox" className="rounded" />
              <span className="text-sm text-neutral-600">ログイン状態を保持</span>
            </label>
            <a href="#" className="text-sm text-primary-600 hover:underline">
              パスワードを忘れた方
            </a>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50"
          >
            {isSubmitting ? 'ログイン中...' : 'ログイン'}
          </button>
        </form>

        <p className="text-center text-sm text-neutral-600">
          アカウントをお持ちでない方は{' '}
          <a href="#" className="text-primary-600 hover:underline">
            新規登録
          </a>
        </p>
      </div>
    </div>
  );
}
