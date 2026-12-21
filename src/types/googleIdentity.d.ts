export {};

declare global {
  /** Google Identity Services가 반환하는 OAuth Access Token 응답입니다. */
  interface GoogleOAuthTokenResponse {
    access_token?: string;
    error?: string;
  }

  /** Google 인증 팝업이 열리지 않거나 사용자가 닫았을 때 전달되는 오류입니다. */
  interface GoogleOAuthError {
    type: string;
    message?: string;
  }

  /** 사용자 동작으로 OAuth 인증 팝업을 요청하는 Google SDK 클라이언트입니다. */
  interface GoogleTokenClient {
    requestAccessToken(options?: { prompt?: string }): void;
  }

  /** Google Identity Services의 Access Token 발급 API입니다. */
  interface GoogleOAuth2 {
    initTokenClient(options: {
      client_id: string;
      scope: string;
      callback: (response: GoogleOAuthTokenResponse) => void;
      error_callback?: (error: GoogleOAuthError) => void;
    }): GoogleTokenClient;
  }

  interface Window {
    google?: {
      accounts: {
        oauth2: GoogleOAuth2;
      };
    };
  }
}
