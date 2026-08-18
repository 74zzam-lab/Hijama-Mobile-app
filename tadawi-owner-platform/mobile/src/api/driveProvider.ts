import type { ApiResponse } from '../types';
import {
  aggregateAppointments,
  aggregateCustomers,
  aggregateDashboard,
  aggregateEmployees,
  aggregateInventory,
  aggregateRevenue,
  aggregateSessions,
  buildAlerts,
  type ClinicSnapshot,
} from '../drive/aggregator';
import {
  clearDriveData,
  getClinicContext,
  getGeneratedAt,
  getSnapshot,
  isDataReady,
  refreshDriveData,
} from '../drive/dataStore';
import { clearTokens, saveTokens } from '../storage/secure';

function ok<T>(data: T, extra?: { organizationId?: string; branchId?: string }): ApiResponse<T> {
  const ctx = getClinicContext();
  return {
    ok: true,
    data,
    meta: {
      schemaVersion: 1,
      organizationId: extra?.organizationId || ctx?.centerId,
      branchId: extra?.branchId,
      generatedAt: getGeneratedAt() || new Date().toISOString(),
    },
  };
}

function fail(message: string, code = 'DRIVE_ERROR'): ApiResponse<never> {
  return { ok: false, code, message, retryable: true };
}

function branchSnapshot(snap: ClinicSnapshot, branchId?: string): ClinicSnapshot {
  if (!branchId) return snap;
  const filter = <T extends { branchId?: string }>(rows: T[]) =>
    rows.filter((r) => String(r.branchId || 'BR-MAIN') === branchId);

  return {
    ...snap,
    cases: filter(snap.cases),
    expenses: filter(snap.expenses),
    bookings: filter(snap.bookings),
    clientsRegistry: filter(snap.clientsRegistry),
    doctors: filter(snap.doctors),
    inventoryItems: filter(snap.inventoryItems),
    attendance: filter(snap.attendance),
  };
}

async function ensureData(): Promise<ApiResponse<never> | null> {
  if (!isDataReady()) {
    try {
      await refreshDriveData();
    } catch (e) {
      return fail((e as Error).message || 'فشل قراءة Drive');
    }
  }
  if (!getSnapshot()) return fail('لا توجد بيانات في Drive');
  return null;
}

export const driveApi = {
  login: async () => fail('استخدم تسجيل Google', 'USE_GOOGLE'),
  logout: async () => {
    clearDriveData();
    await clearTokens();
    return ok({ ok: true });
  },
  me: async () => {
    const err = await ensureData();
    if (err) return err;
    const ctx = getClinicContext()!;
    return ok({
      id: 'owner-drive',
      username: 'owner',
      email: '',
      status: 'active',
      last_login_at: getGeneratedAt(),
      displayName: ctx.centerName,
    });
  },
  organization: async () => {
    const err = await ensureData();
    if (err) return err;
    const ctx = getClinicContext()!;
    const license = ctx.license || {};
    return ok({
      id: ctx.centerId,
      name: ctx.centerName,
      license_id: String(license.licenseId || license.id || ''),
      package: String(license.package || license.plan || '—'),
      subscription_status: String(license.status || license.subscriptionStatus || 'active'),
      expires_at: license.expiresAt || license.expiryDate || null,
    });
  },
  branches: async () => {
    const err = await ensureData();
    if (err) return err;
    const ctx = getClinicContext()!;
    return ok(
      ctx.branches.map((b: { id: string; name: string }) => ({
        id: b.id,
        name: b.name,
        active: true,
        last_report_at: getGeneratedAt(),
        last_sync_at: getGeneratedAt(),
      })),
    );
  },
  dashboard: async (branchId?: string) => {
    const err = await ensureData();
    if (err) return err;
    const ctx = getClinicContext()!;
    const snap = getSnapshot()!;
    const filtered = branchSnapshot(snap, branchId);
    const branches = branchId ? ctx.branches.filter((b: { id: string }) => b.id === branchId) : ctx.branches;
    return ok(aggregateDashboard(filtered, branches), {
      branchId: branchId || 'ALL',
      organizationId: ctx.centerId,
    });
  },
  revenue: async (branchId?: string) => {
    const err = await ensureData();
    if (err) return err;
    const ctx = getClinicContext()!;
    const snap = branchSnapshot(getSnapshot()!, branchId);
    return ok(aggregateRevenue(snap, branchId, ctx.branches), { branchId: branchId || 'ALL' });
  },
  customers: async () => {
    const err = await ensureData();
    if (err) return err;
    return ok(aggregateCustomers(getSnapshot()!));
  },
  sessions: async () => {
    const err = await ensureData();
    if (err) return err;
    return ok(aggregateSessions(getSnapshot()!));
  },
  appointments: async () => {
    const err = await ensureData();
    if (err) return err;
    return ok(aggregateAppointments(getSnapshot()!));
  },
  employees: async (branchId?: string) => {
    const err = await ensureData();
    if (err) return err;
    const snap = branchSnapshot(getSnapshot()!, branchId);
    return ok(aggregateEmployees(snap, branchId));
  },
  inventory: async (branchId?: string) => {
    const err = await ensureData();
    if (err) return err;
    const snap = branchSnapshot(getSnapshot()!, branchId);
    return ok(aggregateInventory(snap, branchId));
  },
  devices: async () => {
    const err = await ensureData();
    if (err) return err;
    const license = getClinicContext()?.license;
    const devices = Array.isArray(license?.devices) ? license.devices : [];
    return ok(
      devices.map((d: Record<string, unknown>, i: number) => ({
        id: String(d.id || d.deviceId || i),
        name: String(d.name || d.hostname || 'جهاز'),
        last_sync_at: getGeneratedAt(),
        status: 'synced',
      })),
    );
  },
  license: async () => {
    const err = await ensureData();
    if (err) return err;
    const ctx = getClinicContext()!;
    const license = ctx.license || {};
    return ok({
      centerId: ctx.centerId,
      centerName: ctx.centerName,
      package: String(license.package || license.plan || '—'),
      subscriptionStatus: String(license.status || 'active'),
      expiresAt: license.expiresAt || license.expiryDate || null,
      branches: ctx.branches,
      source: 'google_drive',
    });
  },
  alerts: async () => {
    const err = await ensureData();
    if (err) return err;
    const ctx = getClinicContext()!;
    return ok(buildAlerts(getSnapshot()!, ctx.branches));
  },
  notificationPrefs: async () => ok({ pushEnabled: false, emailEnabled: false }),
  updateNotificationPrefs: async () => ok({ ok: true }),
  clearSession: clearTokens,
  refreshFromDrive: refreshDriveData,
};

export async function loginWithGoogleTokens(accessToken: string, refreshToken?: string) {
  await clearTokens();
  await saveTokens(accessToken, refreshToken || accessToken);
  clearDriveData();
  await refreshDriveData();
}
