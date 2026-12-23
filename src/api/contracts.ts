/** 현재 Spring Boot가 반환하는 로그인 토큰 DTO와 일치하는 최소 인증 응답입니다. */
export interface TokenResponse {
  accessToken: string;
  tokenType: string;
  accessTokenExpiresIn: number;
  email: string | null;
  /** 회원가입 또는 프로필에서 저장한 닉네임입니다. */
  name: string;
  role: 'USER' | 'ADMIN';
}

/** 로그인 페이지에서 Google Identity Services를 초기화할 때 사용하는 공개 설정입니다. */
export interface GoogleOAuthConfigResponse {
  clientId: string;
}

/** 네이버 OAuth 인증 요청을 시작할 공개 Client ID와 콜백 주소입니다. */
export interface NaverOAuthConfigResponse {
  clientId: string;
  redirectUri: string;
  state: string;
}

/** 백엔드 회원가입 API가 돌려주는 공개 회원 정보입니다. */
export interface SignupResponse {
  id: number;
  email: string;
  name: string;
}

/** 실제 마이페이지 API는 /users/me가 아닌 /api/mypage를 사용합니다. */
export interface MyPageResponse {
  id: number;
  email: string | null;
  name: string;
  phoneNumber: string | null;
  role: 'USER' | 'ADMIN';
}
