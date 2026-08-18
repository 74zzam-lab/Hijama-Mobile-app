import AsyncStorage from '@react-native-async-storage/async-storage';
import { discoverClinic, loadFullSnapshot, type ClinicContext } from './discovery';
import type { ClinicSnapshot } from './aggregator';
import { getValidAccessToken } from './googleAuth';

const CENTER_KEY = 'tdw_drive_center_id';

let context: ClinicContext | null = null;
let snapshot: ClinicSnapshot | null = null;
let generatedAt: string | null = null;
let loading = false;

export function getClinicContext() {
  return context;
}

export function getSnapshot() {
  return snapshot;
}

export function getGeneratedAt() {
  return generatedAt;
}

export function isDataReady() {
  return context !== null && snapshot !== null;
}

export async function getSavedCenterId(): Promise<string | null> {
  return AsyncStorage.getItem(CENTER_KEY);
}

export async function saveCenterId(centerId: string) {
  await AsyncStorage.setItem(CENTER_KEY, centerId);
}

export async function refreshDriveData(forceCenterId?: string): Promise<void> {
  if (loading) return;
  loading = true;
  try {
    const accessToken = await getValidAccessToken();
    if (!accessToken) throw new Error('غير مسجل — سجّل دخول Google');

    const preferred = forceCenterId || (await getSavedCenterId()) || undefined;
    context = await discoverClinic(accessToken, preferred);
    await saveCenterId(context.centerId);
    snapshot = await loadFullSnapshot(accessToken, context);
    generatedAt = new Date().toISOString();
  } finally {
    loading = false;
  }
}

export function clearDriveData() {
  context = null;
  snapshot = null;
  generatedAt = null;
}
