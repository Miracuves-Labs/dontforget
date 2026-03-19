# RevenueCat Setup Guide

This guide covers end-to-end RevenueCat setup for `dontforget` across iOS and Android, including dashboard configuration, store setup, entitlement mapping, server webhook handling, and sandbox testing.

## 1) Current Integration Snapshot

Current mobile integration is in `apps/mobile/src/services/SubscriptionService.ts` and includes:

- RevenueCat SDK initialization via `Purchases.configure({ apiKey })`
- Offerings fetch via `Purchases.getOfferings()`
- Purchase flow via `Purchases.purchasePackage(...)`
- Restore flow via `Purchases.restorePurchases()`
- Entitlement gate using active entitlement ID `pro`
- Customer identity mapping with `Purchases.logIn(userId)` and `Purchases.logOut()`

The setup below aligns dashboard/store configuration with this code path.

## 2) RevenueCat Dashboard Setup

### 2.1 Create Project

1. Go to RevenueCat Dashboard and create a new project (for example: `DontForget`).
2. Set default app currency and timezone policies.
3. Keep one project for production; optionally create a separate project for staging/dev.

### 2.2 Add Apps (iOS + Android)

In **Project Settings -> Apps**:

- Add iOS app:
  - Bundle ID must exactly match iOS app bundle ID.
  - Upload App Store Connect shared secret if prompted by your account model.
- Add Android app:
  - Package name must exactly match Play package name.
  - Add Google Play service account JSON for subscription status sync.

### 2.3 API Key Management

Use platform-specific public SDK keys (safe for app clients) and private secret keys only on server.

- Mobile app (client):
  - iOS public SDK key: `appl_...`
  - Android public SDK key: `goog_...`
- Server (webhooks/admin API):
  - Secret API key: `sk_...`
  - Webhook signing secret: generated in webhook settings

Rules:

- Never commit actual keys.
- Keep keys in environment variables.
- Rotate keys periodically and after incident response.

## 3) Product + Entitlement Configuration

### 3.1 Recommended Product IDs

Keep IDs consistent across RevenueCat and stores.

Production:

- `dontforget_pro_monthly`
- `dontforget_pro_yearly`

Development/testing:

- `dontforget_pro_monthly_dev`
- `dontforget_pro_yearly_dev`

If iOS and Android require different IDs, keep platform-specific IDs in `apps/mobile/src/config/subscriptions.ts`.

### 3.2 Create Products in RevenueCat

In **Product Catalog**:

1. Create products matching each App Store Connect / Play Console product ID.
2. For each product, connect both stores when applicable.
3. Verify product status is active and retrievable in offerings.

### 3.3 Entitlements Setup

Create entitlement:

- ID: `pro`
- Description: unlock premium features

Attach all paid products to `pro`:

- monthly product(s)
- yearly product(s)

This maps directly to `customerInfo.entitlements.active['pro']` in mobile code.

### 3.4 Offerings Setup

Create offerings to drive paywalls and experimentation.

Recommended:

- Offering: `default`
  - package `monthly` -> product `dontforget_pro_monthly`
  - package `yearly` -> product `dontforget_pro_yearly`

Optional additional offerings:

- `onboarding` (intro campaign)
- `winback` (churn recovery)

### 3.5 Package Structure

Recommended package identifiers:

- `$rc_monthly`
- `$rc_annual`

Custom package identifiers also work, but keep naming consistent across analytics and paywall logic.

## 4) App Store Connect Setup (iOS)

### 4.1 In-App Purchases

In App Store Connect:

1. Create app record with correct bundle ID.
2. Go to **In-App Purchases -> Subscriptions**.
3. Create auto-renewable subscriptions:
   - `dontforget_pro_monthly`
   - `dontforget_pro_yearly`

### 4.2 Subscription Group

Create one subscription group (for example: `DontForget Pro`) and place monthly + yearly products in the same group to enable Apple-managed upgrade/downgrade behavior.

### 4.3 Pricing + Localization

- Set price tiers per region for both products.
- Add localized display names/descriptions.
- Configure intro offers/trials if needed.
- Submit products for review with app build.

### 4.4 Sandbox Testing

- Create sandbox test users in App Store Connect.
- Sign in with sandbox account on test device/simulator.
- Validate purchase, renewal cadence (accelerated), cancellation, and grace period behavior.

## 5) Google Play Console Setup (Android)

### 5.1 Subscription Products

In Play Console:

1. Open app -> **Monetize -> Products -> Subscriptions**.
2. Create base subscriptions:
   - `dontforget_pro_monthly`
   - `dontforget_pro_yearly`
3. Add base plans/offers as needed.

### 5.2 In-app Products (if used)

If you add one-time purchases later, configure under **Monetize -> Products -> In-app products** and map to appropriate entitlements. For current premium model, subscriptions are primary.

### 5.3 Licensing + API Access

- Enable Google Play Developer API access.
- Link service account in Play Console and RevenueCat.
- Add tester accounts in license testing.
- Install from internal/closed track for billing tests.

### 5.4 Sandbox Testing

- Use Play license test accounts.
- Validate purchase, restore, upgrades/downgrades, cancellation, and account hold/grace scenarios.

