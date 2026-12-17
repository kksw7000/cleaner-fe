import Router from '@/router/Router';
import FloatingQuickMenu from '@/components/FloatingQuickMenu';

/** 앱의 루트 라우터를 렌더링해 URL에 맞는 화면을 선택합니다. */
export default function App() {
  return (
    <>
      <Router />
      <FloatingQuickMenu />
    </>
  );
}
