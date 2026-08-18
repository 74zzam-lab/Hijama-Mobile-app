import Constants from 'expo-constants';

/** Drive-direct mode — no backend API URL required. */
export const DATA_MODE =
  (Constants.expoConfig?.extra?.dataMode as string) || process.env.EXPO_PUBLIC_DATA_MODE || 'drive';

export const GOOGLE_WEB_CLIENT_ID =
  (Constants.expoConfig?.extra?.googleWebClientId as string) ||
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ||
  '393099979986-nbt694pvof6bs7nslnug3ndh1k75mvfo.apps.googleusercontent.com';
