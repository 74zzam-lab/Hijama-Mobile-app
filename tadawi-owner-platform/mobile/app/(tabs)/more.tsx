import { useEffect, useState } from 'react';
import { ScrollView, Text, TouchableOpacity, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../../src/auth/AuthContext';
import { api } from '../../src/api/client';

export default function MoreScreen() {
  const { logout } = useAuth();
  const [license, setLicense] = useState<Record<string, unknown> | null>(null);
  const [devices, setDevices] = useState<unknown[]>([]);

  useEffect(() => {
    api.license().then((r) => r.ok && setLicense(r.data as Record<string, unknown>));
    api.devices().then((r) => r.ok && setDevices(r.data as unknown[]));
  }, []);

  const onLogout = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>المزيد</Text>

      <TouchableOpacity style={styles.link} onPress={() => router.push('/devices')}>
        <Text style={styles.linkText}>الأجهزة والمزامنة ({devices.length})</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.link} onPress={() => router.push('/license')}>
        <Text style={styles.linkText}>الترخيص</Text>
      </TouchableOpacity>

      {license && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>الترخيص</Text>
          <Text style={styles.line}>الباقة: {String(license.package)}</Text>
          <Text style={styles.line}>الحالة: {String(license.subscriptionStatus)}</Text>
        </View>
      )}

      <TouchableOpacity style={styles.logout} onPress={onLogout}>
        <Text style={styles.logoutText}>تسجيل الخروج</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f7fb', padding: 16 },
  title: { fontSize: 22, fontWeight: '800', color: '#1e3a5f', textAlign: 'right', marginBottom: 16 },
  link: { backgroundColor: '#fff', padding: 16, borderRadius: 12, marginBottom: 10 },
  linkText: { fontSize: 16, textAlign: 'right', color: '#1e3a5f', fontWeight: '600' },
  card: { backgroundColor: '#fff', padding: 16, borderRadius: 12, marginTop: 8 },
  cardTitle: { fontWeight: '700', textAlign: 'right', marginBottom: 8 },
  line: { textAlign: 'right', color: '#334155', marginBottom: 4 },
  logout: { marginTop: 24, backgroundColor: '#c0392b', padding: 16, borderRadius: 12 },
  logoutText: { color: '#fff', textAlign: 'center', fontWeight: '700', fontSize: 16 },
});
