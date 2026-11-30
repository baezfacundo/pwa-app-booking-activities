import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { User } from '../interfaces/UserManagementInterfaces';
import { authService } from '../services/authService';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  setAuthenticatedUser: (user: User | null) => void;
  logout: () => Promise<void>;
  clearAuthenticatedUser: () => void;
}

const AUTH_USER_STORAGE_KEY = 'authenticatedUser';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function isValidUser(candidate: unknown): candidate is User {
  if (!candidate || typeof candidate !== 'object') {
    return false;
  }

  const user = candidate as Partial<User>;
  return typeof user.id === 'string'
    && typeof user.email === 'string'
    && typeof user.firstName === 'string'
    && typeof user.lastName === 'string'
    && typeof user.role === 'string';
}

function normalizeUser(candidate: unknown): User | null {
  return isValidUser(candidate) ? candidate : null;
}

function loadStoredUser(): User | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const storedUser = sessionStorage.getItem(AUTH_USER_STORAGE_KEY);

    if (!storedUser) {
      return null;
    }

    return normalizeUser(JSON.parse(storedUser));
  } catch (error) {
    console.error('Failed to load authenticated user from session storage:', error);
    return null;
  }
}

function persistUser(user: User | null): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    if (user) {
      sessionStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(user));
      return;
    }

    sessionStorage.removeItem(AUTH_USER_STORAGE_KEY);
  } catch (error) {
    console.error('Failed to persist authenticated user in session storage:', error);
  }
}

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(() => loadStoredUser());

  const setAuthenticatedUser = useCallback((nextUser: User | null) => {
    const normalizedUser = normalizeUser(nextUser);
    setUser(normalizedUser);
    persistUser(normalizedUser);
  }, []);

  const clearAuthenticatedUser = useCallback(() => {
    setAuthenticatedUser(null);
  }, [setAuthenticatedUser]);

  const logout = useCallback(async () => {
    await authService.logoutAsync();
    clearAuthenticatedUser();
  }, [clearAuthenticatedUser]);

  useEffect(() => authService.subscribeToLogout(clearAuthenticatedUser), [clearAuthenticatedUser]);

  const value = useMemo<AuthContextType>(() => ({
    user,
    isAuthenticated: user !== null,
    setAuthenticatedUser,
    logout,
    clearAuthenticatedUser,
  }), [clearAuthenticatedUser, logout, setAuthenticatedUser, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);

  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }

  return context;
}