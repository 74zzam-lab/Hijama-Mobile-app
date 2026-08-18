import { ScrollView, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useAuth } from '../../src/auth/AuthContext';

export default function BranchesScreen() {
  const { branches, selectedBranchId, setSelectedBranchId } = useAuth();

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>الفروع</Text>
      <TouchableOpacity
        style={[styles.card, selectedBranchId === 'ALL' && styles.active]}
        onPress={() => setSelectedBranchId('ALL')}
      >
        <Text style={styles.name}>كل الفروع</Text>
        <Text style={styles.meta}>عرض مجمّع</Text>
      </TouchableOpacity>
      {branches.map((b) => (
        <TouchableOpacity
          key={b.id}
          style={[styles.card, selectedBranchId === b.id && styles.active]}
          onPress={() => setSelectedBranchId(b.id)}
        >
          <Text style={styles.name}>{b.name}</Text>
          <Text style={styles.meta}>
            آخر تقرير: {b.last_report_at ? new Date(b.last_report_at).toLocaleString('ar-SA') : '—'}
          </Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f7fb', padding: 16 },
  title: { fontSize: 22, fontWeight: '800', color: '#1e3a5f', textAlign: 'right', marginBottom: 16 },
  card: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e8edf3',
  },
  active: { borderColor: '#1e3a5f', borderWidth: 2 },
  name: { fontSize: 17, fontWeight: '700', color: '#1e3a5f', textAlign: 'right' },
  meta: { color: '#6b7c8f', textAlign: 'right', marginTop: 4, fontSize: 13 },
});
