import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import Footer from '@/components/Footer';
import Header from '@/components/Header';
import ChunkErrorBoundary from '@/components/ChunkErrorBoundary';
import { useAuthStore } from '@/store/authStore';
import { useNotificationStream } from '@/features/notification/useNotificationStream';

// 화면 코드는 해당 URL을 방문할 때 불러 초기 진입에 필요한 JavaScript 양을 줄입니다.
const AdminLayout = lazy(() => import('@/pages/admin/AdminLayout'));
const AdminDashboard = lazy(() => import('@/pages/admin/AdminDashboard'));
const AdminMembers = lazy(() => import('@/pages/admin/AdminMembers'));
const AdminPosts = lazy(() => import('@/pages/admin/AdminPosts'));
const AdminReservations = lazy(() => import('@/pages/admin/AdminReservations'));
const AdminReservationDetail = lazy(() => import('@/pages/admin/AdminReservationDetail'));
const AdminServices = lazy(() => import('@/pages/admin/AdminServices'));
const Home = lazy(() => import('@/pages/Home'));
const MyPage = lazy(() => import('@/pages/MyPage'));
const Reservation = lazy(() => import('@/pages/Reservation'));
const Login = lazy(() => import('@/pages/auth/Login'));
const NaverCallback = lazy(() => import('@/pages/auth/NaverCallback'));
const Signup = lazy(() => import('@/pages/auth/Signup'));
const Appliance = lazy(() => import('@/pages/services/Appliance'));
const CategoryPage = lazy(() => import('@/pages/services/CategoryPage'));
const Commercial = lazy(() => import('@/pages/services/Commercial'));
const Construction = lazy(() => import('@/pages/services/Construction'));
const EstateCleaning = lazy(() => import('@/pages/services/EstateCleaning'));
const Mattress = lazy(() => import('@/pages/services/Mattress'));
const MoveIn = lazy(() => import('@/pages/services/MoveIn'));
const RegularCleaning = lazy(() => import('@/pages/services/RegularCleaning'));
const ServiceDetail = lazy(() => import('@/pages/services/ServiceDetail'));
const Services = lazy(() => import('@/pages/services/Services'));
const Fabric = lazy(() => import('@/pages/services/Fabric'));
const WaxCoating = lazy(() => import('@/pages/services/WaxCoating'));
const BoardDetail = lazy(() => import('@/pages/board/BoardDetail'));
const BoardList = lazy(() => import('@/pages/board/BoardList'));
const BoardWrite = lazy(() => import('@/pages/board/BoardWrite'));
const Notifications = lazy(() => import('@/pages/Notifications'));

/** 공통 헤더와 푸터가 필요한 페이지에만 공개 레이아웃을 적용합니다. */
function PublicLayout({ children }: { children: React.ReactNode }) {
  useNotificationStream();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { isLoggedIn } = useAuthStore();

  // 라우트 본문 청크가 늦게 내려와도 상단 컨테이너는 즉시 고정 표시합니다.
  const pageHero = pathname === '/services'
    ? {
        eyebrow: '전문 청소 서비스',
        title: '청소 서비스',
        description: '카테고리를 선택해 작업 사진과 서비스 내용, 요금을 확인해 보세요.',
      }
    : pathname === '/board'
      ? {
          eyebrow: '커뮤니티',
          title: '게시판',
          description: '',
        }
      : pathname === '/reservation'
        ? {
            eyebrow: '서비스 신청',
            title: '청소 서비스 예약',
            description: '예약 가능 날짜를 확인해 신청해 주세요.',
          }
        : null;

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      {/* 헤더와 푸터는 본문 번들보다 먼저 렌더링하고 본문 지연 로딩만 내부 경계에서 처리합니다. */}
      <main className="flex-1">
        {pageHero && (
          <div className="flex min-h-[340px] items-center bg-brand text-white">
            <div className="relative mx-auto flex w-full max-w-7xl flex-col items-center justify-center px-4 py-16 text-center sm:px-6 md:flex-row">
              <div>
                <p className="mb-3 text-xs font-semibold tracking-[0.2em] text-slate-400">{pageHero.eyebrow}</p>
                <h1 className="text-4xl font-black md:text-5xl">{pageHero.title}</h1>
                {pageHero.description && <p className="mx-auto mt-3 max-w-xl text-sm text-slate-300">{pageHero.description}</p>}
              </div>
              {pathname === '/board' && (
                <button
                  type="button"
                  onClick={() => isLoggedIn
                    ? navigate('/board/new')
                    : navigate('/login', { state: { from: '/board/new' } })}
                  className="mt-6 rounded bg-white px-5 py-2 text-sm font-bold text-[#0B1F3A] transition-colors hover:bg-slate-100 md:absolute md:right-6 md:mt-0"
                >
                  + 새 글 작성
                </button>
              )}
            </div>
          </div>
        )}
        <Suspense fallback={null}>{children}</Suspense>
      </main>
      <Footer />
    </div>
  );
}

