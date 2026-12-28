import React from 'react';

/** 지연 로딩된 화면의 렌더링 오류를 안내 화면으로 바꿔 빈 화면을 방지합니다. */
interface ChunkErrorBoundaryState {
  hasError: boolean;
}

/** 오류가 발생하면 새로고침을 안내하고, 정상 상태에서는 자식 화면을 그대로 렌더링합니다. */
export default class ChunkErrorBoundary extends React.Component<
  React.PropsWithChildren,
  ChunkErrorBoundaryState
> {
  state: ChunkErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(_error: unknown): ChunkErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center">
          <h1 role="alert" className="text-xl font-bold text-slate-900">
            화면을 불러오지 못했습니다.
          </h1>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            새로고침
          </button>
        </main>
      );
    }

    return this.props.children;
  }
}
