import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { useAuthStore } from '@/store/authStore';
import { getGoogleOAuthConfig, login as loginApi, loginWithOAuth, startKakaoLogin } from '@/api/AuthApi';

const googleIdentityScriptUrl = 'https://accounts.google.com/gsi/client';
let googleIdentityScriptPromise: Promise<void> | null = null;

const socialProviders = [
  { id: 'google', name: 'Google', logo: '/images/google.png', logoClass: '', buttonClass: 'bg-white text-slate-800 hover:bg-[#E8F0FE] hover:text-[#1A73E8] hover:shadow-md hover:scale-[1.02]' },
  { id: 'naver', name: '네이버', logo: '/images/naver.svg', logoClass: 'brightness-0 invert', buttonClass: 'bg-[#03C75A] text-white hover:bg-[#02b350] hover:shadow-md hover:scale-[1.02]' },
  { id: 'kakao', name: '카카오', logo: '/images/kakaoicon.svg', logoClass: '', buttonClass: 'bg-[#FEE500] text-[#3B1E1E] hover:bg-[#E5C900] hover:shadow-md hover:scale-[1.02]' },
];

/** Google SDK를 한 번만 불러와 팝업 기반 OAuth 요청을 사용할 수 있게 준비합니다. */
function loadGoogleIdentityScript(): Promise<void> {
  if (window.google?.accounts.oauth2) return Promise.resolve();
  if (googleIdentityScriptPromise) return googleIdentityScriptPromise;

  googleIdentityScriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = googleIdentityScriptUrl;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.google?.accounts.oauth2) {
        resolve();
        return;
      }
      googleIdentityScriptPromise = null;
      reject(new Error('Google Identity Services failed to initialize.'));
    };
    script.onerror = () => {
      googleIdentityScriptPromise = null;
      reject(new Error('Google Identity Services could not be loaded.'));
    };
    document.head.appendChild(script);
  });

  return googleIdentityScriptPromise;
}

/** 백엔드 OAuth callback의 오류 코드를 내부 예외 문구 없이 사용자 안내로 변환합니다. */
function getKakaoOAuthErrorMessage(errorCode: unknown): string {
  if (errorCode === 'oauth_email_exists') return '이미 가입된 계정입니다. 기존 로그인 방식으로 로그인해 주세요.';
  if (errorCode === 'account_suspended') return '정지된 계정입니다. 관리자에게 문의해 주세요.';
  if (errorCode === 'invalid_kakao_response') return '카카오 로그인 정보를 확인하지 못했습니다. 다시 시도해 주세요.';
  if (errorCode === 'session_restore_failed') return '로그인 후 회원 정보를 불러오지 못했습니다. 다시 시도해 주세요.';
  if (typeof errorCode === 'string' && errorCode) return '카카오 로그인에 실패했습니다. 다시 시도해 주세요.';
  return '';
}

