import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';

export function BootScreen({ label = 'جاري التحميل...' }: { label?: string }) {
  return (
    <View style={styles.box}>
      <Text style={styles.logo}>تداوي</Text>
      <ActivityIndicator size="large" color="#1e3a5f" style={styles.spinner} />
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f4f7fb',
    padding: 24,
  },
  logo: { fontSize: 36, fontWeight: '800', color: '#1e3a5f', marginBottom: 24 },
  spinner: { marginBottom: 16 },
  label: { color: '#5a6b7d', fontSize: 15 },
});
