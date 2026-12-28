import axios from 'axios';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { deleteAdminReservation, getAdminReservationSlots, getAdminReservations, lockAdminReservationDay, unlockAdminReservationDay, lockAdminReservationSlot, unlockAdminReservationSlot, type ReservationStatus, updateReservationStatus } from '@/features/admin/AdminApi';
import { categoryLabels } from '@/data/serviceCatalog';
import { adminDashboardQueryKeys } from '@/features/admin/AdminDashboardQueryKeys';
import Skeleton from '@/components/Skeleton';

const times = ['08:00', '09:00', '10:00', '11:00', '13:00', '14:00', '15:00', '16:00'];
const labels: Record<ReservationStatus | 'ALL', string> = { ALL: '전체', PENDING: '예약 대기(과거)', APPROVED: '예약 완료', REJECTED: '거절', CANCELLED: '취소', CANCELED: '취소', COMPLETED: '청소 완료' };
const filterStatuses: (ReservationStatus | '')[] = ['', 'APPROVED', 'COMPLETED', 'REJECTED'];

function reservationLockError(error: unknown, fallback: string): string {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    const message = error.response?.data?.message;
    if (message) return message;
    if (error.response?.status) return `요청을 처리하지 못했습니다. (HTTP ${error.response.status})`;
  }
  return fallback;
}

