import { apiClient } from '@/api/ApiClient';
import type { ServiceCategory } from '@/data/serviceCatalog';
import type { ReservationAvailability } from '@/features/reservation/ReservationApi';

/** Spring 관리자 목록 응답과 일치하는 페이지 형태입니다. */
export interface AdminPage<T> { content: T[]; page: number; size: number; totalElements: number; totalPages: number; first: boolean; last: boolean }
/** 관리자 회원 DTO와 일치하는 회원 정보입니다. */
export interface AdminMember { id: number; email: string | null; name: string; phoneNumber: string | null; role: 'USER' | 'ADMIN'; suspended: boolean; oauthProvider: string | null; createdAt: string | null }
/** 예약 응답 DTO의 필드와 상태를 그대로 표현합니다. */
export type ReservationStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'CANCELED' | 'COMPLETED';
export interface AdminReservation { id: number; serviceCategories: ServiceCategory[]; scheduledAt: string; address: string; zonecode: string | null; roadAddress: string | null; jibunAddress: string | null; detailAddress: string | null; parkingAvailable: boolean | null; contactName: string; contactPhone: string; requestNote: string | null; status: ReservationStatus; memberId: number; memberName: string; createdAt: string; updatedAt: string }
/** 영속 서비스 상품 DTO와 일치하는 공개·관리 상품입니다. */
export interface ServiceProduct { id: number; name: string; category: ServiceCategory; description: string; price: number; imageId: string }
/** 실제 저장소의 건수 및 상태별 예약 집계 응답입니다. */
/** 대시보드 전체 집계 응답과 서버가 채운 기간별 그래프 데이터를 나타냅니다. */
export interface AdminDashboard { members: number; services: number; boards: number; reservations: number; reservationsByStatus: Record<ReservationStatus, number>; periodStatistics: AdminDashboardPeriod }
/** 백엔드 기간 통계 DTO와 일치하며 가입 이력 없는 기존 회원 수를 별도로 알립니다. */
export interface AdminDashboardPeriod { period: DashboardPeriod; periodLabel: string; timeZone: 'Asia/Seoul'; startInclusive: string; endExclusive: string; members: number; membersWithoutCreatedAt: number; boards: number; reservations: number; reservationsByStatus: Record<ReservationStatus, number>; buckets: AdminDashboardBucket[] }
/** 시간축의 한 구간에 대한 신규 회원·게시글·예약 수입니다. */
export interface AdminDashboardBucket { start: string; label: string; members: number; boards: number; reservations: number }
/** 대시보드가 지원하는 백엔드 기간 enum입니다. */
export type DashboardPeriod = 'WEEK' | 'MONTH' | 'QUARTER' | 'YEAR';

/** 검색어와 페이지를 전달해 관리자 회원 목록을 조회합니다. */
export async function getAdminMembers(page: number, keyword: string) { const { data } = await apiClient.get<AdminPage<AdminMember>>('/admin/members', { params: { page, size: 10, ...(keyword ? { keyword } : {}) } }); return data; }
/** 회원의 이용 정지 상태를 서버에 반영합니다. */
export async function setMemberSuspension(id: number, suspended: boolean) { const { data } = await apiClient.patch<AdminMember>(`/admin/members/${id}/suspension`, { suspended }); return data; }
/** 실제 예약을 상태별로 조회합니다. */
export async function getAdminReservations(page: number, status: ReservationStatus | '') { const { data } = await apiClient.get<AdminPage<AdminReservation>>('/admin/reservations', { params: { page, size: 10, ...(status ? { status } : {}) } }); return data; }
/** 관리자 예약 상세 화면에 표시할 단건 정보를 조회합니다. */
export async function getAdminReservation(id: number) { const { data } = await apiClient.get<AdminReservation>(`/admin/reservations/${id}`); return data; }
/** 서버 도메인 규칙으로 검증되는 예약 상태 변경을 요청합니다. */
export async function updateReservationStatus(id: number, status: ReservationStatus) { const { data } = await apiClient.patch<AdminReservation>(`/admin/reservations/${id}/status`, { status }); return data; }
/** 예약 삭제 API는 취소가 아니라 물리 삭제와 알림을 수행합니다. */
export async function deleteAdminReservation(id: number) { await apiClient.delete(`/admin/reservations/${id}`); }
/** 관리자 달력에서 월별 예약과 잠금 슬롯을 조회합니다. */
export async function getAdminReservationSlots(year: number, month: number) { const { data } = await apiClient.get<ReservationAvailability[]>('/admin/reservations/slots', { params: { year, month } }); return data; }
/** 관리자가 허용 시간대에 신규 예약 잠금을 영속화합니다. */
export async function lockAdminReservationSlot(date: string, time: string) { await apiClient.post('/admin/reservations/slots', { date, time }); }
/** 관리자가 기존 슬롯 잠금을 해제합니다. */
export async function unlockAdminReservationSlot(date: string, time: string) { await apiClient.delete('/admin/reservations/slots', { params: { date, time } }); }
/** 선택한 날짜의 모든 예약 시간대를 잠급니다. */
export async function lockAdminReservationDay(date: string) { await apiClient.post('/admin/reservations/slots/day', null, { params: { date } }); }
/** 선택한 날짜의 모든 관리자 시간 잠금을 해제합니다. */
export async function unlockAdminReservationDay(date: string) { await apiClient.delete('/admin/reservations/slots/day', { params: { date } }); }
/** 실제 DB 도메인 집계를 요청합니다. */
export async function getAdminDashboard(period: DashboardPeriod) { const { data } = await apiClient.get<AdminDashboard>('/admin/dashboard', { params: { period } }); return data; }
/** 공개 카탈로그 또는 관리자 카탈로그를 조회합니다. */
export async function getServices(category?: ServiceCategory) { const { data } = await apiClient.get<ServiceProduct[]>('/api/services', { params: category ? { category } : {} }); return data; }
/** 서비스 상품을 영속 카탈로그에 생성합니다. */
export async function createService(input: Omit<ServiceProduct, 'id'>) { const { data } = await apiClient.post<ServiceProduct>('/admin/services', input); return data; }
/** 서비스 상품을 영속 카탈로그에서 수정합니다. */
export async function updateService(id: number, input: Omit<ServiceProduct, 'id'>) { const { data } = await apiClient.put<ServiceProduct>(`/admin/services/${id}`, input); return data; }
/** 서비스 상품을 영속 카탈로그에서 삭제합니다. */
export async function deleteService(id: number) { await apiClient.delete(`/admin/services/${id}`); }
