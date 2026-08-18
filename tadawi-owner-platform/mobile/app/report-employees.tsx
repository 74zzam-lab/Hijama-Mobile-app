import { useEffect, useState } from 'react';
import { ScrollView, Text, StyleSheet } from 'react-native';
import { useAuth } from '../src/auth/AuthContext';
import { api } from '../src/api/client';
import { fmtMoney } from '../src/components/ui';

export default function EmployeesReport() {
  const { selectedBranchId } = useAuth();
  const [d, setD] = useState<Record<string, unknown> | null>(null);
  useEffect(() => {
    const branch = selectedBranchId === 'ALL' ? undefined : selectedBranchId;
    api.employees(branch).then((r) => r.ok && setD(r.data as Record<string, unknown>));
  }, [selectedBranchId]);
  if (!d) return <Text style={styles.loading}>جاري التحميل...</Text>;
  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>الموظفين</Text>
      <Text style={styles.line}>نشطون: {String(d.activeEmployees)}</Text>
      <Text style={styles.line}>حالات: {String(d.casesHandled)}</Text>
      <Text style={styles.line}>إيراد مُنسَب: {fmtMoney(Number(d.revenueContribution || 0))}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#f4f7fb' },
  title: { fontSize: 20, fontWeight: '800', textAlign: 'right', marginBottom: 16, color: '#1e3a5f' },
  line: { textAlign: 'right', fontSize: 16, marginBottom: 10 },
  loading: { padding: 24, textAlign: 'center' },
});
