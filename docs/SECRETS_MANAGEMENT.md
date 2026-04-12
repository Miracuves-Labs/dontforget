# Secrets Management Guide

## Overview

This guide documents all environment variables and secrets required to run Don't Forget in production. Secrets are sensitive configuration values that must never be committed to version control or exposed publicly.

**Critical Security Rules:**

- ⚠️ Never commit `.env` files to git
- ⚠️ Never hardcode secrets in source code
- ⚠️ All secrets must be provided as environment variables
- ⚠️ Use `.env.production.template` as a reference only—never as an actual `.env` file

## Quick Reference Table

| Variable                       | Type       | Server | Mobile | Required | Source                   |
| ------------------------------ | ---------- | ------ | ------ | -------- | ------------------------ |
| `NODE_ENV`                     | Config     | ✅     | -      | Yes      | Manual                   |
| `DATABASE_URL`                 | Connection | ✅     | -      | Yes      | PostgreSQL Provider      |
| `REDIS_URL`                    | Connection | ✅     | -      | Yes      | Redis Provider           |
| `JWT_SECRET`                   | Secret     | ✅     | -      | Yes      | Generate (32+ chars)     |
| `JWT_EXPIRES_IN`               | Config     | ✅     | -      | No       | Manual (default: 7d)     |
| `PORT`                         | Config     | ✅     | -      | No       | Manual (default: 3000)   |
| `SENTRY_DSN`                   | Secret     | ✅     | ✅     | Yes      | Sentry Dashboard         |
| `POSTHOG_KEY`                  | Secret     | ✅     | -      | Yes      | PostHog Dashboard        |
| `POSTHOG_API_KEY`              | Secret     | -      | ✅     | Yes      | PostHog Dashboard        |
| `ANALYTICS_ENABLED`            | Config     | ✅     | ✅     | No       | Manual (true/false)      |
| `GOOGLE_CLIENT_ID`             | Secret     | ✅     | -      | Yes      | Google Console           |
| `APPLE_CLIENT_ID`              | Secret     | ✅     | -      | Yes      | Apple Developer          |
| `CORS_ORIGINS`                 | Config     | ✅     | -      | Yes      | Manual (comma-separated) |
| `API_BASE_URL`                 | Config     | -      | ✅     | Yes      | Manual                   |
| `REVENUE_CAT_API_KEY`          | Secret     | -      | ✅     | Yes      | RevenueCat Dashboard     |
| `CRASH_REPORTING_ENABLED`      | Config     | -      | ✅     | No       | Manual (true/false)      |
| `PREMIUM_FEATURES_ENABLED`     | Config     | -      | ✅     | No       | Manual (true/false)      |
| `VOICE_INPUT_ENABLED`          | Config     | -      | ✅     | No       | Manual (true/false)      |
| `LOCATION_REMINDERS_ENABLED`   | Config     | -      | ✅     | No       | Manual (true/false)      |
| `CALENDAR_INTEGRATION_ENABLED` | Config     | -      | ✅     | No       | Manual (true/false)      |
| `SUBSCRIPTION_PRODUCT_IDS`     | Config     | -      | ✅     | Yes      | RevenueCat / App Stores  |

---

## Server Secrets

### 1. `NODE_ENV`

**Description:** Node.js environment mode (development, staging, or production)

**Purpose:** Controls application behavior, logging verbosity, and error handling

**Value for Production:** `production`

**How to Obtain:**

- Set manually based on deployment target
- Use `production` for production deployments

**Validation:**

```bash
echo $NODE_ENV  # Should output: production
```

**Security Notes:**

- ✅ Not sensitive—safe to expose in logs
- Controls optimization and error verbosity
- Required for proper NestJS ConfigModule behavior

---

### 2. `DATABASE_URL`

**Description:** PostgreSQL connection string for Prisma ORM

**Purpose:** Provides database connectivity for application data persistence

**Format:** `postgresql://username:password@host:port/dbname`

**How to Obtain:**

1. **If using managed PostgreSQL (Recommended for Production):**
   - **Railway:** Create PostgreSQL database on Railway.app, copy connection string from dashboard
   - **AWS RDS:** Create RDS instance, retrieve endpoint from AWS Console
   - **Heroku Postgres:** Attach Postgres addon, retrieve `DATABASE_URL` from config vars
   - **DigitalOcean:** Create managed database, copy connection string from control panel

2. **Verify Connection:**
   ```bash
   psql "$DATABASE_URL" -c "SELECT version();"
   ```

**Example (Railway):**

```
postgresql://user_abc123:password_xyz@containers-us-west-12.railway.app:5432/dontforget_prod
```

