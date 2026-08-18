import { useEffect, useState } from 'react';
import { ScrollView, Text, StyleSheet } from 'react-native';
import { api } from '../src/api/client';

export default function CustomersReport() {
  const [d, setD] = useState<Record<string, unknown> | null>(null);
  useEffect(() => {
    api.customers().then((r) => r.ok && setD(r.data as Record<string, unknown>));
  }, []);
  if (!d) return <Text style={styles.loading}>جاري التحميل...</Text>;
  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>تقرير العملاء</Text>
      <Text style={styles.line}>إجمالي العملاء: {String(d.totalCustomers)}</Text>
      <Text style={styles.line}>عملاء جدد: {String(d.newCustomers)}</Text>
      <Text style={styles.line}>عائدون: {String(d.returningCustomers)}</Text>
      <Text style={styles.line}>نشطون: {String(d.activeCustomers)}</Text>
      <Text style={styles.line}>غير نشطين: {String(d.inactiveCustomers)}</Text>
      <Text style={styles.line}>متوسط الزيارات: {String(d.avgVisitsPerCustomer)}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#f4f7fb' },
  title: { fontSize: 20, fontWeight: '800', textAlign: 'right', marginBottom: 16, color: '#1e3a5f' },
  line: { textAlign: 'right', fontSize: 16, marginBottom: 10 },
  loading: { padding: 24, textAlign: 'center' },
});
