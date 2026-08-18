import Constants from 'expo-constants';
import { getAccessToken, getRefreshToken, saveTokens } from '../storage/secure';

export const GOOGLE_WEB_CLIENT_ID =
  (Constants.expoConfig?.extra?.googleWebClientId as string) ||
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ||
  '393099979986-nbt694pvof6bs7nslnug3ndh1k75mvfo.apps.googleusercontent.com';

export const DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive.readonly',
  'openid',
  'profile',
  'email',
];

export async function refreshGoogleToken(refreshToken: string): Promise<string | null> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: GOOGLE_WEB_CLIENT_ID,
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    }),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { access_token?: string; refresh_token?: string };
  if (!json.access_token) return null;
  await saveTokens(json.access_token, json.refresh_token || refreshToken);
  return json.access_token;
}

export async function getValidAccessToken(): Promise<string | null> {
  const access = await getAccessToken();
  if (access) return access;

  const refresh = await getRefreshToken();
  if (!refresh) return null;
  return refreshGoogleToken(refresh);
}
