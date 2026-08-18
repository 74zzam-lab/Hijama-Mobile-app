import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

const ACCESS_KEY = 'tdw_owner_access';
const REFRESH_KEY = 'tdw_owner_refresh';
const BIOMETRIC_KEY = 'tdw_owner_biometric';

async function safeGet(key: string): Promise<string | null> {
  try {
    const v = await SecureStore.getItemAsync(key);
    if (v != null) return v;
  } catch {
    /* fall through to AsyncStorage */
  }
  try {
    return await AsyncStorage.getItem(key);
  } catch {
    return null;
  }
}

async function safeSet(key: string, value: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(key, value);
    return;
  } catch {
    /* fall through */
  }
  await AsyncStorage.setItem(key, value);
}

async function safeDelete(key: string): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    /* ignore */
  }
  try {
    await AsyncStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

export async function saveTokens(access: string, refresh: string) {
  await safeSet(ACCESS_KEY, access);
  await safeSet(REFRESH_KEY, refresh);
}

export async function getAccessToken() {
  return safeGet(ACCESS_KEY);
}

export async function getRefreshToken() {
  return safeGet(REFRESH_KEY);
}

export async function clearTokens() {
  await safeDelete(ACCESS_KEY);
  await safeDelete(REFRESH_KEY);
}

export async function setBiometricEnabled(enabled: boolean) {
  await safeSet(BIOMETRIC_KEY, enabled ? '1' : '0');
}

export async function isBiometricEnabled() {
  return (await safeGet(BIOMETRIC_KEY)) === '1';
}
