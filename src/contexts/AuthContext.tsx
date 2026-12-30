import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/src/lib/supabase/client';
import {
  fetchMemberBusiness,
  fetchOwnedBusiness,
  fetchUserPreferences,
  fetchUserProfile,
  fetchUserRoles,
} from '@/src/services/accountService';
import {
  getLocalSessionUserId,
  getLocalUserSummary,
  localLogout,
  subscribeLocalDb,
} from '@/src/services/localDb';
import { useTheme } from '@/src/contexts/ThemeContext';
import type { AppRole, Business, Profile, UserPreferences } from '@/src/types/database';

export interface AppUser {
  id: string;
  email: string;
  email_confirmed_at: string | null;
  created_at: string;
}

interface AuthContextValue {
  isConfigured: boolean;
  isLocalMode: boolean;
  session: Session | null;
  user: AppUser | null;
  profile: Profile | null;
  roles: AppRole[];
  business: Business | null;
  preferences: UserPreferences | null;
  loading: boolean;
  error: string | null;
  refreshAccount: () => Promise<void>;
  signOut: () => Promise<void>;
  hasRole: (role: AppRole) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { setTheme, setLanguage } = useTheme();
  const isLocalMode = !isSupabaseConfigured;

  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<AppUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [business, setBusiness] = useState<Business | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadLocalAccount = useCallback(() => {
    const uid = getLocalSessionUserId();
    if (!uid) {
      setUser(null);
      setProfile(null);
      setRoles([]);
      setBusiness(null);
      setPreferences(null);
      setError(null);
      setLoading(false);
      return;
    }
    const summary = getLocalUserSummary(uid);
    if (!summary) {
      localLogout();
      setUser(null);
      setProfile(null);
      setRoles([]);
      setBusiness(null);
      setPreferences(null);
      setLoading(false);
      return;
    }
    setUser({
      id: summary.user.id,
      email: summary.user.email,
      email_confirmed_at: summary.user.email_confirmed_at,
      created_at: summary.user.created_at,
    });
    setProfile(summary.profile);
    setRoles(summary.roles);
    setBusiness(summary.business);
    setPreferences(summary.preferences);
    if (summary.preferences) {
      setTheme(summary.preferences.theme);
      setLanguage(summary.preferences.language);
    }
    setError(null);
    setLoading(false);
  }, [setTheme, setLanguage]);

  const loadSupabaseAccount = useCallback(
    async (activeUser: User | null) => {
      if (!activeUser || !supabase) {
        setUser(null);
        setProfile(null);
        setRoles([]);
        setBusiness(null);
        setPreferences(null);
        setError(null);
        return;
      }

      setUser({
        id: activeUser.id,
        email: activeUser.email || '',
        email_confirmed_at: activeUser.email_confirmed_at || null,
        created_at: activeUser.created_at,
      });

      try {
        setError(null);
        const [nextProfile, nextRoles, nextPrefs] = await Promise.all([
          fetchUserProfile(activeUser.id),
          fetchUserRoles(activeUser.id),
          fetchUserPreferences(activeUser.id),
        ]);
        setProfile(nextProfile);
        setRoles(nextRoles);
        setPreferences(nextPrefs);
        if (nextPrefs) {
          setTheme(nextPrefs.theme);
          setLanguage(nextPrefs.language);
        }
        if (nextRoles.includes('business_owner')) {
          const owned = await fetchOwnedBusiness(activeUser.id);
          setBusiness(owned);
        } else if (nextRoles.includes('staff')) {
          const memberBiz = await fetchMemberBusiness(activeUser.id);
          setBusiness(memberBiz);
        } else {
          setBusiness(null);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load your account details.');
      }
    },
    [setTheme, setLanguage]
  );

  useEffect(() => {
    if (isLocalMode) {
      loadLocalAccount();
      return subscribeLocalDb(loadLocalAccount);
    }

    if (!supabase) return;
    let active = true;

    void supabase.auth.getSession().then(async ({ data, error: sessionErr }) => {
      if (!active) return;
      if (sessionErr) {
        setError('Your session could not be verified. Please sign in again.');
      }
      const initialSession = data?.session ?? null;
      setSession(initialSession);
      await loadSupabaseAccount(initialSession?.user ?? null);
      if (active) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      void loadSupabaseAccount(nextSession?.user ?? null);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [isLocalMode, loadLocalAccount, loadSupabaseAccount]);

  const refreshAccount = useCallback(async () => {
    if (isLocalMode) {
      loadLocalAccount();
      return;
    }
    if (!supabase) return;
    const { data } = await supabase.auth.getUser();
    await loadSupabaseAccount(data.user ?? null);
  }, [isLocalMode, loadLocalAccount, loadSupabaseAccount]);

  const signOut = useCallback(async () => {
    if (isLocalMode) {
      localLogout();
      setUser(null);
      setProfile(null);
      setRoles([]);
      setBusiness(null);
      setPreferences(null);
      return;
    }
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setProfile(null);
    setRoles([]);
    setBusiness(null);
    setPreferences(null);
  }, [isLocalMode]);

  const hasRole = useCallback((role: AppRole) => roles.includes(role), [roles]);

  return (
    <AuthContext.Provider
      value={{
        isConfigured: isSupabaseConfigured,
        isLocalMode,
        session,
        user,
        profile,
        roles,
        business,
        preferences,
        loading,
        error,
        refreshAccount,
        signOut,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
