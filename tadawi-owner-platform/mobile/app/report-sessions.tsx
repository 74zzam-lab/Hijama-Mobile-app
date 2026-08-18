import { useEffect, useState } from 'react';
import { ScrollView, Text, StyleSheet } from 'react-native';
import { api } from '../src/api/client';

export default function SessionsReport() {
  const [d, setD] = useState<Record<string, unknown> | null>(null);
  useEffect(() => {
    api.sessions().then((r) => r.ok && setD(r.data as Record<string, unknown>));
  }, []);
  if (!d) return <Text style={styles.loading}>جاري التحميل...</Text>;
  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>الجلسات</Text>
      <Text style={styles.line}>جلسات اليوم: {String(d.todaySessions)}</Text>
      <Text style={styles.line}>مكتملة: {String(d.completed)}</Text>
      <Text style={styles.line}>ملغاة: {String(d.cancelled)}</Text>
      <Text style={styles.line}>لم يحضر: {String(d.noShow)}</Text>
      <Text style={styles.line}>متوسط الإيراد/جلسة: {String(d.avgRevenuePerSession)}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#f4f7fb' },
  title: { fontSize: 20, fontWeight: '800', textAlign: 'right', marginBottom: 16, color: '#1e3a5f' },
  line: { textAlign: 'right', fontSize: 16, marginBottom: 10 },
  loading: { padding: 24, textAlign: 'center' },
});
