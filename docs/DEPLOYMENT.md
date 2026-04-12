# Production Deployment Guide

This guide covers deploying the DontForget application to production, including GitHub Actions CI/CD setup, environment variable configuration, and post-deployment verification.

## 1. Overview

The DontForget application consists of two deployable components:

- **Server (NestJS)**: REST API backend deployed to a production environment (e.g., AWS, Heroku, Railway)
- **Mobile (React Native/Expo)**: iOS and Android apps deployed via App Store and Google Play

This guide focuses on automating deployment via GitHub Actions and ensuring all production secrets and environment variables are properly configured.

## 2. Prerequisites

Before deploying to production:

1. **GitHub Repository Access**: You have admin access to the repository and can manage GitHub Actions secrets
2. **Deployment Targets**: You have accounts and credentials for:
   - Production database (PostgreSQL)
   - Production cache (Redis)
   - Server hosting (AWS, Heroku, Railway, etc.)
   - Mobile app stores (Apple App Store, Google Play Console)
   - Third-party services (Sentry, PostHog, RevenueCat, OAuth providers)

3. **Local Configuration**: You have completed the setup guides for:
   - [OAUTH_SETUP.md](./OAUTH_SETUP.md) - Google & Apple OAuth credentials
   - [ANALYTICS_SETUP.md](./ANALYTICS_SETUP.md) - Sentry & PostHog integration
   - [REVENUECAT_SETUP.md](./REVENUECAT_SETUP.md) - In-app purchase configuration
   - [SECRETS_MANAGEMENT.md](./SECRETS_MANAGEMENT.md) - Complete environment variable documentation

4. **Secret Values**: You have all production secret values ready (do not create them yet—this guide will show where to store them)

## 3. GitHub Actions Secrets Setup

GitHub Actions allows you to store sensitive information as encrypted secrets that can be safely used in CI/CD workflows.

### 3.1 Creating GitHub Actions Secrets

**Important**: Never commit `.env` files or actual secret values to git. GitHub Actions secrets are the secure way to pass environment variables to deployed applications.

To create a GitHub Actions secret:

1. Navigate to your repository on GitHub
2. Go to **Settings → Secrets and variables → Actions**
3. Click **New repository secret**
4. Enter the secret name (e.g., `JWT_SECRET`)
5. Paste the secret value in the **Secret** field
6. Click **Add secret**

Repeat this process for each production environment variable listed in section 3.2.

**Note**: GitHub Actions secrets are encrypted at rest and only decrypted when used in workflows. They will not be logged or displayed in workflow output unless explicitly printed (which you should never do).

### 3.2 Required GitHub Actions Secrets

Use the table below to create all required GitHub Actions secrets. Detailed information about each secret (how to obtain it, validation rules, security notes) is available in [SECRETS_MANAGEMENT.md](./SECRETS_MANAGEMENT.md).

#### Server Secrets (12 total)

