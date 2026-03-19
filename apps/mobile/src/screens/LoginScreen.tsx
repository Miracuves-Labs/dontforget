import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  SafeAreaView,
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import type { RootStackScreenProps } from '../navigation/types';

type Props = RootStackScreenProps<'Login'>;

export const LoginScreen: React.FC<Props> = ({ navigation }) => {
  const [loading, setLoading] = useState(false);
  const { signInWithApple, signInWithGoogle } = useAuth();

  const handleAppleSignIn = async () => {
    try {
      setLoading(true);
      
      // In a real app, you would integrate with Apple Sign In
      // For now, we'll simulate with a test token
      Alert.alert(
        'Demo Mode', 
        'This is a demo. Real Apple Sign In would be integrated here.',
        [
          {
            text: 'Cancel',
            style: 'cancel',
          },
          {
            text: 'Use Test Account',
            onPress: () => testSignIn('apple'),
          },
        ]
      );
    } catch (error) {
      console.error('Apple sign in error:', error);
      Alert.alert('Error', 'Failed to sign in with Apple');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      setLoading(true);
      
      // In a real app, you would integrate with Google Sign In
      // For now, we'll simulate with a test token
      Alert.alert(
        'Demo Mode', 
        'This is a demo. Real Google Sign In would be integrated here.',
        [
          {
            text: 'Cancel',
            style: 'cancel',
          },
          {
            text: 'Use Test Account',
            onPress: () => testSignIn('google'),
          },
        ]
      );
    } catch (error) {
      console.error('Google sign in error:', error);
      Alert.alert('Error', 'Failed to sign in with Google');
    } finally {
      setLoading(false);
    }
  };

  const testSignIn = async (provider: 'apple' | 'google') => {
    try {
      setLoading(true);
      
      // This will fail with our real backend, but shows the flow
      const result = provider === 'apple' 
        ? await signInWithApple('test-apple-token') 
        : await signInWithGoogle('test-google-token');

      if (!result.success) {
        Alert.alert('Authentication', `${result.error}\n\nThis is expected in demo mode since we need real OAuth tokens.`);
      }
    } catch (error) {
      console.error('Test sign in error:', error);
      Alert.alert('Demo Info', 'This demonstrates the auth flow. In production, real OAuth tokens would be used.');
    } finally {
      setLoading(false);
    }
  };

  const continueAsGuest = () => {
    // For demo purposes, allow guest access
    Alert.alert(
      'Guest Mode',
      'Continue without signing in? Some features may be limited.',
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
          <TouchableOpacity
            style={[styles.button, styles.appleButton]}
            onPress={handleAppleSignIn}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Text style={[styles.buttonText, styles.appleButtonText]}>
                  🍎 Continue with Apple
                </Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, styles.googleButton]}
            onPress={handleGoogleSignIn}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#1f2937" />
            ) : (
              <>
                <Text style={[styles.buttonText, styles.googleButtonText]}>
                  🔍 Continue with Google
                </Text>
              </>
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