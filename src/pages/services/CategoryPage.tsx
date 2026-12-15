import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { categoryIcons, categoryLabels, type ServiceCategory } from '@/data/serviceCatalog';
import { categoryPhotos } from '@/data/photoData';

/** Before/After를 분리하지 않고 한 화면에서 함께 전환하는 작업 사진 쌍입니다. */
interface PhotoPair {
  before: string;
  after: string;
}

const categoryDescriptions: Record<ServiceCategory, string> = {
  MATTRESS: '자외선 살균과 고온 스팀으로 매트리스의 진드기, 알레르기 유발 물질, 세균과 냄새를 제거해 새것처럼 쾌적하게 관리합니다.',
  FABRIC: '고압 스팀과 온수 추출 방식으로 패브릭 제품의 오염을 말끔히 제거합니다.',
  MOVE_IN: '이사 전후 집 안의 모든 표면과 설비, 수납장, 구석까지 꼼꼼하게 청소해 드립니다.',
  APPLIANCE: '벽걸이·스탠드 에어컨과 세탁기를 분해해 살균 세척한 뒤 꼼꼼하게 재조립합니다.',
  CONSTRUCTION: '공사 후 남은 콘크리트 먼지와 페인트 자국, 접착제 잔여물과 미세 먼지를 전문적으로 제거합니다.',
  COMMERCIAL: '사무실, 회의실, 매장, 로비 등 다양한 규모의 상업 공간을 정기 또는 일회성으로 청소합니다.',
  WAX_COATING: '마루와 타일 바닥에 왁스 코팅을 시공해 광택을 되살리고 표면을 보호합니다.',
  REGULAR_CLEANING: '주간·격주·월간 일정에 맞춰 거실, 주방, 욕실 등 생활 공간을 정기적으로 관리합니다.',
  ESTATE_CLEANING: '유품과 생활용품을 세심하게 분류·정리하고 공간을 깨끗하게 정돈해 드립니다.',
};

/** 카테고리 화면에 표시할 기본 가격이며, 유품 정리는 요청에 따라 합리적인 시작가로 설정합니다. */
const categoryPrices: Record<ServiceCategory, number> = {
  MATTRESS: 89000,
  FABRIC: 95000,
  MOVE_IN: 150000,
  APPLIANCE: 70000,
  CONSTRUCTION: 120000,
  COMMERCIAL: 300000,
  WAX_COATING: 100000,
  REGULAR_CLEANING: 90000,
  ESTATE_CLEANING: 180000,
};

/** 기존 카테고리 사진 식별자를 원본 비율을 유지하는 이미지 주소로 변환합니다. */
function getPhotoUrl(photoId: string): string {
  return photoId.startsWith('/')
    ? photoId
    : `https://images.unsplash.com/${photoId}?w=900&auto=format`;
}

/** 공통 카테고리 화면을 특정 경로에 재사용할 때 선택적으로 고정 분류를 전달합니다. */
interface CategoryPageProps {
  categoryOverride?: ServiceCategory;
}