| Secret Name         | Description                        | Obtain From                      | Reference                                                                  |
| ------------------- | ---------------------------------- | -------------------------------- | -------------------------------------------------------------------------- |
| `NODE_ENV`          | Deployment environment             | Literal: `production`            | [SECRETS_MANAGEMENT.md §2.1](./SECRETS_MANAGEMENT.md#21-node_env)          |
| `DATABASE_URL`      | PostgreSQL connection string       | Your production database         | [SECRETS_MANAGEMENT.md §2.2](./SECRETS_MANAGEMENT.md#22-database_url)      |
| `REDIS_URL`         | Redis connection string            | Your production Redis instance   | [SECRETS_MANAGEMENT.md §2.3](./SECRETS_MANAGEMENT.md#23-redis_url)         |
| `JWT_SECRET`        | JWT signing secret (⚠️ CRITICAL)   | Generate: `openssl rand -hex 32` | [SECRETS_MANAGEMENT.md §2.4](./SECRETS_MANAGEMENT.md#24-jwt_secret)        |
| `JWT_EXPIRES_IN`    | JWT expiration time                | Recommended: `7d`                | [SECRETS_MANAGEMENT.md §2.5](./SECRETS_MANAGEMENT.md#25-jwt_expires_in)    |
| `PORT`              | Server port                        | Recommended: `3000` (container)  | [SECRETS_MANAGEMENT.md §2.6](./SECRETS_MANAGEMENT.md#26-port)              |
| `SENTRY_DSN`        | Error tracking URL                 | Sentry project settings          | [ANALYTICS_SETUP.md](./ANALYTICS_SETUP.md)                                 |
| `POSTHOG_KEY`       | Analytics API key                  | PostHog project settings         | [ANALYTICS_SETUP.md](./ANALYTICS_SETUP.md)                                 |
| `ANALYTICS_ENABLED` | Analytics feature flag             | Literal: `true`                  | [SECRETS_MANAGEMENT.md §2.9](./SECRETS_MANAGEMENT.md#29-analytics_enabled) |
| `GOOGLE_CLIENT_ID`  | Google OAuth client ID             | Google Cloud Console             | [OAUTH_SETUP.md](./OAUTH_SETUP.md)                                         |
| `APPLE_CLIENT_ID`   | Apple OAuth client ID              | Apple Developer Console          | [OAUTH_SETUP.md](./OAUTH_SETUP.md)                                         |
| `CORS_ORIGINS`      | CORS allowed origins (⚠️ CRITICAL) | Your production domain(s)        | [SECRETS_MANAGEMENT.md §2.12](./SECRETS_MANAGEMENT.md#212-cors_origins)    |

#### Mobile Secrets (11 total)

Mobile environment variables are typically committed to the codebase as configuration objects (since they contain no sensitive data like API keys). However, sensitive values like `SENTRY_DSN` and `POSTHOG_API_KEY` should be stored as GitHub Actions secrets if using secrets in your CI/CD mobile build process.

| Secret Name                | Description                        | Obtain From                    | Reference                                                                             |
| -------------------------- | ---------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------- |
| `API_BASE_URL`             | Server API endpoint                | Your production server URL     | [SECRETS_MANAGEMENT.md §3.1](./SECRETS_MANAGEMENT.md#31-api_base_url)                 |
| `SENTRY_DSN`               | Error tracking URL                 | Sentry project settings        | [ANALYTICS_SETUP.md](./ANALYTICS_SETUP.md)                                            |
| `POSTHOG_API_KEY`          | Analytics API key                  | PostHog project settings       | [ANALYTICS_SETUP.md](./ANALYTICS_SETUP.md)                                            |
| `REVENUE_CAT_API_KEY`      | In-app purchases API key           | RevenueCat dashboard           | [REVENUECAT_SETUP.md](./REVENUECAT_SETUP.md)                                          |
| Feature Flags (6)          | Enable/disable features            | Development decision           | [SECRETS_MANAGEMENT.md §3.5-3.10](./SECRETS_MANAGEMENT.md#35-crash_reporting_enabled) |
| `SUBSCRIPTION_PRODUCT_IDS` | App Store & Play Store product IDs | App Store & Play Store Console | [REVENUECAT_SETUP.md](./REVENUECAT_SETUP.md)                                          |

**Important**: For mobile, feature flags and configuration are typically environment-specific constants in code. Only store truly sensitive values (API keys, DSNs) as GitHub Actions secrets.

## 4. Environment Variables Configuration

### 4.1 Server Deployment

The server expects all environment variables from section 3.2 to be available at runtime. How you provide these depends on your deployment target:

**Docker / Container Deployment** (Recommended for production):

- Pass secrets via GitHub Actions to a build step
- Inject into container environment variables at runtime
- Example: `docker run -e DATABASE_URL=${{ secrets.DATABASE_URL }} myapp:latest`

**Heroku Deployment**:

- Set config vars: `heroku config:set JWT_SECRET=${{ secrets.JWT_SECRET }}`
- Or use Heroku integration with GitHub Actions

**Railway / Other Platforms**:

- Use platform-specific secret management (Railway has built-in secret management)
- Reference GitHub Actions secrets in your CI/CD workflow

**Example GitHub Actions Workflow** (for reference):

```yaml
name: Deploy Server
on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3

      - name: Deploy to production
        env:
          NODE_ENV: production
          DATABASE_URL: ${{ secrets.DATABASE_URL }}
          REDIS_URL: ${{ secrets.REDIS_URL }}
          JWT_SECRET: ${{ secrets.JWT_SECRET }}
          SENTRY_DSN: ${{ secrets.SENTRY_DSN }}
          POSTHOG_KEY: ${{ secrets.POSTHOG_KEY }}
          CORS_ORIGINS: ${{ secrets.CORS_ORIGINS }}
          # ... other environment variables
        run: |
          # Your deployment script here
```

### 4.2 Mobile Deployment

Mobile apps typically use environment-specific configuration files:

**iOS/Android Configuration**:

- Development: Points to `http://localhost:3000` (or dev server)
- Production: Points to your production server URL

Configuration is usually baked into the app at build time and does not change at runtime. For example:

```typescript
// apps/mobile-backup/src/config/environment.ts
export const CONFIG = __DEV__
  ? {
      API_BASE_URL: 'http://localhost:3000',
      SENTRY_DSN: process.env.EXPO_PUBLIC_SENTRY_DSN_DEV,
      // ...
    }
  : {
      API_BASE_URL: 'https://api.dontforget.app',
      SENTRY_DSN: process.env.EXPO_PUBLIC_SENTRY_DSN_PROD,
      // ...
    };
```

Use GitHub Actions secrets during the build process:

```yaml
- name: Build iOS app
  env:
    EXPO_PUBLIC_SENTRY_DSN_PROD: ${{ secrets.SENTRY_DSN }}
    # ... other environment variables
  run: eas build --platform ios
```

### 4.3 Validation and Testing

After deploying with environment variables:

1. **Server Health Check**:
   - Verify server starts without errors: `GET /health` (or your health check endpoint)
   - Verify database connection: Run migrations and check application logs
   - Verify Sentry DSN is working: Check Sentry dashboard for received errors

2. **Mobile Validation**:
   - Build and deploy to staging first
   - Test API calls to production server
   - Verify analytics events are received in PostHog
   - Test in-app purchases via RevenueCat

3. **Log Verification**:
   - Check server logs for any environment variable errors
   - Verify no hardcoded secrets appear in logs (should see `undefined` or error if missing)
   - Review GitHub Actions workflow logs to ensure no secrets are printed

## 5. Production Deployment Checklist

Before deploying to production, verify each item:

### Pre-Deployment

- [ ] All GitHub Actions secrets created (section 3.2)
- [ ] Server database migrations tested on staging
- [ ] Server code tested and reviewed
- [ ] Mobile app built and tested on staging
- [ ] All third-party API keys verified and non-expired
  - [ ] Google OAuth credentials active
  - [ ] Apple OAuth credentials active
  - [ ] Sentry project accessible
  - [ ] PostHog project accessible
  - [ ] RevenueCat project accessible (mobile)

### Secrets Verification

- [ ] `JWT_SECRET` is strong (32+ characters, cryptographically random)
- [ ] `DATABASE_URL` points to production database (not staging)
- [ ] `REDIS_URL` points to production Redis (not staging)
- [ ] `CORS_ORIGINS` includes only production domain(s)
- [ ] `API_BASE_URL` (mobile) points to production server
- [ ] No hardcoded API keys in code (all moved to GitHub Actions secrets)
- [ ] No `.env` files committed to git
- [ ] `.env` files in `.gitignore` ✓

### Server-Specific

- [ ] Server environment variables file (`.env.production`) matches template
- [ ] All required environment variables present (no empty values)
- [ ] Server starts successfully with environment variables
- [ ] Database connection working
- [ ] Redis connection working
- [ ] CORS configuration allows only production domains

### Mobile-Specific

- [ ] Mobile configuration points to production server
- [ ] Feature flags set appropriately for production
- [ ] RevenueCat product IDs configured correctly
- [ ] App signing certificates current and valid
- [ ] Build targets latest OS versions

### Post-Deployment

- [ ] Server health endpoint returns success
- [ ] Mobile app successfully connects to production server
- [ ] Authentication flow works end-to-end
- [ ] Error tracking (Sentry) receives events
- [ ] Analytics (PostHog) records user events
- [ ] In-app purchases work (if applicable)
- [ ] No sensitive values in logs or error messages

## 6. Post-Deployment Verification

After deploying to production:

### 6.1 Server Verification

1. **Health Check**:

   ```bash
   curl https://api.dontforget.app/health
   # Should return: { "status": "ok" }
   ```

2. **Database Connection**:
   - Check application logs for database connection errors
   - Run a test query: `SELECT 1;` via your database client

3. **API Test**:
   - Test an unauthenticated endpoint (e.g., `GET /api/health`)
   - Test an authenticated endpoint with valid token
   - Verify CORS headers are correct

4. **Error Tracking**:
   - Visit Sentry dashboard
   - Verify recent issues from production environment are appearing
   - Check for any unexpected errors

5. **Analytics**:
   - Visit PostHog dashboard
   - Verify events from production are being recorded
   - Check user activity timeline

### 6.2 Mobile Verification

1. **Install App**:
   - Download from App Store or Play Store
   - Verify version number matches deployment

2. **API Connectivity**:
   - Open app
   - Perform an action that requires API call (login, fetch data)
   - Verify request succeeds (check Charles Proxy / Burp Suite if needed)

3. **Error Tracking**:
   - Force a crash or error in the app
   - Verify error appears in Sentry within 2-3 minutes

4. **Analytics**:
   - Perform various user actions
   - Verify events appear in PostHog within 5-10 minutes

5. **In-App Purchases** (if applicable):
   - Attempt to purchase a subscription
   - Verify transaction in RevenueCat dashboard
   - Verify user entitlements update correctly

### 6.3 Monitoring Setup

- [ ] Sentry alerts configured for critical errors
- [ ] PostHog dashboards created for key metrics
- [ ] Server uptime monitoring enabled (e.g., UptimeRobot, Pingdom)
- [ ] Database backups configured and tested
- [ ] Log aggregation enabled (e.g., CloudWatch, Datadog)
- [ ] Team notifications configured for critical alerts

## 7. Monitoring & Maintenance

### 7.1 Regular Checks

**Daily**:

- Monitor Sentry for new critical errors
- Check server logs for warnings
- Verify uptime monitoring shows green status

**Weekly**:

- Review PostHog analytics for anomalies
- Check database size and growth rate
- Review API response times

**Monthly**:

- Test database backup restoration
- Audit GitHub Actions secrets (remove unused, rotate old)
- Review third-party API quotas and usage

### 7.2 Updating Secrets

If you need to rotate a secret (e.g., JWT_SECRET):

1. Generate new secret value
2. Create new GitHub Actions secret with `_NEW` suffix (e.g., `JWT_SECRET_NEW`)
3. Deploy with both old and new secrets
4. Update application to use new secret
5. Verify all systems working
6. Delete old GitHub Actions secret
7. Remove `_NEW` suffix from new secret name
8. Redeploy

**Important**: Never delete a secret before verifying the new one is working—this could break production.

### 7.3 Emergency Access

In case of emergency (e.g., lost database credentials):

1. **Contact platform support**: Heroku, Railway, AWS support can help recover credentials
2. **Use backup secrets**: If you maintain backup copies of secrets in secure storage (e.g., password manager), use those
3. **Rotate and redeploy**: After recovering/resetting credentials, create new GitHub Actions secrets and redeploy

⚠️ **Never store production secrets in plain text files, even for emergency access.**

## 8. Troubleshooting

### Server fails to start: "Error: Missing required environment variable"

**Cause**: Required environment variable not provided at runtime

**Solution**:

1. Check GitHub Actions secrets exist (section 3.2)
2. Verify environment variable is passed to container/process
3. Check server logs for which variable is missing
4. Reference [SECRETS_MANAGEMENT.md](./SECRETS_MANAGEMENT.md) for variable requirements

### "CORS policy: No 'Access-Control-Allow-Origin' header"

**Cause**: Mobile app request is being blocked by CORS policy

**Solution**:

1. Verify `CORS_ORIGINS` GitHub Actions secret contains your production domain
2. Check server startup logs for CORS configuration
3. Verify mobile app is making requests to production server URL (not staging)
4. Reference [SECRETS_MANAGEMENT.md §2.12](./SECRETS_MANAGEMENT.md#212-cors_origins) for CORS configuration

### Mobile app says "Cannot reach server" or API calls timeout

**Cause**: Mobile cannot connect to production server

**Solution**:

1. Verify `API_BASE_URL` in mobile config points to correct server
2. Ping production server from mobile device to verify network connectivity
3. Check server health endpoint: `curl https://api.dontforget.app/health`
4. Verify firewall rules allow mobile app connections
5. Check mobile build used production configuration (not staging)

### "Database connection failed" in server logs

**Cause**: Server cannot connect to production database

**Solution**:

1. Verify `DATABASE_URL` GitHub Actions secret is correct
2. Test database connection manually: `psql $DATABASE_URL -c "SELECT 1;"`
3. Check database credentials are not expired
4. Verify database firewall allows server's IP address
5. Reference [SECRETS_MANAGEMENT.md §2.2](./SECRETS_MANAGEMENT.md#22-database_url) for DATABASE_URL format

### Sentry/PostHog not receiving events

**Cause**: Analytics DSN or API keys are incorrect or invalid

**Solution**:

1. Verify `SENTRY_DSN` and `POSTHOG_KEY` GitHub Actions secrets match project settings
2. Log into Sentry/PostHog dashboards and verify projects exist and are active
3. Check API keys have not been revoked
4. Verify no analytics are silently failing in logs (look for error messages)
5. Reference [ANALYTICS_SETUP.md](./ANALYTICS_SETUP.md) for setup instructions

### In-app purchase not working (mobile)

**Cause**: RevenueCat API key or product IDs are incorrect

**Solution**:

1. Verify `REVENUE_CAT_API_KEY` is correct in mobile build secrets
2. Verify `SUBSCRIPTION_PRODUCT_IDS` match App Store & Play Store product IDs exactly
3. Check RevenueCat dashboard for app configuration
4. Verify app in App Store & Play Store is linked to RevenueCat
5. Reference [REVENUECAT_SETUP.md](./REVENUECAT_SETUP.md) for complete setup

### "Unauthorized" errors on API calls (HTTP 401)

**Cause**: JWT token is invalid or expired

**Solution**:

1. Verify `JWT_SECRET` GitHub Actions secret is correct
2. Ensure mobile app is including Authorization header with valid token
3. Check token expiration time (`JWT_EXPIRES_IN`)
4. Verify client and server are using same JWT_SECRET
5. Reference [SECRETS_MANAGEMENT.md §2.4](./SECRETS_MANAGEMENT.md#24-jwt_secret) for JWT_SECRET requirements

## 9. Additional Resources

- **GitHub Actions Documentation**: https://docs.github.com/en/actions
- **GitHub Secrets Management**: https://docs.github.com/en/actions/security-guides/encrypted-secrets
- **NestJS Configuration**: https://docs.nestjs.com/techniques/configuration
- **React Native Environment**: https://reactnative.dev/docs/environment-setup
- **Prisma Deployment**: https://www.prisma.io/docs/guides/deployment
- **Sentry Documentation**: https://docs.sentry.io/
- **PostHog Documentation**: https://posthog.com/docs
- **Related Documentation**:
  - [OAUTH_SETUP.md](./OAUTH_SETUP.md) - OAuth configuration
  - [ANALYTICS_SETUP.md](./ANALYTICS_SETUP.md) - Sentry & PostHog setup
  - [REVENUECAT_SETUP.md](./REVENUECAT_SETUP.md) - In-app purchases
  - [SECRETS_MANAGEMENT.md](./SECRETS_MANAGEMENT.md) - Complete secret reference

---

**Last Updated**: Production Phase 3 Completion
**Status**: Complete - All 12 server and 11 mobile environment variables documented with GitHub Actions setup instructions