**Validation:**

```bash
# In Node.js
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
prisma.$disconnect().then(() => console.log('✅ Database connected'));
```

**Security Notes:**

- ⚠️ **CRITICAL:** Contains database password—never log or expose
- Store only in secure environment variable systems (GitHub Secrets, Railway env vars, etc.)
- Rotate password regularly in production
- Use read-only replicas for analytics if needed

---

### 3. `REDIS_URL`

**Description:** Redis connection string for BullMQ job queue and caching

**Purpose:** Powers background job processing, rate limiting, and real-time features

**Format:** `redis://[:password@]host:port[/db]`

**How to Obtain:**

1. **If using managed Redis (Recommended for Production):**
   - **Railway:** Create Redis database on Railway.app, copy connection string
   - **AWS ElastiCache:** Create ElastiCache cluster, retrieve endpoint
   - **Upstash:** Create Upstash Redis database, copy connection string
   - **DigitalOcean:** Create managed Redis, copy connection string

2. **Verify Connection:**
   ```bash
   redis-cli -u "$REDIS_URL" ping
   # Should output: PONG
   ```

**Example (Railway):**

```
redis://:password_abc123@containers-us-west-12.railway.app:6380
```

**Validation:**

```bash
# In Node.js using ioredis
const Redis = require('ioredis');
const redis = new Redis(process.env.REDIS_URL);
redis.ping().then(() => console.log('✅ Redis connected'));
```

**Security Notes:**

- ⚠️ **CRITICAL:** Contains Redis password—never log or expose
- Encrypt in-transit (TLS/SSL) for production
- Enable AUTH password protection on Redis instance
- Monitor for unauthorized access attempts

---

### 4. `JWT_SECRET`

**Description:** Secret key for signing and verifying JWT authentication tokens

**Purpose:** Ensures only authorized clients can authenticate users (cryptographic signing)

**Requirements:**

- Minimum 32 characters (256 bits) for security
- Randomly generated (not human-readable words)
- Changed every 6-12 months in production
- Different for each environment (dev, staging, prod)

**How to Generate:**

```bash
# Method 1: Using Node.js crypto
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Method 2: Using OpenSSL
openssl rand -hex 32

# Method 3: Using head and /dev/urandom
head -c 32 /dev/urandom | base64
```

**Example Output:**

```
a7f3e9d1c2b8f4a6e5c9d2b1a8f3e9d1c2b8f4a6e5c9d2b1a8f3e9d1c2b8f4
```

**Validation:**

```bash
# Check length (must be >= 32 characters)
echo -n "$JWT_SECRET" | wc -c
# Should output: 64 (for hex) or higher
```

**Security Notes:**

- ⚠️ **CRITICAL:** Do not share or expose in logs
- Store in secure secret management system (GitHub Secrets, HashiCorp Vault, etc.)
- Use different secrets for dev/staging/production
- Rotate periodically (every 6-12 months)
- If compromised, regenerate and restart services

**Implementation Details:**

- Configured in `apps/server/src/auth/auth.module.ts`
- Used by `apps/server/src/auth/jwt-auth.guard.ts`
- No fallback values—will fail if not provided

---

### 5. `JWT_EXPIRES_IN`

**Description:** JWT token expiration time (how long tokens remain valid)

**Purpose:** Controls session length and security window after token issuance

**Format:** Number of seconds or time string (e.g., `7d`, `24h`, `3600`)

**Recommended Values:**

- Development: `7d` (flexible for testing)
- Production: `7d` to `24h` (depends on security requirements)
- Highly sensitive operations: `1h` (shorter expiration)

**How to Set:**

```bash
# Token expires after 7 days
export JWT_EXPIRES_IN=7d

# Token expires after 24 hours
export JWT_EXPIRES_IN=24h

# Token expires after 1 hour
export JWT_EXPIRES_IN=1h

# Token expires after 3600 seconds (1 hour)
export JWT_EXPIRES_IN=3600
```

**Validation:**

```bash
echo $JWT_EXPIRES_IN  # Should output: 7d (or your chosen value)
```

**Security Notes:**

- ✅ Not sensitive—safe to expose
- Shorter expiration = more secure but less convenient
- Balance security with user experience (more frequent re-logins)
- Consider implementing refresh tokens for longer-lived sessions

---

### 6. `PORT`

**Description:** Port number for the NestJS server to listen on

**Purpose:** Determines which port the backend API accepts HTTP connections on

**Default:** `3000` (if not specified)

**How to Set:**

