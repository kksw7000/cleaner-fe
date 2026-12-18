import type { ServiceCategory } from '@/data/serviceCatalog';
import type { ReservationCreateRequest } from '@/features/reservation/ReservationApi';

type ReservationRequestBase = {
  serviceCategories: ServiceCategory[];
  date: string;
  time: string;
  contactName: string;
  contactPhone: string;
  requestNote: string;
};

type StructuredAddressInput = {
  zonecode: string;
  roadAddress: string;
  jibunAddress: string;
  detailAddress: string;
  parkingAvailable: boolean;
};

/** 화면 입력을 예약 DTO로 변환하며 날짜와 시간을 지역 시각 문자열로 조합해 UTC 날짜 이동을 막습니다. */
export function toReservationCreateRequest(input: ReservationRequestBase & StructuredAddressInput): ReservationCreateRequest;
export function toReservationCreateRequest(input: ReservationRequestBase & StructuredAddressInput): ReservationCreateRequest {
  const addressFields: Pick<ReservationCreateRequest, 'zonecode' | 'roadAddress' | 'jibunAddress' | 'detailAddress'> =
    {
      zonecode: input.zonecode.trim(),
      roadAddress: input.roadAddress.trim(),
      jibunAddress: input.jibunAddress.trim(),
      detailAddress: input.detailAddress.trim(),
    };
  return {
    serviceCategories: [...input.serviceCategories],
    scheduledAt: `${input.date}T${input.time}:00`,
    address: `${input.roadAddress.trim()} ${input.detailAddress.trim()}`.trim(),
    ...addressFields,
    parkingAvailable: input.parkingAvailable,
    contactName: input.contactName.trim(),
    contactPhone: input.contactPhone.trim(),
    requestNote: input.requestNote.trim() || null,
  };
}
