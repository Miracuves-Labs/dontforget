import Purchases from 'react-native-purchases';
import { SubscriptionService } from '../SubscriptionService';

jest.mock('react-native-purchases', () => ({
  __esModule: true,
  default: {
    configure: jest.fn(),
    setLogLevel: jest.fn(),
    getOfferings: jest.fn(),
    purchasePackage: jest.fn(),
    restorePurchases: jest.fn(),
    getCustomerInfo: jest.fn(),
    logIn: jest.fn(),
    logOut: jest.fn(),
  },
  LOG_LEVEL: { INFO: 'INFO' },
}));

jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
}));

describe('SubscriptionService', () => {
  let service: SubscriptionService;
  const mockPurchases = Purchases as jest.Mocked<typeof Purchases>;

  beforeEach(() => {
    jest.clearAllMocks();
    Reflect.set(
      SubscriptionService as unknown as object,
      'instance',
      undefined,
    );
    service = SubscriptionService.getInstance();
  });

  test('initializes revenuecat once and sets log level', async () => {
    await service.initialize('rc_test_key');
    await service.initialize('rc_test_key');

    expect(mockPurchases.configure).toHaveBeenCalledTimes(1);
    expect(mockPurchases.configure).toHaveBeenCalledWith({
      apiKey: 'rc_test_key',
    });
    expect(mockPurchases.setLogLevel).toHaveBeenCalledWith('INFO');
  });

  test('returns offerings array on success', async () => {
    mockPurchases.getOfferings.mockResolvedValue({
      all: {
        monthly: { identifier: 'monthly' },
        yearly: { identifier: 'yearly' },
      },
    } as never);

    const result = await service.getOfferings();

    expect(result.success).toBe(true);
    expect(result.offerings).toHaveLength(2);
  });

  test('returns purchase failure message when purchase throws', async () => {
    mockPurchases.purchasePackage.mockRejectedValue(
      new Error('payment failed'),
    );

    const result = await service.purchasePackage({
      identifier: 'pro',
    } as never);

    expect(result.success).toBe(false);
    expect(result.error).toBe('payment failed');
  });

  test('maps active pro entitlement into subscription status', async () => {
    mockPurchases.getCustomerInfo.mockResolvedValue({
      entitlements: {
        active: {
          pro: {
            expirationDate: '2027-01-01T00:00:00.000Z',
            productIdentifier: 'dontforget.pro.monthly',
          },
        },
      },
    } as never);

    const status = await service.getSubscriptionStatus();

    expect(status.isPro).toBe(true);
    expect(status.isActive).toBe(true);
    expect(status.productIdentifier).toBe('dontforget.pro.monthly');
  });

  test('returns inactive status when no pro entitlement exists', async () => {
    mockPurchases.getCustomerInfo.mockResolvedValue({
      entitlements: { active: {} },
    } as never);

    const status = await service.getSubscriptionStatus();

    expect(status).toEqual({ isPro: false, isActive: false });
  });

  test('entitlement helpers detect entitlement presence', () => {
    const customerInfo = {
      entitlements: {
        active: {
          premium: { productIdentifier: 'premium' },
        },
      },
    } as never;

    expect(service.hasEntitlement(customerInfo, 'premium')).toBe(true);
    expect(service.hasEntitlement(customerInfo, 'pro')).toBe(false);
    expect(service.hasAnyActiveEntitlement(customerInfo)).toBe(true);
  });
});
