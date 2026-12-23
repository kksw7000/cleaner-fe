# cleaner-fe

청소업체 서비스의 React + Vite + TypeScript 프론트엔드입니다.

## 시작하기

```bash
npm install
npm run dev
```

개발 서버는 `http://localhost:3000`에서 실행됩니다.

## 환경 변수

프로젝트 루트에 `.env.local` 파일을 만들고 백엔드 API 기본 주소를 설정합니다.

```env
VITE_API_BASE_URL=http://localhost:8080
```

API 요청 코드는 이 환경 변수를 통해 주소를 읽어야 하며, 서버 주소를 코드에 직접 작성하지 않습니다.

개발 서버에서는 Vite가 `/api` 요청을 이 주소로 프록시하므로 브라우저의 교차 출처 쿠키·SSE 제약을 피할 수 있습니다. 배포 환경에서는 프론트엔드와 백엔드 origin이 다를 경우 백엔드 CORS 설정에서 프론트 origin과 credentials를 허용해야 합니다.

카카오 로그인은 로그인 화면의 버튼에서 백엔드 `/oauth2/authorization/kakao`로 이동합니다. 개발 모드에서는 Vite가 이 경로를 백엔드로 프록시하며, 백엔드는 OAuth 완료 후 `/auth/kakao/callback`로 돌아옵니다. 콜백 화면은 URL fragment에서 내부 Access Token을 읽고 즉시 주소창에서 제거한 뒤 auth store에 저장합니다. 백엔드의 `KAKAO_LOGIN_CALLBACK_URL`도 현재 프런트 주소의 `http://localhost:3000/auth/kakao/callback`과 일치해야 합니다.

## 검증

```bash
npm run build
```

이 명령은 TypeScript 검사 후 Vite 프로덕션 번들을 `dist`에 생성합니다.
