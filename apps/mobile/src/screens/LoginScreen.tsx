/**
 * LoginScreen – production-ready OAuth login with graceful degradation.
 *
 * The native SDKs (`@invertase/react-native-apple-authentication` and
 * `@react-native-google-signin/google-signin`) are loaded at CALL TIME via
 * dynamic `import()`, so this screen compiles and runs even before they are
 * installed. If the import fails (Expo Go, web, or a dev client built without
 * the module) the handler shows a clear Alert with install instructions and
 * logs the same guidance to the console.
 *
 * ── ACTIVATING FULL NATIVE LOGIN ────────────────────────────────────────────
 * The handler code below is already complete — it works as soon as the SDK is
 * present. To turn on real native login you only need to install the SDKs and
 * rebuild a development client (Expo Go cannot run native auth modules). No
 * edits in this file are required; the commented SDK reference blocks further
 * down preserve the original "uncomment to activate" plan for context.
 *
 *   # Apple Sign-In (iOS native; Android via web-flow)
 *   pnpm --filter @dontforget/mobile add @invertase/react-native-apple-authentication
 *     iOS:      Enable the "Sign In with Apple" capability in Xcode.
 *     Android:  set APPLE_SERVICE_ID in apps/mobile/.env and apple.serviceId in
 *               src/config/oauth.ts; mirror it on the server.
 *
 *   # Google Sign-In
 *   pnpm --filter @dontforget/mobile add @react-native-google-signin/google-signin
 *     iOS:      add the reversed client-ID URL scheme from GoogleService-Info.plist
 *               to Info.plist under CFBundleURLTypes.
 *     Android:  drop google-services.json into android/app/.
 *     Config:   fill clientIds in src/config/oauth.ts + GOOGLE_CLIENT_ID on server.
 *   Then rebuild:  pnpm --filter @dontforget/mobile ios   (or: android)
 *
 * Optionally uncomment the SDK reference blocks below to surface the packages'
 * own static types at edit time — the runtime handlers work either way via the
 * dynamic import + structural type guards defined near the bottom of the header.
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  SafeAreaView,
  Platform,
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import type { RootStackScreenProps } from '../navigation/types';
import { OAUTH_CONFIG } from '../config/oauth';

// ─── APPLE SDK import (uncomment when ready) ─────────────────────────────────
// import appleAuth, {
//   AppleAuthRequestOperation,
//   AppleAuthRequestScope,
// } from '@invertase/react-native-apple-authentication';
// ─────────────────────────────────────────────────────────────────────────────

// ─── GOOGLE SDK import + configure (uncomment when ready) ────────────────────
// import {
//   GoogleSignin,
//   statusCodes,
// } from '@react-native-google-signin/google-signin';
//
// GoogleSignin.configure({
//   iosClientId: OAUTH_CONFIG.google.clientIds.ios,
//   webClientId: OAUTH_CONFIG.google.clientIds.web,
//   scopes: OAUTH_CONFIG.google.scopes,
// });
// ─────────────────────────────────────────────────────────────────────────────

// ─── Dynamic native-SDK loading ─────────────────────────────────────────────
// These module specifiers are typed as `string` (not a string literal) so that
// `import(SPEC)` is treated as a generic dynamic import returning Promise<any>
// at compile time. TypeScript therefore does NOT try to resolve the packages
// from node_modules, which means this file type-checks and the app runs even
// when the SDKs are not installed. We narrow the result to structural types via
// the runtime guards below before touching any SDK API. No `any` annotations.
const APPLE_AUTH_MODULE: string =
  '@invertase/react-native-apple-authentication';
const GOOGLE_SIGNIN_MODULE: string =
  '@react-native-google-signin/google-signin';

/** Minimal surface of @invertase/react-native-apple-authentication that we use. */
interface AppleAuthRequestResponse {
  user: string;
  identityToken: string | null;
}

interface AppleAuthModule {
  default: {
    performRequest: (opts: {
      requestedOperation: number;
      requestedScopes: number[];
    }) => Promise<AppleAuthRequestResponse>;
    getCredentialStateForUser: (user: string) => Promise<number>;
    State: { AUTHORIZED: number };
  };
  AppleAuthRequestOperation: { LOGIN: number };
  AppleAuthRequestScope: { FULL_NAME: number; EMAIL: number };
}

