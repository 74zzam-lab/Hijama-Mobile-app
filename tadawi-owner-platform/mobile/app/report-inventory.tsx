import { useEffect, useState } from 'react';
import { ScrollView, Text, StyleSheet, View } from 'react-native';
import { useAuth } from '../src/auth/AuthContext';
import { api } from '../src/api/client';
import { fmtMoney } from '../src/components/ui';

export default function InventoryReport() {
  const { selectedBranchId } = useAuth();
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  useEffect(() => {
    const branch = selectedBranchId === 'ALL' ? undefined : selectedBranchId;
    api.inventory(branch).then((r) => {
      if (r.ok && Array.isArray(r.data)) setRows(r.data as Array<Record<string, unknown>>);
    });
  }, [selectedBranchId]);
  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>المخزون</Text>
      {rows.map((row, i) => (
        <View key={i} style={styles.card}>
          <Text style={styles.line}>فرع: {String(row.branch_id)}</Text>
          <Text style={styles.line}>أصناف: {String(row.total_items)}</Text>
          <Text style={styles.line}>منخفض: {String(row.low_stock_count)}</Text>
          <Text style={styles.line}>نفد: {String(row.out_of_stock_count)}</Text>
          <Text style={styles.line}>القيمة: {fmtMoney(Number(row.inventory_value || 0))}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#f4f7fb' },
  title: { fontSize: 20, fontWeight: '800', textAlign: 'right', marginBottom: 16, color: '#1e3a5f' },
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 12, marginBottom: 10 },
  line: { textAlign: 'right', marginBottom: 4 },
  loading: { padding: 24, textAlign: 'center' },
});
