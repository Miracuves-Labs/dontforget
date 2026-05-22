/**
 * LoginScreen – production-ready OAuth login.
 *
 * Apple Sign-In (iOS native + Android web-flow):
 *   Install:  pnpm add @invertase/react-native-apple-authentication
 *   iOS:      Enable "Sign In with Apple" capability in Xcode (no extra code).
 *   Android:  Set APPLE_CLIENT_ID in apps/mobile/.env, apple.serviceId in
 *             src/config/oauth.ts, and APPLE_CLIENT_ID on the server.
 *   Activate: Uncomment the APPLE import + APPLE block below, delete the
 *             placeholder alert in handleAppleSignIn.
 *
 * Google Sign-In:
 *   Install:  pnpm add @react-native-google-signin/google-signin
 *   iOS:      Add reversed client-ID URL scheme from GoogleService-Info.plist
 *             to Info.plist under CFBundleURLTypes.
 *   Android:  Drop google-services.json into android/app/.
 *   Config:   Fill clientIds in src/config/oauth.ts + GOOGLE_CLIENT_ID on server.
 *   Activate: Uncomment the GOOGLE import + GOOGLE block below, delete the
 *             placeholder alert in handleGoogleSignIn.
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
// eslint-disable-next-line @typescript-eslint/no-unused-vars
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

type Props = RootStackScreenProps<'Login'>;

export const LoginScreen: React.FC<Props> = ({ navigation }) => {
  const [loading, setLoading] = useState(false);
  const { signInWithApple, signInWithGoogle } = useAuth();

  // ─── APPLE SIGN-IN HANDLER ────────────────────────────────────────────────
  // Replace the placeholder alert with the commented-out real implementation
  // once @invertase/react-native-apple-authentication is installed.
  const handleAppleSignIn = async () => {
    if (loading) return;
    setLoading(true);
    try {
      // ── REAL IMPLEMENTATION (uncomment after SDK install) ─────────────────
      // const appleAuthRequestResponse = await appleAuth.performRequest({
      //   requestedOperation: AppleAuthRequestOperation.LOGIN,
      //   requestedScopes: [
      //     AppleAuthRequestScope.FULL_NAME,
      //     AppleAuthRequestScope.EMAIL,
      //   ],
      // });
      // const credentialState = await appleAuth.getCredentialStateForUser(
      //   appleAuthRequestResponse.user,
      // );
      // if (credentialState !== appleAuth.State.AUTHORIZED) {
      //   throw new Error('Apple credential not authorized');
      // }
      // const idToken = appleAuthRequestResponse.identityToken;
      // if (!idToken) throw new Error('No Apple identity token received');
      // const result = await signInWithApple(idToken);
      // if (!result.success) {
      //   Alert.alert('Sign In Failed', result.error ?? 'Authentication error');
      // }
      // ── END REAL IMPLEMENTATION ───────────────────────────────────────────

      // ── PLACEHOLDER — delete this block after wiring up the SDK ──────────
      void signInWithApple; // referenced to avoid lint warning until real impl is active
      Alert.alert(
        'Apple Sign-In Not Yet Configured',
        'Install @invertase/react-native-apple-authentication and follow the\n' +
          'setup steps at the top of LoginScreen.tsx.',
      );
      // ── END PLACEHOLDER ───────────────────────────────────────────────────
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Apple sign-in failed';
      Alert.alert('Sign In Error', message);
    } finally {
      setLoading(false);
    }
  };

  // ─── GOOGLE SIGN-IN HANDLER ───────────────────────────────────────────────
  // Replace the placeholder alert with the commented-out real implementation
  // once @react-native-google-signin/google-signin is installed.
  const handleGoogleSignIn = async () => {
    if (loading) return;
    setLoading(true);
    try {
      // ── REAL IMPLEMENTATION (uncomment after SDK install) ─────────────────
      // await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      // const { idToken } = await GoogleSignin.signIn();
      // if (!idToken) throw new Error('No Google ID token received');
      // const result = await signInWithGoogle(idToken);
      // if (!result.success) {
      //   Alert.alert('Sign In Failed', result.error ?? 'Authentication error');
      // }
      // ── END REAL IMPLEMENTATION ───────────────────────────────────────────

      // ── PLACEHOLDER — delete this block after wiring up the SDK ──────────
      void signInWithGoogle; // referenced to avoid lint warning until real impl is active
      Alert.alert(
        'Google Sign-In Not Yet Configured',
        'Install @react-native-google-signin/google-signin, add\n' +
          'GoogleService-Info.plist (iOS) / google-services.json (Android),\n' +
          'and fill in clientIds in src/config/oauth.ts.',
      );
      // ── END PLACEHOLDER ───────────────────────────────────────────────────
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
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    padding: 24,
  },
  header: {
    alignItems: 'center',
    marginTop: 60,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 24,
  },
  buttonContainer: {
    gap: 16,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    minHeight: 56,
  },
  appleButton: {
    backgroundColor: '#000000',
  },
  googleButton: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#d1d5db',
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  appleButtonText: {
    color: '#ffffff',
  },
  googleButtonText: {
    color: '#1f2937',
  },
  footer: {
    alignItems: 'center',
    gap: 16,
  },
  guestText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#6366f1',
  },
  disclaimer: {
    fontSize: 12,
    color: '#9ca3af',
    textAlign: 'center',
    lineHeight: 16,
  },
});