```bash
# Use port 3000 (default)
export PORT=3000

# Use port 8080
export PORT=8080

# Railway automatically assigns PORT—use it
export PORT=$PORT  # (handled by Railway)
```

**Validation:**

```bash
curl http://localhost:$PORT/api/health
# Should return 200 OK
```

**Security Notes:**

- ✅ Not sensitive—safe to expose
- Use ports > 1024 to avoid needing root/admin privileges
- In production, typically behind a reverse proxy (nginx, CloudFlare, etc.)
- Don't expose directly to internet—use firewall rules

---

### 7. `SENTRY_DSN`

**Description:** Sentry Data Source Name for error tracking and monitoring

**Purpose:** Sends error reports and performance metrics to Sentry for observability

**Format:** `https://key@sentry.io/project-id` or `https://key@custom.sentry.instance/project-id`

**How to Obtain:**

1. **Create Sentry Account:**
   - Go to https://sentry.io/
   - Sign up or log in

2. **Create a Project:**
   - Click "Projects" → "Create Project"
   - Select platform: `Node.js` (for server)
   - Name it: `dontforget-server-prod`
   - Note the DSN from project settings

3. **Copy DSN:**
   - Settings → Client Keys (DSN)
   - Copy the full DSN URL

**Example:**

```
https://abc123def456@o123456.ingest.sentry.io/7890123
```

**Validation:**

```bash
# In Node.js
const Sentry = require("@sentry/node");
Sentry.init({ dsn: process.env.SENTRY_DSN });
Sentry.captureMessage("Test message");
console.log("✅ Sentry connected");
```

**Security Notes:**

- ⚠️ Contains project key but is intentionally semi-public
- Only the ingestion key (not the auth token)—safe to expose in error tracking
- Monitor for abuse (rate limiting available in Sentry)
- Disable if sensitive data may be logged

---

### 8. `POSTHOG_KEY`

**Description:** PostHog API key for backend analytics and feature flags

**Purpose:** Tracks server-side events, feature flag states, and usage analytics

**Format:** Project API key from PostHog dashboard

**How to Obtain:**

1. **Create PostHog Account:**
   - Go to https://posthog.com/
   - Sign up or log in

2. **Create a Project (if needed):**
   - Project settings → API keys
   - Copy the "Project API Key"

**Example:**

```
phc_abc123def456ghi789jkl012mno345
```

**Validation:**

```bash
# In Node.js
const posthog = require('posthog-node');
const client = new posthog.PostHog(process.env.POSTHOG_KEY);
client.capture({
  distinctId: 'test-user',
  event: 'Test Event',
});
console.log('✅ PostHog connected');
```

**Security Notes:**

- ⚠️ Semi-public key (for data submission only, not retrieval)
- Rate limiting applies at PostHog level
- Safe to expose in server code
- Monitor events in dashboard for anomalies

---

### 9. `ANALYTICS_ENABLED`

**Description:** Feature flag to enable/disable analytics collection on server

**Purpose:** Controls whether to collect and send analytics events to PostHog

**Values:** `true` or `false`

**How to Set:**

```bash
# Enable analytics
export ANALYTICS_ENABLED=true

# Disable analytics
export ANALYTICS_ENABLED=false
```

**Validation:**

```bash
echo $ANALYTICS_ENABLED  # Should output: true or false
```

**Security Notes:**

- ✅ Not sensitive—safe to expose
- Useful for disabling tracking in testing environments
- Respects user privacy if set to false
- Check GDPR/privacy requirements before enabling

---

### 10. `GOOGLE_CLIENT_ID`

**Description:** Google OAuth 2.0 Client ID for authentication

**Purpose:** Enables "Sign in with Google" functionality for user authentication

**Format:** Long alphanumeric string ending with `.apps.googleusercontent.com`

**How to Obtain:**

1. **Create Google Cloud Project:**
   - Go to https://console.cloud.google.com/
   - Click "Create Project"
   - Name: `dontforget` or similar
   - Wait for creation to complete

2. **Enable OAuth 2.0:**
   - APIs & Services → OAuth consent screen
   - Choose "External" user type
   - Fill in application name, user support email, developer contact
   - Save and continue

3. **Create OAuth Credentials:**
   - APIs & Services → Credentials
   - Click "Create Credentials" → "OAuth client ID"
   - Application type: "Web application"
   - Add authorized redirect URIs:
     - `http://localhost:3000/api/auth/google/callback` (development)
     - `https://yourdomain.com/api/auth/google/callback` (production)
   - Create and copy "Client ID"

**Example:**

```
123456789012-abc1def2ghi3jkl4mno5pqr6stu7vwx.apps.googleusercontent.com
```

