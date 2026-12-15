import type { ServiceCategory } from '@/data/serviceCatalog';
import type { ReservationCreateRequest } from '@/features/reservation/ReservationApi';

/** 화면 입력을 예약 DTO로 변환하며 날짜와 시간을 지역 시각 문자열로 조합해 UTC 날짜 이동을 막습니다. */
export function toReservationCreateRequest(input: {
  serviceCategories: ServiceCategory[];
  date: string;
  time: string;
  address: string;
  contactName: string;
  contactPhone: string;
  requestNote: string;
}): ReservationCreateRequest {
  return {
    serviceCategories: [...input.serviceCategories],
    scheduledAt: `${input.date}T${input.time}:00`,
    address: input.address.trim(),
    contactName: input.contactName.trim(),
    contactPhone: input.contactPhone.trim(),
    requestNote: input.requestNote.trim() || null,
  };
}
