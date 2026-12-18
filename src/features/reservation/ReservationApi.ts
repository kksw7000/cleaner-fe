import { apiClient } from '@/api/ApiClient';
import type { ServiceCategory } from '@/data/serviceCatalog';

/** 로그인 회원 예약 생성 DTO와 일치하며 상품 ID와 이메일은 요청에 포함하지 않습니다. */
export interface ReservationCreateRequest {
  serviceCategories: ServiceCategory[];
  scheduledAt: string;
  address: string;
  zonecode: string;
  roadAddress: string;
  jibunAddress: string;
  detailAddress: string;
  parkingAvailable: boolean;
  contactName: string;
  contactPhone: string;
  requestNote: string | null;
}

/** 예약 달력에서 날짜 선택 가능 여부를 표시하는 백엔드 응답입니다. */
export interface ReservationAvailability {
  date: string;
  available: boolean;
  slots: ReservationTimeSlot[];
}

/** 날짜별 허용 시간의 예약·관리자 잠금 상태입니다. */
export interface ReservationTimeSlot { time: string; available: boolean; locked: boolean; reserved: boolean }

/** 회원 예약 조회와 신청 응답에 사용하는 백엔드 DTO입니다. */
export interface MemberReservation {
  id: number;
  serviceCategories: ServiceCategory[];
  scheduledAt: string;
  address: string;
  zonecode: string | null;
  roadAddress: string | null;
  jibunAddress: string | null;
  detailAddress: string | null;
  parkingAvailable: boolean | null;
  contactName: string;
  contactPhone: string;
  requestNote: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'CANCELED' | 'COMPLETED';
  memberId: number;
  memberName: string;
  createdAt: string;
  updatedAt: string;
}

/** 해당 월의 날짜별 예약 가능 여부를 로그인 회원 세션으로 조회합니다. */
export async function getMonthlyAvailability(year: number, month: number): Promise<ReservationAvailability[]> {
  const { data } = await apiClient.get<ReservationAvailability[]>('/api/reservations/availability', { params: { year, month } });
  return data;
}

/** DTO에 정의된 필드만 보내 예약을 생성하고 서버 확인 후 예약 응답을 반환합니다. */
export async function createReservation(request: ReservationCreateRequest): Promise<MemberReservation> {
  const { data } = await apiClient.post<MemberReservation>('/api/reservations', request);
  return data;
}

/** 로그인한 회원 본인의 예약 내역만 조회합니다. */
export async function getMyReservations(): Promise<MemberReservation[]> {
  const { data } = await apiClient.get<MemberReservation[]>('/api/reservations');
  return data;
}

/** 로그인한 회원 본인의 예약을 취소합니다. */
export async function cancelMyReservation(id: number): Promise<MemberReservation> {
  const { data } = await apiClient.post<MemberReservation>(`/api/reservations/${id}/cancel`);
  return data;
}
