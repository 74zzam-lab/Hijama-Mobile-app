import { Stack } from 'expo-router';
import { AuthProvider } from '../src/auth/AuthContext';
import { StatusBar } from 'expo-status-bar';
import { I18nManager } from 'react-native';

I18nManager.allowRTL(true);
I18nManager.forceRTL(true);

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="report-revenue" options={{ headerShown: true, title: 'الإيرادات' }} />
        <Stack.Screen name="report-customers" options={{ headerShown: true, title: 'العملاء' }} />
        <Stack.Screen name="report-sessions" options={{ headerShown: true, title: 'الجلسات' }} />
        <Stack.Screen name="report-appointments" options={{ headerShown: true, title: 'الحجوزات' }} />
        <Stack.Screen name="report-employees" options={{ headerShown: true, title: 'الموظفين' }} />
        <Stack.Screen name="report-inventory" options={{ headerShown: true, title: 'المخزون' }} />
        <Stack.Screen name="devices" options={{ headerShown: true, title: 'الأجهزة' }} />
        <Stack.Screen name="license" options={{ headerShown: true, title: 'الترخيص' }} />
      </Stack>
    </AuthProvider>
  );
}
