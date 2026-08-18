export interface ApiMeta {
  schemaVersion?: number;
  organizationId?: string;
  branchId?: string;
  generatedAt?: string;
}

export interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  meta?: ApiMeta;
  code?: string;
  message?: string;
  retryable?: boolean;
  supportId?: string;
}

export interface DashboardData {
  businessDate: string;
  revenue: number;
  expenses: number;
  netRevenue: number;
  casesCount: number;
  appointmentsCount: number;
  newCustomersCount: number;
  cashAmount: number;
  cardAmount: number;
  revenueLast7Days?: Array<{ date: string; revenue: number }>;
  branchRanking?: Array<{ branchId: string; name: string; revenue: number }>;
  syncHealth?: { status: string; lastReportAt?: string };
}

export interface Branch {
  id: string;
  name: string;
  active: boolean;
  last_report_at?: string;
  last_sync_at?: string;
}

export interface Organization {
  id: string;
  name: string;
  package?: string;
  subscription_status?: string;
}
