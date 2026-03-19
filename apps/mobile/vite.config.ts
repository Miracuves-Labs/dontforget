import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      'react-native$': 'react-native-web',
      '@': path.resolve(__dirname, './src'),
      '@react-native-async-storage/async-storage': path.resolve(__dirname, './src/web/mocks/async-storage.ts'),
      '@react-native-firebase/app': path.resolve(__dirname, './src/web/mocks/firebase-app.ts'),
      '@react-native-firebase/messaging': path.resolve(__dirname, './src/web/mocks/firebase-messaging.ts'),
      '@notifee/react-native': path.resolve(__dirname, './src/web/mocks/notifee.ts'),
      '@react-native-voice/voice': path.resolve(__dirname, './src/web/mocks/voice.ts'),
      'react-native-voice': path.resolve(__dirname, './src/web/mocks/voice.ts'),
      'react-native-app-auth': path.resolve(__dirname, './src/web/mocks/app-auth.ts'),
      'react-native-config': path.resolve(__dirname, './src/web/mocks/config.ts'),
      'react-native-device-info': path.resolve(__dirname, './src/web/mocks/device-info.ts'),
      'react-native-geolocation-service': path.resolve(__dirname, './src/web/mocks/geolocation.ts'),
      'react-native-keychain': path.resolve(__dirname, './src/web/mocks/keychain.ts'),
      'react-native-mmkv': path.resolve(__dirname, './src/web/mocks/mmkv.ts'),
      'react-native-permissions': path.resolve(__dirname, './src/web/mocks/permissions.ts'),
      'react-native-purchases': path.resolve(__dirname, './src/web/mocks/purchases.ts'),
      'react-native-quick-sqlite': path.resolve(__dirname, './src/web/mocks/sqlite.ts'),
    },
  },
  define: {
    'process.env': {},
    global: {},
  },
  server: {
    port: 5173,
    host: true,
  },
});