/** 카테고리 소개, 기본 가격과 Before/After 슬라이더를 표시합니다. */
export default function CategoryPage({ categoryOverride }: CategoryPageProps) {
  const { category } = useParams<{ category: string }>();
  const catKey = categoryOverride ?? (category?.toUpperCase() as ServiceCategory) ?? null;
  const [currentSlide, setCurrentSlide] = useState(0);
  const [failedPhotoIds, setFailedPhotoIds] = useState<string[]>([]);

  // 동적 카테고리 경로를 이동할 때 이전 화면의 슬라이드와 이미지 오류 상태를 초기화합니다.
  useEffect(() => {
    setCurrentSlide(0);
    setFailedPhotoIds([]);
  }, [catKey]);

  if (!catKey || !categoryLabels[catKey]) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <p className="mb-4 text-slate-500">서비스 카테고리를 찾을 수 없습니다.</p>
          <Link to="/services" className="font-medium text-[#0B1F3A] hover:underline">← 서비스 목록으로</Link>
        </div>
      </div>
    );
  }

  const photos = categoryPhotos[catKey];
  const photoPairs: PhotoPair[] = Array.from({ length: Math.floor(photos.length / 2) }, (_, index) => ({
    before: photos[index * 2],
    after: photos[index * 2 + 1],
  }));
  const availableSlides = photoPairs.filter(
    ({ before, after }) => !failedPhotoIds.includes(before) && !failedPhotoIds.includes(after),
  );
  const activeSlideIndex = availableSlides.length > 0 ? currentSlide % availableSlides.length : 0;
  const activeSlide = availableSlides[activeSlideIndex];
  const serviceNumber = String(Object.keys(categoryLabels).indexOf(catKey) + 1).padStart(2, '0');

  // 실패한 이미지 쌍을 제외한 나머지 슬라이드 안에서 양방향 순환합니다.
  const changeSlide = (direction: -1 | 1) => {
    if (availableSlides.length < 2) return;
    setCurrentSlide((activeSlideIndex + direction + availableSlides.length) % availableSlides.length);
  };

  const handlePhotoError = (photoId: string) => {
    setFailedPhotoIds((ids) => (ids.includes(photoId) ? ids : [...ids, photoId]));
  };

  return (
    <div className="bg-white">
      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:py-20">
        <nav aria-label="경로" className="mb-8 flex items-center gap-2 text-xs text-slate-400">
          <Link to="/" className="transition-colors hover:text-[#0B1F3A]">홈</Link>
          <span>/</span>
          <Link to="/services" className="transition-colors hover:text-[#0B1F3A]">서비스</Link>
          <span>/</span>
          <span className="text-slate-600">{categoryLabels[catKey]}</span>
        </nav>

        <section className="grid items-stretch gap-10 lg:grid-cols-[minmax(0,0.74fr)_minmax(0,1.26fr)] lg:gap-14">
          <div className="order-2 h-full lg:order-1">
            <div className="mb-5 flex items-center gap-3">
              <span className="text-2xl" aria-hidden="true">{categoryIcons[catKey]}</span>
              <p className="text-xs font-semibold tracking-[0.2em] text-slate-400">SERVICE {serviceNumber}</p>
            </div>
            <h1 className="text-3xl font-black leading-tight text-[#0B1F3A] sm:text-4xl">{categoryLabels[catKey]}</h1>
            <p className="mt-5 text-sm leading-7 text-slate-600 sm:text-base">{categoryDescriptions[catKey]}</p>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
              <div>
                <p className="text-xs font-semibold text-slate-500">기본 서비스 가격</p>
                <p className="mt-1 text-2xl font-black text-[#0B1F3A]">₩{categoryPrices[catKey].toLocaleString()}</p>
                <p className="mt-1 text-xs text-slate-400">서비스 범위에 따라 최종 금액이 달라질 수 있습니다.</p>
              </div>
              <Link
                to={`/reservation?category=${catKey.toLowerCase()}`}
                className="inline-flex items-center justify-center rounded bg-[#0B1F3A] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#060F1E]"
              >
                예약하기
              </Link>
            </div>
          </div>

          <div className="order-1 h-full min-w-0 lg:order-2">
            <div className="mb-4 flex justify-end">
              {activeSlide && (
                <p className="shrink-0 text-xs tabular-nums text-slate-400" aria-live="polite">
                  {String(activeSlideIndex + 1).padStart(2, '0')} <span className="mx-1">/</span>{String(availableSlides.length).padStart(2, '0')}
                </p>
              )}
            </div>

            {activeSlide ? (
              <div
                role="region"
                aria-label={`${categoryLabels[catKey]} Before/After 작업 사진`}
                className="grid grid-cols-[32px_minmax(0,1fr)_32px] items-center gap-1.5 sm:grid-cols-[40px_minmax(0,1fr)_40px] sm:gap-3"
              >
                <button
                  type="button"
                  aria-label="이전 작업 사진 쌍"
                  onClick={() => changeSlide(-1)}
                  disabled={availableSlides.length < 2}
                  className="flex size-8 items-center justify-center rounded-full border border-slate-200 bg-white text-[#0B1F3A] transition-colors hover:border-[#0B1F3A] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:size-10"
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-4" stroke="currentColor" strokeWidth="1.8">
                    <path d="m15 18-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>

                <div
                  key={`${activeSlide.before}-${activeSlide.after}`}
                  className="service-slide-enter grid min-w-0 grid-cols-2 gap-2 sm:gap-4"
                >
                  {([
                    { label: 'BEFORE', photoId: activeSlide.before },
                    { label: 'AFTER', photoId: activeSlide.after },
                  ] as const).map(({ label, photoId }) => (
                    <figure key={label} className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                      <figcaption className="px-3 py-2.5 text-[10px] font-bold tracking-[0.16em] text-slate-500 sm:px-4 sm:text-xs">
                        {label}
                      </figcaption>
                      <div className="flex aspect-[5/4] items-center justify-center bg-slate-50 p-1 sm:p-2">
                        <img
                          src={getPhotoUrl(photoId)}
                          alt={`${categoryLabels[catKey]} ${label === 'BEFORE' ? '작업 전' : '작업 후'} 사진`}
                          className="h-full w-full object-contain"
                          onError={() => handlePhotoError(photoId)}
                        />
                      </div>
                    </figure>
                  ))}
                </div>

                <button
                  type="button"
                  aria-label="다음 작업 사진 쌍"
                  onClick={() => changeSlide(1)}
                  disabled={availableSlides.length < 2}
                  className="flex size-8 items-center justify-center rounded-full border border-slate-200 bg-white text-[#0B1F3A] transition-colors hover:border-[#0B1F3A] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:size-10"
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-4" stroke="currentColor" strokeWidth="1.8">
                    <path d="m9 18 6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
            ) : (
              <p role="status" className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-12 text-center text-sm text-slate-500">
                표시할 작업 사진 쌍이 없습니다.
              </p>
            )}

            {availableSlides.length > 1 && (
              <div className="mt-5 flex justify-center gap-2" aria-label="작업 사진 슬라이드 선택">
                {availableSlides.map((slide, index) => (
                  <button
                    key={`${slide.before}-${slide.after}`}
                    type="button"
                    aria-label={`${index + 1}번째 작업 사진 쌍 보기`}
                    aria-current={index === activeSlideIndex ? 'true' : undefined}
                    onClick={() => setCurrentSlide(index)}
                    className={`size-2 rounded-full transition-all ${index === activeSlideIndex ? 'w-6 bg-[#0B1F3A]' : 'bg-slate-300 hover:bg-slate-400'}`}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="mt-14 border-t border-slate-100 pt-8 sm:mt-20">
          <h2 className="mb-4 text-xs font-bold tracking-[0.14em] text-[#0B1F3A]">다른 서비스</h2>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(categoryLabels) as ServiceCategory[])
              .filter((key) => key !== catKey)
              .map((key) => (
                <Link
                  key={key}
                  to={`/services/${key.toLowerCase()}`}
                  className="rounded border border-slate-200 px-3 py-2 text-xs text-slate-600 transition-colors hover:border-[#0B1F3A] hover:text-[#0B1F3A]"
                >
                  {categoryLabels[key]}
                </Link>
              ))}
          </div>
        </section>
      </main>

    </div>
  );
}
