import { apiClient } from "@/api/ApiClient";
import type { GoogleOAuthConfigResponse, MyPageResponse, NaverOAuthConfigResponse, SignupResponse, TokenResponse } from "@/api/contracts";

/** 이메일·비밀번호 로그인은 백엔드의 실제 /api/auth/login 계약으로만 호출합니다. */
export async function login(email: string, password: string): Promise<TokenResponse> {
  const { data } = await apiClient.post<TokenResponse>("/api/auth/login", { email, password });
  return data;
}

/** Google SDK 초기화에 필요한 Client ID만 백엔드에서 조회합니다. */
export async function getGoogleOAuthConfig(): Promise<GoogleOAuthConfigResponse> {
  const { data } = await apiClient.get<GoogleOAuthConfigResponse>('/api/auth/oauth/google/client-id');
  return data;
}

/** 네이버 Authorization Code 요청에 필요한 공개 설정만 백엔드에서 조회합니다. */
export async function getNaverOAuthConfig(): Promise<NaverOAuthConfigResponse> {
  const { data } = await apiClient.get<NaverOAuthConfigResponse>('/api/auth/oauth/naver/config');
  return data;
}

/** Google이 발급한 Access Token을 백엔드 audience 검증 API로 전달합니다. */
export async function loginWithOAuth(provider: 'google' | 'naver', accessToken: string): Promise<TokenResponse> {
  const { data } = await apiClient.post<TokenResponse>(`/api/auth/oauth/${provider}`, { accessToken });
  return data;
}

/** 네이버 콜백의 Authorization Code와 state를 백엔드에서 토큰 교환과 로그인에 사용합니다. */
export async function loginWithNaverCallback(code: string, state: string): Promise<TokenResponse> {
  const { data } = await apiClient.post<TokenResponse>('/api/auth/oauth/naver/callback', { code, state });
  return data;
}

/** 회원가입은 화면의 닉네임·전화번호를 백엔드의 name·phoneNumber 계약으로 전달합니다. */
export async function signup(
  email: string,
  password: string,
  name: string,
  phoneNumber: string,
): Promise<SignupResponse> {
  const { data } = await apiClient.post<SignupResponse>("/api/auth/signup", {
    email,
    password,
    name,
    phoneNumber,
  });
  return data;
}

/** 로그아웃 API를 호출해 브라우저의 HttpOnly Refresh Token 쿠키를 만료시킵니다. */
export async function logoutFromServer(): Promise<void> {
  await apiClient.post('/api/auth/logout');
}

/** 인증된 회원의 최신 프로필을 조회해 로그인 직후 비어 있는 정보를 보완합니다. */
export async function getCurrentProfile(): Promise<MyPageResponse> {
  const { data } = await apiClient.get<MyPageResponse>('/api/mypage');
  return data;
}

/** 현재 로그인 회원의 계정 탈퇴를 요청하고 성공 후 화면에서 세션을 정리할 수 있게 기다립니다. */
export async function withdrawAccount(): Promise<void> {
  await apiClient.delete('/api/auth/withdraw');
}

/** 네이버 발급 Access Token을 폐기하고 인증된 네이버 회원 계정을 함께 삭제합니다. */
export async function disconnectNaverAccount(): Promise<void> {
  await apiClient.post('/api/auth/naver/disconnect');
}
