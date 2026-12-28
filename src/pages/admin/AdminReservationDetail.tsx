import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { categoryLabels } from '@/data/serviceCatalog';
import { adminDashboardQueryKeys } from '@/features/admin/AdminDashboardQueryKeys';
import { deleteAdminReservation, getAdminReservation, type ReservationStatus, updateReservationStatus } from '@/features/admin/AdminApi';
import Skeleton from '@/components/Skeleton';

const statusLabels: Record<ReservationStatus, string> = {
  PENDING: '예약 대기(과거)',
  APPROVED: '예약 완료',
  REJECTED: '거절',
  CANCELLED: '취소',
  CANCELED: '취소',
  COMPLETED: '청소 완료',
};

/** 관리자 예약 단건의 상세 정보와 목록에서 제공하는 상태 변경·삭제 동작을 표시합니다. */
export default function AdminReservationDetail() {
  const { id } = useParams();
  const reservationId = Number(id);
  const validId = Number.isSafeInteger(reservationId) && reservationId > 0;
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const query = useQuery({
    queryKey: ['admin-reservation', reservationId],
    queryFn: () => getAdminReservation(reservationId),
    enabled: validId,
  });
  /** 변경된 예약 집계를 갱신하고, 삭제 뒤에는 사라진 상세 요청을 다시 보내지 않습니다. */
  const refreshReservationData = (includeDetail = true) => {
    if (includeDetail) void queryClient.invalidateQueries({ queryKey: ['admin-reservation', reservationId] });
    void queryClient.invalidateQueries({ queryKey: ['admin-reservations'] });
    void queryClient.invalidateQueries({ queryKey: adminDashboardQueryKeys.summary });
    void queryClient.invalidateQueries({ queryKey: adminDashboardQueryKeys.period() });
    void queryClient.invalidateQueries({ queryKey: ['admin-reservation-slots'] });
  };
  const statusMutation = useMutation({
    mutationFn: (status: ReservationStatus) => updateReservationStatus(reservationId, status),
    onSuccess: () => refreshReservationData(),
  });
  const deleteMutation = useMutation({
    mutationFn: () => deleteAdminReservation(reservationId),
    onSuccess: () => {
      refreshReservationData(false);
      navigate('/admin/reservations', { replace: true });
    },
  });
  const reservation = query.data;
  const canUpdateStatus = reservation?.status === 'PENDING' || reservation?.status === 'APPROVED';

  if (!validId) {
    return <div className="p-8"><p role="alert" className="mb-4 text-sm text-red-600">예약 번호가 올바르지 않습니다.</p><Link to="/admin/reservations" className="text-sm font-semibold text-teal-800 hover:underline">예약 목록으로</Link></div>;
  }

  return (
    <div className="p-5 sm:p-8">
      <Link to="/admin/reservations" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition-colors hover:text-teal-800">
        <span aria-hidden="true">←</span> 예약 목록
      </Link>
      <div className="mb-6 mt-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-teal-700">Reservation detail</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">예약 상세보기</h1>
          {reservation && <p className="mt-2 font-mono text-sm text-slate-500">예약 번호 #{reservation.id}</p>}
        </div>
        {reservation && <span className="inline-flex rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">{statusLabels[reservation.status]}</span>}
      </div>

      {query.isPending && <div role="status" aria-label="예약 상세 정보를 불러오는 중입니다" className="space-y-4 rounded-xl border border-slate-200 bg-white p-6"><Skeleton className="h-5 w-1/3" /><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-1/2" /><Skeleton className="h-24 w-full" /></div>}
      {query.isError && <section className="rounded-xl border border-red-100 bg-white px-6 py-12 text-center"><p role="alert" className="text-sm text-red-600">예약 상세 정보를 불러오지 못했습니다. 예약이 삭제되었거나 조회 권한이 없을 수 있습니다.</p><Link to="/admin/reservations" className="mt-5 inline-flex rounded-lg bg-[#0B1F3A] px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800">예약 목록으로</Link></section>}

      {reservation && <>
        <section aria-labelledby="reservation-summary-title" className="mb-5 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
            <h2 id="reservation-summary-title" className="font-bold text-slate-900">예약 정보</h2>
            <p className="mt-1 text-xs text-slate-500">신청한 서비스와 방문 일정을 확인합니다.</p>
          </div>
          <dl className="grid gap-x-8 sm:grid-cols-2">
            <div className="border-b border-slate-100 px-5 py-4 sm:px-6"><dt className="text-xs font-medium text-slate-500">서비스 종류</dt><dd className="mt-1 font-semibold text-teal-800">{reservation.serviceCategories.map((category) => categoryLabels[category]).join(', ')}</dd></div>
            <div className="border-b border-slate-100 px-5 py-4 sm:px-6"><dt className="text-xs font-medium text-slate-500">예약 일시</dt><dd className="mt-1 font-semibold text-slate-900">{reservation.scheduledAt.replace('T', ' ')}</dd></div>
            <div className="border-b border-slate-100 px-5 py-4 sm:col-span-2 sm:px-6"><dt className="text-xs font-medium text-slate-500">방문 주소</dt><dd className="mt-1 whitespace-pre-wrap text-sm text-slate-900">{reservation.address}</dd></div>
            <div className="border-b border-slate-100 px-5 py-4 sm:col-span-2 sm:px-6">
              <dt className="text-xs font-medium text-slate-500">주소 상세 정보</dt>
              {reservation.zonecode || reservation.roadAddress || reservation.jibunAddress || reservation.detailAddress
                ? <dd className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
                  <p><span className="text-slate-500">우편번호:</span> {reservation.zonecode || '—'}</p>
                  <p><span className="text-slate-500">도로명 주소:</span> {reservation.roadAddress || '—'}</p>
                  <p><span className="text-slate-500">지번 주소:</span> {reservation.jibunAddress || '—'}</p>
                  <p><span className="text-slate-500">상세 주소:</span> {reservation.detailAddress || '—'}</p>
                </dd>
                : <dd className="mt-1 text-sm text-slate-500">기존 예약으로 저장된 주소 상세 정보가 없습니다.</dd>}
            </div>
            <div className="border-b border-slate-100 px-5 py-4 sm:col-span-2 sm:px-6">
              <dt className="text-xs font-medium text-slate-500">주차 가능 여부</dt>
              <dd className="mt-1 text-sm text-slate-900">{typeof reservation.parkingAvailable !== 'boolean' ? '기존 예약 정보 없음' : reservation.parkingAvailable ? '가능' : '불가능'}</dd>
            </div>
            <div className="px-5 py-4 sm:col-span-2 sm:px-6"><dt className="text-xs font-medium text-slate-500">요청 사항</dt><dd className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-700">{reservation.requestNote || '요청 사항이 없습니다.'}</dd></div>
          </dl>
        </section>

        <section aria-labelledby="reservation-customer-title" className="mb-5 rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-5 py-4 sm:px-6"><h2 id="reservation-customer-title" className="font-bold text-slate-900">예약자 정보</h2></div>
          <dl className="grid gap-x-8 sm:grid-cols-2">
            <div className="border-b border-slate-100 px-5 py-4 sm:border-b-0 sm:px-6"><dt className="text-xs font-medium text-slate-500">예약자</dt><dd className="mt-1 font-semibold text-slate-900">{reservation.contactName}</dd></div>
            <div className="px-5 py-4 sm:px-6"><dt className="text-xs font-medium text-slate-500">연락처</dt><dd className="mt-1 text-sm text-slate-900">{reservation.contactPhone}</dd></div>
          </dl>
        </section>

        <section aria-labelledby="reservation-history-title" className="mb-6 rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-5 py-4 sm:px-6"><h2 id="reservation-history-title" className="font-bold text-slate-900">신청 이력</h2></div>
          <dl className="grid gap-x-8 sm:grid-cols-2">
            <div className="border-b border-slate-100 px-5 py-4 sm:border-b-0 sm:px-6"><dt className="text-xs font-medium text-slate-500">신청일</dt><dd className="mt-1 text-sm text-slate-700">{reservation.createdAt.replace('T', ' ')}</dd></div>
            <div className="px-5 py-4 sm:px-6"><dt className="text-xs font-medium text-slate-500">마지막 수정</dt><dd className="mt-1 text-sm text-slate-700">{reservation.updatedAt.replace('T', ' ')}</dd></div>
          </dl>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:px-6">
          <p className="text-xs text-slate-500">예약 상태 변경 및 삭제는 회원에게 알림을 전달합니다.</p>
          <div className="flex flex-wrap gap-2">
            {canUpdateStatus && (['REJECTED', 'COMPLETED'] as ReservationStatus[]).map((status) => <button key={status} type="button" disabled={statusMutation.isPending || deleteMutation.isPending} onClick={() => { if (confirm(`예약을 '${statusLabels[status]}' 상태로 변경하시겠습니까?`)) statusMutation.mutate(status); }} className="rounded-lg border border-teal-700 px-3 py-2 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-50 disabled:opacity-50">{statusLabels[status]}</button>)}
            <button type="button" disabled={statusMutation.isPending || deleteMutation.isPending} onClick={() => { if (confirm('예약을 영구 삭제하시겠습니까? 예약자에게 알림이 전달됩니다.')) deleteMutation.mutate(); }} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50">예약 삭제</button>
          </div>
        </div>
        {statusMutation.isError && <p role="alert" className="mt-3 text-sm text-red-600">예약 상태를 변경하지 못했습니다. 상태 또는 서버 응답을 확인해 주세요.</p>}
        {deleteMutation.isError && <p role="alert" className="mt-3 text-sm text-red-600">예약을 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.</p>}
      </>}
    </div>
  );
}
