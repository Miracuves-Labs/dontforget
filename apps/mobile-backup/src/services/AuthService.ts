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
        
        // Set auth token in sync service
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
    
    // Clear auth token from sync service
    const syncService = SyncService.getInstance();
    syncService.setAuthToken('');
  }
}