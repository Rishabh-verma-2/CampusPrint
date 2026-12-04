import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authApi } from '../api/authApi';
import { setAuthTokens, clearAuthTokens } from '../utils/authStorage';
import type { User } from '../types';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<User | null>;
  studentQuickAccess: (identifier: string, name?: string) => Promise<{ user: User; isReturning: boolean }>;
  logout: () => Promise<void>;
  refetch: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const queryClient = useQueryClient();

  const fetchMe = useCallback(async () => {
    try {
      const res = await authApi.getMe();
      setUser(res.data.data?.user ?? null);
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 401 || status === 403 || status === 404) {
        clearAuthTokens();
      }
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  const login = async (email: string, password: string) => {
    const res = await authApi.login({ email, password });
    const { user: u, accessToken, refreshToken } = res.data.data;
    setAuthTokens({ accessToken, refreshToken });
    queryClient.clear();
    setUser(u ?? null);
    return u ?? null;
  };

  const studentQuickAccess = async (identifier: string, name?: string) => {
    const res = await authApi.studentSession({ identifier, name });
    const { user: u, isReturning, accessToken, refreshToken } = res.data.data;
    setAuthTokens({ accessToken, refreshToken });
    queryClient.clear();
    setUser(u);
    try {
      localStorage.setItem('campusprint_student_id', identifier);
      if (u.name) localStorage.setItem('campusprint_student_name', u.name);
    } catch {
      // ignore
    }
    return { user: u, isReturning };
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Proceed with local sign-out even if network call fails
    } finally {
      clearAuthTokens();
      queryClient.clear();
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        login,
        studentQuickAccess,
        logout,
        refetch: fetchMe,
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
