'use client';

import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useEffect, useState } from 'react';

interface UserInfo {
  displayName: string;
  role: { name: string };
}

const NAV_ITEMS = [
  { path: '/dashboard', icon: 'fas fa-home', label: 'ダッシュボード' },
  { path: '/accounts', icon: 'fas fa-building', label: '取引先' },
  { path: '/leads', icon: 'fas fa-user-plus', label: 'リード' },
  { path: '/opportunities', icon: 'fas fa-handshake', label: '商談' },
  { path: '/projects', icon: 'fas fa-folder-open', label: '案件管理' },
  { path: '/members', icon: 'fas fa-users-cog', label: 'メンバー管理' },
  { path: '/masters', icon: 'fas fa-database', label: 'マスタ管理' },
  { path: '/sales-targets', icon: 'fas fa-bullseye', label: '売上目標・計画' },
  { path: '/users', icon: 'fas fa-user-shield', label: 'ユーザー管理' },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<UserInfo | null>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('user');
      if (stored) {
        setUser(JSON.parse(stored));
      }
    } catch { /* ignore */ }
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    router.push('/login');
  };

  const isActive = (path: string) => {
    if (path === '/dashboard') return pathname === '/dashboard';
    return pathname.startsWith(path);
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <Link href="/dashboard" className="logo">
          <div className="logo-icon">Q</div>
          <span>Sales<span className="logo-highlight">Quest</span></span>
        </Link>
      </div>

      <nav className="sidebar-nav">
        <ul>
          {NAV_ITEMS.map((item) => (
            <li
              key={item.path}
              className={`nav-item ${isActive(item.path) ? 'active' : ''}`}
            >
              <Link href={item.path}>
                <i className={item.icon} />
                <span>{item.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="sidebar-footer">
        <div className="user-info">
          <div className="user-avatar">
            <i className="fas fa-user" />
          </div>
          <div className="user-details">
            <span className="user-name">{user?.displayName ?? '---'}</span>
            <span className="user-role">{user?.role?.name ?? ''}</span>
          </div>
        </div>
        <button className="logout-btn" onClick={handleLogout}>
          <i className="fas fa-sign-out-alt" />
          <span>ログアウト</span>
        </button>
      </div>
    </aside>
  );
}
