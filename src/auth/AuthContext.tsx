import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { fetchCurrentUser, login as loginRequest } from '../api/auth';
import { clearToken, getToken, setToken } from './tokenStorage';
import { CurrentUser } from '../types/auth';

interface AuthContextValue {
  user: CurrentUser | null;
  isBootstrapping: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);

  useEffect(() => {
    (async () => {
      const token = await getToken();
      if (token) {
        try {
          setUser(await fetchCurrentUser());
        } catch {
          await clearToken();
        }
      }
      setIsBootstrapping(false);
    })();
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isBootstrapping,
      async login(username: string, password: string) {
        const response = await loginRequest(username, password);
        await setToken(response.access_token);
        setUser(await fetchCurrentUser());
      },
      async logout() {
        await clearToken();
        setUser(null);
      },
    }),
    [user, isBootstrapping],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
