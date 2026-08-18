import { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Switch,
  TextInput,
} from 'react-native';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import * as LocalAuthentication from 'expo-local-authentication';
import Constants from 'expo-constants';
import { useAuth } from '../src/auth/AuthContext';
import { getAccessToken, isBiometricEnabled, setBiometricEnabled } from '../src/storage/secure';
import { DRIVE_SCOPES, GOOGLE_WEB_CLIENT_ID } from '../src/drive/googleAuth';
import { saveCenterId } from '../src/drive/dataStore';
import { BootScreen } from '../src/components/BootScreen';

try {
  WebBrowser.maybeCompleteAuthSession();
} catch {
  /* ignore */
}

function GoogleLoginPanel({
  centerIdHint,
  enableBio,
  onError,
}: {
  centerIdHint: string;
  enableBio: boolean;
  onError: (msg: string) => void;
}) {
  const { loginWithGoogle } = useAuth();
  const [loading, setLoading] = useState(false);

  const [request, response, promptAsync] = Google.useAuthRequest({
    webClientId: GOOGLE_WEB_CLIENT_ID,
    scopes: DRIVE_SCOPES,
    extraParams: { access_type: 'offline', prompt: 'consent' },
  });

  useEffect(() => {
    if (response?.type !== 'success') return;
    const accessToken = response.authentication?.accessToken;
    if (!accessToken) {
      onError('لم يتم الحصول على رمز Google');
      setLoading(false);
      return;
    }
    (async () => {
      try {
        if (centerIdHint.trim()) await saveCenterId(centerIdHint.trim());
        const res = await loginWithGoogle(accessToken, response.authentication?.refreshToken);
        setLoading(false);
        if (!res.ok) {
          onError(res.message || 'فشل الدخول');
          return;
        }
        if (enableBio) await setBiometricEnabled(true);
        router.replace('/(tabs)/index');
      } catch (e) {
        setLoading(false);
        onError((e as Error).message || 'فشل الدخول');
      }
    })();
  }, [response]);

  const onGoogleLogin = async () => {
    setLoading(true);
    onError('');
    if (!request) {
      onError('جاري تجهيز Google...');
      setLoading(false);
      return;
    }
    try {
      const result = await promptAsync();
      if (result?.type !== 'success') {
        setLoading(false);
        if (result?.type === 'error') onError('فشل تسجيل Google');
      }
    } catch (e) {
      setLoading(false);
      onError((e as Error).message || 'فشل فتح Google');
    }
  };

  return (
    <TouchableOpacity style={styles.button} onPress={onGoogleLogin} disabled={loading}>
      {loading ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <Text style={styles.buttonText}>تسجيل الدخول بحساب Google</Text>
      )}
    </TouchableOpacity>
  );
}

export default function LoginScreen() {
  const [error, setError] = useState('');
  const [enableBio, setEnableBio] = useState(false);
  const [centerIdHint, setCenterIdHint] = useState('');
  const [showGoogle, setShowGoogle] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setShowGoogle(true), 300);
    return () => clearTimeout(t);
  }, []);

  const onBiometric = async () => {
    try {
      const enabled = await isBiometricEnabled();
      const token = await getAccessToken();
      if (!enabled || !token) {
        setError('فعّل البصمة بعد تسجيل دخول ناجح');
        return;
      }
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'فتح تداوي Owner',
      });
      if (result.success) router.replace('/(tabs)/index');
    } catch {
      setError('البصمة غير متاحة على هذا الجهاز');
    }
  };

  if (!showGoogle) {
    return <BootScreen label="جاري تجهيز التطبيق..." />;
  }

  return (
    <View style={styles.container}>
      <Text style={styles.logo}>تداوي</Text>
      <Text style={styles.subtitle}>اقرأ بيانات عيادتك مباشرة من Google Drive</Text>
      <Text style={styles.hint}>
        استخدم نفس حساب Google المربوط على كمبيوتر العيادة — بدون سيرفر وبدون API
      </Text>

      <TextInput
        style={styles.input}
        placeholder="معرّف المؤسسة (اختياري) مثل NJR-CLINIC-..."
        placeholderTextColor="#8899aa"
        value={centerIdHint}
        onChangeText={setCenterIdHint}
        autoCapitalize="none"
        textAlign="right"
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <GoogleLoginPanel centerIdHint={centerIdHint} enableBio={enableBio} onError={setError} />

      <TouchableOpacity style={styles.bioButton} onPress={onBiometric}>
        <Text style={styles.bioText}>استخدام البصمة</Text>
      </TouchableOpacity>

      <View style={styles.bioRow}>
        <Text style={styles.bioLabel}>تفعيل البصمة بعد الدخول</Text>
        <Switch value={enableBio} onValueChange={setEnableBio} />
      </View>

      <Text style={styles.footer}>
        الإصدار {Constants.expoConfig?.version || '1.0.3'} · مصدر البيانات: Drive
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, justifyContent: 'center', backgroundColor: '#f4f7fb' },
  logo: { fontSize: 42, fontWeight: '800', color: '#1e3a5f', textAlign: 'center' },
  subtitle: { fontSize: 16, color: '#5a6b7d', textAlign: 'center', marginBottom: 8 },
  hint: { fontSize: 13, color: '#8899aa', textAlign: 'center', marginBottom: 24, lineHeight: 20 },
  input: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#dde4ec',
    fontSize: 15,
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
  footer: { marginTop: 32, textAlign: 'center', color: '#aab4c0', fontSize: 12 },
});