/** 인증 후 요청한 화면으로 복귀하면서 회원 프로필을 보강하는 로그인 화면입니다. */
export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, restoreSession } = useAuthStore();
  const locationState = location.state as { from?: unknown; registered?: unknown; kakaoError?: unknown } | null;
  const from = typeof locationState?.from === 'string' ? locationState.from : '/';
  const registrationComplete = locationState?.registered === true;
  const [googleClientId, setGoogleClientId] = useState('');
  const [isGoogleReady, setIsGoogleReady] = useState(false);
  const [googleSetupError, setGoogleSetupError] = useState('');
  const [form, setForm] = useState({ email: '', password: '' });
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [error, setError] = useState(() => getKakaoOAuthErrorMessage(locationState?.kakaoError));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittingMethod, setSubmittingMethod] = useState<'google' | 'kakao' | 'email' | null>(null);
  const isSubmittingRef = useRef(false);
  const loginAttemptIdRef = useRef(0);

  useEffect(() => {
    let isMounted = true;

    const prepareGoogleLogin = async () => {
      try {
        const [config] = await Promise.all([getGoogleOAuthConfig(), loadGoogleIdentityScript()]);
        if (!config.clientId.trim()) {
          throw new Error('Google OAuth Client ID is not configured.');
        }
        if (isMounted) {
          setGoogleClientId(config.clientId);
          setIsGoogleReady(true);
        }
      } catch {
        if (isMounted) {
          setGoogleSetupError('구글 로그인을 준비하지 못했습니다. 서버의 GOOGLE_CLIENT_ID와 Google 승인 도메인을 확인해 주세요.');
        }
      }
    };

    void prepareGoogleLogin();
    return () => {
      isMounted = false;
      // 화면을 떠난 뒤 도착한 인증 응답이 세션이나 화면 상태를 바꾸지 못하게 무효화합니다.
      loginAttemptIdRef.current += 1;
      isSubmittingRef.current = false;
    };
  }, []);

  /** Google·Kakao·이메일 로그인이 한 번에 하나만 실행되도록 공용 잠금을 획득합니다. */
  const beginLoginAttempt = (method: 'google' | 'kakao' | 'email') => {
    if (isSubmittingRef.current) return null;

    isSubmittingRef.current = true;
    const attemptId = ++loginAttemptIdRef.current;
    setIsSubmitting(true);
    setSubmittingMethod(method);
    return attemptId;
  };

  /** 현재 시도만 잠금을 해제해 오래된 콜백이 새 시도의 상태를 건드리지 않게 합니다. */
  const finishLoginAttempt = (attemptId: number) => {
    if (loginAttemptIdRef.current !== attemptId) return;

    loginAttemptIdRef.current += 1;
    isSubmittingRef.current = false;
    setIsSubmitting(false);
    setSubmittingMethod(null);
  };

  /** Google 팝업에서 Access Token을 받은 뒤 백엔드 세션을 만들고 원래 화면으로 이동합니다. */
  const handleGoogleLogin = () => {
    const googleOAuth = window.google?.accounts.oauth2;
    if (!googleClientId || !googleOAuth) {
      setError('구글 로그인 준비가 완료되지 않았습니다. 잠시 후 다시 시도해 주세요.');
      return;
    }

    const attemptId = beginLoginAttempt('google');
    if (attemptId === null) return;
    setError('');
    try {
      const tokenClient = googleOAuth.initTokenClient({
        client_id: googleClientId,
        scope: 'openid email profile',
        callback: async (response) => {
          if (loginAttemptIdRef.current !== attemptId) return;
          if (response.error || !response.access_token) {
            setError('Google 인증을 완료하지 못했습니다. 다시 시도해 주세요.');
            finishLoginAttempt(attemptId);
            return;
          }

          try {
            const tokenResponse = await loginWithOAuth('google', response.access_token);
            // 백엔드 응답이 늦게 도착했다면 이미 끝난 세션을 덮어쓰지 않습니다.
            if (loginAttemptIdRef.current !== attemptId) return;
            login(tokenResponse.email, tokenResponse.accessToken, tokenResponse.role, tokenResponse.name);
            await restoreSession(false);
            if (loginAttemptIdRef.current === attemptId && useAuthStore.getState().isLoggedIn) navigate(from);
          } catch (loginError: unknown) {
            if (loginAttemptIdRef.current !== attemptId) return;
            if (axios.isAxiosError<{ code?: string }>(loginError)
              && loginError.response?.data?.code === 'OAUTH_EMAIL_EXISTS') {
              setError('이미 가입된 계정입니다. 기존 로그인 방식으로 로그인해 주세요.');
            } else {
              setError('구글 로그인에 실패했습니다. 다시 시도해 주세요.');
            }
          } finally {
            finishLoginAttempt(attemptId);
          }
        },
        error_callback: () => {
          if (loginAttemptIdRef.current !== attemptId) return;
          setError('Google 인증 창을 완료하지 못했습니다. 다시 시도해 주세요.');
          finishLoginAttempt(attemptId);
        },
      });
      tokenClient.requestAccessToken({ prompt: 'select_account' });
    } catch {
      if (loginAttemptIdRef.current === attemptId) {
        setError('구글 로그인 창을 열지 못했습니다. 다시 시도해 주세요.');
        finishLoginAttempt(attemptId);
      }
    }
  };

  /** 원래 이동 목적지를 탭 세션에 보관하고 백엔드 Kakao OAuth2 인가 경로로 이동합니다. */
  const handleKakaoLogin = () => {
    const attemptId = beginLoginAttempt('kakao');
    if (attemptId === null) return;
    setError('');
    try {
      sessionStorage.setItem('kakaoLoginReturnTo', from);
      startKakaoLogin();
    } catch {
      sessionStorage.removeItem('kakaoLoginReturnTo');
      setError('카카오 로그인 페이지를 열지 못했습니다. 서버 주소를 확인해 주세요.');
      finishLoginAttempt(attemptId);
    }
  };

  /** 입력을 검증하고 로그인·프로필 복구를 마친 뒤 목적지로 이동합니다. */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.email || !form.password) { setError('이메일과 비밀번호를 모두 입력해 주세요.'); return; }
    const attemptId = beginLoginAttempt('email');
    if (attemptId === null) return;
    setError('');
    try {
      // 1. 로그인 API에서 토큰을 받습니다.
      const tokenResponse = await loginApi(form.email, form.password);
      if (loginAttemptIdRef.current !== attemptId) return;
      const role = tokenResponse.role;
      // 로그인 직후에도 회원가입 시 저장한 닉네임을 표시하도록 서버 응답의 이름을 전달합니다.
      login(form.email, tokenResponse.accessToken, role, tokenResponse.name);
      // 마이페이지로 이동하기 전에 본인 프로필을 조회해 전화번호를 포함한 최신 정보를 채웁니다.
      await restoreSession(false);
      // 댓글 입력은 로그인 이후에 시작하므로 인증 후 요청한 화면으로만 복귀합니다.
      if (loginAttemptIdRef.current === attemptId && useAuthStore.getState().isLoggedIn) navigate(from);
    } catch {
      if (loginAttemptIdRef.current === attemptId) {
        setError('로그인에 실패했습니다. 이메일과 비밀번호를 확인해 주세요.');
      }
    } finally {
      finishLoginAttempt(attemptId);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1F3A] flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-black text-white">로그인</h1>
        </div>

        <div className="bg-[#111827] border border-white/10 rounded-xl p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            {registrationComplete && <p className="text-sm text-emerald-300 bg-emerald-900/20 border border-emerald-800/30 rounded p-3">회원가입이 완료되었습니다. 로그인해 주세요.</p>}
            {error && <p className="text-sm text-red-400 bg-red-900/20 border border-red-800/30 rounded p-3">{error}</p>}
            <div>
              <label className="text-xs font-medium text-slate-400 block mb-1.5">이메일</label>
              <input type="email" required placeholder="이메일 주소를 입력하세요" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full bg-white/5 border border-white/10 rounded px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-white/30" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-400 block mb-1.5">비밀번호</label>
              <div className="relative">
                <input type={passwordVisible ? 'text' : 'password'} required placeholder="비밀번호를 입력하세요" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full bg-white/5 border border-white/10 rounded px-3 py-2.5 pr-11 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-white/30" />
                <button
                  type="button"
                  aria-label={passwordVisible ? '비밀번호 숨기기' : '비밀번호 표시'}
                  aria-pressed={passwordVisible}
                  onClick={() => setPasswordVisible((visible) => !visible)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-white focus:outline-none focus:ring-2 focus:ring-inset focus:ring-white/30 rounded-r"
                >
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    {passwordVisible ? (
                      <>
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z" />
                        <circle cx="12" cy="12" r="3" strokeWidth={1.8} />
                      </>
                    ) : (
                      <>
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9.9 5.2A10.8 10.8 0 0112 5c5 0 8.5 4 9.5 7-.4 1.1-1.2 2.3-2.3 3.4M6.2 6.2C3.9 7.6 2.8 9.5 2.5 12c.5 1.4 1.6 2.8 3.1 3.9A10.2 10.2 0 0012 18c.9 0 1.8-.1 2.6-.4" />
                      </>
                    )}
                  </svg>
                </button>
              </div>
            </div>
            <button type="submit" disabled={isSubmitting} className="w-full py-3 bg-white text-[#0B1F3A] font-black rounded hover:bg-blue-600 hover:text-white hover:shadow-md hover:scale-[1.02] transition-all text-sm tracking-wide disabled:cursor-not-allowed disabled:opacity-60">
              로그인
            </button>
          </form>

          <div className="flex items-center gap-3 my-5">
            <div className="flex-1 h-px bg-white/10" />
            <span className="text-xs text-slate-500">또는</span>
            <div className="flex-1 h-px bg-white/10" />
          </div>

          {/* 소셜 로그인 */}
          <div className="space-y-2">
            {socialProviders.map((provider) => (
              <button
                key={provider.id}
                type="button"
                disabled={isSubmitting || (provider.id === 'google' && !isGoogleReady)}
                onClick={provider.id === 'google'
                  ? handleGoogleLogin
                  : provider.id === 'kakao'
                    ? handleKakaoLogin
                    : () => setError('해당 소셜 로그인은 아직 연동되지 않았습니다. 이메일 로그인을 이용해 주세요.')}
                className={`w-full flex items-center justify-center gap-3 py-3 rounded-lg text-sm transition-all duration-200 font-medium disabled:cursor-not-allowed disabled:opacity-60 ${provider.buttonClass}`}
              >
                <img src={provider.logo} alt="" aria-hidden="true" className={`h-5 w-5 object-contain ${provider.logoClass}`} />
                {provider.id === 'google' && submittingMethod === 'google'
                  ? 'Google 로그인 중...'
                  : provider.id === 'kakao' && submittingMethod === 'kakao'
                    ? '카카오 로그인 중...'
                    : `${provider.name}로 로그인`}
              </button>
            ))}
            {googleSetupError && <p className="text-center text-xs text-white">{googleSetupError}</p>}
          </div>

          <p className="text-center text-sm text-slate-500 mt-4">
            아직 회원이 아니신가요? <Link to="/signup" className="text-white font-medium hover:underline">회원가입</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
