import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { logoutFromServer, withdrawAccount } from '@/api/AuthApi';
import { categoryLabels } from '@/data/serviceCatalog';
import { changeMyPassword, getMyPage, updateMyPage } from '@/features/mypage/MyPageApi';
import { isNewPasswordValid } from '@/features/mypage/passwordValidation';
import { cancelMyReservation, getMyReservations, type MemberReservation } from '@/features/reservation/ReservationApi';
import { useAuthStore } from '@/store/authStore';
import Skeleton from '@/components/Skeleton';
import { adminDashboardQueryKeys } from '@/features/admin/AdminDashboardQueryKeys';

type Tab = 'profile' | 'reservations';
type ReservationStatus = MemberReservation['status'];
type DisplayReservationStatus = Exclude<ReservationStatus, 'PENDING'>;

const statusColors: Record<DisplayReservationStatus, string> = {
  APPROVED: 'border border-blue-300 bg-blue-50 text-blue-800',
  REJECTED: 'border border-red-300 bg-red-50 text-red-800',
  COMPLETED: 'border border-teal-300 bg-teal-50 text-teal-800',
  CANCELLED: 'border border-slate-300 bg-slate-100 text-slate-700',
  CANCELED: 'border border-slate-300 bg-slate-100 text-slate-700',
};

const statusLabels: Record<DisplayReservationStatus, string> = {
  APPROVED: '예약 완료', REJECTED: '거절', COMPLETED: '청소 완료', CANCELLED: '취소', CANCELED: '취소',
};

/** 백엔드 LocalDateTime의 지역 시각을 브라우저 UTC 변환 없이 그대로 표시합니다. */
function formatLocalDateTime(value: string): string {
  return value.replace('T', ' ').slice(0, 16);
}

function isFutureSeoulDateTime(value: string): boolean {
  const isoValue = value.replace(' ', 'T');
  const zonedValue = /(?:Z|[+-]\d{2}:\d{2})$/i.test(isoValue) ? isoValue : `${isoValue}+09:00`;
  const timestamp = Date.parse(zonedValue);
  return Number.isFinite(timestamp) && timestamp > Date.now();
}