/** 관리자 예약 조회·처리와 영속 시간대 잠금 UI를 제공합니다. */
export default function AdminReservations() {
  const client = useQueryClient();
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());
  const [filter, setFilter] = useState<ReservationStatus | ''>('');
  const [page, setPage] = useState(0);
  const [slotDate, setSlotDate] = useState(today);
  const [slotTime, setSlotTime] = useState('08:00');
  const [calendarOpen, setCalendarOpen] = useState(false);
  const datePickerButtonRef = useRef<HTMLButtonElement>(null);
  const [calendarMonth, setCalendarMonth] = useState(() => { const [year, month] = today.split('-').map(Number); return new Date(Date.UTC(year, month - 1, 1)); });
  const dateParts = slotDate.split('-').map(Number);
  const calendarYear = calendarMonth.getUTCFullYear();
  const calendarMonthIndex = calendarMonth.getUTCMonth();
  const calendarFirstDay = new Date(Date.UTC(calendarYear, calendarMonthIndex, 1)).getUTCDay();
  const calendarDays = new Date(Date.UTC(calendarYear, calendarMonthIndex + 1, 0)).getUTCDate();
  const weekdayNames = ['일', '월', '화', '수', '목', '금', '토'];
  const toDateValue = (year: number, month: number, day: number) => `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const selectedDateLabel = new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Seoul' }).format(new Date(`${slotDate}T12:00:00+09:00`));
  const month = useQuery({ queryKey: ['admin-reservation-slots', dateParts[0], dateParts[1]], queryFn: () => getAdminReservationSlots(dateParts[0], dateParts[1]) });
  const slots = month.data?.find((day) => day.date === slotDate)?.slots ?? [];
  const selectedSlot = slots.find((slot) => slot.time.slice(0, 5) === slotTime);
  const query = useQuery({ queryKey: ['admin-reservations', page, filter], queryFn: () => getAdminReservations(page, filter) });
  const refreshSlots = () => client.invalidateQueries({ queryKey: ['admin-reservation-slots'] });
  const statusMutation = useMutation({ mutationFn: ({ id, status }: { id: number; status: ReservationStatus }) => updateReservationStatus(id, status), onSuccess: () => { void client.invalidateQueries({ queryKey: ['admin-reservations'] }); void client.invalidateQueries({ queryKey: adminDashboardQueryKeys.summary }); void client.invalidateQueries({ queryKey: adminDashboardQueryKeys.period() }); void refreshSlots(); } });
  const deleteMutation = useMutation({ mutationFn: deleteAdminReservation, onSuccess: () => { void client.invalidateQueries({ queryKey: ['admin-reservations'] }); void client.invalidateQueries({ queryKey: adminDashboardQueryKeys.summary }); void client.invalidateQueries({ queryKey: adminDashboardQueryKeys.period() }); void refreshSlots(); } });
  const lockMutation = useMutation({ mutationFn: ({ date, time }: { date: string; time: string }) => lockAdminReservationSlot(date, time), onSuccess: () => void refreshSlots() });
  const unlockMutation = useMutation({ mutationFn: ({ date, time }: { date: string; time: string }) => unlockAdminReservationSlot(date, time), onSuccess: () => void refreshSlots() });
  const lockDayMutation = useMutation({ mutationFn: ({ date }: { date: string }) => lockAdminReservationDay(date), onSuccess: () => void refreshSlots() });
  const unlockDayMutation = useMutation({ mutationFn: ({ date }: { date: string }) => unlockAdminReservationDay(date), onSuccess: () => void refreshSlots() });
  const data = query.data;

  return <div className="p-8"><div className="mb-6 flex justify-between"><h1 className="text-2xl font-bold text-slate-900">예약 관리</h1><span className="text-sm text-slate-500">총 {data?.totalElements ?? 0}건</span></div>
    <section aria-labelledby="slot-lock-title" className="mb-8 rounded-xl border border-slate-200 bg-white p-6"><h2 id="slot-lock-title" className="mb-4 text-lg font-bold">예약 시간 잠금</h2><p className="mb-2 text-sm text-slate-500">잠긴 시간은 회원 예약 화면에서 선택할 수 없습니다. 이미 예약된 시간은 잠글 수 없습니다.</p><p className="mb-4 text-sm text-slate-500">요일 전체 잠금은 선택한 날짜 하루에만 적용되며, 매주 반복되지 않습니다.</p>
      <div className="flex flex-wrap items-end gap-3"><div className="relative"><span className="block text-xs">날짜</span><button type="button" aria-label="잠금 날짜 선택" aria-expanded={calendarOpen} onClick={() => setCalendarOpen((open) => !open)} className="mt-1 flex min-w-44 items-center justify-between gap-3 rounded border bg-white px-3 py-2 text-sm text-slate-800 hover:border-slate-400"><span>{selectedDateLabel}</span><span aria-hidden="true">▾</span></button>{calendarOpen && <div role="dialog" aria-label="날짜 선택 달력" className="absolute left-0 top-full z-20 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-4 shadow-xl"><div className="mb-3 flex items-center justify-between"><button type="button" aria-label="이전 달" onClick={() => setCalendarMonth(new Date(Date.UTC(calendarYear, calendarMonthIndex - 1, 1)))} className="rounded px-2 py-1 text-lg text-slate-600 hover:bg-slate-100">‹</button><strong className="text-sm">{new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'long', timeZone: 'UTC' }).format(calendarMonth)}</strong><button type="button" aria-label="다음 달" onClick={() => setCalendarMonth(new Date(Date.UTC(calendarYear, calendarMonthIndex + 1, 1)))} className="rounded px-2 py-1 text-lg text-slate-600 hover:bg-slate-100">›</button></div><div className="grid grid-cols-7 text-center">{weekdayNames.map((weekday) => <span key={weekday} className="py-2 text-xs font-semibold text-slate-500">{weekday}</span>)}{Array.from({ length: calendarFirstDay }, (_, index) => <span key={`empty-${index}`} />)}{Array.from({ length: calendarDays }, (_, index) => { const day = index + 1; const dateValue = toDateValue(calendarYear, calendarMonthIndex, day); const disabled = dateValue < today; const selected = dateValue === slotDate; return <button key={dateValue} type="button" disabled={disabled} aria-pressed={selected} onClick={() => { setSlotDate(dateValue); setCalendarOpen(false); datePickerButtonRef.current?.focus(); }} className={`mx-auto my-0.5 flex h-8 w-8 items-center justify-center rounded-full text-sm ${selected ? 'bg-teal-700 font-bold text-white' : disabled ? 'cursor-not-allowed text-slate-300' : 'text-slate-700 hover:bg-teal-50 hover:text-teal-800'}`}>{day}</button>;})}</div></div>}</div><span className="pb-2 text-sm font-medium text-slate-600">{new Intl.DateTimeFormat('ko-KR', { weekday: 'long', timeZone: 'Asia/Seoul' }).format(new Date(`${slotDate}T12:00:00+09:00`))}</span><label className="text-xs">시간<select aria-label="잠금 시간" value={slotTime} onChange={(event) => setSlotTime(event.target.value)} className="mt-1 block rounded border bg-white px-3 py-2 text-sm">{times.map((time) => <option key={time}>{time}</option>)}</select></label>
        {selectedSlot?.locked ? <button type="button" disabled={unlockMutation.isPending} onClick={() => { if (confirm(`${slotDate} ${slotTime} 잠금을 해제할까요?`)) unlockMutation.mutate({ date: slotDate, time: slotTime }); }} className="rounded bg-slate-700 px-4 py-2 text-sm text-white transition-colors hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700 disabled:opacity-50">잠금 해제</button> : <button type="button" disabled={!selectedSlot?.available || lockMutation.isPending || month.isPending} onClick={() => { if (confirm(`${slotDate} ${slotTime} 예약을 잠글까요?`)) lockMutation.mutate({ date: slotDate, time: slotTime }); }} className="rounded bg-teal-700 px-4 py-2 text-sm text-white transition-colors hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-50">시간 잠금</button>}</div>
      <div className="mt-3 flex flex-wrap gap-2"><button type="button" disabled={lockDayMutation.isPending || unlockDayMutation.isPending || month.isPending} onClick={() => { if (confirm(`${slotDate} (${new Intl.DateTimeFormat('ko-KR', { weekday: 'long', timeZone: 'Asia/Seoul' }).format(new Date(`${slotDate}T12:00:00+09:00`))})의 예약 가능 시간을 모두 잠글까요? 이미 예약된 시간이 있으면 처리되지 않습니다.`)) lockDayMutation.mutate({ date: slotDate }); }} className="rounded border border-teal-700 px-4 py-2 text-sm font-medium text-teal-800 hover:bg-teal-50 disabled:opacity-50">선택 날짜 전체 잠금</button><button type="button" disabled={lockDayMutation.isPending || unlockDayMutation.isPending || month.isPending} onClick={() => { if (confirm(`${slotDate} 날짜의 전체 시간 잠금을 해제할까요?`)) unlockDayMutation.mutate({ date: slotDate }); }} className="rounded border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">선택 날짜 전체 해제</button></div>
      {month.isPending && <div role="status" aria-label="예약 시간 정보를 불러오는 중입니다" className="mt-3 grid grid-cols-7 gap-2">{Array.from({ length: 14 }, (_, index) => <Skeleton key={index} className="h-8 w-full" />)}</div>}{month.isError && <p role="alert" className="mt-3 text-sm text-red-600">예약 시간 정보를 불러오지 못했습니다.</p>}
      {month.isSuccess && <div className="mt-4 flex flex-wrap gap-2">{slots.length === 0 ? <p className="w-full py-3 text-center text-sm text-slate-500">선택한 날짜에 예약 시간 정보가 없습니다</p> : slots.map((slot) => <button type="button" key={slot.time} onClick={() => setSlotTime(slot.time.slice(0, 5))} className={`rounded-full border px-3 py-1.5 text-xs ${slot.time.slice(0, 5) === slotTime ? 'border-teal-700 bg-teal-50 text-teal-800' : 'border-slate-200'}`}>{slot.time.slice(0, 5)} · {slot.locked ? '관리자 잠금' : slot.reserved ? '예약됨' : slot.available ? '가능' : '마감'}</button>)}</div>}
      {lockMutation.isError && <p role="alert" className="mt-3 text-sm text-red-600">{`${lockMutation.variables?.date} ${lockMutation.variables?.time} ${reservationLockError(lockMutation.error, '시간 잠금에 실패했습니다.')}`}</p>}{unlockMutation.isError && <p role="alert" className="mt-3 text-sm text-red-600">{`${unlockMutation.variables?.date} ${unlockMutation.variables?.time} ${reservationLockError(unlockMutation.error, '시간 잠금 해제에 실패했습니다.')}`}</p>}{lockDayMutation.isError && <p role="alert" className="mt-3 text-sm text-red-600">{`${lockDayMutation.variables?.date} ${reservationLockError(lockDayMutation.error, '선택 날짜 전체 잠금에 실패했습니다.')}`}</p>}{unlockDayMutation.isError && <p role="alert" className="mt-3 text-sm text-red-600">{`${unlockDayMutation.variables?.date} ${reservationLockError(unlockDayMutation.error, '선택 날짜 전체 잠금 해제에 실패했습니다.')}`}</p>}
    </section>
    <div className="mb-6 flex flex-wrap gap-2">{filterStatuses.map((status) => <button key={status || 'ALL'} onClick={() => { setFilter(status); setPage(0); }} className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${filter === status ? 'bg-[#0B1F3A] text-white' : 'border border-slate-200 bg-white text-slate-600 hover:border-[#0B1F3A]'}`}>{labels[status || 'ALL']}</button>)}</div>
    {query.isPending && <div role="status" aria-label="예약을 불러오는 중입니다" className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">{Array.from({ length: 4 }, (_, index) => <div key={index} className="space-y-2 border-b border-slate-100 py-3"><Skeleton className="h-4 w-1/3" /><Skeleton className="h-3 w-2/3" /></div>)}</div>}{query.isError && <p role="alert" className="py-12 text-center text-red-600">예약을 불러오지 못했습니다.</p>}
    {data && <>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>{['번호', '예약자', '예약 정보', '상태', ''].map((heading) => <th key={heading} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">{heading}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.content.map((reservation) => <tr key={reservation.id} className="transition-colors hover:bg-slate-50">
              <td className="whitespace-nowrap px-4 py-4 text-xs font-mono text-slate-400">#{reservation.id}</td>
              <td className="whitespace-nowrap px-4 py-4"><strong className="font-medium text-slate-900">{reservation.memberName}</strong><p className="mt-1 text-xs text-slate-500">{reservation.contactPhone}</p></td>
              <td className="min-w-64 px-4 py-4"><p className="font-medium text-teal-800">{reservation.serviceCategories.map((category) => categoryLabels[category]).join(', ')}</p><p className="mt-1 text-xs text-slate-600">{reservation.scheduledAt.replace('T', ' ')} · {reservation.address}</p>{reservation.requestNote && <p className="mt-1 max-w-xl text-xs text-slate-500">{reservation.requestNote}</p>}</td>
              <td className="whitespace-nowrap px-4 py-4"><span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">{labels[reservation.status]}</span></td>
              <td className="whitespace-nowrap px-4 py-4"><div className="flex items-center gap-2"><Link to={`/admin/reservations/${reservation.id}`} className="rounded px-2 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-500">상세보기</Link>{(reservation.status === 'APPROVED' || reservation.status === 'PENDING') && (['REJECTED', 'COMPLETED'] as ReservationStatus[]).map((status) => <button key={status} disabled={statusMutation.isPending || deleteMutation.isPending} onClick={() => { if (confirm(`예약을 '${labels[status]}' 상태로 변경하시겠습니까?`)) statusMutation.mutate({ id: reservation.id, status }); }} className="rounded px-2 py-1 text-xs font-medium text-teal-700 transition-colors hover:bg-teal-50 hover:text-teal-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-700 disabled:opacity-50">{labels[status]}</button>)}<button disabled={statusMutation.isPending || deleteMutation.isPending} onClick={() => { if (confirm('예약을 영구 삭제하시겠습니까? 예약자에게 알림이 전달됩니다.')) deleteMutation.mutate(reservation.id); }} className="rounded px-2 py-1 text-xs font-medium text-red-500 transition-colors hover:bg-red-50 hover:text-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-red-600 disabled:opacity-50">삭제</button></div></td>
            </tr>)}
          </tbody>
        </table>
        {data.content.length === 0 && <div className="py-12 text-center text-sm text-slate-400">해당 상태의 예약이 없습니다.</div>}
      </div>
      {(statusMutation.isError || deleteMutation.isError) && <p role="alert" className="mt-3 text-sm text-red-600">예약 변경을 처리하지 못했습니다. 상태 또는 서버 응답을 확인해 주세요.</p>}
      {data.totalPages > 1 && <nav aria-label="예약 페이지" className="mt-6 flex items-center justify-center gap-4"><button disabled={data.first} onClick={() => setPage(page - 1)} className="rounded border border-slate-200 px-4 py-2 text-sm text-slate-600 disabled:opacity-40">이전</button><span className="text-sm text-slate-600">{data.page + 1} / {data.totalPages}</span><button disabled={data.last} onClick={() => setPage(page + 1)} className="rounded border border-slate-200 px-4 py-2 text-sm text-slate-600 disabled:opacity-40">다음</button></nav>}
    </>}
  </div>;
}
