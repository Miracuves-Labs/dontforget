# Analytics Setup Guide (Sentry + PostHog)

This guide defines the production-ready analytics and crash-reporting setup for `dontforget` across mobile (React Native) and backend (NestJS), including privacy controls and event standards.

## 1) Existing Integration Snapshot

Current mobile analytics implementation:

- `apps/mobile/src/services/AnalyticsService.ts`
- `apps/mobile/src/services/AppConfigService.ts`
- `apps/mobile/src/config/development.ts`
- `apps/mobile/src/config/production.ts`

Current behavior:

- Sentry initialized with `dsn`, `environment`, `tracesSampleRate`, and `beforeSend`
- PostHog initialized with `apiKey` and `host`
- Unified user identification (`Sentry.setUser` + `posthog.identify`)
- Event capture to PostHog, plus Sentry breadcrumbs for context
- Custom error capture via `reportError`, tags, and context helpers

## 2) Architecture and Data Flow

- **Sentry**: crash reporting, exception capture, performance tracing
- **PostHog**: product analytics, funnels, retention, feature flag rollout
- **Cross-linking**: include `userId` and stable correlation metadata in both systems for easier debugging
- **Privacy default**: analytics disabled in development by default; production enabled with opt-out support

## 3) Sentry Setup

### 3.1 Create Sentry Projects

1. Create an organization in Sentry.
2. Create two projects:
   - `dontforget-mobile` (React Native)
   - `dontforget-backend` (Node/NestJS)
3. Create environments at minimum:
   - `development`
   - `staging` (if used)
   - `production`

### 3.2 DSN and Key Management

- Generate DSN per project.
- Store DSNs in environment-specific config only.
- Never commit real DSNs in docs, source, or `.example` files.

Recommended names:

- Mobile: `SENTRY_DSN`
- Backend: `SENTRY_DSN`
- Optional: `SENTRY_ENVIRONMENT`, `SENTRY_RELEASE`, `SENTRY_TRACES_SAMPLE_RATE`, `SENTRY_PROFILES_SAMPLE_RATE`

### 3.3 Source Maps (Mobile + Backend)

Source maps are required for readable stack traces.

- **Mobile (React Native/Expo)**:
  - Upload JavaScript and Hermes source maps during CI builds.
  - Set `release` and `dist` consistently between app runtime and upload job.
- **Backend (NestJS)**:
  - Emit source maps in TypeScript build (`sourceMap: true`).
  - Upload maps during deployment with the same `release` value.

Release naming standard:

- `dontforget-mobile@<version>+<build>`
- `dontforget-backend@<git_sha>`

### 3.4 Error Filtering and Grouping

Use `beforeSend` to drop noisy or non-actionable events.

Filter out:

- Network offline errors with expected retry behavior
- User-cancelled flows (for example auth/purchase cancellation)
- Known benign third-party SDK warnings

Keep grouping stable:

- Avoid dynamic values in error message text
- Capture canonical error names/codes
- Use tags for dynamic context (platform, feature, build)

### 3.5 Performance Monitoring

- Start with conservative sampling:
  - `tracesSampleRate: 0.1` (10%) in production
  - Increase only where needed
- Track:
  - app start and cold start
  - screen transition latency
  - sync duration and failures
  - backend request latency and error rate

### 3.6 User Identification and Context

- Set user only after authentication (`id` is required)
- Do not send plaintext PII unless strictly required and consented
- Prefer hashed or internal identifiers
- Clear user on logout (`Sentry.setUser(null)`)

## 4) PostHog Setup

### 4.1 Create PostHog Project

1. Create a PostHog project (for example `dontforget-mobile`).
2. Set data region per compliance requirements (EU/US).
3. Copy project API key (public key for client SDK).

### 4.2 API Key and Host Management

- Configure:
  - `POSTHOG_API_KEY`
  - `POSTHOG_HOST` (default `https://app.posthog.com` or self-hosted URL)
- Never commit real keys.
- Rotate keys on incident response.

### 4.3 Event Tracking Model

Define one canonical event taxonomy and property schema.

Rules:

- Use stable event names (title case or snake_case, not mixed)
- Keep property keys consistent across events
- Avoid unbounded high-cardinality properties
- Include platform/build/app_version when useful

### 4.4 User Properties

Core user properties (non-sensitive):

- `userId`
- `subscription` (`free` or `pro`)
- `environment`
- `appVersion`
- `platform`

Never set:

- raw access tokens
- payment card data
- sensitive health/biometric data

### 4.5 Feature Flags (Optional)

- Enable PostHog feature flags for staged rollouts.
- Cache evaluations client-side for performance.
- Keep local defaults in app for offline/fail-safe behavior.
- Flag names should map to app feature constants.

## 5) Mobile Integration (React Native)

### 5.1 React Native Sentry Setup

- Install and configure `@sentry/react-native`.
- Initialize once at app startup.
- Set:
  - `dsn`
  - `environment`
  - `release`
  - `tracesSampleRate`
  - `beforeSend` filter

### 5.2 PostHog React Native SDK Setup

