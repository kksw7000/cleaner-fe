import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { getAdminDashboard, type AdminDashboardBucket, type DashboardPeriod } from '@/features/admin/AdminApi';
import { adminDashboardQueryKeys } from '@/features/admin/AdminDashboardQueryKeys';
import Skeleton from '@/components/Skeleton';

const periodOptions: { value: DashboardPeriod; label: string }[] = [
  { value: 'WEEK', label: '최근 1주' },
  { value: 'MONTH', label: '최근 1개월' },
  { value: 'QUARTER', label: '최근 1분기 (3개월)' },
  { value: 'YEAR', label: '최근 1년' },
];

const statusLabels: Record<string, string> = {
  PENDING: '대기',
  APPROVED: '승인', REJECTED: '거절', CANCELLED: '취소', COMPLETED: '완료',
};

/** 관리 대시보드의 누적 현황과 선택 기간의 서버 집계 그래프를 표시합니다. */
function normalizeReservationStatuses(counts: Record<string, number>): [string, number][] {
  const normalized: Record<string, number> = {};
  for (const [status, count] of Object.entries(counts)) {
    const key = status === 'CANCELED' ? 'CANCELLED' : status;
    normalized[key] = (normalized[key] ?? 0) + count;
  }
  return Object.entries(normalized);
}

export default function AdminDashboard() {
  const [period, setPeriod] = useState<DashboardPeriod>('WEEK');
  const summaryQuery = useQuery({ queryKey: adminDashboardQueryKeys.summary, queryFn: () => getAdminDashboard('MONTH') });
  const periodQuery = useQuery({ queryKey: adminDashboardQueryKeys.period(period), queryFn: () => getAdminDashboard(period) });
  const summary = summaryQuery.data;
  const statistics = periodQuery.data?.periodStatistics;
  const cards = summary ? [['회원', summary.members], ['서비스', summary.services], ['게시글', summary.boards], ['예약', summary.reservations]] as const : [];

  return <div className="p-8">
    <h1 className="mb-6 text-2xl font-bold text-slate-900">대시보드</h1>
    <section aria-labelledby="admin-cumulative-title" className="mb-8">
      <div className="mb-4 flex items-center justify-between"><h2 id="admin-cumulative-title" className="text-sm font-bold text-slate-800">누적 현황</h2>{summary && <span className="text-xs text-slate-500">전체 기간</span>}</div>
      {summaryQuery.isPending && <div role="status" aria-label="누적 현황을 불러오는 중입니다" className="space-y-4"><div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <div key={index} className="rounded-xl border border-slate-200 bg-white p-5"><Skeleton className="h-4 w-16" /><Skeleton className="mt-3 h-8 w-24" /></div>)}</div><Skeleton className="h-28 w-full rounded-xl" /></div>}
      {summaryQuery.isError && <p role="alert" className="py-8 text-center text-sm text-red-600">누적 현황을 불러오지 못했습니다.</p>}
      {summary && <><div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">{cards.map(([label, value]) => <div key={label} className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-3xl font-bold">{value.toLocaleString()}</p></div>)}</div>
        <div className="rounded-xl border border-slate-200 bg-white p-6"><h3 className="mb-3 text-sm font-bold">전체 예약 상태</h3><div className="grid grid-cols-2 gap-x-8 sm:grid-cols-3 lg:grid-cols-6">{normalizeReservationStatuses(summary.reservationsByStatus).map(([status, count]) => <div key={status} className="flex justify-between gap-3 border-b py-2 text-sm"><span className="text-slate-600">{statusLabels[status] ?? status}</span><strong>{count.toLocaleString()}</strong></div>)}</div>{summary.reservations === 0 && <p className="mt-3 text-sm text-slate-500">예약 데이터가 없습니다.</p>}</div></>}
    </section>

    <section aria-labelledby="admin-period-title" className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4"><div><h2 id="admin-period-title" className="text-lg font-bold text-slate-900">기간별 통계</h2><p className="mt-1 text-xs text-slate-500">회원·게시글·예약 생성 시각 기준 · 시간대 Asia/Seoul</p></div><label className="text-xs font-medium text-slate-600">통계 기간<select value={period} onChange={(event) => setPeriod(event.target.value as DashboardPeriod)} className="mt-1 block min-w-48 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">{periodOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label></div>
      {periodQuery.isPending && <div role="status" aria-label="기간별 통계를 불러오는 중입니다" className="space-y-4"><div className="grid grid-cols-1 gap-3 sm:grid-cols-3">{Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-20 w-full rounded-lg" />)}</div>{Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-56 w-full rounded-lg" />)}</div>}
      {periodQuery.isError && <p role="alert" className="py-12 text-center text-sm text-red-600">기간별 통계를 불러오지 못했습니다. 다시 시도해 주세요.</p>}
      {statistics && <><p className="mb-4 text-xs text-slate-500">{statistics.periodLabel}: {statistics.startInclusive.slice(0, 10)}부터 {statistics.endExclusive.slice(0, 10)} 직전까지 생성된 데이터</p>
        {statistics.membersWithoutCreatedAt > 0 && <p className="mb-4 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">기존 회원 {statistics.membersWithoutCreatedAt.toLocaleString()}명은 가입 시각 이력이 없어 기간별 신규 회원 통계에서 제외됩니다.</p>}
        <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">{[['신규 회원', statistics.members], ['신규 게시글', statistics.boards], ['예약 신청', statistics.reservations]].map(([label, count]) => <div key={label} className="rounded-lg bg-slate-50 p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-2xl font-bold text-slate-900">{count.toLocaleString()}</p></div>)}</div>
        <div className="mb-6 rounded-lg border border-slate-100 p-4"><h3 className="mb-2 text-sm font-bold">기간 내 예약 상태</h3><p className="mb-3 text-xs text-slate-500">예약 생성 시각(createdAt)이 선택 기간에 포함된 예약을 상태별로 집계합니다.</p><div className="grid grid-cols-2 gap-x-6 sm:grid-cols-3 lg:grid-cols-6">{normalizeReservationStatuses(statistics.reservationsByStatus).map(([status, count]) => <div key={status} className="flex justify-between gap-3 border-b py-2 text-sm"><span className="text-slate-600">{statusLabels[status] ?? status}</span><strong>{count.toLocaleString()}</strong></div>)}</div>{statistics.reservations === 0 && <p className="mt-3 text-xs text-slate-500">해당 기간에 생성된 예약이 없습니다.</p>}</div>
        {statistics.buckets.length > 0 && statistics.buckets.every((bucket) => bucket.members + bucket.boards + bucket.reservations === 0) && <p className="mb-2 text-center text-xs text-slate-500">선택 기간의 신규 데이터가 없어 그래프에 0건으로 표시합니다.</p>}
        <div className="space-y-5">{(['members', 'boards', 'reservations'] as const).map((metric) => <TrendChart key={metric} metric={metric} buckets={statistics.buckets} period={period} />)}</div>
      </>}
    </section>
  </div>;
}

