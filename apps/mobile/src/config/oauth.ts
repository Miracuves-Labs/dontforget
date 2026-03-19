export type OAuthEnvironment = 'development' | 'production';
export type OAuthProvider = 'apple' | 'google';
export type MobilePlatform = 'ios' | 'android';

export interface GoogleOAuthConfig {
  provider: 'google';
  scopes: string[];
  redirectUri: string;
  clientIds: {
    ios: string;
    android: string;
    web: string;
  };
}

export interface AppleOAuthConfig {
  provider: 'apple';
  scopes: string[];
  redirectUri: string;
  serviceId: string;
  bundleId: string;
  ios: {
    useNativeSignIn: boolean;
  };
  android: {
    useWebFlow: boolean;
  };
}

export interface OAuthConfig {
  environment: OAuthEnvironment;
  google: GoogleOAuthConfig;
  apple: AppleOAuthConfig;
}

const GOOGLE_SCOPES = ['openid', 'email', 'profile'];
const APPLE_SCOPES = ['name', 'email'];

const DEVELOPMENT_OAUTH_CONFIG: OAuthConfig = {
  environment: 'development',
  google: {
    provider: 'google',
    scopes: GOOGLE_SCOPES,
    redirectUri: 'dontforget://auth/google/callback',
    clientIds: {
      ios: 'REPLACE_DEV_GOOGLE_IOS_CLIENT_ID.apps.googleusercontent.com',
      android:
        'REPLACE_DEV_GOOGLE_ANDROID_CLIENT_ID.apps.googleusercontent.com',
      web: 'REPLACE_DEV_GOOGLE_WEB_CLIENT_ID.apps.googleusercontent.com',
    },
  },
  apple: {
    provider: 'apple',
    scopes: APPLE_SCOPES,
    redirectUri: 'dontforget://auth/apple/callback',
    serviceId: 'com.example.dontforget.service.dev',
    bundleId: 'com.example.dontforget.dev',
    ios: {
      useNativeSignIn: true,
    },
    android: {
      useWebFlow: true,
    },
  },
};

const PRODUCTION_OAUTH_CONFIG: OAuthConfig = {
  environment: 'production',
  google: {
    provider: 'google',
    scopes: GOOGLE_SCOPES,
    redirectUri: 'dontforget://auth/google/callback',
    clientIds: {
      ios: 'REPLACE_PROD_GOOGLE_IOS_CLIENT_ID.apps.googleusercontent.com',
      android:
        'REPLACE_PROD_GOOGLE_ANDROID_CLIENT_ID.apps.googleusercontent.com',
      web: 'REPLACE_PROD_GOOGLE_WEB_CLIENT_ID.apps.googleusercontent.com',
    },
  },
  apple: {
    provider: 'apple',
    scopes: APPLE_SCOPES,
    redirectUri: 'dontforget://auth/apple/callback',
    serviceId: 'com.example.dontforget.service',
    bundleId: 'com.example.dontforget',
    ios: {
      useNativeSignIn: true,
    },
    android: {
      useWebFlow: true,
    },
  },
};

export const OAUTH_CONFIG: OAuthConfig = __DEV__
  ? DEVELOPMENT_OAUTH_CONFIG
  : PRODUCTION_OAUTH_CONFIG;

export const getGoogleClientIdForPlatform = (
  platform: MobilePlatform,
): string => {
  return OAUTH_CONFIG.google.clientIds[platform];
};

export const getOAuthScopes = (provider: OAuthProvider): string[] => {
  return provider === 'google'
    ? OAUTH_CONFIG.google.scopes
    : OAUTH_CONFIG.apple.scopes;
};
