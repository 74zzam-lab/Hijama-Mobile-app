import 'react-native-gesture-handler';
import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { I18nManager } from 'react-native';
import { AuthProvider } from '../src/auth/AuthContext';
import { ErrorBoundary } from '../src/components/ErrorBoundary';

SplashScreen.preventAutoHideAsync().catch(() => {});

try {
  I18nManager.allowRTL(true);
  if (!I18nManager.isRTL) {
    I18nManager.forceRTL(true);
  }
} catch {
  /* RTL setup is best-effort */
}

export default function RootLayout() {
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ErrorBoundary>
          <AuthProvider>
            <StatusBar style="dark" />
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#f4f7fb' } }}>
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
        </ErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