function isAppleAuthModule(value: unknown): value is AppleAuthModule {
  if (typeof value !== 'object' || value === null) {return false;}
  const mod = value as Record<string, unknown>;
  const def = mod.default;
  if (typeof def !== 'object' || def === null) {return false;}
  const d = def as Record<string, unknown>;
  return (
    typeof d.performRequest === 'function' &&
    typeof d.getCredentialStateForUser === 'function' &&
    typeof d.State === 'object' &&
    d.State !== null &&
    typeof mod.AppleAuthRequestOperation === 'object' &&
    mod.AppleAuthRequestOperation !== null &&
    typeof mod.AppleAuthRequestScope === 'object' &&
    mod.AppleAuthRequestScope !== null
  );
}

/** Minimal surface of @react-native-google-signin/google-signin that we use. */
interface GoogleSignInResult {
  idToken: string | null;
}

interface GoogleSigninModule {
  GoogleSignin: {
    configure: (opts: Record<string, unknown>) => void;
    hasPlayServices: (opts?: {
      showPlayServicesUpdateDialog?: boolean;
    }) => Promise<boolean>;
    signIn: () => Promise<GoogleSignInResult>;
  };
}

function isGoogleSigninModule(value: unknown): value is GoogleSigninModule {
  if (typeof value !== 'object' || value === null) {return false;}
  const mod = value as Record<string, unknown>;
  const gs = mod.GoogleSignin;
  if (typeof gs !== 'object' || gs === null) {return false;}
  const g = gs as Record<string, unknown>;
  return (
    typeof g.configure === 'function' &&
    typeof g.hasPlayServices === 'function' &&
    typeof g.signIn === 'function'
  );
}

type Props = RootStackScreenProps<'Login'>;