**Validation:**

```bash
# Just verify it's set and formatted correctly
echo $GOOGLE_CLIENT_ID | grep -E '.apps.googleusercontent.com$'
# Should output the client ID if valid
```

**Security Notes:**

- ⚠️ Semi-public (only used for client-side authentication flows)
- Public Client ID (not Client Secret) is safe to expose
- Monitor Google Cloud usage for anomalous patterns
- Restrict redirect URIs to known domains only

---

### 11. `APPLE_CLIENT_ID`

**Description:** Apple OAuth Service Identifier for authentication

**Purpose:** Enables "Sign in with Apple" functionality for user authentication

**Format:** Bundle identifier or Service ID (e.g., `com.dontforget.auth`)

**How to Obtain:**

1. **Create Apple Developer Account:**
   - Go to https://developer.apple.com/
   - Sign in or create account

2. **Register Service ID:**
   - Certificates, Identifiers & Profiles → Identifiers
   - Click "+" (add new identifier)
   - Select "Service IDs"
   - Enter description: `Don't Forget Auth Service`
   - Identifier: `com.dontforget.auth` (must be unique)
   - Continue and register

3. **Configure Service ID:**
   - Select the Service ID you created
   - Enable "Sign in with Apple"
   - Click "Configure"
   - Primary App ID: Select your main app bundle (or create one)
   - Web Domain: `yourdomain.com`
   - Return URLs:
     - `https://yourdomain.com/api/auth/apple/callback` (production)
     - `http://localhost:3000/api/auth/apple/callback` (development)
   - Save

4. **Copy Service ID:**
   - The identifier created above (e.g., `com.dontforget.auth`)

**Example:**

```
com.dontforget.auth
```

**Validation:**

```bash
echo $APPLE_CLIENT_ID  # Should output: com.dontforget.auth (or your ID)
```

**Security Notes:**

- ⚠️ Semi-public identifier
- Always use HTTPS in return URLs
- Register all domains with Apple before using
- Monitor account for unauthorized changes

---

### 12. `CORS_ORIGINS`

**Description:** Comma-separated list of allowed origins for CORS (Cross-Origin Resource Sharing)

**Purpose:** Controls which domains can make requests to your API from browser

**Format:** Comma-separated URLs (e.g., `https://app.yourdomain.com,https://yourdomain.com`)

**How to Set:**

```bash
# For production with known domains
export CORS_ORIGINS=https://app.yourdomain.com,https://yourdomain.com

# For development (local testing)
export CORS_ORIGINS=http://localhost:3000,http://localhost:3001

# Single origin
export CORS_ORIGINS=https://yourdomain.com
```

**Implementation Detail:**

- Replaces the previous wildcard CORS (`origin: true`)
- Checks incoming `Origin` header against this whitelist
- Rejects requests from non-whitelisted origins

**Validation:**

```bash
# Test with curl
curl -H "Origin: https://app.yourdomain.com" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: Content-Type" \
  -X OPTIONS http://localhost:$PORT

# Should return 200 with correct CORS headers
```

**Security Notes:**

- ⚠️ **CRITICAL:** Prevents unauthorized domains from accessing your API
- Always use HTTPS in production
- Remove `http://localhost` origins from production
- Test thoroughly to avoid blocking legitimate clients
- Only include domains you control

---

## Mobile Secrets

### 1. `API_BASE_URL`

**Description:** Base URL for the backend API server

**Purpose:** Tells the mobile app where to send API requests

**Format:** Full HTTPS URL without trailing slash (e.g., `https://api.yourdomain.com`)

**How to Set:**

```bash
# Production
export API_BASE_URL=https://api.yourdomain.com

# Development
export API_BASE_URL=http://localhost:3000

# Staging
export API_BASE_URL=https://staging-api.yourdomain.com
```

**Implementation:**

- Configured in `apps/mobile-backup/config/development.ts`, `production.ts`, etc.
- Mobile uses `__DEV__` flag to auto-select configuration
- Can be overridden at build time

**Validation:**

```bash
# Verify the endpoint is reachable
curl -I $API_BASE_URL/api/health
# Should return 200 OK
```

**Security Notes:**

- ✅ Not a secret—safe to expose
- Always use HTTPS in production
- Ensure SSL certificate is valid and trusted
- Keep separate URLs for dev/staging/production to prevent data mixing

---

### 2. `SENTRY_DSN`

**Description:** Sentry Data Source Name for mobile error tracking (same as server)

**Purpose:** Sends crash reports and error logs from mobile app to Sentry

