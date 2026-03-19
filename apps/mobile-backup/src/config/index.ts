import { CONFIG as DevelopmentConfig } from './development';
import { CONFIG as ProductionConfig } from './production';

// Get the appropriate configuration based on environment
export const getConfig = () => {
  return __DEV__ ? DevelopmentConfig : ProductionConfig;
};

export const CONFIG = getConfig();

// Type definitions for configuration
export type AppConfig = typeof CONFIG;

// Feature flag helpers
export const isFeatureEnabled = (feature: keyof typeof CONFIG.FEATURES): boolean => {
  return CONFIG.FEATURES[feature];
};

// Environment helpers
export const isDevelopment = (): boolean => CONFIG.ENVIRONMENT === 'development';
export const isProduction = (): boolean => CONFIG.ENVIRONMENT === 'production';

// API helpers
export const getApiUrl = (endpoint: string): string => {
  return `${CONFIG.API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
};

export default CONFIG;