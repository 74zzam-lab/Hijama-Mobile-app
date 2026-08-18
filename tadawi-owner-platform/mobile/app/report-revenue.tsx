import { useEffect, useState } from 'react';
import { ScrollView, Text, StyleSheet } from 'react-native';
import { useAuth } from '../src/auth/AuthContext';
import { api } from '../src/api/client';
import { fmtMoney } from '../src/components/ui';

export default function RevenueReport() {
  const { selectedBranchId } = useAuth();
  const [d, setD] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    const branch = selectedBranchId === 'ALL' ? undefined : selectedBranchId;
    api.revenue(branch).then((r) => r.ok && setD(r.data as Record<string, unknown>));
  }, [selectedBranchId]);

  if (!d) return <Text style={styles.loading}>جاري التحميل...</Text>;

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>تقرير الإيرادات</Text>
      <Text style={styles.line}>الإيرادات: {fmtMoney(Number(d.revenue || 0))}</Text>
      <Text style={styles.line}>الخصومات: {fmtMoney(Number(d.discounts || 0))}</Text>
      <Text style={styles.line}>الضريبة: {fmtMoney(Number(d.taxAmount || 0))}</Text>
      <Text style={styles.line}>المصروفات: {fmtMoney(Number(d.expenses || 0))}</Text>
      <Text style={styles.line}>صافي الإيراد: {fmtMoney(Number(d.netRevenue || 0))}</Text>
      <Text style={styles.line}>صافي الربح: {fmtMoney(Number(d.netProfit || 0))}</Text>
      <Text style={styles.line}>كاش: {fmtMoney(Number(d.cashAmount || 0))}</Text>
      <Text style={styles.line}>شبكة: {fmtMoney(Number(d.cardAmount || 0))}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#f4f7fb' },
  title: { fontSize: 20, fontWeight: '800', textAlign: 'right', marginBottom: 16, color: '#1e3a5f' },
  line: { textAlign: 'right', fontSize: 16, marginBottom: 10, color: '#334155' },
  loading: { padding: 24, textAlign: 'center' },
});