**Format:** `https://key@sentry.io/project-id`

**How to Obtain:**

- See "Server Secrets" section 7 (`SENTRY_DSN`)
- Create a separate Sentry project for mobile (or use same project with different DSN)
- Select platform: `React Native` when creating mobile project

**Example:**

```
https://xyz789abc@o123456.ingest.sentry.io/7890456
```

**Validation:**

```bash
# In React Native
import * as Sentry from "@sentry/react-native";
Sentry.init({ dsn: process.env.SENTRY_DSN });
Sentry.captureMessage("Test");
console.log("✅ Sentry connected");
```

**Security Notes:**

- ⚠️ Semi-public (ingestion key only)
- Separate from server DSN to organize error reports by platform
- Monitor for excessive error rates

---

### 3. `POSTHOG_API_KEY`

**Description:** PostHog API key for mobile analytics (same as server, different variable name)

**Purpose:** Tracks user behavior, feature usage, and analytics from mobile app

**Format:** Project API key from PostHog

**How to Obtain:**

- See "Server Secrets" section 8 (`POSTHOG_KEY`)
- Same PostHog project can be shared between server and mobile

**Example:**

```
phc_abc123def456ghi789jkl012mno345
```

**Validation:**

```bash
# In React Native using PostHog SDK
import PostHog from 'posthog-react-native';
const posthog = new PostHog(process.env.POSTHOG_API_KEY);
posthog.capture('Test Event');
console.log('✅ PostHog connected');
```

**Security Notes:**

- ⚠️ Semi-public (submission key only)
- Safe to expose in mobile app
- Track consent and privacy laws (GDPR, CCPA)

---

### 4. `REVENUE_CAT_API_KEY`

**Description:** RevenueCat API key for in-app purchase management

**Purpose:** Manages subscription purchases, entitlements, and receipts across iOS/Android

**Format:** Public API key from RevenueCat dashboard

**How to Obtain:**

1. **Create RevenueCat Account:**
   - Go to https://www.revenuecat.com/
   - Sign up or log in

2. **Create a Project:**
   - Settings → Projects
   - Click "Create Project"
   - Name: `Don't Forget`
   - Timezone: Your timezone

3. **Configure iOS:**
   - Projects → Your Project → iOS
   - Add your app bundle ID (e.g., `com.dontforget.ios`)
   - Add Apple App Store API credentials (see docs for detailed steps)

4. **Configure Android:**
   - Projects → Your Project → Android
   - Add your app package name (e.g., `com.dontforget.mobile`)
   - Add Google Play credentials (see docs for detailed steps)

5. **Copy Public API Key:**
   - Projects → Your Project → Project Settings
   - Copy "Public API Key" (starts with `appl_`)

**Example:**

```
appl_abc123def456ghi789jkl012mno345
```

**Validation:**

```bash
# In React Native using RevenueCat SDK
import Purchases from 'react-native-purchases';
Purchases.configure({
  apiKey: process.env.REVENUE_CAT_API_KEY,
});
console.log('✅ RevenueCat configured');
```

**Security Notes:**

- ⚠️ Semi-public (public API key, not private key)
- Safe to expose in mobile app
- Monitor for unusual purchase patterns
- Never expose the "API Key" (private)—only use "Public API Key"

---

### 5. `ANALYTICS_ENABLED`

**Description:** Feature flag to enable/disable analytics collection on mobile

**Purpose:** Controls whether to collect and send analytics events

**Values:** `true` or `false`

**How to Set:**

```bash
export ANALYTICS_ENABLED=true
```

**Validation:**

```bash
echo $ANALYTICS_ENABLED  # Should output: true or false
```

**Security Notes:**

- ✅ Not sensitive—safe to expose
- Respect user privacy settings
- Check GDPR compliance

---

### 6. `CRASH_REPORTING_ENABLED`

**Description:** Feature flag to enable/disable crash reporting to Sentry

**Purpose:** Controls whether crash data is sent to Sentry

**Values:** `true` or `false`

**How to Set:**

```bash
export CRASH_REPORTING_ENABLED=true
```

**Validation:**

```bash
echo $CRASH_REPORTING_ENABLED
```

**Security Notes:**

- ✅ Not sensitive
- Useful for testing—disable to avoid polluting Sentry with test crashes

---

### 7. `PREMIUM_FEATURES_ENABLED`

**Description:** Feature flag for premium subscription features

**Purpose:** Controls availability of premium features (requires active subscription)

**Values:** `true` or `false`

**How to Set:**

```bash
export PREMIUM_FEATURES_ENABLED=true
```

**Validation:**

