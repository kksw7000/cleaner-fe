import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { categoryLabels } from '@/data/serviceCatalog';
import { createReservation, getMonthlyAvailability } from '@/features/reservation/ReservationApi';
import { toReservationCreateRequest } from '@/features/reservation/ReservationRequest';
import { embedDaumPostcode } from '@/features/reservation/DaumPostcode';
import { useAuthStore } from '@/store/authStore';
import Skeleton from '@/components/Skeleton';
import type { ReservationTimeSlot } from '@/features/reservation/ReservationApi';
import type { ServiceCategory } from '@/data/serviceCatalog';
import axios from 'axios';
import { adminDashboardQueryKeys } from '@/features/admin/AdminDashboardQueryKeys';

/** 브라우저 위치와 무관하게 서버 예약 정책과 같은 한국 달력 날짜를 반환합니다. */
function getKoreaTodayValue(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

/** Asia/Seoul의 현재 시각을 정시 슬롯과 비교할 HH:mm 값으로 반환합니다. */
function getKoreaTimeValue(now = new Date()): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now);
}

/** 서비스 카탈로그와 날짜 가용성을 확인하고 성공한 예약만 완료 화면으로 연결합니다. */
export default function Reservation() {
  const { isLoggedIn, user } = useAuthStore();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const dateInputRef = useRef<HTMLInputElement>(null);
  const detailAddressInputRef = useRef<HTMLInputElement>(null);
  const postcodeContainerRef = useRef<HTMLDivElement>(null);
  const todayValue = getKoreaTodayValue();
  const requestedCategory = searchParams.get('category')?.toUpperCase();
  const initialServiceCategory = (Object.keys(categoryLabels) as ServiceCategory[])
    .find((category) => category === requestedCategory) ?? null;
  const initialServiceCategories = initialServiceCategory ? [initialServiceCategory] : [];
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const [year, month] = todayValue.split('-').map(Number);
    return new Date(year, month - 1, 1);
  });
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [form, setForm] = useState({
    contactName: '', contactPhone: '', serviceCategories: initialServiceCategories, date: '', time: '10:00',
    zonecode: '', roadAddress: '', jibunAddress: '', detailAddress: '', parkingAvailable: null as boolean | null, requestNote: '',
  });
  const [serviceSelectionError, setServiceSelectionError] = useState(false);
  const [timeSelectionError, setTimeSelectionError] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [postcodeOpen, setPostcodeOpen] = useState(false);
  const [postcodeLoading, setPostcodeLoading] = useState(false);
  const [postcodeError, setPostcodeError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const availabilityQuery = useQuery({
    queryKey: ['reservation-availability', calendarMonth.getFullYear(), calendarMonth.getMonth() + 1],
    queryFn: () => getMonthlyAvailability(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1),
    enabled: isLoggedIn && user?.role === 'USER',
  });
  const reservationMutation = useMutation({
    mutationFn: createReservation,
    onSuccess: () => {
      setSubmitted(true);
      void queryClient.invalidateQueries({ queryKey: ['my-reservations'] });
      void queryClient.invalidateQueries({ queryKey: adminDashboardQueryKeys.summary });
      void queryClient.invalidateQueries({ queryKey: adminDashboardQueryKeys.period() });
      void queryClient.invalidateQueries({ queryKey: ['reservation-availability'] });
    },
    onError: () => void queryClient.invalidateQueries({ queryKey: ['reservation-availability'] }),
  });

  useEffect(() => {
    // 프로필 복구가 끝난 뒤 연락처만 보완하고 예약 이름은 신청자가 직접 입력하게 합니다.
    setForm((current) => ({
      ...current,
      contactPhone: current.contactPhone || user?.phone || '',
    }));
  }, [user?.phone]);

  useEffect(() => {
    if (!postcodeOpen || !postcodeContainerRef.current) return;
    let active = true;
    setPostcodeLoading(true);
    setPostcodeError('');
    void embedDaumPostcode(
      postcodeContainerRef.current,
      (data) => {
        setForm((current) => ({
          ...current,
          zonecode: data.zonecode,
          roadAddress: data.roadAddress,
          jibunAddress: data.jibunAddress,
          detailAddress: '',
        }));
        setValidationErrors((current) => ({ ...current, zonecode: '', roadAddress: '', detailAddress: '', address: '' }));
        setPostcodeOpen(false);
        window.setTimeout(() => detailAddressInputRef.current?.focus(), 0);
      },
      () => setPostcodeOpen(false),
      () => active,
    ).catch((error: unknown) => {
      if (active) setPostcodeError(error instanceof Error ? error.message : '우편번호 검색을 불러오지 못했습니다.');
    }).finally(() => {
      if (active) setPostcodeLoading(false);
    });

    return () => {
      active = false;
    };
  }, [postcodeOpen]);

  const calendarDays = Array.from({ length: 42 }, (_, index) =>
    new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1 - calendarMonth.getDay() + index),
  );
  const availability = new Map(availabilityQuery.data?.map((entry) => [entry.date, entry]) ?? []);
  const selectedDay = availability.get(form.date);
  const selectedDaySlots = Array.isArray(selectedDay?.slots) ? selectedDay.slots : undefined;
  const selectedSlot = selectedDaySlots?.find((slot: ReservationTimeSlot) => slot.time.slice(0, 5) === form.time);
  const availableTimes = ['08:00','09:00','10:00','11:00','13:00','14:00','15:00','16:00'];
  const serverError = reservationMutation.error && axios.isAxiosError<{ message?: string }>(reservationMutation.error)
    ? reservationMutation.error.response?.data?.message
    : undefined;

  /** 달력 날짜를 API가 반환하는 ISO 날짜 키와 같은 형식으로 만듭니다. */
  const formatDateValue = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

  /** 로그인·조회 성공·당월·미래·API 가용성을 함께 확인해 달력 날짜 선택 가능 여부를 판단합니다. */
  const canSelectDate = (date: Date) => {
    const dateValue = formatDateValue(date);
    const isCurrentMonth = date.getMonth() === calendarMonth.getMonth();
    const isPast = dateValue < todayValue;
    const isAvailable = availability.get(dateValue)?.available === true;
    return isCurrentMonth && !isPast && isAvailable && availabilityQuery.isSuccess && isLoggedIn;
  };
  const hasSelectableDate = isLoggedIn && availabilityQuery.isSuccess
    && calendarDays.some((day) => canSelectDate(day));

  const selectedDateLabel = form.date
    ? new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })
      .format(new Date(`${form.date}T00:00:00`))
    : '';

  /** 고객·주소 정보를 확인한 뒤 기존 일정 검증을 거쳐 예약 생성 요청을 보냅니다. */
  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!isLoggedIn) {
      navigate('/login', { state: { from: '/reservation' } });
      return;
    }
    const errors: Record<string, string> = {};
    if (!form.zonecode.trim()) errors.zonecode = '주소 검색으로 우편번호를 선택해 주세요.';
    if (!form.roadAddress.trim()) errors.roadAddress = '도로명 주소를 선택해 주세요.';
    if (!form.detailAddress.trim()) errors.detailAddress = '상세 주소를 입력해 주세요.';
    if (`${form.roadAddress} ${form.detailAddress}`.trim().length > 200) {
      errors.address = '도로명 주소와 상세 주소를 합쳐 200자 이내로 입력해 주세요.';
    }
    if (!form.contactName.trim()) errors.contactName = '예약자 이름을 입력해 주세요.';
    if (!form.contactPhone.trim()) errors.contactPhone = '연락처를 입력해 주세요.';
    else if (!/^01[016789]-?[0-9]{3,4}-?[0-9]{4}$/.test(form.contactPhone.trim())) {
      errors.contactPhone = '휴대폰 번호를 010-0000-0000 형식으로 입력해 주세요.';
    }
    if (form.parkingAvailable === null) errors.parkingAvailable = '주차 가능 여부를 선택해 주세요.';
    setValidationErrors(errors);
    if (Object.keys(errors).length > 0) return;
    if (form.parkingAvailable === null) return;

    const now = new Date();
    const today = getKoreaTodayValue(now);
    const currentTime = getKoreaTimeValue(now);
    if (form.serviceCategories.length === 0) {
      setServiceSelectionError(true);
      return;
    }
    if (!form.date || form.date < today) {
      setCalendarOpen(!form.date || availability.get(form.date)?.available !== true);
      return;
    }
    if (!form.time || !selectedSlot?.available || (form.date === today && form.time <= currentTime)) {
      setTimeSelectionError(true);
      return;
    }
    setTimeSelectionError(false);
    reservationMutation.mutate(toReservationCreateRequest({
      serviceCategories: form.serviceCategories,
      date: form.date,
      time: form.time,
      zonecode: form.zonecode,
      roadAddress: form.roadAddress,
      jibunAddress: form.jibunAddress,
      detailAddress: form.detailAddress,
      parkingAvailable: form.parkingAvailable,
      contactName: form.contactName,
      contactPhone: form.contactPhone,
      requestNote: form.requestNote,
    }));
  };

  if (user?.role === 'ADMIN') return <div className="mx-auto max-w-xl px-4 py-24 text-center"><h1 className="text-2xl font-bold">관리자는 예약할 수 없습니다.</h1><p className="mt-3 text-sm text-slate-600">예약 관리는 관리자 화면에서 이용해 주세요.</p><Link to="/admin/reservations" className="mt-6 inline-flex rounded bg-[#0B1F3A] px-5 py-3 text-sm font-semibold text-white">관리자 예약 관리</Link></div>;

  /** 달을 이동할 때 이전 달에서 고른 날짜가 새 화면의 숨은 선택값으로 남지 않게 지웁니다. */
  const moveMonth = (offset: number) => {
    setCalendarMonth((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));
    setForm((current) => ({ ...current, date: '' }));
  };

  if (submitted) {
    return <div className="flex min-h-screen items-center justify-center bg-white p-6"><div className="max-w-md text-center">
      <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#0B1F3A] text-3xl text-white">✓</div>
      <h2 className="mb-2 text-2xl font-black text-[#0B1F3A]">예약이 완료되었습니다.</h2>
      <p className="mb-6 text-sm text-slate-500">선택한 일정으로 예약이 자동 확정되었습니다. 마이페이지에서 내역을 확인할 수 있습니다.</p>
      <div className="flex justify-center gap-3"><Link to="/mypage?tab=reservations" className="rounded bg-[#0B1F3A] px-6 py-2.5 text-sm font-semibold text-white">예약 내역 보기</Link><Link to="/services" className="rounded border px-6 py-2.5 text-sm text-slate-600">서비스 둘러보기</Link></div>
    </div></div>;
  }

  return <div className="bg-white">
    <div className="flex min-h-[340px] items-center bg-brand text-white"><div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6"><p className="mb-3 text-xs font-semibold tracking-[0.2em] text-slate-400">서비스 신청</p><h1 className="text-4xl font-black md:text-5xl">청소 서비스 예약</h1><p className="mt-3 max-w-lg text-sm text-slate-300">예약 가능 날짜를 확인해 신청해 주세요.</p></div></div>
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
      {!isLoggedIn && <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">예약 신청을 위해 <Link to="/login" state={{ from: '/reservation' }} className="font-semibold underline">로그인</Link>해 주세요. 날짜 가용성은 로그인 후 확인할 수 있습니다.</div>}
      <form noValidate onSubmit={handleSubmit} className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {/* 예약자 연락 정보는 기존 contactName·contactPhone 계약으로 전달합니다. */}
        <div>
          <label htmlFor="reservation-name" className="mb-1.5 block text-xs font-semibold text-slate-500">예약자 이름 <span className="text-red-600">*</span></label>
          <input id="reservation-name" required maxLength={30} value={form.contactName} aria-invalid={!!validationErrors.contactName} onChange={(event) => { setForm((current) => ({ ...current, contactName: event.target.value })); setValidationErrors((current) => ({ ...current, contactName: '' })); }} className="w-full rounded border border-slate-200 px-4 py-3 text-sm" placeholder="이름을 입력하세요" />
          {validationErrors.contactName && <p role="alert" className="mt-1 text-xs text-red-600">{validationErrors.contactName}</p>}
        </div>
        <div>
          <label htmlFor="reservation-phone" className="mb-1.5 block text-xs font-semibold text-slate-500">연락처 <span className="text-red-600">*</span></label>
          <input id="reservation-phone" type="tel" inputMode="tel" autoComplete="tel" required pattern="01[016789]-?[0-9]{3,4}-?[0-9]{4}" maxLength={13} value={form.contactPhone} aria-invalid={!!validationErrors.contactPhone} onChange={(event) => { setForm((current) => ({ ...current, contactPhone: event.target.value })); setValidationErrors((current) => ({ ...current, contactPhone: '' })); }} className="w-full rounded border border-slate-200 px-4 py-3 text-sm" placeholder="010-0000-0000" />
          <p className="mt-1 text-xs text-slate-400">예약 관련 안내를 받을 수 있는 휴대폰 번호를 입력해 주세요.</p>
          {validationErrors.contactPhone && <p role="alert" className="mt-1 text-xs text-red-600">{validationErrors.contactPhone}</p>}
        </div>
        <fieldset className="sm:col-span-2">
          <legend className="mb-1.5 text-xs font-semibold text-slate-500">서비스 카테고리 <span className="font-normal text-slate-400">(중복 선택 가능)</span></legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(Object.keys(categoryLabels) as ServiceCategory[]).map((category) => (
              <label key={category} className="flex cursor-pointer items-center gap-3 rounded border border-slate-200 px-4 py-3 text-sm text-slate-700 transition-colors hover:border-[#0B1F3A]">
                <input
                  type="checkbox"
                  aria-label={categoryLabels[category]}
                  checked={form.serviceCategories.includes(category)}
                  onChange={(event) => {
                    const checked = event.target.checked;
                    setForm((current) => ({
                      ...current,
                      serviceCategories: checked
                        ? [...current.serviceCategories, category]
                        : current.serviceCategories.filter((selected) => selected !== category),
                    }));
                    setServiceSelectionError(false);
                  }}
                  className="size-4 rounded border-slate-300 text-[#0B1F3A] focus:ring-[#0B1F3A]"
                />
                {categoryLabels[category]}
              </label>
            ))}
          </div>
          {serviceSelectionError && <p role="alert" className="mt-1 text-xs text-red-600">서비스 카테고리를 하나 이상 선택해 주세요.</p>}
        </fieldset>
        <div className="relative"><label htmlFor="reservation-date" className="mb-1.5 block text-xs font-semibold text-slate-500">희망 날짜</label><input id="reservation-date" ref={dateInputRef} type="text" aria-required="true" readOnly aria-haspopup="dialog" aria-expanded={calendarOpen} placeholder="날짜를 선택하세요" value={selectedDateLabel} onClick={() => setCalendarOpen(!calendarOpen)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setCalendarOpen(!calendarOpen); } }} className="w-full cursor-pointer rounded border border-slate-200 px-4 py-3 text-sm" />
          {calendarOpen && <div role="dialog" aria-label="날짜 선택" className="absolute left-0 top-full z-20 mt-2 w-full min-w-[280px] rounded-lg border border-slate-200 bg-white p-4 shadow-xl"><div className="mb-4 flex items-center justify-between"><button type="button" aria-label="이전 달" onClick={() => moveMonth(-1)} className="rounded px-3 py-1 text-slate-600 hover:bg-slate-100">‹</button><span className="font-semibold text-[#0B1F3A]">{new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'long' }).format(calendarMonth)}</span><button type="button" aria-label="다음 달" onClick={() => moveMonth(1)} className="rounded px-3 py-1 text-slate-600 hover:bg-slate-100">›</button></div>
            {isLoggedIn && availabilityQuery.isPending && <div role="status" aria-label="예약 가능 날짜를 확인하는 중입니다" className="grid grid-cols-7 gap-2">{Array.from({ length: 35 }, (_, index) => <Skeleton key={index} className="h-8 w-full" />)}</div>}{isLoggedIn && availabilityQuery.isError && <p role="alert" className="mb-2 text-center text-xs text-red-600">날짜 정보를 불러오지 못했습니다.</p>}{!isLoggedIn && <p className="mb-2 text-center text-xs text-slate-500">로그인 후 예약 가능 날짜를 확인할 수 있습니다.</p>}
            {isLoggedIn && availabilityQuery.isSuccess && !hasSelectableDate && <p className="mb-2 text-center text-xs text-amber-700">이 달에는 예약 가능한 날짜가 없습니다</p>}
            {!availabilityQuery.isPending && <><div className="grid grid-cols-7 text-center text-xs text-slate-500">{['일','월','화','수','목','금','토'].map((day) => <span key={day} className="py-2">{day}</span>)}</div><div className="grid grid-cols-7 gap-y-1 text-center">{calendarDays.map((day) => { const dateValue = formatDateValue(day); const isAvailable = availability.get(dateValue)?.available === true; const canSelect = canSelectDate(day); const isSelected = dateValue === form.date; return <button key={dateValue} type="button" disabled={!canSelect} aria-pressed={isSelected} aria-label={`${dateValue}${isAvailable ? ' 예약 가능' : ' 예약 불가'}`} onClick={() => { const now = new Date(); const slot = availability.get(dateValue)?.slots?.find((item) => item.time.slice(0, 5) === form.time); const timeIsValid = slot?.available && !(dateValue === getKoreaTodayValue(now) && form.time <= getKoreaTimeValue(now)); setForm({ ...form, date: dateValue, time: timeIsValid ? form.time : "" }); setTimeSelectionError(false); setCalendarOpen(false); dateInputRef.current?.focus(); }} className={`mx-auto flex h-9 w-9 items-center justify-center rounded-full text-sm ${isSelected ? 'bg-[#0B1F3A] text-white' : canSelect ? 'text-slate-700 hover:bg-slate-100' : 'cursor-default text-slate-300'}`}>{day.getDate()}</button>; })}</div></>}
          </div>}
        </div>
        <div><label htmlFor="reservation-time" className="mb-1.5 block text-xs font-semibold text-slate-500">희망 시간</label><select id="reservation-time" value={form.time} onChange={(event) => { setForm({ ...form, time: event.target.value }); setTimeSelectionError(false); }} className="w-full rounded border border-slate-200 bg-white px-4 py-3 text-sm"><option value="">시간을 선택하세요</option>{availableTimes.map((time) => { const slot = selectedDaySlots?.find((item) => item.time.slice(0, 5) === time); const pastToday = form.date === todayValue && time <= getKoreaTimeValue(); const unavailable = !!form.date && (!slot?.available || pastToday); return <option key={time} value={time} disabled={unavailable}>{time}{slot?.locked ? ' · 예약 불가' : slot?.reserved ? ' · 예약됨' : pastToday ? ' · 지난 시간' : ''}</option>; })}</select>{timeSelectionError && <p role="alert" className="mt-1 text-xs text-red-600">예약 가능한 시간을 선택해 주세요.</p>}{form.date && selectedDay && !selectedDaySlots && <p role="alert" className="mt-1 text-xs text-red-600">예약 시간 정보를 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.</p>}{form.date && selectedDay && selectedDaySlots?.length === 0 && <p className="mt-1 text-xs text-amber-700">선택한 날짜에 예약 가능한 시간이 없습니다.</p>}{form.date && !selectedDay?.available && <p className="mt-1 text-xs text-amber-700">선택한 날짜에는 예약 가능한 시간이 없습니다.</p>}</div>
        {/* 주소 검색 결과는 구성 요소별로 보존하고, 상세 주소는 사용자가 직접 입력합니다. */}
        <fieldset className="sm:col-span-2">
          <legend className="mb-1.5 text-xs font-semibold text-slate-500">서비스 주소 <span className="text-red-600">*</span></legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <label className="sr-only" htmlFor="reservation-zonecode">우편번호</label>
            <input id="reservation-zonecode" readOnly value={form.zonecode} aria-invalid={!!validationErrors.zonecode} className="w-full rounded border border-slate-200 bg-slate-50 px-4 py-3 text-sm" placeholder="우편번호" />
            <button type="button" onClick={() => { setPostcodeError(''); setPostcodeOpen(true); }} className="rounded border border-[#0B1F3A] px-5 py-3 text-sm font-semibold text-[#0B1F3A] transition-colors hover:bg-slate-50">주소 검색</button>
          </div>
          {validationErrors.zonecode && <p role="alert" className="mt-1 text-xs text-red-600">{validationErrors.zonecode}</p>}
          {postcodeError && <p role="alert" className="mt-1 text-xs text-red-600">{postcodeError}</p>}
          <label className="sr-only" htmlFor="reservation-road-address">도로명 주소</label>
          <input id="reservation-road-address" readOnly value={form.roadAddress} aria-invalid={!!validationErrors.roadAddress} className="mt-3 w-full rounded border border-slate-200 bg-slate-50 px-4 py-3 text-sm" placeholder="도로명 주소" />
          {validationErrors.roadAddress && <p role="alert" className="mt-1 text-xs text-red-600">{validationErrors.roadAddress}</p>}
          <label className="sr-only" htmlFor="reservation-jibun-address">지번 주소</label>
          <input id="reservation-jibun-address" readOnly value={form.jibunAddress} className="mt-3 w-full rounded border border-slate-200 bg-slate-50 px-4 py-3 text-sm" placeholder="지번 주소" />
          <label className="sr-only" htmlFor="reservation-detail-address">상세 주소</label>
          <input id="reservation-detail-address" ref={detailAddressInputRef} required maxLength={255} value={form.detailAddress} aria-invalid={!!validationErrors.detailAddress} onChange={(event) => { setForm((current) => ({ ...current, detailAddress: event.target.value })); setValidationErrors((current) => ({ ...current, detailAddress: '', address: '' })); }} className="mt-3 w-full rounded border border-slate-200 px-4 py-3 text-sm" placeholder="상세 주소 (동, 호수, 층수 등을 입력해 주세요)" />
          {validationErrors.detailAddress && <p role="alert" className="mt-1 text-xs text-red-600">{validationErrors.detailAddress}</p>}
          {validationErrors.address && <p role="alert" className="mt-1 text-xs text-red-600">{validationErrors.address}</p>}
        </fieldset>
        {/* 미선택 상태를 유지해 주차 가능 여부를 예약 전에 반드시 고르게 합니다. */}
        <fieldset className="sm:col-span-2">
          <legend className="mb-2 text-xs font-semibold text-slate-500">주차 가능 여부 <span className="text-red-600">*</span></legend>
          <div className="flex flex-wrap gap-3">
            {[{ value: true, label: '가능' }, { value: false, label: '불가능' }].map((option) => (
              <label key={option.label} className={`flex cursor-pointer items-center gap-2 rounded border px-4 py-3 text-sm transition-colors ${form.parkingAvailable === option.value ? 'border-[#0B1F3A] bg-slate-50 text-[#0B1F3A]' : 'border-slate-200 text-slate-700'}`}>
                <input type="radio" name="parking-available" value={String(option.value)} checked={form.parkingAvailable === option.value} onChange={() => { setForm((current) => ({ ...current, parkingAvailable: option.value })); setValidationErrors((current) => ({ ...current, parkingAvailable: '' })); }} className="size-4 accent-[#0B1F3A]" />
                {option.label}
              </label>
            ))}
          </div>
          {validationErrors.parkingAvailable && <p role="alert" className="mt-1 text-xs text-red-600">{validationErrors.parkingAvailable}</p>}
        </fieldset>
        <div className="sm:col-span-2"><label htmlFor="reservation-note" className="mb-1.5 block text-xs font-semibold text-slate-500">요청 사항</label><textarea id="reservation-note" rows={4} maxLength={2000} value={form.requestNote} onChange={(event) => setForm({ ...form, requestNote: event.target.value })} className="w-full resize-none rounded border border-slate-200 px-4 py-3 text-sm" placeholder="특별 요청 사항이나 출입 방법을 입력하세요." /></div>
        {reservationMutation.isError && <p role="alert" className="sm:col-span-2 rounded bg-red-50 p-3 text-sm text-red-700">{serverError ?? '예약 신청에 실패했습니다. 다시 시도해 주세요.'}</p>}
        <div className="sm:col-span-2"><button type="submit" disabled={reservationMutation.isPending} className="w-full rounded bg-[#0B1F3A] py-4 font-black tracking-wide text-white disabled:cursor-not-allowed disabled:opacity-50">{reservationMutation.isPending ? '예약 신청 중입니다…' : '예약 신청하기'}</button><p className="mt-3 text-center text-xs text-slate-400">예약 날짜는 서버의 가능 여부를 확인한 뒤 신청됩니다.</p></div>
      </form>
    </div>
    {postcodeOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="postcode-dialog-title">
      <div className="w-full max-w-lg overflow-hidden rounded-lg bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 id="postcode-dialog-title" className="text-sm font-bold text-[#0B1F3A]">주소 검색</h2>
          <button type="button" onClick={() => setPostcodeOpen(false)} aria-label="주소 검색 닫기" className="rounded px-2 py-1 text-slate-500 hover:bg-slate-100">닫기</button>
        </div>
        {postcodeLoading && <div role="status" aria-label="주소 검색을 불러오는 중입니다" className="px-4 py-3"><Skeleton className="h-4 w-2/3" /></div>}
        {postcodeError ? <p role="alert" className="p-5 text-sm text-red-600">{postcodeError}</p> : <div ref={postcodeContainerRef} className="h-[480px] w-full" />}
      </div>
    </div>}
  </div>;
}
