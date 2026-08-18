import { useEffect, useState } from 'react';
import { ScrollView, Text, StyleSheet } from 'react-native';
import { api } from '../src/api/client';

export default function AppointmentsReport() {
  const [d, setD] = useState<Record<string, unknown> | null>(null);
  useEffect(() => {
    api.appointments().then((r) => r.ok && setD(r.data as Record<string, unknown>));
  }, []);
  if (!d) return <Text style={styles.loading}>جاري التحميل...</Text>;
  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>الحجوزات</Text>
      <Text style={styles.line}>اليوم: {String(d.today)}</Text>
      <Text style={styles.line}>قادمة: {String(d.upcoming)}</Text>
      <Text style={styles.line}>مكتملة: {String(d.completed)}</Text>
      <Text style={styles.line}>ملغاة: {String(d.cancelled)}</Text>
      <Text style={styles.line}>لم يحضر: {String(d.noShow)}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#f4f7fb' },
  title: { fontSize: 20, fontWeight: '800', textAlign: 'right', marginBottom: 16, color: '#1e3a5f' },
  line: { textAlign: 'right', fontSize: 16, marginBottom: 10 },
  loading: { padding: 24, textAlign: 'center' },
});