/** 한 지표의 구간별 건수를 자체 축으로 그려 서로 다른 규모의 지표도 읽기 쉽게 표시합니다. */
function TrendChart({ metric, buckets, period }: { metric: 'members' | 'boards' | 'reservations'; buckets: AdminDashboardBucket[]; period: DashboardPeriod }) {
  const names = { members: '신규 회원', boards: '신규 게시글', reservations: '예약 신청' };
  const width = 960;
  const height = 220;
  const plotTop = 12;
  const baseline = 176;
  const plotHeight = baseline - plotTop;
  const values = buckets.map((bucket) => bucket[metric]);
  const maximum = Math.max(1, ...values);
  const slotWidth = width / Math.max(buckets.length, 1);
  const barWidth = Math.max(2, Math.min(24, slotWidth * 0.58));
  const tickStep = Math.max(1, Math.ceil(buckets.length / 8));

  return <figure className="rounded-lg border border-slate-100 p-3 sm:p-4">
    <figcaption className="mb-2 flex items-center justify-between text-sm font-semibold text-slate-800"><span>{names[metric]} 추이</span><span className="text-xs font-normal text-slate-500">{period === 'WEEK' || period === 'MONTH' ? '일별' : period === 'QUARTER' ? '주별' : '월별'}</span></figcaption>
    {buckets.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">표시할 기간 구간이 없습니다.</p> : <svg role="img" aria-label={`${names[metric]} 구간별 추이 그래프`} viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" preserveAspectRatio="none">
      <line x1="0" y1={baseline} x2={width} y2={baseline} stroke="#cbd5e1" strokeWidth="1" />
      {buckets.map((bucket, index) => {
        const value = values[index];
        const barHeight = value === 0 ? 0 : Math.max(2, value / maximum * plotHeight);
        const x = index * slotWidth + (slotWidth - barWidth) / 2;
        const showLabel = index % tickStep === 0 || index === buckets.length - 1;
        return <g key={bucket.start}><rect x={x} y={baseline - barHeight} width={barWidth} height={barHeight} rx="2" fill="#0f766e"><title>{`${bucket.label}: ${value}건`}</title></rect>{showLabel && <text x={index * slotWidth + slotWidth / 2} y="202" textAnchor="middle" fontSize="11" fill="#64748b">{bucket.label}</text>}</g>;
      })}
    </svg>}
  </figure>;
}
