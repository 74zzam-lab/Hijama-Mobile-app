import { useEffect, useState } from 'react';
import { ScrollView, Text, StyleSheet, View } from 'react-native';
import { api } from '../../src/api/client';

export default function AlertsScreen() {
  const [items, setItems] = useState<Array<{ message: string; severity: string; created_at: string }>>([]);

  useEffect(() => {
    api.alerts().then((r) => {
      if (r.ok && Array.isArray(r.data)) setItems(r.data as typeof items);
    });
  }, []);

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>التنبيهات</Text>
      {items.length === 0 ? (
        <Text style={styles.empty}>لا توجد تنبيهات</Text>
      ) : (
        items.map((a, i) => (
          <View key={i} style={styles.card}>
            <Text style={styles.msg}>{a.message}</Text>
            <Text style={styles.meta}>{a.severity} · {new Date(a.created_at).toLocaleString('ar-SA')}</Text>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f7fb', padding: 16 },
  title: { fontSize: 22, fontWeight: '800', color: '#1e3a5f', textAlign: 'right', marginBottom: 16 },
  empty: { textAlign: 'center', color: '#6b7c8f', padding: 40 },
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 12, marginBottom: 10 },
  msg: { textAlign: 'right', color: '#334155' },
  meta: { textAlign: 'right', color: '#8899aa', fontSize: 12, marginTop: 6 },
});