/** 서버 프로필·예약을 보여주고 프로필, 비밀번호, 계정 변경을 실제 회원 API에 저장합니다. */
export default function MyPage() {
  const { isLoggedIn, isInitializing, updateUser, logout } = useAuthStore();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const tab: Tab = searchParams.get('tab') === 'reservations' ? 'reservations' : 'profile';
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ nickname: '', phone: '' });
  const [filterStatus, setFilterStatus] = useState<DisplayReservationStatus | 'ALL'>('ALL');
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [passwordValidationError, setPasswordValidationError] = useState('');
  useEffect(() => {
    if (!isLoggedIn && !isInitializing) navigate('/login', { replace: true });
  }, [isLoggedIn, isInitializing, navigate]);

  const profileQuery = useQuery({ queryKey: ['my-page'], queryFn: getMyPage, enabled: isLoggedIn });
  const reservationsQuery = useQuery({ queryKey: ['my-reservations'], queryFn: getMyReservations, enabled: isLoggedIn && tab === 'reservations' });
  const cancelReservationMutation = useMutation({
    mutationFn: cancelMyReservation,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['my-reservations'] });
      void queryClient.invalidateQueries({ queryKey: ['reservation-availability'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-reservation-slots'] });
      void queryClient.invalidateQueries({ queryKey: adminDashboardQueryKeys.summary });
      void queryClient.invalidateQueries({ queryKey: adminDashboardQueryKeys.period() });
    },
  });

  const profileMutation = useMutation({
    mutationFn: updateMyPage,
    onSuccess: (profile) => {
      queryClient.setQueryData(['my-page'], profile);
      // 스토어도 서버가 저장해 돌려준 이름과 연락처로 갱신해 헤더·재방문 정보가 일치하게 합니다.
      updateUser({ email: profile.email, nickname: profile.name, phone: profile.phoneNumber });
      setEditing(false);
    },
  });
  const passwordMutation = useMutation({
    mutationFn: ({ currentPassword, newPassword }: { currentPassword: string; newPassword: string }) => changeMyPassword(currentPassword, newPassword),
    onSuccess: () => {
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPasswordValidationError('');
    },
  });
  const withdrawMutation = useMutation({
    mutationFn: withdrawAccount,
    onSuccess: async () => {
      // 탈퇴 성공 응답 뒤에만 회원 캐시와 Access Token을 지우고 Refresh Token 쿠키도 만료시킵니다.
      await queryClient.cancelQueries();
      queryClient.clear();
      logout();
      try {
        await logoutFromServer();
      } catch {
        // 계정 삭제는 이미 완료되었으므로 쿠키 만료 실패가 로컬 탈퇴 상태를 되돌리지 않게 합니다.
      }
      navigate('/', { replace: true });
    },
  });

  if (!isLoggedIn) {
    return null;
  }

  const profile = profileQuery.data;
  const filteredReservations = (reservationsQuery.data ?? []).filter((reservation) =>
    // 자동 확정 도입 전의 PENDING 예약은 회원 내역에서 노출하지 않습니다.
    reservation.status !== 'PENDING' &&
    (filterStatus === 'ALL' ||
      (filterStatus === 'CANCELLED' && (reservation.status === 'CANCELLED' || reservation.status === 'CANCELED')) ||
      reservation.status === filterStatus),
  );

  /** 프로필 수정 화면은 서버값에서 시작하고 PATCH 성공 전에는 인증 스토어를 바꾸지 않습니다. */
  const beginEditing = () => {
    if (!profile) return;
    setForm({ nickname: profile.name, phone: profile.phoneNumber ?? '' });
    profileMutation.reset();
    setEditing(true);
  };

  /** 필수 프로필 값과 현재 이메일을 API 계약에 맞춰 서버에 저장합니다. */
  const handleProfileSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!profile) return;
    profileMutation.mutate({ email: profile.email, name: form.nickname.trim(), phoneNumber: form.phone.trim() });
  };

  /** 새 비밀번호 규칙과 확인 입력을 먼저 검증하고 비밀번호 값은 오류나 로깅 메시지에 넣지 않습니다. */
  const handlePasswordSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!isNewPasswordValid(passwordForm.newPassword)) {
      setPasswordValidationError('새 비밀번호는 8~30자이며 특수문자를 하나 이상 포함해야 합니다.');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordValidationError('새 비밀번호 확인이 일치하지 않습니다.');
      return;
    }
    setPasswordValidationError('');
    passwordMutation.mutate({ currentPassword: passwordForm.currentPassword, newPassword: passwordForm.newPassword });
  };

  /** 탈퇴의 영구성을 확인하고 API 성공 전에는 현재 세션이나 캐시를 변경하지 않습니다. */
  const handleWithdraw = () => {
    if (confirm('계정을 삭제하면 복구할 수 없습니다. 계정을 영구 탈퇴하시겠습니까?')) withdrawMutation.mutate();
  };

  return <div className="min-h-screen bg-white">
    <div className="flex min-h-[300px] items-center bg-brand text-white"><div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6">
      <div className="flex items-center gap-4"><div className="flex h-14 w-14 items-center justify-center rounded-full border border-white/20 bg-white/10 text-xl font-black">{(profile?.name ?? '')[0]?.toUpperCase()}</div><div><h1 className="text-xl font-black">{profile?.name ?? '내 정보'}</h1><p className="text-sm text-slate-400">{profile?.email ?? '이메일 미등록'}</p></div></div>
      <div className="mt-7 flex gap-6 border-b border-white/10">{(['profile', 'reservations'] as Tab[]).map((item) => <button key={item} onClick={() => { const nextParams = new URLSearchParams(searchParams); if (item === 'reservations') nextParams.set('tab', item); else nextParams.delete('tab'); setSearchParams(nextParams); }} className={`border-b-2 pb-3 text-sm font-medium ${tab === item ? 'border-white text-white' : 'border-transparent text-slate-400 hover:text-white'}`}>{item === 'profile' ? '내 정보' : '예약 내역'}</button>)}</div>
    </div></div>

    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      {tab === 'profile' && <>
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="mb-6 flex items-center justify-between"><h2 className="font-black text-[#0B1F3A]">개인정보</h2>{profile && !editing && <button onClick={beginEditing} className="text-sm font-semibold text-[#0B1F3A] hover:underline">수정</button>}</div>
          {profileQuery.isPending && <div role="status" aria-label="회원 정보를 불러오는 중입니다" className="grid gap-4 py-2 sm:grid-cols-2"><Skeleton className="h-16 w-full rounded-lg" /><Skeleton className="h-16 w-full rounded-lg" /><Skeleton className="h-16 w-full rounded-lg" /><Skeleton className="h-16 w-full rounded-lg" /></div>}
          {profileQuery.isError && <div className="py-8 text-center"><p role="alert" className="mb-3 text-sm text-red-600">회원 정보를 불러오지 못했습니다.</p><button onClick={() => void profileQuery.refetch()} className="text-sm font-medium text-[#0B1F3A] underline">다시 시도</button></div>}
          {profile && (editing ? <form onSubmit={handleProfileSubmit} className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div><label className="mb-1 block text-xs text-slate-400">이메일</label><p className="text-sm text-slate-700">{profile.email ?? '미등록'}</p><p className="mt-1 text-xs text-slate-400">이메일은 기존 값으로 유지됩니다.</p></div>
            <div><label className="mb-1 block text-xs text-slate-400">회원 유형</label><p className="text-sm text-slate-700">{profile.role === 'ADMIN' ? '관리자' : '일반 회원'}</p></div>
            <div><label htmlFor="profile-name" className="mb-1 block text-xs text-slate-500">닉네임</label><input id="profile-name" required maxLength={30} value={form.nickname} onChange={(event) => setForm({ ...form, nickname: event.target.value })} className="w-full rounded border border-slate-200 px-3 py-2 text-sm" /></div>
            <div><label htmlFor="profile-phone" className="mb-1 block text-xs text-slate-500">전화번호</label><input id="profile-phone" required pattern="01[016789]-?[0-9]{3,4}-?[0-9]{4}" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} className="w-full rounded border border-slate-200 px-3 py-2 text-sm" placeholder="010-0000-0000" /></div>
            {profileMutation.isError && <p role="alert" className="text-sm text-red-600 sm:col-span-2">프로필을 저장하지 못했습니다. 이메일 또는 전화번호 중복과 입력 형식을 확인해 주세요.</p>}
            <div className="flex gap-3 sm:col-span-2"><button type="button" onClick={() => { setEditing(false); profileMutation.reset(); }} className="rounded border border-slate-200 px-5 py-2 text-sm text-slate-600">취소</button><button disabled={profileMutation.isPending} className="rounded bg-[#0B1F3A] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">{profileMutation.isPending ? '저장 중…' : '저장'}</button></div>
          </form> : profile && <div className="grid grid-cols-1 gap-5 sm:grid-cols-2"><div><p className="mb-1 text-xs text-slate-400">이메일</p><p className="text-sm text-slate-700">{profile.email ?? '미등록'}</p></div><div><p className="mb-1 text-xs text-slate-400">회원 유형</p><p className="text-sm text-slate-700">{profile.role === 'ADMIN' ? '관리자' : '일반 회원'}</p></div><div><p className="mb-1 text-xs text-slate-400">닉네임</p><p className="text-sm text-slate-700">{profile.name}</p></div><div><p className="mb-1 text-xs text-slate-400">전화번호</p><p className="text-sm text-slate-700">{profile.phoneNumber || '—'}</p></div></div>)}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6"><h2 className="mb-5 font-black text-[#0B1F3A]">비밀번호 변경</h2><form onSubmit={handlePasswordSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><label htmlFor="current-password" className="mb-1 block text-xs text-slate-500">현재 비밀번호</label><input id="current-password" type="password" autoComplete="current-password" required value={passwordForm.currentPassword} onChange={(event) => setPasswordForm({ ...passwordForm, currentPassword: event.target.value })} className="w-full rounded border border-slate-200 px-3 py-2 text-sm" /></div>
          <div><label htmlFor="new-password" className="mb-1 block text-xs text-slate-500">새 비밀번호</label><input id="new-password" type="password" autoComplete="new-password" required minLength={8} maxLength={30} value={passwordForm.newPassword} onChange={(event) => setPasswordForm({ ...passwordForm, newPassword: event.target.value })} className="w-full rounded border border-slate-200 px-3 py-2 text-sm" /><p className="mt-1 text-xs text-slate-400">8~30자, 특수문자 1개 이상</p></div>
          <div><label htmlFor="confirm-password" className="mb-1 block text-xs text-slate-500">새 비밀번호 확인</label><input id="confirm-password" type="password" autoComplete="new-password" required minLength={8} maxLength={30} value={passwordForm.confirmPassword} onChange={(event) => setPasswordForm({ ...passwordForm, confirmPassword: event.target.value })} className="w-full rounded border border-slate-200 px-3 py-2 text-sm" /></div>
          {(passwordValidationError || passwordMutation.isError) && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{passwordValidationError || '비밀번호를 변경하지 못했습니다. 현재 비밀번호와 새 비밀번호 규칙을 확인해 주세요.'}</p>}
          {passwordMutation.isSuccess && <p role="status" className="text-sm text-teal-700 sm:col-span-2">비밀번호를 변경했습니다.</p>}
          <div className="sm:col-span-2"><button disabled={passwordMutation.isPending} className="rounded bg-[#0B1F3A] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">{passwordMutation.isPending ? '변경 중…' : '비밀번호 변경'}</button></div>
        </form></section>

        <section className="rounded-xl border border-red-200 bg-white p-6"><h2 className="mb-2 font-black text-red-700">회원 탈퇴</h2><p className="mb-4 text-sm text-slate-500">계정을 삭제하면 복구할 수 없습니다.</p><button disabled={withdrawMutation.isPending} onClick={handleWithdraw} className="rounded border border-red-300 px-5 py-2 text-sm font-semibold text-red-600 disabled:opacity-50">{withdrawMutation.isPending ? '탈퇴 처리 중…' : '회원 탈퇴'}</button>{withdrawMutation.isError && <p role="alert" className="mt-3 text-sm text-red-600">탈퇴 요청을 완료하지 못했습니다. 로그인 상태는 유지됩니다. 다시 시도해 주세요.</p>}</section>
      </>}

      {tab === 'reservations' && <section>
        <div className="mb-5 flex flex-wrap gap-2">{(['ALL','APPROVED','REJECTED','COMPLETED','CANCELLED'] as const).map((status) => <button key={status} onClick={() => setFilterStatus(status)} className={`rounded px-3 py-1.5 text-xs font-medium ${filterStatus === status ? 'bg-[#0B1F3A] text-white' : 'border border-slate-200 text-slate-600 hover:border-[#0B1F3A]'}`}>{status === 'ALL' ? '전체' : statusLabels[status]}</button>)}</div>
        {reservationsQuery.isPending && <div role="status" aria-label="예약 내역을 불러오는 중입니다" className="space-y-3">{Array.from({ length: 3 }, (_, index) => <div key={index} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5"><Skeleton className="h-4 w-1/3" /><Skeleton className="h-3 w-2/3" /><Skeleton className="h-3 w-1/2" /></div>)}</div>}
        {reservationsQuery.isError && <div className="py-12 text-center"><p role="alert" className="mb-3 text-sm text-red-600">예약 내역을 불러오지 못했습니다.</p><button onClick={() => void reservationsQuery.refetch()} className="text-sm font-medium text-[#0B1F3A] underline">다시 시도</button></div>}
        {reservationsQuery.isSuccess && <div className="space-y-3">
          {filteredReservations.map((reservation) => {
            const displayStatus: DisplayReservationStatus | null = reservation.status === 'PENDING' ? null : reservation.status;
            const canCancel = reservation.status === 'APPROVED' && isFutureSeoulDateTime(reservation.scheduledAt);
            return <article key={reservation.id} className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0"><h3 className="text-sm font-bold text-[#0B1F3A]">{reservation.serviceCategories.map((category) => categoryLabels[category]).join(', ')}</h3><p className="mt-1 text-sm leading-6 text-slate-600">{formatLocalDateTime(reservation.scheduledAt)} · {reservation.address}</p>{reservation.requestNote && <p className="mt-2 text-sm leading-6 text-slate-600">{reservation.requestNote}</p>}<p className="mt-2 text-xs text-slate-500">예약 신청일 {formatLocalDateTime(reservation.createdAt)}</p></div>
              <div className="flex w-fit shrink-0 flex-wrap items-center gap-2">
                {displayStatus && <span className={`inline-flex items-center rounded-full px-3.5 py-1.5 text-sm font-bold ${statusColors[displayStatus]}`}><span aria-hidden="true" className="mr-2 h-2 w-2 rounded-full bg-current" />{statusLabels[displayStatus]}</span>}
                {canCancel && <button type="button" disabled={cancelReservationMutation.isPending} onClick={() => { if (confirm('이 예약을 취소하시겠습니까?')) cancelReservationMutation.mutate(reservation.id); }} className="rounded-full border border-red-200 px-3 py-1.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">예약 취소</button>}
              </div>
            </article>;
          })}
          {cancelReservationMutation.isError && <p role="alert" className="text-sm text-red-600">예약을 취소하지 못했습니다. 예약 상태를 확인한 뒤 다시 시도해 주세요.</p>}
          {filteredReservations.length === 0 && <div className="py-14 text-center text-slate-400"><p>{reservationsQuery.data.length === 0 ? '예약 내역이 없습니다.' : reservationsQuery.data.every((reservation) => reservation.status === 'PENDING') ? '표시할 예약 내역이 없습니다.' : '해당 상태의 예약 내역이 없습니다.'}</p></div>}
        </div>}
      </section>}
    </div>
  </div>;
}
