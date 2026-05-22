import Purchases, { LOG_LEVEL } from 'react-native-purchases';
import { Platform } from 'react-native';

type CustomerInfo = Awaited<ReturnType<typeof Purchases.getCustomerInfo>>;
type PurchasesOfferings = Awaited<ReturnType<typeof Purchases.getOfferings>>;
type PurchasesOffering = PurchasesOfferings['all'][string];
type PurchasesPackage = Parameters<typeof Purchases.purchasePackage>[0];

export interface SubscriptionStatus {
  isPro: boolean;
  isActive: boolean;
  expirationDate?: string;
  productIdentifier?: string;
}

export interface SubscriptionResult {
  success: boolean;
  data?: CustomerInfo;
  error?: string;
}

export class SubscriptionService {
  private static instance: SubscriptionService;
  private isInitialized = false;

  private constructor() {}

  static getInstance(): SubscriptionService {
    if (!SubscriptionService.instance) {
      SubscriptionService.instance = new SubscriptionService();
    }
    return SubscriptionService.instance;
  }

  async initialize(apiKey: string): Promise<void> {
    if (this.isInitialized) return;

    try {
      if (Platform.OS === 'ios') {
        await Purchases.configure({ apiKey });
      } else if (Platform.OS === 'android') {
        await Purchases.configure({ apiKey });
      }

      // Set log level for debugging
      await Purchases.setLogLevel(LOG_LEVEL.INFO);
      
      this.isInitialized = true;
    } catch (error) {
      console.error('Failed to initialize RevenueCat:', error);
      throw error;
    }
  }

  async getOfferings(): Promise<{ success: boolean; offerings?: PurchasesOffering[]; error?: string }> {
    try {
      const offerings = await Purchases.getOfferings();
      return {
        success: true,
        offerings: Object.values(offerings.all),
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get offerings',
      };
    }
  }

  async purchasePackage(packageToPurchase: PurchasesPackage): Promise<SubscriptionResult> {
    try {
      const { customerInfo } = await Purchases.purchasePackage(packageToPurchase);
      return {
        success: true,
        data: customerInfo,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Purchase failed',
      };
    }
  }

  async restorePurchases(): Promise<SubscriptionResult> {
    try {
      const customerInfo = await Purchases.restorePurchases();
      return {
        success: true,
        data: customerInfo,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Restore failed',
      };
    }
  }

  async getCustomerInfo(): Promise<{ success: boolean; customerInfo?: CustomerInfo; error?: string }> {
    try {
      const customerInfo = await Purchases.getCustomerInfo();
      return {
        success: true,
        customerInfo,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get customer info',
      };
    }
  }

  async getSubscriptionStatus(): Promise<SubscriptionStatus> {
    try {
      const customerInfo = await Purchases.getCustomerInfo();
      const proEntitlement = customerInfo.entitlements.active['pro']; // Adjust entitlement ID as needed
      
      if (proEntitlement) {
        return {
          isPro: true,
          isActive: true,
          expirationDate: proEntitlement.expirationDate ?? undefined,
          productIdentifier: proEntitlement.productIdentifier,
        };
      }

      return {
        isPro: false,
        isActive: false,
      };
    } catch (error) {
      console.error('Failed to get subscription status:', error);
      return {
        isPro: false,
        isActive: false,
      };
    }
  }

  async setUserIdentifier(userId: string): Promise<void> {
    try {
      await Purchases.logIn(userId);
    } catch (error) {
      console.error('Failed to set user identifier:', error);
      throw error;
    }
  }

  async logOut(): Promise<void> {
    try {
      await Purchases.logOut();
    } catch (error) {
      console.error('Failed to log out:', error);
      throw error;
    }
  }

  // Helper method to check if user has specific entitlement
  hasEntitlement(customerInfo: CustomerInfo, entitlementId: string): boolean {
    return customerInfo.entitlements.active[entitlementId] !== undefined;
  }

  // Helper method to check if any entitlement is active
  hasAnyActiveEntitlement(customerInfo: CustomerInfo): boolean {
    return Object.keys(customerInfo.entitlements.active).length > 0;
  }
}