import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import { loginWithGoogleTokens } from '../api/driveProvider';
import { getAccessToken, clearTokens } from '../storage/secure';
import { clearDriveData, refreshDriveData } from '../drive/dataStore';
import type { Branch, Organization } from '../types';

interface AuthState {
  ready: boolean;
  authed: boolean;
  organization: Organization | null;
  branches: Branch[];
  selectedBranchId: string;
  setSelectedBranchId: (id: string) => void;
  loginWithGoogle: (accessToken: string, refreshToken?: string) => Promise<{ ok: boolean; message?: string }>;
  logout: () => Promise<void>;
  refreshOrg: () => Promise<void>;
  syncFromDrive: () => Promise<{ ok: boolean; message?: string }>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState('ALL');

  async function refreshOrg() {
    const orgRes = await api.organization();
    const brRes = await api.branches();
    if (orgRes.ok && orgRes.data) setOrganization(orgRes.data as Organization);
    if (brRes.ok && brRes.data) setBranches(brRes.data as Branch[]);
  }

  useEffect(() => {
    (async () => {
      const token = await getAccessToken();
      if (token) {
        try {
          await refreshDriveData();
          setAuthed(true);
          await refreshOrg();
        } catch {
          await clearTokens();
          clearDriveData();
        }
      }
      setReady(true);
    })();
  }, []);

  const loginWithGoogle = async (accessToken: string, refreshToken?: string) => {
    try {
      await loginWithGoogleTokens(accessToken, refreshToken);
      setAuthed(true);
      await refreshOrg();
      return { ok: true };
    } catch (e) {
      return { ok: false, message: (e as Error).message || 'فشل الاتصال بـ Drive' };
    }
  };

  const syncFromDrive = async () => {
    try {
      await refreshDriveData();
      await refreshOrg();
      return { ok: true };
    } catch (e) {
      return { ok: false, message: (e as Error).message || 'فشل التحديث' };
    }
  };

  const logout = async () => {
    await api.logout();
    clearDriveData();
    setAuthed(false);
    setOrganization(null);
    setBranches([]);
    setSelectedBranchId('ALL');
  };

  const value = useMemo(
    () => ({
      ready,
      authed,
      organization,
      branches,
      selectedBranchId,
      setSelectedBranchId,
      loginWithGoogle,
      logout,
      refreshOrg,
      syncFromDrive,
    }),
    [ready, authed, organization, branches, selectedBranchId],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth outside provider');
  return ctx;
}