- Install and configure `posthog-react-native`.
- Initialize with API key + host.
- Capture events through one shared service layer (`AnalyticsService`).
- Use `identify` after login and `reset` on logout.

### 5.3 Privacy and Consent (GDPR/CCPA)

- Require consent before enabling analytics in jurisdictions where required.
- Respect "Do Not Track" and platform privacy settings where applicable.
- Minimize data collection to required product and reliability signals.
- Define retention periods and deletion policy.

Consent model recommendation:

- `analytics_enabled`: controls PostHog events
- `crash_reporting_enabled`: controls Sentry reporting
- Store consent locally and sync preference to backend profile

### 5.4 Opt-Out Mechanisms

Implement in-app toggles:

- Disable PostHog capture immediately
- Disable Sentry event sending (or drop in `beforeSend`)
- Keep critical crash capture only if policy/legal basis allows
- On opt-out, clear queued analytics data where SDK supports it

### 5.5 Performance Impact Controls

- Batch analytics events and avoid synchronous capture in render paths
- Keep event payload small
- Avoid tracking on every keystroke or rapidly repeating interactions
- Use sampling for noisy telemetry

## 6) Backend Integration (NestJS)

### 6.1 Sentry Module Setup

Recommended wiring:

- Initialize Sentry in bootstrap (`main.ts`) with DSN/environment/release
- Add global exception filter to capture unhandled errors
- Add interceptor or middleware for tracing and request context

### 6.2 Request Logging and Correlation

- Attach request ID/correlation ID on every request
- Add tags to Sentry scope:
  - `request_id`
  - `route`
  - `method`
  - `user_id` (if authenticated)
- Never include secrets in logs or Sentry context

### 6.3 Error Capture Standards

- Capture handled domain errors only when actionable
- Mark expected validation/business errors with lower severity or skip capture
- Use consistent error classes/codes for cleaner grouping

### 6.4 Performance Tracing

- Enable trace sampling in production at low rate first
- Capture slow endpoints and database-heavy routes
- Review P95/P99 latency and tune sample rates by route

## 7) Tracked Events Standard (Current)

Current events from `AnalyticsService` and `AppConfigService`:

| Event                         | Properties                                   |
| ----------------------------- | -------------------------------------------- |
| `App Started`                 | none                                         |
| `App Backgrounded`            | none                                         |
| `App Foregrounded`            | none                                         |
| `Screen Viewed`               | `screen`, optional additional properties     |
| `User Signed In`              | `method` (`apple` or `google`)               |
| `User Signed Out`             | none                                         |
| `Task Created`                | `listId`                                     |
| `Task Completed`              | `taskId`                                     |
| `List Created`                | none                                         |
| `Reminder Set`                | `type` (`time` or `location`)                |
| `Sync Completed`              | `success`, optional `duration`               |
| `Purchase Made`               | `productId`, optional `price`                |
| `$purchase` (PostHog)         | `product`, `amount`                          |
| `Subscription Status Changed` | `status` (`active`, `inactive`, `cancelled`) |

Recommendations:

- Use string enum constants from `apps/mobile/src/config/analytics.ts`
- Keep property keys stable and documented
- Add schema validation in development builds for event payloads

## 8) Mobile Configuration Keys

### 8.1 Existing Keys in App Config

In `apps/mobile/src/config/development.ts`:

- `ANALYTICS.SENTRY_DSN`
- `ANALYTICS.POSTHOG_API_KEY`
- `ANALYTICS.POSTHOG_HOST`
- `ANALYTICS.ENABLED`
- `FEATURES.ANALYTICS_ENABLED`
- `FEATURES.CRASH_REPORTING_ENABLED`

In `apps/mobile/src/config/production.ts`:

- `SENTRY_DSN`
- `POSTHOG_API_KEY`
- `POSTHOG_HOST`
- `FEATURES.ANALYTICS_ENABLED`
- `FEATURES.CRASH_REPORTING_ENABLED`

### 8.2 Recommended Key Alignment

To avoid environment shape mismatch, standardize production config to match development:

- `ANALYTICS.SENTRY_DSN`
- `ANALYTICS.POSTHOG_API_KEY`
- `ANALYTICS.POSTHOG_HOST`
- `ANALYTICS.ENABLED`

## 9) Security and Privacy Checklist

- [ ] No API keys or DSNs committed
- [ ] Consent gate implemented before analytics/crash collection (where required)
- [ ] No direct PII capture without legal basis
- [ ] Data retention and deletion policy documented
- [ ] Sentry `beforeSend` filtering in place
- [ ] PostHog event/property schema reviewed
- [ ] Performance sampling configured to acceptable overhead
- [ ] Opt-out behavior tested end-to-end

## 10) Rollout Plan

1. Create Sentry/PostHog projects and keys.
2. Configure mobile + backend environment variables.
3. Upload source maps in CI.
4. Validate event taxonomy against `analytics.ts` constants.
5. Enable production sampling and monitor volume/cost.
6. Run privacy review and confirm consent/opt-out UX.
7. Roll out gradually with feature flags.