## 6) Integration Code Patterns

### 6.1 Initialize RevenueCat Correctly

Use platform-specific keys and identify users after auth.

```ts
import { Platform } from 'react-native';
import Purchases, { LOG_LEVEL } from 'react-native-purchases';

const apiKey =
  Platform.OS === 'ios'
    ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY
    : process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY;

await Purchases.configure({ apiKey });
await Purchases.setLogLevel(LOG_LEVEL.INFO);

if (userId) {
  await Purchases.logIn(userId);
}
```

Notes:

- Call configure once at app startup.
- Keep anonymous mode only before user auth; log in once user ID is known.

### 6.2 Fetch Offerings + Render Paywall

```ts
const offerings = await Purchases.getOfferings();
const current = offerings.current;

if (!current) {
  throw new Error('No active offering configured in RevenueCat');
}

const monthly = current.monthly;
const yearly = current.annual;
```

### 6.3 Purchase Flow

```ts
try {
  const { customerInfo } = await Purchases.purchasePackage(selectedPackage);
  const hasPro = !!customerInfo.entitlements.active.pro;
  if (!hasPro) {
    throw new Error('Purchase succeeded but pro entitlement not active');
  }
} catch (error: any) {
  if (error?.userCancelled) {
    return;
  }
  throw error;
}
```

### 6.4 Manage Entitlements

```ts
const info = await Purchases.getCustomerInfo();
const pro = info.entitlements.active.pro;

const isPro = !!pro;
const expirationDate = pro?.expirationDate ?? null;
const sourceProductId = pro?.productIdentifier ?? null;
```

### 6.5 Restore Purchases

```ts
const restoredInfo = await Purchases.restorePurchases();
const isPro = !!restoredInfo.entitlements.active.pro;
```

### 6.6 Receipt Validation + Server Truth

Do not rely only on local client checks for long-term access control:

- Client: immediate UX gating via active entitlements.
- Server: validate and persist subscription state from RevenueCat webhooks and (if needed) RevenueCat REST API.

## 7) Server Webhook Setup (Required)

### 7.1 Create Webhook Endpoint

Expose endpoint on backend (example):

- `POST /api/webhooks/revenuecat`

Required handling:

- Verify RevenueCat webhook authorization/signature.
- Parse event type and app user ID.
- Upsert subscription status in DB.
- Idempotency guard using event ID.
- Return 2xx quickly; process heavy work async.

### 7.2 Subscribe to Key Events

At minimum handle:

- `INITIAL_PURCHASE`
- `RENEWAL`
- `CANCELLATION`
- `BILLING_ISSUE`
- `EXPIRATION`
- `UNCANCELLATION`
- `TRANSFER`

### 7.3 Security Requirements

- Store webhook auth secret in env.
- Reject unsigned or invalid events.
- Log event IDs, user ID, entitlement, product ID, expiration.
- Implement replay protection and idempotent writes.

## 8) Testing Checklist (Sandbox + Edge Cases)

### 8.1 Preflight

- [ ] Offerings return from `Purchases.getOfferings()` on both platforms.
- [ ] `default` offering has monthly + yearly packages.
- [ ] Products are approved/active in App Store Connect and Play Console test tracks.

### 8.2 Purchase Paths

- [ ] New monthly purchase grants `pro` entitlement.
- [ ] New yearly purchase grants `pro` entitlement.
- [ ] User-cancelled purchase is handled without false error banners.

### 8.3 Account + Restore Paths

- [ ] Restore works after reinstall.
- [ ] Login identity transfer behavior is validated (`logIn` / `logOut`).
- [ ] Existing subscriber on a new device gets entitlement after sync.

### 8.4 Lifecycle Edge Cases

- [ ] Renewal updates expiration date.
- [ ] Billing failure triggers grace/account-hold behavior.
- [ ] Cancellation keeps access until period end.
- [ ] Expiration removes entitlement.
- [ ] Upgrade/downgrade between monthly/yearly works correctly.

### 8.5 Webhook + Server Validation

- [ ] Webhook events received and signature-validated.
- [ ] Duplicate events are idempotent.
- [ ] Server access flags match RevenueCat entitlement state.
- [ ] Receipt/subscription state is never trusted solely from client.

## 9) Troubleshooting Patterns

Common failures and handling:

- No offerings returned:
  - Ensure active offering exists and includes active products.
  - Confirm product IDs exactly match store IDs.
- Entitlement missing after purchase:
  - Confirm product is attached to `pro` entitlement in RevenueCat.
  - Refresh customer info and verify app user identity.
- Restore not working:
  - Confirm same platform store account and same app user mapping policy.
- Platform key errors:
  - Verify iOS uses `appl_...` key and Android uses `goog_...` key.
- Webhook mismatch:
  - Verify endpoint secret/auth and event idempotency logic.

## 10) Recommended Rollout Sequence

1. Configure products in both stores.
2. Configure RevenueCat products, entitlements, offerings.
3. Wire environment variables on mobile + server.
4. Validate end-to-end with sandbox users.
5. Enable production keys and monitoring.
6. Go live only after webhook and edge-case checklist is green.
