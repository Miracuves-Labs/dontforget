import React, { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthService } from '../services/AuthService';
import type { AuthResult } from '../services/AuthService';
import { SyncService } from '../services/SyncService';

interface User {
  id: string;
  email: string;
  name?: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  signInWithApple: (appleToken: string) => Promise<AuthResult>;
  signInWithGoogle: (googleToken: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

const TOKEN_STORAGE_KEY = '@dontforget:auth_token';
const USER_STORAGE_KEY = '@dontforget:user';

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const authService = AuthService.getInstance();
  const syncService = SyncService.getInstance();

  useEffect(() => {
    loadStoredAuth();
  }, []);

  const loadStoredAuth = async () => {
    try {
      const [storedToken, storedUser] = await Promise.all([
        AsyncStorage.getItem(TOKEN_STORAGE_KEY),
        AsyncStorage.getItem(USER_STORAGE_KEY),
      ]);

      if (storedToken && storedUser) {
        setToken(storedToken);
        setUser(JSON.parse(storedUser));
        
        // Set token in services
        syncService.setAuthToken(storedToken);
      }
    } catch (error) {
      console.error('Failed to load stored auth:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const storeAuth = async (authToken: string, userData: User) => {
    try {
      await Promise.all([
        AsyncStorage.setItem(TOKEN_STORAGE_KEY, authToken),
        AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userData)),
      ]);
    } catch (error) {
      console.error('Failed to store auth:', error);
    }
  };

  const clearAuth = async () => {
    try {
      await Promise.all([
        AsyncStorage.removeItem(TOKEN_STORAGE_KEY),
        AsyncStorage.removeItem(USER_STORAGE_KEY),
      ]);
    } catch (error) {
      console.error('Failed to clear auth:', error);
    }
  };

  const handleAuthSuccess = async (result: AuthResult) => {
    if (result.success && result.data) {
      const { token: authToken, user: userData } = result.data;
      
      setToken(authToken);
      setUser(userData);
      
      // Set token in services
      syncService.setAuthToken(authToken);
      
      // Store in AsyncStorage
      await storeAuth(authToken, userData);
    }
    return result;
  };

  const signInWithApple = async (appleToken: string): Promise<AuthResult> => {
    const result = await authService.signInWithApple(appleToken);
    return handleAuthSuccess(result);
  };

  const signInWithGoogle = async (googleToken: string): Promise<AuthResult> => {
    const result = await authService.signInWithGoogle(googleToken);
    return handleAuthSuccess(result);
  };

  const signOut = async () => {
    try {
      // Clear auth state
      setUser(null);
      setToken(null);
      
      // Clear stored auth
      await clearAuth();
      
      // Clear service tokens
      syncService.setAuthToken('');
      
      // Optional: Call logout endpoint
      await authService.signOut();
    } catch (error) {
      console.error('Sign out error:', error);
    }
  };

  const refresh = async () => {
    // Reload auth from storage
    await loadStoredAuth();
  };

  const value: AuthContextType = {
    user,
    token,
    isLoading,
    isAuthenticated: !!user && !!token,
    signInWithApple,
    signInWithGoogle,
    signOut,
    refresh,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};