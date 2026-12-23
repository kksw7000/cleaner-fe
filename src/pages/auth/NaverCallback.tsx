import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { loginWithNaverCallback } from '@/api/AuthApi';
import { refreshAccessToken } from '@/api/ApiClient';
import { useAuthStore } from '@/store/authStore';

/** 네이버 Authorization Code 콜백을 검증해 백엔드로 교환하고 기존 로그인 상태를 복구합니다. */
export default function NaverCallback() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login, logout, restoreSession } = useAuthStore();
  const [error, setError] = useState('');
  const [from] = useState(() => sessionStorage.getItem('naverOAuthFrom') || '/');
  const handledRef = useRef(false);
  const mountedRef = useRef(false);

  useEffect(() => {
    // StrictMode가 effect를 다시 설정할 때 진행 중인 단일 요청의 유효 상태를 복구합니다.
    mountedRef.current = true;
    if (handledRef.current) {
      return () => {
        mountedRef.current = false;
      };
    }
    handledRef.current = true;

    const completeNaverLogin = async () => {
      const code = searchParams.get('code');
      const returnedState = searchParams.get('state');
      const naverError = searchParams.get('error');
      const expectedState = sessionStorage.getItem('naverOAuthState');

      sessionStorage.removeItem('naverOAuthState');
      sessionStorage.removeItem('naverOAuthFrom');

      if (searchParams.get('naver') === 'success') {
        try {
          // 기존 계정 토큰이 새 Refresh Token으로 복구될 회원 정보를 덮지 않도록 먼저 로컬 세션을 비웁니다.
          logout();
          // 백엔드 callback이 Refresh Token 쿠키를 발급한 뒤 프런트로 돌아오므로 쿠키로 Access Token을 한 번 갱신합니다.
          await refreshAccessToken();
          if (!mountedRef.current) return;
          await restoreSession(false);
          if (!mountedRef.current) return;
          if (useAuthStore.getState().isLoggedIn) navigate(from, { replace: true });
          else setError('네이버 로그인 세션을 복구하지 못했습니다. 다시 시도해 주세요.');
        } catch {
          if (mountedRef.current) {
            setError('네이버 로그인 세션을 복구하지 못했습니다. 다시 시도해 주세요.');
          }
        }
        return;
      }

      if (naverError || !code) {
        setError('네이버 인증을 완료하지 못했습니다. 다시 시도해 주세요.');
        return;
      }
      if (!returnedState || !expectedState || returnedState !== expectedState) {
        setError('네이버 로그인 요청 정보가 일치하지 않아 인증을 중단했습니다.');
        return;
      }

      try {
        // 1. Authorization Code와 state를 백엔드로 보내 서버에서 토큰 교환과 프로필 검증을 수행합니다.
        const tokenResponse = await loginWithNaverCallback(code, returnedState);
        if (!mountedRef.current) return;
        // 2. 내부 Access Token을 저장하고 선택적 프로필 조회를 마친 뒤 원래 화면으로 복귀합니다.
        login(tokenResponse.email, tokenResponse.accessToken, tokenResponse.role, tokenResponse.name);
        await restoreSession(false);
        if (!mountedRef.current) return;
        if (useAuthStore.getState().isLoggedIn) navigate(from, { replace: true });
        else setError('네이버 로그인 세션을 복구하지 못했습니다. 다시 시도해 주세요.');
      } catch (loginError: unknown) {
        if (!mountedRef.current) return;
        if (axios.isAxiosError<{ code?: string }>(loginError)
          && loginError.response?.data?.code === 'OAUTH_EMAIL_EXISTS') {
          setError('이미 가입된 계정입니다. 기존 로그인 방식으로 로그인해 주세요.');
        } else {
          setError('네이버 로그인에 실패했습니다. 잠시 후 다시 시도해 주세요.');
        }
      }
    };

    void completeNaverLogin();
    return () => {
      mountedRef.current = false;
    };
  }, [login, logout, navigate, restoreSession, searchParams]);

  return (
    <div className="min-h-screen bg-[#0B1F3A] flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-xl border border-white/10 bg-[#111827] p-6 text-center">
        {error
          ? (
            <>
              <p role="alert" className="text-sm text-red-400">{error}</p>
              <button
                type="button"
                onClick={() => navigate('/login', { replace: true, state: { from } })}
                className="mt-5 w-full rounded bg-white py-3 text-sm font-bold text-[#0B1F3A]"
              >
                로그인 화면으로 돌아가기
              </button>
            </>
          )
          : <p role="status" className="text-sm text-slate-300">네이버 로그인 정보를 확인하는 중입니다.</p>}
      </div>
    </div>
  );
}
