import { useCallback, useEffect, useState } from 'react';
import { ScrollView, View, Text, StyleSheet, RefreshControl } from 'react-native';
import { useAuth } from '../../src/auth/AuthContext';
import { api } from '../../src/api/client';
import { KpiCard, ScreenState, fmtMoney } from '../../src/components/ui';
import type { DashboardData } from '../../src/types';
import { cacheGet, cacheSet } from '../../src/storage/cache';

export default function DashboardScreen() {
  const { organization, selectedBranchId, syncFromDrive } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [generatedAt, setGeneratedAt] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const branch = selectedBranchId === 'ALL' ? undefined : selectedBranchId;
    await syncFromDrive();
    const res = await api.dashboard(branch);
    if (res.ok && res.data) {
      setData(res.data as DashboardData);
      setGeneratedAt(res.meta?.generatedAt);
      setOffline(false);
      await cacheSet('dashboard', res.data, res.meta?.generatedAt || '');
    } else {
      const cached = await cacheGet<DashboardData>('dashboard');
      if (cached) {
        setData(cached.data);
        setGeneratedAt(cached.generatedAt);
        setOffline(true);
      } else {
        setError(res.message || 'تعذر تحميل البيانات');
      }
    }
    setLoading(false);
  }, [selectedBranchId, syncFromDrive]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
    >
      <Text style={styles.header}>{organization?.name || 'المؤسسة'}</Text>
      <Text style={styles.meta}>
        {selectedBranchId === 'ALL' ? 'كل الفروع' : selectedBranchId} · آخر تحديث: {generatedAt || '—'}
      </Text>

      <ScreenState loading={loading && !data} error={error} offline={offline} generatedAt={generatedAt} />

      {data && (
        <View style={styles.grid}>
          <KpiCard label="إيرادات اليوم" value={fmtMoney(data.revenue)} />
          <KpiCard label="المصروفات" value={fmtMoney(data.expenses)} />
          <KpiCard label="صافي اليوم" value={fmtMoney(data.netRevenue)} />
          <KpiCard label="الجلسات" value={String(data.casesCount)} />
          <KpiCard label="الحجوزات" value={String(data.appointmentsCount)} />
          <KpiCard label="عملاء جدد" value={String(data.newCustomersCount)} />
        </View>
      )}

      {data?.branchRanking?.length ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>ترتيب الفروع</Text>
          {data.branchRanking.map((b) => (
            <View key={b.branchId} style={styles.row}>
              <Text style={styles.rowVal}>{fmtMoney(b.revenue)}</Text>
              <Text style={styles.rowLabel}>{b.name || b.branchId}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {data?.syncHealth && (
        <Text style={styles.sync}>مزامنة: {data.syncHealth.status}</Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f7fb', padding: 16 },
  header: { fontSize: 22, fontWeight: '800', color: '#1e3a5f', textAlign: 'right' },
  meta: { color: '#6b7c8f', textAlign: 'right', marginBottom: 16, fontSize: 13 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' },
  section: { marginTop: 20, backgroundColor: '#fff', borderRadius: 14, padding: 14 },
  sectionTitle: { fontWeight: '700', fontSize: 16, textAlign: 'right', marginBottom: 10, color: '#1e3a5f' },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#eef2f6' },
  rowLabel: { color: '#334155' },
  rowVal: { fontWeight: '700', color: '#1e3a5f' },
  sync: { marginTop: 16, textAlign: 'center', color: '#6b7c8f', fontSize: 12 },
});
