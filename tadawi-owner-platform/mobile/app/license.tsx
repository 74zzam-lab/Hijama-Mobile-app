import { useEffect, useState } from 'react';
import { ScrollView, Text, StyleSheet } from 'react-native';
import { api } from '../src/api/client';

export default function LicenseScreen() {
  const [d, setD] = useState<Record<string, unknown> | null>(null);
  useEffect(() => {
    api.license().then((r) => r.ok && setD(r.data as Record<string, unknown>));
  }, []);
  if (!d) return <Text style={styles.loading}>جاري التحميل...</Text>;
  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>الترخيص</Text>
      <Text style={styles.line}>الباقة: {String(d.package)}</Text>
      <Text style={styles.line}>الاشتراك: {String(d.subscriptionStatus)}</Text>
      <Text style={styles.line}>الانتهاء: {d.expiresAt ? new Date(String(d.expiresAt)).toLocaleDateString('ar-SA') : '—'}</Text>
      <Text style={styles.line}>حد الفروع: {String(d.branchLimit)} (حالي: {String(d.currentBranches)})</Text>
      <Text style={styles.line}>حد الأجهزة: {String(d.deviceLimit)} (حالي: {String(d.currentDevices)})</Text>
      <Text style={styles.note}>قراءة فقط — لا تجديد من التطبيق في V1</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#f4f7fb' },
  title: { fontSize: 20, fontWeight: '800', textAlign: 'right', marginBottom: 16, color: '#1e3a5f' },
  line: { textAlign: 'right', fontSize: 16, marginBottom: 10 },
  note: { textAlign: 'center', color: '#8899aa', marginTop: 24, fontSize: 13 },
  loading: { padding: 24, textAlign: 'center' },
});
