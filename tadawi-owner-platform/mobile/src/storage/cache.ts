import AsyncStorage from '@react-native-async-storage/async-storage';

const CACHE_PREFIX = 'tdw_cache_';

export async function cacheSet(key: string, data: unknown, generatedAt: string) {
  await AsyncStorage.setItem(
    CACHE_PREFIX + key,
    JSON.stringify({ data, generatedAt, cachedAt: new Date().toISOString() }),
  );
}

export async function cacheGet<T>(key: string): Promise<{ data: T; generatedAt: string; cachedAt: string } | null> {
  const raw = await AsyncStorage.getItem(CACHE_PREFIX + key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as { data: T; generatedAt: string; cachedAt: string };
  } catch {
    return null;
  }
}

export async function cacheClear() {
  const keys = await AsyncStorage.getAllKeys();
  await AsyncStorage.multiRemove(keys.filter((k) => k.startsWith(CACHE_PREFIX)));
}
