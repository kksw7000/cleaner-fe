import type { Notification } from '@/features/notification/types';

/** 알림 유형과 예약자 역할에 맞는 상세 화면 경로를 선택합니다. */
export function getNotificationDestination(notification: Notification, role: 'USER' | 'ADMIN' | undefined): string {
  if (!notification.type.startsWith('RESERVATION_')) return '/notifications';
  if (role === 'ADMIN' && notification.reservationId !== null) {
    return `/admin/reservations/${notification.reservationId}`;
  }
  if (role === 'USER') return '/mypage?tab=reservations';
  return '/notifications';
}
