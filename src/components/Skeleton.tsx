/** 로딩 상태에서만 사용하는 회색 플레이스홀더로, 실제 콘텐츠와 비슷한 크기를 유지합니다. */
export default function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`motion-safe:animate-pulse rounded bg-slate-200 ${className}`} />;
}
