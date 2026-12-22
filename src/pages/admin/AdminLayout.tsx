import { Link, Navigate, NavLink, Outlet } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/store/authStore';
import { getNotificationHome, notificationKeys } from '@/features/notification/NotificationApi';
import { useNotificationStream } from '@/features/notification/useNotificationStream';

const navItems = [
  { to: '/admin', label: '대시보드', icon: '📊', end: true },
  { to: '/admin/members', label: '회원 관리', icon: '👥', end: false },
  { to: '/admin/posts', label: '게시글 관리', icon: '📝', end: false },
  { to: '/admin/services', label: '서비스 관리', icon: '🧹', end: false },
  { to: '/admin/reservations', label: '예약 관리', icon: '📅', end: false },
];

/** 관리자 공통 내비게이션과 하위 화면 영역을 구성합니다. */
export default function AdminLayout() {
  const { user, isLoggedIn } = useAuthStore();
  useNotificationStream();
  const notificationQuery = useQuery({ queryKey: notificationKeys.home, queryFn: getNotificationHome, enabled: isLoggedIn });

  // 화면 접근은 편의상 먼저 막고, 실제 권한 검증은 반드시 서버에서도 수행해야 합니다.
  if (!isLoggedIn || user?.role !== 'ADMIN') {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-30 flex h-screen w-56 shrink-0 flex-col bg-[#060F1E] text-white">
        <div className="h-16 flex items-center px-5 border-b border-white/10">
          <div className="flex items-center gap-2">
            <span className="font-bold text-md tracking-wide">{user?.nickname}</span>
          </div>
        </div>
        <nav className="min-h-0 flex-1 overflow-y-auto py-4">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end}
              className={({ isActive }) => `flex items-center gap-3 px-5 py-2.5 text-sm transition-colors ${isActive ? 'bg-white/10 text-white font-semibold' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
            >
              <span>{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
          <Link to="/notifications" className="flex items-center gap-3 px-5 py-2.5 text-sm text-slate-400 transition-colors hover:bg-white/5 hover:text-white">
            <span aria-hidden="true">🔔</span>
            알림 확인
            {!!notificationQuery.data?.unreadCount && <span className="ml-auto rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-bold text-white">{notificationQuery.data.unreadCount > 99 ? '99+' : notificationQuery.data.unreadCount}</span>}
          </Link>
        </nav>
        <div className="mt-auto border-t border-white/10">
          <Link to="/" className="flex items-center gap-3 px-5 py-3 text-sm text-slate-400 transition-colors hover:bg-white/5 hover:text-white">
            <span aria-hidden="true">🏠</span>
            홈으로
          </Link>
        </div>
      </aside>
      <main className="admin-interactions ml-56 min-h-screen overflow-auto"><Outlet /></main>
    </div>
  );
}
