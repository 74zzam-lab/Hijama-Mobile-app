import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Switch,
} from 'react-native';
import { router } from 'expo-router';
import * as LocalAuthentication from 'expo-local-authentication';
import { useAuth } from '../src/auth/AuthContext';
import { getAccessToken, isBiometricEnabled, setBiometricEnabled } from '../src/storage/secure';

export default function LoginScreen() {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [enableBio, setEnableBio] = useState(false);

  const onLogin = async () => {
    setLoading(true);
    setError('');
    const res = await login(username.trim(), password);
    setLoading(false);
    if (!res.ok) {
      setError(res.message || 'فشل الدخول');
      return;
    }
    if (enableBio) await setBiometricEnabled(true);
    router.replace('/(tabs)');
  };

  const onBiometric = async () => {
    const enabled = await isBiometricEnabled();
    const token = await getAccessToken();
    if (!enabled || !token) {
      setError('فعّل البصمة بعد تسجيل دخول ناجح');
      return;
    }
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'فتح تداوي Owner',
    });
    if (result.success) router.replace('/(tabs)');
  };

  return (
    <View style={styles.container}>
      <Text style={styles.logo}>تداوي</Text>
      <Text style={styles.subtitle}>إدارة مؤسستك من أي مكان</Text>

      <TextInput
        style={styles.input}
        placeholder="اسم المستخدم / البريد"
        placeholderTextColor="#8899aa"
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
        textAlign="right"
      />
      <TextInput
        style={styles.input}
        placeholder="كلمة المرور"
        placeholderTextColor="#8899aa"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
        textAlign="right"
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <TouchableOpacity style={styles.button} onPress={onLogin} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>تسجيل الدخول</Text>}
      </TouchableOpacity>

      <TouchableOpacity style={styles.bioButton} onPress={onBiometric}>
        <Text style={styles.bioText}>استخدام البصمة</Text>
      </TouchableOpacity>

      <View style={styles.bioRow}>
        <Text style={styles.bioLabel}>تفعيل البصمة بعد الدخول</Text>
        <Switch value={enableBio} onValueChange={setEnableBio} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, justifyContent: 'center', backgroundColor: '#f4f7fb' },
  logo: { fontSize: 42, fontWeight: '800', color: '#1e3a5f', textAlign: 'center' },
  subtitle: { fontSize: 16, color: '#5a6b7d', textAlign: 'center', marginBottom: 32 },
  input: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#dde4ec',
    fontSize: 16,
  },
  button: {
    backgroundColor: '#1e3a5f',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  bioButton: { marginTop: 16, alignItems: 'center' },
  bioText: { color: '#1e3a5f', fontSize: 15 },
  bioRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 24, alignItems: 'center' },
  bioLabel: { color: '#5a6b7d', fontSize: 14 },
  error: { color: '#c0392b', textAlign: 'center', marginBottom: 8 },
});
