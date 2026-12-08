import type { DashboardPeriod } from '@/features/admin/AdminApi';

export const adminDashboardQueryKeys = {
  summary: ['admin-dashboard-summary'] as const,
  period: (period?: DashboardPeriod) =>
    period === undefined ? ['admin-dashboard-period'] as const : ['admin-dashboard-period', period] as const,
};
