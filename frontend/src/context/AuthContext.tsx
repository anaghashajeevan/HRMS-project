import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { authApi } from '../api/auth';
import type { UserProfile, LoginPayload } from '../types/auth';

interface AuthContextType {
  user: UserProfile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (payload: LoginPayload) => Promise<void>;
  loginWithNexus: (code: string, state: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const bootstrap = async () => {
      const token = sessionStorage.getItem('access_token');
      if (!token) {
        setIsLoading(false);
        return;
      }
      try {
        const me = await authApi.me();
        setUser(me);
      } catch {
        sessionStorage.clear();
      } finally {
        setIsLoading(false);
      }
    };
    bootstrap();
  }, []);

  const login = async (payload: LoginPayload) => {
    const res = await authApi.login(payload);
    sessionStorage.removeItem('hrms_sso_signed_out');
    sessionStorage.setItem('access_token', res.access);
    sessionStorage.setItem('refresh_token', res.refresh);
    sessionStorage.setItem('user', JSON.stringify(res.user));
    setUser(res.user);
  };

  const loginWithNexus = async (code: string, state: string) => {
    const res = await authApi.loginWithNexus(code, state);
    sessionStorage.removeItem('hrms_sso_signed_out');
    sessionStorage.setItem('access_token', res.access);
    sessionStorage.setItem('refresh_token', res.refresh);
    sessionStorage.setItem('user', JSON.stringify(res.user));
    setUser(res.user);
  };

  const logout = async () => {
    const refresh = sessionStorage.getItem('refresh_token');
    try {
      if (refresh) await authApi.logout(refresh);
    } catch {
      // ignore
    } finally {
      // Keep the user signed out instead of immediately reusing an active
      // Nexus browser session when the app navigates to /login.
      sessionStorage.clear();
      sessionStorage.setItem('hrms_sso_signed_out', 'true');
      setUser(null);
      // A CRM logout returns to the central NexusOne applications workspace.
      // Do not use the callback-only Company Portal URL here.
      window.location.replace(window.location.origin);
    }
  };

  const refreshUser = async () => {
    const me = await authApi.me();
    setUser(me);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        login,
        loginWithNexus,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
