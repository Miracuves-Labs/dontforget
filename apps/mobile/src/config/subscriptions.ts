export const REVENUECAT_ENTITLEMENTS = {
  PRO: 'pro',
} as const;

export const REVENUECAT_OFFERINGS = {
  DEFAULT: 'default',
  ONBOARDING: 'onboarding',
  WINBACK: 'winback',
} as const;

export const REVENUECAT_PACKAGES = {
  MONTHLY: '$rc_monthly',
  YEARLY: '$rc_annual',
} as const;

export type SubscriptionEnvironment = 'development' | 'production';
export type StorePlatform = 'ios' | 'android';

type ProductGroup = {
  monthly: string;
  yearly: string;
};

type PlatformProducts = {
  ios: ProductGroup;
  android: ProductGroup;
};

type EnvironmentProducts = {
  development: PlatformProducts;
  production: PlatformProducts;
};

export const SUBSCRIPTION_PRODUCT_IDS: EnvironmentProducts = {
  development: {
    ios: {
      monthly: 'dontforget_pro_monthly_dev',
      yearly: 'dontforget_pro_yearly_dev',
    },
    android: {
      monthly: 'dontforget_pro_monthly_dev',
      yearly: 'dontforget_pro_yearly_dev',
    },
  },
  production: {
    ios: {
      monthly: 'dontforget_pro_monthly',
      yearly: 'dontforget_pro_yearly',
    },
    android: {
      monthly: 'dontforget_pro_monthly',
      yearly: 'dontforget_pro_yearly',
    },
  },
};

export const ENTITLEMENT_PRODUCT_MAPPING = {
  [REVENUECAT_ENTITLEMENTS.PRO]: {
    development: [
      SUBSCRIPTION_PRODUCT_IDS.development.ios.monthly,
      SUBSCRIPTION_PRODUCT_IDS.development.ios.yearly,
      SUBSCRIPTION_PRODUCT_IDS.development.android.monthly,
      SUBSCRIPTION_PRODUCT_IDS.development.android.yearly,
    ],
    production: [
      SUBSCRIPTION_PRODUCT_IDS.production.ios.monthly,
      SUBSCRIPTION_PRODUCT_IDS.production.ios.yearly,
      SUBSCRIPTION_PRODUCT_IDS.production.android.monthly,
      SUBSCRIPTION_PRODUCT_IDS.production.android.yearly,
    ],
  },
} as const;

export const OFFERING_CONFIGURATION = {
  [REVENUECAT_OFFERINGS.DEFAULT]: {
    entitlementId: REVENUECAT_ENTITLEMENTS.PRO,
    packages: {
      monthly: REVENUECAT_PACKAGES.MONTHLY,
      yearly: REVENUECAT_PACKAGES.YEARLY,
    },
  },
  [REVENUECAT_OFFERINGS.ONBOARDING]: {
    entitlementId: REVENUECAT_ENTITLEMENTS.PRO,
    packages: {
      monthly: REVENUECAT_PACKAGES.MONTHLY,
      yearly: REVENUECAT_PACKAGES.YEARLY,
    },
  },
  [REVENUECAT_OFFERINGS.WINBACK]: {
    entitlementId: REVENUECAT_ENTITLEMENTS.PRO,
    packages: {
      monthly: REVENUECAT_PACKAGES.MONTHLY,
      yearly: REVENUECAT_PACKAGES.YEARLY,
    },
  },
} as const;

export function getSubscriptionEnvironment(
  isDevelopmentBuild: boolean,
): SubscriptionEnvironment {
  return isDevelopmentBuild ? 'development' : 'production';
}

export function getProductIds(
  environment: SubscriptionEnvironment,
  platform: StorePlatform,
): ProductGroup {
  return SUBSCRIPTION_PRODUCT_IDS[environment][platform];
}

export function getAllProductIds(
  environment: SubscriptionEnvironment,
): string[] {
  const products = SUBSCRIPTION_PRODUCT_IDS[environment];

  return [
    products.ios.monthly,
    products.ios.yearly,
    products.android.monthly,
    products.android.yearly,
  ];
}
