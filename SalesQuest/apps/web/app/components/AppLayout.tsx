'use client';

import { usePathname } from 'next/navigation';
import Sidebar from './Sidebar';

// Pages that should NOT show the sidebar
const PUBLIC_PATHS = ['/login'];

// Detail pages that have their own full-page layout (no sidebar/global title)
const DETAIL_PAGE_PREFIXES = ['/opportunities/'];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  const isPublicPage = PUBLIC_PATHS.some((p) => pathname.startsWith(p));
  const isDetailPage = DETAIL_PAGE_PREFIXES.some(
    (p) => pathname.startsWith(p) && pathname.length > p.length
  );

  if (isPublicPage || pathname === '/' || isDetailPage) {
    return <>{children}</>;
  }

  // Authenticated pages - show sidebar + title bar + content
  return (
    <div className="app-container">
      <Sidebar />
      <div className="main-content">
        <div className="global-title-bar">
          <PageTitle pathname={pathname} />
        </div>
        <div className="page-content">{children}</div>
      </div>
    </div>
  );
}

const PAGE_TITLES: Record<string, { title: string; icon: string }> = {
  '/dashboard': { title: 'ダッシュボード', icon: 'fas fa-home' },
  '/accounts': { title: '取引先一覧', icon: 'fas fa-building' },
  '/leads': { title: 'リード一覧', icon: 'fas fa-user-plus' },
  '/opportunities': { title: '商談一覧', icon: 'fas fa-handshake' },
  '/projects': { title: '案件一覧', icon: 'fas fa-folder-open' },
  '/members': { title: 'メンバー管理', icon: 'fas fa-users-cog' },
  '/masters': { title: 'マスタ管理', icon: 'fas fa-database' },
  '/sales-targets': { title: '売上目標・計画', icon: 'fas fa-bullseye' },
  '/users': { title: 'ユーザー管理', icon: 'fas fa-user-shield' },
  '/action-logs': { title: '活動ログ', icon: 'fas fa-history' },
};

function PageTitle({ pathname }: { pathname: string }) {
  let info = { title: 'SalesQuest', icon: 'fas fa-home' };

  for (const [path, pageInfo] of Object.entries(PAGE_TITLES)) {
    if (pathname === path) {
      info = pageInfo;
      break;
    }
    if (path !== '/dashboard' && pathname.startsWith(path + '/')) {
      info = { title: pageInfo.title.replace('一覧', '詳細').replace('管理', '詳細'), icon: pageInfo.icon };
      break;
    }
  }

  return (
    <h1>
      <i className={info.icon} />
      {info.title}
    </h1>
  );
}
