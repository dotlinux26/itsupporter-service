import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { authApi } from '../api/client';
import type { User } from '../types';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<any>;
  login2FA: (tempToken: string, code: string, rememberMe?: boolean) => Promise<User>;
  register: (name: string, email: string, password: string, phone: string | undefined, termsAccepted: boolean) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  isAuthenticated: boolean;
  hasRole: (roles: string[]) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const response = await authApi.me();
      setUser(response.data.data);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const handleExpiredSession = () => {
      setUser(null);
      setLoading(false);
    };
    window.addEventListener('auth:session-expired', handleExpiredSession);
    return () => window.removeEventListener('auth:session-expired', handleExpiredSession);
  }, []);

  const login = async (email: string, password: string, rememberMe?: boolean): Promise<any> => {
    const response = await authApi.login(email, password, rememberMe);
    const resData = response.data.data;
    if (resData?.require2FA) {
      return resData;
    }
    if (resData?.id) {
      sessionStorage.removeItem(`recovery_prompt_dismissed_${resData.id}`);
    }
    setUser(resData);
    return resData;
  };

  const login2FA = async (tempToken: string, code: string, rememberMe?: boolean): Promise<User> => {
    const response = await authApi.login2FA(tempToken, code, rememberMe);
    const userData = response.data.data;
    if (userData?.id) {
      sessionStorage.removeItem(`recovery_prompt_dismissed_${userData.id}`);
    }
    setUser(userData);
    return userData;
  };

  const register = async (name: string, email: string, password: string, phone: string | undefined, termsAccepted: boolean): Promise<User> => {
    const response = await authApi.register(name, email, password, phone, termsAccepted);
    const userData = response.data.data;
    if (userData?.id) {
      sessionStorage.removeItem(`recovery_prompt_dismissed_${userData.id}`);
    }
    setUser(userData);
    return userData;
  };

  const logout = async () => {
    try {
      Object.keys(sessionStorage).forEach((key) => {
        if (key.startsWith('recovery_prompt_dismissed_')) {
          sessionStorage.removeItem(key);
        }
      });
    } catch {}
    await authApi.logout();
    setUser(null);
  };

  const hasRole = (roles: string[]) => {
    if (!user) return false;
    return roles.includes(user.role);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        login2FA,
        register,
        logout,
        refreshUser,
        isAuthenticated: !!user,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}