import { authorize } from 'react-native-app-auth';
import { ApiService } from './api';
import { SyncService } from './SyncService';

export enum AuthProvider {
  APPLE = 'apple',
  GOOGLE = 'google',
}

export interface AuthResult {
  success: boolean;
  data?: {
    token: string;
    user: any;
    expiresAt: string;
  };
  error?: string;
}

const APPLE_OAUTH_CONFIG = {
  issuer: 'https://appleid.apple.com',
  clientId: 'com.dontforget.app',
  redirectUrl: 'com.dontforget.app://oauth/callback',
  scopes: ['name', 'email'],
};

const GOOGLE_OAUTH_CONFIG = {
  issuer: 'https://accounts.google.com',
  clientId: '',
  redirectUrl: 'com.dontforget.app:/oauth/callback',
  scopes: ['openid', 'profile', 'email'],
};

export class AuthService {
  private static instance: AuthService;
  private authToken: string | null = null;
  private currentUser: any = null;

  private constructor() {}

  static getInstance(): AuthService {
    if (!AuthService.instance) {
      AuthService.instance = new AuthService();
    }
    return AuthService.instance;
  }

  /**
   * Perform full Apple OAuth flow using react-native-app-auth,
   * then exchange the idToken with our backend.
   */
  async performAppleSignIn(): Promise<AuthResult> {
    try {
      const result = await authorize(APPLE_OAUTH_CONFIG);
      if (!result.idToken) {
        return { success: false, error: 'Apple Sign In did not return an ID token' };
      }
      return this.signIn(AuthProvider.APPLE, result.idToken);
    } catch (error: any) {
      // User cancelled the OAuth flow — not an error worth alerting
      if (error?.code === 'user cancelled' || error?.message?.includes('cancelled')) {
        return { success: false, error: 'cancelled' };
      }
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Apple Sign In failed',
      };
    }
  }

  /**
   * Perform full Google OAuth flow using react-native-app-auth,
   * then exchange the idToken with our backend.
   */
  async performGoogleSignIn(): Promise<AuthResult> {
    try {
      const result = await authorize(GOOGLE_OAUTH_CONFIG);
      if (!result.idToken) {
        return { success: false, error: 'Google Sign In did not return an ID token' };
      }
      return this.signIn(AuthProvider.GOOGLE, result.idToken);
    } catch (error: any) {
      if (error?.code === 'user cancelled' || error?.message?.includes('cancelled')) {
        return { success: false, error: 'cancelled' };
      }
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Google Sign In failed',
      };
    }
  }

  /**
   * Legacy token-based methods kept for backward compatibility / testing.
   */
  async signInWithApple(appleToken: string): Promise<AuthResult> {
    return this.signIn(AuthProvider.APPLE, appleToken);
  }

  async signInWithGoogle(googleToken: string): Promise<AuthResult> {
    return this.signIn(AuthProvider.GOOGLE, googleToken);
  }

  private async signIn(provider: AuthProvider, token: string): Promise<AuthResult> {
    try {
      const response = await ApiService.request('/auth/session', {
        method: 'POST',
        body: JSON.stringify({
          provider,
          token,
        }),
      });

      const result = await response.json();

      if (response.ok && result.success) {
        this.authToken = result.data.token;
        this.currentUser = result.data.user;

        const syncService = SyncService.getInstance();
        if (this.authToken) {
          syncService.setAuthToken(this.authToken);
        }

        return {
          success: true,
          data: result.data,
        };
      } else {
        return {
          success: false,
          error: result.message || 'Authentication failed',
        };
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Network error',
      };
    }
  }

  getAuthToken(): string | null {
    return this.authToken;
  }

  getCurrentUser(): any {
    return this.currentUser;
  }

  isAuthenticated(): boolean {
    return this.authToken !== null;
  }

  signOut(): void {
    this.authToken = null;
    this.currentUser = null;

    const syncService = SyncService.getInstance();
    syncService.setAuthToken('');
  }
}
