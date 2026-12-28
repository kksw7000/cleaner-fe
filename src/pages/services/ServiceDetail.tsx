import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { categoryLabels, categoryIcons } from '@/data/serviceCatalog';
import { categoryPhotos } from '@/data/photoData';
import { useAuthStore } from '@/store/authStore';
import Skeleton from '@/components/Skeleton';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getServices } from '@/features/admin/AdminApi';
import { createReservation } from '@/features/reservation/ReservationApi';
import { toReservationCreateRequest } from '@/features/reservation/ReservationRequest';
import { embedDaumPostcode } from '@/features/reservation/DaumPostcode';
import { adminDashboardQueryKeys } from '@/features/admin/AdminDashboardQueryKeys';

/** 실제 서비스 상세 정보와 예약 신청 폼을 표시합니다. */
export default function ServiceDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isLoggedIn } = useAuthStore();
  const queryClient = useQueryClient();
  const detailAddressInputRef = useRef<HTMLInputElement>(null);
  const postcodeContainerRef = useRef<HTMLDivElement>(null);
  const servicesQuery = useQuery({ queryKey: ['services'], queryFn: () => getServices() });

  const service = servicesQuery.data?.find((item) => item.id === Number(id));
  const [form, setForm] = useState({
    contactName: '', contactPhone: '', date: '', time: '10:00',
    zonecode: '', roadAddress: '', jibunAddress: '', detailAddress: '',
    parkingAvailable: null as boolean | null, memo: '',
  });
  const [postcodeOpen, setPostcodeOpen] = useState(false);
  const [postcodeLoading, setPostcodeLoading] = useState(false);
  const [postcodeError, setPostcodeError] = useState('');
  const [addressError, setAddressError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const reservationMutation = useMutation({
    mutationFn: createReservation,
    onSuccess: () => {
      setSubmitted(true);
      void queryClient.invalidateQueries({ queryKey: ['my-reservations'] });
      void queryClient.invalidateQueries({ queryKey: ['reservation-availability'] });
      void queryClient.invalidateQueries({ queryKey: adminDashboardQueryKeys.summary });
      void queryClient.invalidateQueries({ queryKey: adminDashboardQueryKeys.period() });
    },
  });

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
        setAddressError('');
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

  if (servicesQuery.isPending) return <div role="status" aria-label="서비스를 불러오는 중입니다" className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6"><Skeleton className="h-64 w-full rounded-xl" /><div className="grid gap-8 lg:grid-cols-5"><div className="space-y-4 lg:col-span-3"><Skeleton className="h-5 w-2/3" /><Skeleton className="h-4 w-full" /><Skeleton className="h-40 w-full rounded-xl" /></div><Skeleton className="h-80 w-full rounded-xl lg:col-span-2" /></div></div>;
  if (servicesQuery.isError) return <p role="alert" className="py-16 text-center text-red-600">서비스 정보를 불러오지 못했습니다.</p>;
  if (!service) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-slate-500 mb-4">서비스를 찾을 수 없습니다.</p>
          <Link to="/services" className="text-[#0B1F3A] hover:underline font-medium">← 서비스 목록으로</Link>
        </div>
      </div>
    );
  }

  const photos = categoryPhotos[service.category];

  /** 비회원은 현재 서비스 상세 경로를 보존해 로그인으로 보내고, 회원은 신청 완료를 표시합니다. */
  const handleBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoggedIn) {
      navigate('/login', { state: { from: `/services/detail/${id}` } });
      return;
    }
    if (form.parkingAvailable === null) return;
    if (!form.zonecode.trim()) {
      setAddressError('주소 검색으로 우편번호를 선택해 주세요.');
      return;
    }
    if (!form.roadAddress.trim()) {
      setAddressError('주소 검색으로 도로명 주소를 선택해 주세요.');
      return;
    }
    if (!form.detailAddress.trim()) {
      setAddressError('상세 주소를 입력해 주세요.');
      return;
    }
    if (`${form.roadAddress} ${form.detailAddress}`.trim().length > 200) {
      setAddressError('도로명 주소와 상세 주소를 합쳐 200자 이내로 입력해 주세요.');
      return;
    }
    reservationMutation.mutate(toReservationCreateRequest({
      serviceCategories: [service.category],
      date: form.date,
      time: form.time,
      zonecode: form.zonecode,
      roadAddress: form.roadAddress,
      jibunAddress: form.jibunAddress,
      detailAddress: form.detailAddress,
      parkingAvailable: form.parkingAvailable,
      contactName: form.contactName,
      contactPhone: form.contactPhone,
      requestNote: form.memo,
    }));
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-6">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 bg-[#0B1F3A] rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-2xl font-black text-[#0B1F3A] mb-2">예약 신청이 완료되었습니다</h2>
          <p className="text-slate-500 mb-2"><strong>{service.name}</strong> 예약이 확인 대기 중입니다.</p>
          <p className="text-slate-400 text-sm mb-8">24시간 이내에 예약을 확인해 드립니다. 마이페이지에서 진행 상황을 확인하세요.</p>
          <div className="flex gap-3 justify-center">
            <Link to="/mypage" className="px-6 py-2.5 bg-[#0B1F3A] text-white text-sm font-semibold rounded hover:bg-[#060F1E] transition-colors">마이페이지</Link>
            <Link to="/services" className="px-6 py-2.5 border border-slate-200 text-slate-600 text-sm rounded hover:border-slate-400 transition-colors">다른 서비스 보기</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white">
      {/* Hero */}
      <div className="relative bg-[#0B1F3A] text-white h-64 overflow-hidden">
        {photos[0] && <img
          src={photos[0]}
          alt={service.name}
          className="absolute inset-0 w-full h-full object-cover opacity-25"
        />}
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B1F3A] to-transparent" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 h-full flex flex-col justify-end pb-8">
          <nav className="text-xs text-slate-400 mb-3 flex items-center gap-2">
            <Link to="/services" className="hover:text-white">서비스</Link>
            <span>/</span>
            <Link to={`/services/${service.category.toLowerCase()}`} className="hover:text-white">{categoryLabels[service.category]}</Link>
            <span>/</span>
            <span className="text-white">{service.name}</span>
          </nav>
          <div className="flex items-center gap-2 mb-1">
            <span>{categoryIcons[service.category]}</span>
            <span className="text-xs text-slate-400 uppercase tracking-wider">{categoryLabels[service.category]}</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-black" style={{ fontFamily: 'Outfit' }}>{service.name}</h1>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-12">
          {/* Left — details */}
          <div className="lg:col-span-3">
            <p className="text-slate-600 leading-relaxed text-base mb-6">{service.description}</p>
            <div className="flex items-baseline gap-2 mb-8">
              <span className="text-4xl font-black text-[#0B1F3A]" style={{ fontFamily: 'Outfit' }}>₩{service.price.toLocaleString()}</span>
              <span className="text-slate-400 text-sm">/ 1회</span>
            </div>

            {/* Sample photos */}
            <h3 className="font-bold text-[#0B1F3A] mb-3 text-sm tracking-wider">작업 사진</h3>
            {photos.length > 0 ? (
              <div className="grid grid-cols-3 gap-2 mb-4">
                {photos.slice(0, 6).map((photo, index) => (
                  <div key={photo} className="aspect-square overflow-hidden rounded bg-slate-100">
                    <img src={photo} alt={`${service.name} 작업 사진 ${index + 1}`} loading="lazy" className="w-full h-full object-cover" />
                  </div>
                ))}
              </div>
            ) : (
              <p className="mb-4 text-sm text-slate-500">등록된 작업 사진이 없습니다.</p>
            )}
            <Link to={`/services/${service.category.toLowerCase()}`} className="text-sm text-[#0B1F3A] hover:underline font-medium">
              {categoryLabels[service.category]} 작업 사진 전체 보기 →
            </Link>
          </div>

          {/* Right — booking */}
          <div className="lg:col-span-2">
            <div className="sticky top-20 bg-[#F8FAFC] border border-slate-200 rounded-xl p-6">
              <h2 className="text-lg font-black text-[#0B1F3A] mb-5">서비스 예약</h2>
              {!isLoggedIn && (
                <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-700">
                  예약하려면 <Link to="/login" className="font-semibold underline">로그인</Link>해 주세요.
                </div>
              )}
              <form onSubmit={handleBook} className="space-y-4">
                <div>
                  <label className="text-xs font-medium text-slate-500 block mb-1">이름</label>
                  <input type="text" required maxLength={30} value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} className="w-full border border-slate-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-500 block mb-1">연락처</label>
                  <input type="tel" required pattern="01[016789]-?[0-9]{3,4}-?[0-9]{4}" maxLength={13} value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} className="w-full border border-slate-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]" placeholder="010-0000-0000" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium text-slate-500 block mb-1">날짜</label>
                    <input type="date" required min={new Date().toISOString().split('T')[0]} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full border border-slate-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-500 block mb-1">시간</label>
                    <select value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} className="w-full border border-slate-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F3A] bg-white">
                      {['08:00','09:00','10:00','11:00','13:00','14:00','15:00','16:00'].map((t) => <option key={t}>{t}</option>)}
                    </select>
                  </div>
                </div>
                {/* 서비스 상세의 예약 폼도 새 주소 DTO에 맞춰 분리 주소와 주차 정보를 받습니다. */}
                <fieldset>
                  <legend className="text-xs font-medium text-slate-500 block mb-1">서비스 주소 <span className="text-red-600">*</span></legend>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                    <label className="sr-only" htmlFor="detail-zonecode">우편번호</label>
                    <input id="detail-zonecode" readOnly required value={form.zonecode} className="w-full border border-slate-200 bg-slate-50 rounded px-3 py-2 text-sm" placeholder="우편번호" />
                    <button type="button" onClick={() => { setPostcodeError(''); setPostcodeOpen(true); }} className="rounded border border-[#0B1F3A] px-3 py-2 text-xs font-semibold text-[#0B1F3A]">주소 검색</button>
                  </div>
                  <label className="sr-only" htmlFor="detail-road-address">도로명 주소</label>
                  <input id="detail-road-address" readOnly required value={form.roadAddress} className="mt-2 w-full border border-slate-200 bg-slate-50 rounded px-3 py-2 text-sm" placeholder="도로명 주소" />
                  <label className="sr-only" htmlFor="detail-jibun-address">지번 주소</label>
                  <input id="detail-jibun-address" readOnly value={form.jibunAddress} className="mt-2 w-full border border-slate-200 bg-slate-50 rounded px-3 py-2 text-sm" placeholder="지번 주소" />
                  <label className="sr-only" htmlFor="detail-address">상세 주소</label>
                  <input id="detail-address" ref={detailAddressInputRef} required maxLength={255} value={form.detailAddress} onChange={(e) => { setForm({ ...form, detailAddress: e.target.value }); setAddressError(''); }} className="mt-2 w-full border border-slate-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]" placeholder="상세 주소 (동, 호수, 층수)" />
                  {addressError && <p role="alert" className="mt-1 text-xs text-red-600">{addressError}</p>}
                  {postcodeError && <p role="alert" className="mt-1 text-xs text-red-600">{postcodeError}</p>}
                </fieldset>
                <fieldset>
                  <legend className="text-xs font-medium text-slate-500 block mb-2">주차 가능 여부 <span className="text-red-600">*</span></legend>
                  <div className="flex gap-3">
                    {[{ value: true, label: '가능' }, { value: false, label: '불가능' }].map((option) => (
                      <label key={option.label} className="flex cursor-pointer items-center gap-2 rounded border border-slate-200 px-3 py-2 text-sm">
                        <input type="radio" name="detail-parking-available" required checked={form.parkingAvailable === option.value} onChange={() => setForm({ ...form, parkingAvailable: option.value })} className="accent-[#0B1F3A]" />
                        {option.label}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div>
                  <label className="text-xs font-medium text-slate-500 block mb-1">요청 사항 (선택)</label>
                  <textarea rows={3} placeholder="추가 요청 사항을 입력하세요." value={form.memo} onChange={(e) => setForm({ ...form, memo: e.target.value })} className="w-full border border-slate-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F3A] resize-none" />
                </div>
                <div className="border-t border-slate-200 pt-4 flex items-center justify-between">
                  <div>
                    <div className="text-xs text-slate-400">총 금액</div>
                    <div className="font-black text-[#0B1F3A]" style={{ fontFamily: 'Outfit' }}>₩{service.price.toLocaleString()}</div>
                  </div>
                  <button type="submit" disabled={reservationMutation.isPending} className="px-6 py-2.5 bg-[#0B1F3A] text-white font-bold rounded text-sm hover:bg-[#060F1E] transition-colors">
                    {isLoggedIn ? '예약 신청' : '로그인 후 예약'}
                  </button>
                </div>
                {reservationMutation.isError && <p role="alert" className="text-sm text-red-600">?? ??? ??????. ?? ??? ???? ?? ??? ???.</p>}
                {postcodeOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="detail-postcode-dialog-title">
                  <div className="w-full max-w-lg overflow-hidden rounded-lg bg-white shadow-xl">
                    <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                      <h2 id="detail-postcode-dialog-title" className="text-sm font-bold text-[#0B1F3A]">주소 검색</h2>
                      <button type="button" onClick={() => setPostcodeOpen(false)} aria-label="주소 검색 닫기" className="rounded px-2 py-1 text-slate-500 hover:bg-slate-100">닫기</button>
                    </div>
                    {postcodeLoading && <div role="status" aria-label="주소 검색을 불러오는 중입니다" className="px-4 py-3"><Skeleton className="h-4 w-2/3" /></div>}
                    {postcodeError ? <p role="alert" className="p-5 text-sm text-red-600">{postcodeError}</p> : <div ref={postcodeContainerRef} className="h-[480px] w-full" />}
                  </div>
                </div>}
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
