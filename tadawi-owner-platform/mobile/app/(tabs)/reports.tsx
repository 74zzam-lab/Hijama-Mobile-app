import { useEffect, useState } from 'react';
import { ScrollView, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../../src/auth/AuthContext';
import { api } from '../../src/api/client';
import { fmtMoney } from '../../src/components/ui';

const LINKS = [
  { title: 'الإيرادات', href: '/report-revenue' },
  { title: 'العملاء', href: '/report-customers' },
  { title: 'الجلسات', href: '/report-sessions' },
  { title: 'الحجوزات', href: '/report-appointments' },
  { title: 'الموظفين', href: '/report-employees' },
  { title: 'المخزون', href: '/report-inventory' },
];

export default function ReportsScreen() {
  const { selectedBranchId } = useAuth();
  const [revenue, setRevenue] = useState<number | null>(null);

  useEffect(() => {
    const branch = selectedBranchId === 'ALL' ? undefined : selectedBranchId;
    api.revenue(branch).then((r) => {
      if (r.ok && r.data) setRevenue((r.data as { revenue?: number }).revenue ?? null);
    });
  }, [selectedBranchId]);

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>التقارير</Text>
      <Text style={styles.sub}>
        الفرع: {selectedBranchId === 'ALL' ? 'كل الفروع' : selectedBranchId}
        {revenue != null ? ` · إيرادات الفترة: ${fmtMoney(revenue)}` : ''}
      </Text>
      {LINKS.map((l) => (
        <TouchableOpacity key={l.href} style={styles.link} onPress={() => router.push(l.href as never)}>
          <Text style={styles.linkText}>{l.title}</Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f7fb', padding: 16 },
  title: { fontSize: 22, fontWeight: '800', color: '#1e3a5f', textAlign: 'right' },
  sub: { color: '#6b7c8f', textAlign: 'right', marginBottom: 16 },
  link: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e8edf3',
  },
  linkText: { fontSize: 16, color: '#1e3a5f', textAlign: 'right', fontWeight: '600' },
});
