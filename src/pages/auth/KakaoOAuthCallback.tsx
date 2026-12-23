import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';

/** URL fragment의 Kakao 로그인 결과를 안전하게 소비해 기존 auth store에 내부 Access Token을 저장합니다. */
export default function KakaoOAuthCallback() {
  const navigate = useNavigate();
  const { login, restoreSession } = useAuthStore();
  const hasProcessedCallback = useRef(false);

  useEffect(() => {
    if (hasProcessedCallback.current) return;
    hasProcessedCallback.current = true;

    // 토큰을 화면에서 사용하기 전에 fragment를 제거해 주소창·방문 기록에 남는 시간을 줄입니다.
    const callbackParams = new URLSearchParams(window.location.hash.slice(1));
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`);

    const errorCode = callbackParams.get('error');
    if (errorCode) {
      sessionStorage.removeItem('kakaoLoginReturnTo');
      navigate('/login', { replace: true, state: { kakaoError: errorCode } });
      return;
    }

    const accessToken = callbackParams.get('accessToken');
    const tokenType = callbackParams.get('tokenType');
    const accessTokenExpiresIn = Number(callbackParams.get('accessTokenExpiresIn'));
    const email = callbackParams.get('email');
    const name = callbackParams.get('name');
    const roleValue = callbackParams.get('role');
    const role = roleValue === 'ADMIN' || roleValue === 'USER' ? roleValue : null;
    if (!accessToken || tokenType !== 'Bearer' || !Number.isFinite(accessTokenExpiresIn)
      || accessTokenExpiresIn <= 0 || !email || !name || !role) {
      sessionStorage.removeItem('kakaoLoginReturnTo');
      navigate('/login', { replace: true, state: { kakaoError: 'invalid_kakao_response' } });
      return;
    }

    const returnTo = getSafeReturnPath(sessionStorage.getItem('kakaoLoginReturnTo'));
    sessionStorage.removeItem('kakaoLoginReturnTo');
    login(email, accessToken, role, name);

    // Refresh Token 쿠키와 Access Token으로 서버 프로필을 복원한 뒤 원래 화면으로 돌아갑니다.
    void restoreSession(false).then(() => {
      if (useAuthStore.getState().isLoggedIn) {
        navigate(returnTo, { replace: true });
        return;
      }
      navigate('/login', { replace: true, state: { kakaoError: 'session_restore_failed' } });
    });
  }, [login, navigate, restoreSession]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0B1F3A] px-4 text-white">
      <p role="status" className="text-sm">카카오 로그인 정보를 확인하고 있습니다.</p>
    </main>
  );
}

/** 저장된 복귀 경로가 같은 origin의 앱 경로인지 확인해 외부 URL 리다이렉트를 차단합니다. */
function getSafeReturnPath(candidate: string | null): string {
  if (!candidate || !candidate.startsWith('/') || candidate.startsWith('//')) return '/';

  let destination: URL;
  try {
    destination = new URL(candidate, window.location.origin);
  } catch (error: unknown) {
    if (error instanceof TypeError) return '/';
    throw error;
  }
  if (destination.origin !== window.location.origin || destination.pathname === '/auth/kakao/callback') return '/';
  return `${destination.pathname}${destination.search}${destination.hash}`;
}