```bash
echo $PREMIUM_FEATURES_ENABLED
```

**Security Notes:**

- ✅ Not sensitive
- Client-side flag only—always verify subscription on backend

---

### 8. `VOICE_INPUT_ENABLED`

**Description:** Feature flag for voice input functionality

**Purpose:** Controls availability of speech-to-text task creation

**Values:** `true` or `false`

**How to Set:**

```bash
export VOICE_INPUT_ENABLED=true
```

**Validation:**

```bash
echo $VOICE_INPUT_ENABLED
```

**Security Notes:**

- ✅ Not sensitive
- Requires microphone permissions on device

---

### 9. `LOCATION_REMINDERS_ENABLED`

**Description:** Feature flag for location-based reminders

**Purpose:** Controls availability of geofence-based task reminders

**Values:** `true` or `false`

**How to Set:**

```bash
export LOCATION_REMINDERS_ENABLED=true
```

**Validation:**

```bash
echo $LOCATION_REMINDERS_ENABLED
```

**Security Notes:**

- ✅ Not sensitive
- Requires location permissions on device
- Privacy considerations—disclose location tracking to users

---

### 10. `CALENDAR_INTEGRATION_ENABLED`

**Description:** Feature flag for calendar integration

**Purpose:** Controls ability to sync tasks with device calendar

**Values:** `true` or `false`

**How to Set:**

```bash
export CALENDAR_INTEGRATION_ENABLED=true
```

**Validation:**

```bash
echo $CALENDAR_INTEGRATION_ENABLED
```

**Security Notes:**

- ✅ Not sensitive
- Requires calendar permissions on device

---

### 11. `SUBSCRIPTION_PRODUCT_IDS`

**Description:** App Store and Google Play product IDs for subscriptions

**Purpose:** Defines available subscription tiers for purchase

**Format:** Comma-separated product IDs (e.g., `com.dontforget.premium.monthly,com.dontforget.premium.yearly`)

**How to Set:**

```bash
# Development (use test/sandbox IDs)
export SUBSCRIPTION_PRODUCT_IDS=com.dontforget.premium.monthly.test,com.dontforget.premium.yearly.test

# Production
export SUBSCRIPTION_PRODUCT_IDS=com.dontforget.premium.monthly,com.dontforget.premium.yearly
```

**How to Obtain:**

1. **iOS App Store Connect:**
   - App Store Connect → App Information → Pricing and Availability
   - In-App Purchases → Add new In-App Purchase
   - Type: "Auto-Renewable Subscription"
   - Product ID: `com.dontforget.premium.monthly` (match exactly)
   - Create monthly and yearly variants

2. **Google Play Console:**
   - Google Play Console → Monetize → In-app products → Subscriptions
   - Product ID: `com.dontforget.premium.monthly` (match exactly)
   - Create monthly and yearly variants

**Example:**

```
com.dontforget.premium.monthly,com.dontforget.premium.yearly
```

**Validation:**

```bash
# Verify comma-separated format
echo $SUBSCRIPTION_PRODUCT_IDS | tr ',' '\n'
# Should output each product ID on separate line
```

**Security Notes:**

- ✅ Not sensitive—these are public product IDs
- Keep in sync between iOS and Android stores
- Test thoroughly in sandbox/test environments before production

---

## How to Obtain Each Secret: Quick Checklists

### Database Setup Checklist

- [ ] Choose PostgreSQL provider (Railway, RDS, Heroku, DigitalOcean, etc.)
- [ ] Create database instance
- [ ] Copy connection string
- [ ] Test connection locally: `psql "$DATABASE_URL"`
- [ ] Set `DATABASE_URL` environment variable
- [ ] Run migrations: `npm run migrate:prod`

### Redis Setup Checklist

- [ ] Choose Redis provider (Railway, ElastiCache, Upstash, DigitalOcean, etc.)
- [ ] Create Redis instance
- [ ] Copy connection string
- [ ] Test connection: `redis-cli -u "$REDIS_URL" ping`
- [ ] Set `REDIS_URL` environment variable

### Authentication Setup Checklist

**JWT Secret:**

- [ ] Generate using `openssl rand -hex 32`
- [ ] Store in secure secret manager
- [ ] Set `JWT_SECRET` environment variable
- [ ] Different for each environment (dev/staging/prod)

**Google OAuth:**

- [ ] Create Google Cloud project
- [ ] Enable OAuth 2.0 API
- [ ] Create OAuth credentials (Web application)
- [ ] Add redirect URIs for all environments
- [ ] Copy Client ID
- [ ] Set `GOOGLE_CLIENT_ID` environment variable

