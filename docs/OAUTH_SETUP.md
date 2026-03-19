# OAuth Setup Guide (Apple + Google)

This guide explains how to configure Apple Sign-In and Google OAuth for the server and mobile apps in this repository.

## 1) Current Auth Flow in This Codebase

Based on:

- `apps/server/src/auth/auth.service.ts`
- `apps/server/src/auth/dto/create-session.dto.ts`
- `apps/mobile/src/services/AuthService.ts`

How auth works today:

1. Mobile app gets an ID token from Apple or Google SDK.
2. Mobile sends `POST /auth/session` with:
   - `provider`: `apple` or `google`
   - `token`: provider ID token
3. Server verifies token:
   - Google: `google-auth-library` with `GOOGLE_CLIENT_ID` as audience
   - Apple: `node-apple-signin` with `APPLE_CLIENT_ID` as audience
4. Server creates/fetches user and returns app JWT.

Important implication:

- OAuth provider config must issue ID tokens whose audience matches server env values.

---

## 2) Apple Sign-In Setup

## 2.1 Prerequisites

- Apple Developer Program membership
- Access to Apple Developer Console: https://developer.apple.com/account/
- Final iOS bundle ID (for native iOS)
- Backend base URL (for web/Android callback flow)

## 2.2 Create/Verify App ID (Bundle ID)

1. Open **Certificates, Identifiers & Profiles**.
2. Go to **Identifiers** -> **App IDs**.
3. Create (or select) your iOS app ID.
4. Enable capability: **Sign In with Apple**.

Screenshot description:

- "Identifiers list page with your App ID selected and `Sign In with Apple` capability toggle enabled."

Why this matters:

- Native iOS Sign In with Apple requires this capability on the app bundle identifier.

## 2.3 Create Service ID (Web/OAuth Client)

Service ID is required for web-style OAuth flows and is commonly used for Android and backend callback flows.

1. In **Identifiers**, click **+** and choose **Services IDs**.
2. Create a new Service ID (for example: `com.yourcompany.dontforget.service`).
3. Open the Service ID and enable **Sign In with Apple**.
4. Click **Configure** under Sign In with Apple.
5. Set:
   - **Primary App ID**: your iOS app App ID
   - **Domains and Subdomains**: backend domain (for example `api.dontforget.app`)
   - **Return URLs**: OAuth callback URL (for example `https://api.dontforget.app/auth/apple/callback`)

Screenshot description:

- "Service ID configuration modal showing domain and return URL fields with save button enabled."

## 2.4 Create Sign In with Apple Key (Private Key)

1. Go to **Keys** section and click **+**.
2. Name the key (example: `DontForget Apple Sign-In`).
3. Enable **Sign In with Apple** capability for this key.
4. Configure it against your primary App ID.
5. Create and download `.p8` key file.
6. Save these values securely:
   - **Key ID**
   - **Team ID**
   - **Service ID / Client ID**
   - Downloaded `.p8` file contents

Critical:

- You can download the `.p8` file only once.
- Store it in a secret manager, never in git.

Screenshot description:

- "New key confirmation page showing Key ID and one-time Download button for `.p8` file."

## 2.5 Apple Client ID Choice (What to use in server env)

For server token verification, `APPLE_CLIENT_ID` must match the `aud` claim in Apple ID token.

Use one of the following depending on mobile SDK flow:

- Native iOS App ID audience: bundle ID (example: `com.yourcompany.dontforget`)
- Web/Service audience: Service ID (example: `com.yourcompany.dontforget.service`)

If iOS and Android produce different `aud` values, support both in backend validation logic (or normalize SDK flow). Current server code validates against one `APPLE_CLIENT_ID`.

## 2.6 Platform Differences (Apple)

### iOS

- Requires App ID capability `Sign In with Apple`
- Usually uses bundle ID as audience
- Works with native Apple auth APIs

### Android

- No native Apple Sign-In API
- Uses browser/web OAuth flow via Service ID and redirect URI
- Typically produces ID token audience tied to Service ID

### Recommendation

- Decide one cross-platform audience strategy early:
  - Option A: Use Service ID-based flow across platforms
  - Option B: Update backend to accept multiple valid Apple audiences

## 2.7 Apple Testing Checklist

- iOS sign-in succeeds and returns ID token
- Android sign-in web flow returns ID token
- Server `/auth/session` accepts both tokens for intended audience(s)
- First login creates user, second login reuses same user
- Email edge case handled (Apple private relay or missing email after first sign-in)

---

## 3) Google OAuth Setup

## 3.1 Prerequisites

- Google Cloud project
- OAuth consent screen configured
- Package IDs / bundle IDs for mobile apps

Console: https://console.cloud.google.com/

## 3.2 Configure OAuth Consent Screen

1. Open **APIs & Services** -> **OAuth consent screen**.
2. Choose app type (External or Internal).
3. Fill app name, support email, developer contact.
4. Add scopes needed by your app.
5. Add test users if app is in testing mode.

Screenshot description:

- "OAuth consent screen summary with app information and scopes section expanded."

## 3.3 Create OAuth 2.0 Client IDs

Create separate clients per platform/environment:

1. Go to **APIs & Services** -> **Credentials**.
2. Click **Create Credentials** -> **OAuth client ID**.
3. Create at least:
   - iOS client (Bundle ID)
   - Android client (Package name + SHA-1)
   - Web client (if using browser/Expo web flow)
4. Save each generated client ID.

Screenshot description:

- "Credentials list containing multiple OAuth 2.0 Client IDs labeled iOS, Android, and Web."

## 3.4 Redirect URI Configuration

If using web-based OAuth flow, configure authorized redirect URIs on Web client:

- Development example: `http://localhost:3001/auth/google/callback`
- Production example: `https://api.dontforget.app/auth/google/callback`

For Expo native app schemes (if used), add your scheme redirect URI as required by your OAuth library.

Common pitfall:

- Redirect URI must match exactly (scheme, path, trailing slash).

## 3.5 Required Google Scopes

Minimal for this auth flow:

- `openid`
- `email`
- `profile`

Rationale:

- Server currently expects token payload with `sub` and `email`; `name` is optional.

## 3.6 Platform Differences (Google)

### iOS

- Uses iOS OAuth client ID tied to bundle ID
- Ensure bundle ID exactly matches app configuration

### Android

- Uses Android OAuth client ID tied to package name + SHA-1
- Debug and release keystores need distinct SHA-1 fingerprints

### Recommendation

- Keep separate client IDs for each platform and each environment (dev/stage/prod)
- In backend, set verification audience to the client ID expected from mobile token source

## 3.7 Google Testing Checklist

- Google sign-in works on iOS and Android
- ID token includes `aud`, `sub`, `email`
- `aud` matches `GOOGLE_CLIENT_ID` in server env
- `/auth/session` returns app JWT and user data
- Repeat login links to same user record

---

## 4) Environment Configuration

Use the template file:

- `apps/server/.env.oauth.example`

### 4.1 Required Variables for Current Server Code

Required right now:

- `GOOGLE_CLIENT_ID`
- `APPLE_CLIENT_ID`

Also required for app auth runtime:

- `JWT_SECRET`
- `JWT_EXPIRES_IN`

### 4.2 Recommended Extended Variables

Recommended for complete provider configuration and future-proofing:

- Apple: Team ID, Key ID, private key, callback URL, bundle ID, service ID
- Google: iOS/Android/Web client IDs, client secret (web), callback URL

These are included in `apps/server/.env.oauth.example`.

### 4.3 Secret Storage Best Practices

Never store credentials in source control:

- Do not commit `.env`
- Do not commit `.p8` key files

Use secret managers:

- 1Password / Bitwarden for local dev
- Cloud secrets manager in deployed environments (AWS/GCP/Azure/Render/Vercel)

Operational best practices:

- Rotate OAuth secrets and keys on schedule
- Restrict console IAM permissions (least privilege)
- Keep separate credentials for dev/stage/prod
- Audit access and key usage regularly

### 4.4 Development vs Production Credential Strategy

Use isolated projects/apps by environment:

- Different Apple Service IDs and key material per environment when possible
- Different Google client IDs per environment
- Never reuse production keys in local development

Validation rule:

- Each environment has its own callback URLs and app identifiers

---

## 5) Mobile OAuth Configuration

Use config template:

- `apps/mobile/src/config/oauth.ts`

The file centralizes:

- iOS vs Android client IDs
- Redirect URIs
- Required scopes
- Apple service/bundle identifiers

Integration note:

- `AuthService` currently receives raw provider token and forwards to server.
- Your Apple/Google SDK integration should read from `oauth.ts`, get ID token, then call:
  - `signInWithApple(token)`
  - `signInWithGoogle(token)`

---

## 6) Common Pitfalls

1. **Audience mismatch (`aud`)**
   - Token minted for different client ID than server expects.

2. **Using one Apple client ID for mixed platform flows**
   - iOS native and Android web flows may produce different audiences.

3. **Incorrect redirect URI**
   - One character mismatch causes OAuth failures.

4. **Android SHA-1 mismatch**
   - Debug/release keystore fingerprints not registered.

5. **Missing Apple email on repeat login**
   - Apple may provide email only first time; persist it on first sign-in.

6. **Committing secrets**
   - `.env` or `.p8` accidentally committed.

7. **No environment separation**
   - Dev app using production OAuth credentials.

---

## 7) Validation Runbook (End-to-End)

1. Configure provider credentials in local `.env` (from templates).
2. Start backend and mobile apps.
3. Perform Apple sign-in on iOS; call `/auth/session`; verify success.
4. Perform Google sign-in on iOS and Android; verify `/auth/session` success.
5. Confirm returned app JWT can access protected endpoint (for example `/auth/device`).
6. Confirm user linking behavior:
   - same provider user -> same account
   - provider change with same email -> merged account behavior as expected
7. Inspect logs for token verification errors and audience mismatches.

---

## 8) Quick Reference

- Server auth entrypoint: `apps/server/src/auth/auth.service.ts`
- Session request DTO: `apps/server/src/auth/dto/create-session.dto.ts`
- Mobile auth forwarding: `apps/mobile/src/services/AuthService.ts`
- Server OAuth env template: `apps/server/.env.oauth.example`
- Mobile OAuth config template: `apps/mobile/src/config/oauth.ts`