/** 관리자 API를 일반 회원이 열람하지 못하도록 접근을 제한합니다. */
function AdminRoute({ children }: { children: React.ReactNode }) {
  const { isLoggedIn, user } = useAuthStore();
  const location = useLocation();

  if (!isLoggedIn) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (user?.role !== 'ADMIN') {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

/** 만료된 Refresh Token 때문에 인증을 복구하지 못하면 로그인 화면으로 안전하게 이동합니다. */
function AuthExpiryHandler() {
  const navigate = useNavigate();
  const location = useLocation();
  const logout = useAuthStore((state) => state.logout);

  useEffect(() => {
    const handleExpiredSession = () => {
      logout();
      navigate('/login', { replace: true, state: { from: location.pathname } });
    };

    window.addEventListener('auth:expired', handleExpiredSession);
    return () => window.removeEventListener('auth:expired', handleExpiredSession);
  }, [location.pathname, logout, navigate]);

  return null;
}

/** 브라우저 뒤로 가기는 스크롤 위치를 유지하고 새 화면으로 이동할 때만 맨 위로 이동합니다. */
function ScrollToTop() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    if (navigationType === 'POP') return;
    window.scrollTo(0, 0);
  }, [pathname, navigationType]);

  return null;
}

/** 일치하는 주소가 없을 때 안내와 홈 이동 경로를 제공해 빈 화면을 방지합니다. */
function NotFound() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center px-4 text-center">
      <h1 className="text-3xl font-bold text-slate-900">페이지를 찾을 수 없습니다.</h1>
      <p className="mt-3 text-sm text-slate-500">주소가 올바른지 확인하거나 홈으로 이동해 주세요.</p>
      <Link to="/" className="mt-6 rounded bg-[#0B1F3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#060F1E]">
        홈으로
      </Link>
    </div>
  );
}

/** 초기 세션 복원이 실패해도 네이버 callback은 인증 코드를 처리할 수 있도록 경로별 렌더링을 제어합니다. */
function SessionRestoreGate({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const isNaverCallback = location.pathname === '/auth/naver/callback';
  const restoreFailed = useAuthStore((state) => state.restoreFailed);
  const restoreSession = useAuthStore((state) => state.restoreSession);
  useEffect(() => {
    if (isNaverCallback) return;
    void restoreSession();
  }, [isNaverCallback, restoreSession]);

  // 세션 복원 중에도 스켈레톤을 별도 전체 화면으로 띄우지 않고 기존 화면을 그대로 렌더링합니다.
  if (!isNaverCallback && restoreFailed) {
    return <div className="flex min-h-screen flex-col items-center justify-center gap-4 text-sm text-slate-600"><p role="alert">계정 정보를 불러오지 못했습니다.</p><button type="button" onClick={() => void restoreSession()} className="rounded bg-[#0B1F3A] px-4 py-2 font-semibold text-white">다시 시도</button></div>;
  }

  return <>{children}</>;
}

/** URL을 화면 컴포넌트에 연결하고 앱 전체에 브라우저 라우팅을 제공합니다. */
export default function Router() {
  return (
    <BrowserRouter>
      <SessionRestoreGate>
        <AuthExpiryHandler />
        <ScrollToTop />
        <ChunkErrorBoundary>
        <Suspense fallback={null}>
        <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/auth/naver/callback" element={<NaverCallback />} />
        <Route path="/signup" element={<Signup />} />

        <Route path="/admin" element={<AdminRoute><AdminLayout /></AdminRoute>}>
          <Route index element={<AdminDashboard />} />
          <Route path="members" element={<AdminMembers />} />
          <Route path="posts" element={<AdminPosts />} />
          <Route path="services" element={<AdminServices />} />
          <Route path="reservations" element={<AdminReservations />} />
          <Route path="reservations/:id" element={<AdminReservationDetail />} />
        </Route>

        <Route path="/" element={<PublicLayout><Home /></PublicLayout>} />
        <Route path="/company" element={<Navigate to="/" replace />} />
        <Route path="/services" element={<PublicLayout><Services /></PublicLayout>} />
        <Route path="/services/mattress" element={<PublicLayout><Mattress /></PublicLayout>} />
        <Route path="/services/fabric" element={<PublicLayout><Fabric /></PublicLayout>} />
        <Route path="/services/sofa_carpet" element={<Navigate to="/services/fabric" replace />} />
        <Route path="/services/move_in" element={<PublicLayout><MoveIn /></PublicLayout>} />
        <Route path="/services/appliance" element={<PublicLayout><Appliance /></PublicLayout>} />
        <Route path="/services/construction" element={<PublicLayout><Construction /></PublicLayout>} />
        <Route path="/services/commercial" element={<PublicLayout><Commercial /></PublicLayout>} />
        <Route path="/services/wax_coating" element={<PublicLayout><WaxCoating /></PublicLayout>} />
        <Route path="/services/regular_cleaning" element={<PublicLayout><RegularCleaning /></PublicLayout>} />
        <Route path="/services/estate_cleaning" element={<PublicLayout><EstateCleaning /></PublicLayout>} />
        <Route path="/services/:category" element={<PublicLayout><CategoryPage /></PublicLayout>} />
        <Route path="/services/detail/:id" element={<PublicLayout><ServiceDetail /></PublicLayout>} />
        <Route path="/portfolio" element={<Navigate to="/board" replace />} />
        <Route path="/reservation" element={<PublicLayout><Reservation /></PublicLayout>} />
        <Route path="/mypage" element={<PublicLayout><MyPage /></PublicLayout>} />
        <Route path="/notifications" element={<PublicLayout><Notifications /></PublicLayout>} />
        <Route path="/board" element={<PublicLayout><BoardList /></PublicLayout>} />
        <Route path="/board/:id" element={<PublicLayout><BoardDetail /></PublicLayout>} />
        <Route path="/board/new" element={<PublicLayout><BoardWrite /></PublicLayout>} />
        <Route path="*" element={<PublicLayout><NotFound /></PublicLayout>} />
        </Routes>
        </Suspense>
        </ChunkErrorBoundary>
      </SessionRestoreGate>
    </BrowserRouter>
  );
}