**Apple OAuth:**

- [ ] Create Apple Developer account
- [ ] Register Service ID
- [ ] Configure "Sign in with Apple"
- [ ] Add return URLs for all environments
- [ ] Copy Service ID
- [ ] Set `APPLE_CLIENT_ID` environment variable

### Observability Setup Checklist

**Sentry (Error Tracking):**

- [ ] Create Sentry account
- [ ] Create project for server (Node.js)
- [ ] Create project for mobile (React Native)
- [ ] Copy DSNs
- [ ] Set `SENTRY_DSN` for server and mobile

**PostHog (Analytics):**

- [ ] Create PostHog account
- [ ] Create project
- [ ] Enable feature flags (optional)
- [ ] Copy Project API Key
- [ ] Set `POSTHOG_KEY` for server and `POSTHOG_API_KEY` for mobile

### App Store Setup Checklist

**RevenueCat:**

- [ ] Create RevenueCat account
- [ ] Create project
- [ ] Configure iOS (add bundle ID, Apple credentials)
- [ ] Configure Android (add package name, Google Play credentials)
- [ ] Create subscription products (monthly, yearly)
- [ ] Copy Public API Key
- [ ] Set `REVENUE_CAT_API_KEY` environment variable
- [ ] Create matching product IDs in App Store Connect and Google Play
- [ ] Set `SUBSCRIPTION_PRODUCT_IDS` environment variable

---

## Validation and Testing Tips

### Test Database Connection

```bash
psql "$DATABASE_URL" -c "SELECT 1;"
```

### Test Redis Connection

```bash
redis-cli -u "$REDIS_URL" PING
```

### Test JWT Secret Generation

```bash
openssl rand -hex 32 | wc -c
# Should output 65 (32 bytes = 64 hex chars + newline)
```

### Test CORS Configuration

```bash
curl -i -X OPTIONS \
  -H "Origin: https://app.yourdomain.com" \
  -H "Access-Control-Request-Method: POST" \
  https://api.yourdomain.com/api/health
# Should return Access-Control-Allow-Origin header
```

### Test Sentry Integration

```bash
# In Node.js
const Sentry = require("@sentry/node");
Sentry.init({ dsn: process.env.SENTRY_DSN });
Sentry.captureMessage("Test", "info");
console.log("Check Sentry dashboard for message");
```

### Test PostHog Integration

```bash
# In Node.js
const posthog = require("posthog-node");
const client = new posthog.PostHog(process.env.POSTHOG_KEY);
client.capture({
  distinctId: "test-user",
  event: "Test Event",
});
```

### Test OAuth Configuration

```bash
# Google OAuth - test with a simple redirect
curl -H "Origin: http://localhost:3000" \
  https://accounts.google.com/o/oauth2/v2/auth?client_id=$GOOGLE_CLIENT_ID&redirect_uri=http://localhost:3000/api/auth/google/callback

# Apple OAuth - test endpoint availability
curl -I https://appleid.apple.com/.well-known/openid-configuration
```

---

## Security Best Practices

### 1. Principle of Least Privilege

- ✅ Grant only necessary permissions
- ✅ Use read-only credentials where possible
- ✅ Separate credentials for dev/staging/production

### 2. Rotation and Expiry

- ✅ Rotate JWT_SECRET every 6-12 months
- ✅ Rotate database and Redis passwords regularly
- ✅ Update OAuth credentials if compromised
- ✅ Monitor for unusual activity

### 3. Storage and Access

- ✅ Never commit `.env` files to git
- ✅ Use `.gitignore` to exclude `.env` and `.env.*.local`
- ✅ Store secrets in secure systems only (GitHub Secrets, Vault, etc.)
- ✅ Limit access to secret stores to authorized personnel

### 4. Logging and Monitoring

- ✅ Never log secrets (even accidentally)
- ✅ Sanitize logs to remove sensitive data
- ✅ Monitor for unauthorized access attempts
- ✅ Set up alerts for suspicious activity

### 5. Transport Security

- ✅ Always use HTTPS (never HTTP in production)
- ✅ Validate SSL certificates
- ✅ Use connection pooling to reduce exposure
- ✅ Encrypt secrets in transit (TLS/SSL)

### 6. Incident Response

- ✅ Have a plan for compromised secrets
- ✅ Immediately rotate if exposed
- ✅ Audit access logs for damage assessment
- ✅ Update all services using the secret

---

## Environment-Specific Configuration

### Development (`.env.development`)