export const LoginScreen: React.FC<Props> = ({ navigation }) => {
  const [loading, setLoading] = useState(false);
  const { signInWithApple, signInWithGoogle } = useAuth();

  // ─── APPLE SIGN-IN HANDLER ────────────────────────────────────────────────
  // Loads @invertase/react-native-apple-authentication at call time via dynamic
  // import(). If the SDK isn't installed (Expo Go / web / dev client built
  // without it), the import rejects and we fall back to an instructional Alert.
  const handleAppleSignIn = async (): Promise<void> => {
    if (loading) {return;}
    setLoading(true);
    try {
      let mod: unknown;
      try {
        mod = await import(APPLE_AUTH_MODULE);
      } catch {
        console.warn(
          `[Auth] Apple Sign-In unavailable — could not import "${APPLE_AUTH_MODULE}".\n` +
            'Install the SDK and rebuild a development client:\n' +
            '  pnpm --filter @dontforget/mobile add @invertase/react-native-apple-authentication\n' +
            '  pnpm --filter @dontforget/mobile ios   # or: android\n' +
            '(Expo Go does not support native auth modules.)',
        );
        Alert.alert(
          'Apple Sign-In Unavailable',
          'The Apple Sign-In SDK is not installed in this build. ' +
            'Install @invertase/react-native-apple-authentication and rebuild a ' +
            'development client. See the file header of LoginScreen.tsx for setup.',
        );
        return;
      }

      if (!isAppleAuthModule(mod)) {
        Alert.alert(
          'Apple Sign-In Unavailable',
          'The Apple Sign-In SDK loaded but its API shape was unexpected. ' +
            'Ensure @invertase/react-native-apple-authentication is up to date.',
        );
        return;
      }

      const appleAuth = mod.default;
      const response = await appleAuth.performRequest({
        requestedOperation: mod.AppleAuthRequestOperation.LOGIN,
        requestedScopes: [
          mod.AppleAuthRequestScope.FULL_NAME,
          mod.AppleAuthRequestScope.EMAIL,
        ],
      });

      const credentialState = await appleAuth.getCredentialStateForUser(
        response.user,
      );
      if (credentialState !== appleAuth.State.AUTHORIZED) {
        throw new Error('Apple credential not authorized');
      }

      const idToken = response.identityToken;
      if (!idToken) {
        throw new Error('No Apple identity token received');
      }

      const result = await signInWithApple(idToken);
      if (!result.success) {
        Alert.alert('Sign In Failed', result.error ?? 'Authentication error');
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Apple sign-in failed';
      Alert.alert('Sign In Error', message);
    } finally {
      setLoading(false);
    }
  };

  // ─── GOOGLE SIGN-IN HANDLER ───────────────────────────────────────────────
  // Loads @react-native-google-signin/google-signin at call time via dynamic
  // import(). Falls back to an instructional Alert if the SDK isn't installed.
  const handleGoogleSignIn = async (): Promise<void> => {
    if (loading) {return;}
    setLoading(true);
    try {
      let mod: unknown;
      try {
        mod = await import(GOOGLE_SIGNIN_MODULE);
      } catch {
        console.warn(
          `[Auth] Google Sign-In unavailable — could not import "${GOOGLE_SIGNIN_MODULE}".\n` +
            'Install the SDK and rebuild a development client:\n' +
            '  pnpm --filter @dontforget/mobile add @react-native-google-signin/google-signin\n' +
            '  pnpm --filter @dontforget/mobile ios   # or: android\n' +
            '(Expo Go does not support native auth modules.)',
        );
        Alert.alert(
          'Google Sign-In Unavailable',
          'The Google Sign-In SDK is not installed in this build. ' +
            'Install @react-native-google-signin/google-signin, add ' +
            'GoogleService-Info.plist (iOS) / google-services.json (Android), ' +
            'fill clientIds in src/config/oauth.ts, and rebuild a dev client.',
        );
        return;
      }

      if (!isGoogleSigninModule(mod)) {
        Alert.alert(
          'Google Sign-In Unavailable',
          'The Google Sign-In SDK loaded but its API shape was unexpected. ' +
            'Ensure @react-native-google-signin/google-signin is up to date.',
        );
        return;
      }

      const { GoogleSignin } = mod;

      // configure() is idempotent and safe to call on every sign-in attempt;
      // doing it here keeps the SDK self-contained (no module-level side effects).
      GoogleSignin.configure({
        iosClientId: OAUTH_CONFIG.google.clientIds.ios,
        webClientId: OAUTH_CONFIG.google.clientIds.web,
        scopes: OAUTH_CONFIG.google.scopes,
      });

      await GoogleSignin.hasPlayServices({
        showPlayServicesUpdateDialog: true,
      });
      const { idToken } = await GoogleSignin.signIn();
      if (!idToken) {
        throw new Error('No Google ID token received');
      }

      const result = await signInWithGoogle(idToken);
      if (!result.success) {
        Alert.alert('Sign In Failed', result.error ?? 'Authentication error');
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Google sign-in failed';
      Alert.alert('Sign In Error', message);
    } finally {
      setLoading(false);
    }
  };

  const continueAsGuest = () => {
    // For demo purposes, allow guest access
    Alert.alert(
      'Guest Mode',
      'Continue without signing in? Tasks will be stored locally on this\n' +
        'device only — they won\'t sync to other devices.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Continue',
          onPress: () => navigation.replace('Home'),
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>Don't Forget</Text>
          <Text style={styles.subtitle}>
            Sign in to sync your tasks across all devices
          </Text>
        </View>

        <View style={styles.buttonContainer}>
          {/* Apple Sign-In is only shown on iOS; Android uses a web-flow
              which requires additional server-side config — see file header. */}
          {Platform.OS !== 'android' && (
            <TouchableOpacity
              style={[styles.button, styles.appleButton]}
              onPress={handleAppleSignIn}
              disabled={loading}>
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={[styles.buttonText, styles.appleButtonText]}>
                   Continue with Apple
                </Text>
              )}
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.button, styles.googleButton]}
            onPress={handleGoogleSignIn}
            disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#1f2937" />
            ) : (
              <Text style={[styles.buttonText, styles.googleButtonText]}>
                G  Continue with Google
              </Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.footer}>
          <TouchableOpacity onPress={continueAsGuest}>
            <Text style={styles.guestText}>Continue as Guest</Text>
          </TouchableOpacity>

          <Text style={styles.disclaimer}>
            By continuing, you agree to our Terms of Service and Privacy Policy
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  appleButton: {
    backgroundColor: '#000000',
  },
  appleButtonText: {
    color: '#ffffff',
  },
  button: {
    alignItems: 'center',
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    minHeight: 56,
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  buttonContainer: {
    gap: 16,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  container: {
    backgroundColor: '#f8fafc',
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    padding: 24,
  },
  disclaimer: {
    color: '#9ca3af',
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
  },
  footer: {
    alignItems: 'center',
    gap: 16,
  },
  googleButton: {
    backgroundColor: '#ffffff',
    borderColor: '#d1d5db',
    borderWidth: 1,
  },
  googleButtonText: {
    color: '#1f2937',
  },
  guestText: {
    color: '#6366f1',
    fontSize: 16,
    fontWeight: '500',
  },
  header: {
    alignItems: 'center',
    marginTop: 60,
  },
  subtitle: {
    color: '#6b7280',
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
  },
  title: {
    color: '#1f2937',
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 8,
  },
});