import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import { getAccessToken } from '../storage/secure';
import type { Branch, Organization } from '../types';

interface AuthState {
  ready: boolean;
  authed: boolean;
  organization: Organization | null;
  branches: Branch[];
  selectedBranchId: string;
  setSelectedBranchId: (id: string) => void;
  login: (u: string, p: string) => Promise<{ ok: boolean; message?: string }>;
  logout: () => Promise<void>;
  refreshOrg: () => Promise<void>;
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
        setAuthed(true);
        await refreshOrg();
      }
      setReady(true);
    })();
  }, []);

  const login = async (username: string, password: string) => {
    const res = await api.login(username, password);
    if (!res.ok) return { ok: false, message: res.message || 'فشل الدخول' };
    setAuthed(true);
    await refreshOrg();
    return { ok: true };
  };

  const logout = async () => {
    await api.logout();
    await api.clearSession();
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
      login,
      logout,
      refreshOrg,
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