```bash
NODE_ENV=development
DATABASE_URL=postgresql://user:pass@localhost:5432/dontforget_dev
REDIS_URL=redis://localhost:6379
JWT_SECRET=dev-secret-key-change-in-production
JWT_EXPIRES_IN=7d
PORT=3000
SENTRY_DSN=<your-dev-sentry-dsn>
POSTHOG_KEY=<your-dev-posthog-key>
ANALYTICS_ENABLED=true
GOOGLE_CLIENT_ID=<your-dev-google-id>
APPLE_CLIENT_ID=<your-dev-apple-id>
CORS_ORIGINS=http://localhost:3000,http://localhost:3001

# Mobile
API_BASE_URL=http://localhost:3000
POSTHOG_API_KEY=<your-dev-posthog-key>
SENTRY_DSN=<your-dev-sentry-dsn>
REVENUE_CAT_API_KEY=<your-dev-revenue-cat-key>
CRASH_REPORTING_ENABLED=false
PREMIUM_FEATURES_ENABLED=true
VOICE_INPUT_ENABLED=true
LOCATION_REMINDERS_ENABLED=true
CALENDAR_INTEGRATION_ENABLED=true
SUBSCRIPTION_PRODUCT_IDS=com.dontforget.premium.monthly.test,com.dontforget.premium.yearly.test
```

### Production (`.env.production` - use secure secret manager only)

```bash
NODE_ENV=production
DATABASE_URL=<your-production-postgres-url>
REDIS_URL=<your-production-redis-url>
JWT_SECRET=<your-secure-random-32-char-secret>
JWT_EXPIRES_IN=7d
PORT=3000
SENTRY_DSN=<your-production-sentry-dsn>
POSTHOG_KEY=<your-production-posthog-key>
ANALYTICS_ENABLED=true
GOOGLE_CLIENT_ID=<your-production-google-id>
APPLE_CLIENT_ID=<your-production-apple-id>
CORS_ORIGINS=https://app.yourdomain.com,https://yourdomain.com

# Mobile
API_BASE_URL=https://api.yourdomain.com
POSTHOG_API_KEY=<your-production-posthog-key>
SENTRY_DSN=<your-production-sentry-dsn>
REVENUE_CAT_API_KEY=<your-production-revenue-cat-key>
CRASH_REPORTING_ENABLED=true
PREMIUM_FEATURES_ENABLED=true
VOICE_INPUT_ENABLED=true
LOCATION_REMINDERS_ENABLED=true
CALENDAR_INTEGRATION_ENABLED=true
SUBSCRIPTION_PRODUCT_IDS=com.dontforget.premium.monthly,com.dontforget.premium.yearly
```

---

## Template Files Reference

Use these template files as references—never use them as actual `.env` files:

- **Server:** `apps/server/.env.production.template`
- **Mobile:** `apps/mobile-backup/.env.production.template`

Copy the template, replace all `<YOUR_*>` placeholders with actual values, and store securely.

---

## Troubleshooting

### "JWT Secret not configured"

**Solution:** Ensure `JWT_SECRET` is set in environment

```bash
echo $JWT_SECRET  # Should not be empty
```

### "Database connection refused"

**Solution:** Verify `DATABASE_URL` and database is running

```bash
psql "$DATABASE_URL" -c "SELECT 1;"
```

### "CORS error: Origin not allowed"

**Solution:** Add your domain to `CORS_ORIGINS`

```bash
# Check current setting
echo $CORS_ORIGINS
# Should include your domain
```

### "Sentry events not showing"

**Solution:** Verify `SENTRY_DSN` and project settings

```bash
# Check DSN format
echo $SENTRY_DSN | grep -E '^https://.*@.*\.ingest\.sentry\.io/.*'
```

### "RevenueCat not recognizing subscription"

**Solution:** Verify `SUBSCRIPTION_PRODUCT_IDS` match App Store and Google Play

```bash
# Check product IDs
echo $SUBSCRIPTION_PRODUCT_IDS | tr ',' '\n'
# Should match exactly with App Store Connect and Google Play Console
```

---

## Additional Resources

- [Sentry Documentation](https://docs.sentry.io/)
- [PostHog Documentation](https://posthog.com/docs)
- [RevenueCat Documentation](https://docs.revenuecat.com/)
- [Prisma Database Documentation](https://www.prisma.io/docs/concepts/database-connectors/postgresql)
- [BullMQ Documentation](https://docs.bullmq.io/)
- [JWT Best Practices](https://tools.ietf.org/html/rfc7519)
- [OWASP API Security](https://owasp.org/www-project-api-security/)

---

**Last Updated:** March 2026
**Document Version:** 1.0
**Status:** Production Ready
