import { View, Text, StyleSheet } from 'react-native';

export function KpiCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <View style={styles.card}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
      {sub ? <Text style={styles.sub}>{sub}</Text> : null}
    </View>
  );
}

export function ScreenState({
  loading,
  error,
  offline,
  stale,
  generatedAt,
  onRetry,
}: {
  loading?: boolean;
  error?: string;
  offline?: boolean;
  stale?: boolean;
  generatedAt?: string;
  onRetry?: () => void;
}) {
  if (loading) return <Text style={styles.state}>جاري التحميل...</Text>;
  if (offline) return <Text style={styles.state}>غير متصل — آخر تحديث: {generatedAt || '—'}</Text>;
  if (error) return <Text style={styles.stateError}>{error}</Text>;
  if (stale) return <Text style={styles.stateStale}>بيانات قديمة — {generatedAt}</Text>;
  return null;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e8edf3',
    minWidth: '46%',
    flexGrow: 1,
  },
  label: { color: '#6b7c8f', fontSize: 13, textAlign: 'right' },
  value: { color: '#1e3a5f', fontSize: 22, fontWeight: '800', textAlign: 'right', marginTop: 4 },
  sub: { color: '#8899aa', fontSize: 12, textAlign: 'right', marginTop: 4 },
  state: { textAlign: 'center', color: '#6b7c8f', padding: 20 },
  stateError: { textAlign: 'center', color: '#c0392b', padding: 20 },
  stateStale: { textAlign: 'center', color: '#d68910', padding: 8, fontSize: 12 },
});

export function fmtMoney(n: number) {
  return `${Math.round(n).toLocaleString('ar-SA')} ﷼`;
}
