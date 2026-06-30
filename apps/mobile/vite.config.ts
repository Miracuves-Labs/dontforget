import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      'react-native': 'react-native-web',
      '@': resolve(__dirname, './src'),
      '@react-native-async-storage/async-storage': resolve(__dirname, './src/web/mocks/async-storage.ts'),
      '@react-native-firebase/app': resolve(__dirname, './src/web/mocks/firebase-app.ts'),
      '@react-native-firebase/messaging': resolve(__dirname, './src/web/mocks/firebase-messaging.ts'),
      '@notifee/react-native': resolve(__dirname, './src/web/mocks/notifee.ts'),
      '@react-native-voice/voice': resolve(__dirname, './src/web/mocks/voice.ts'),
      'react-native-voice': resolve(__dirname, './src/web/mocks/voice.ts'),
      'react-native-app-auth': resolve(__dirname, './src/web/mocks/app-auth.ts'),
      'react-native-config': resolve(__dirname, './src/web/mocks/config.ts'),
      'react-native-device-info': resolve(__dirname, './src/web/mocks/device-info.ts'),
      'react-native-keychain': resolve(__dirname, './src/web/mocks/react-native-keychain.tsx'),
      'react-native-mmkv': resolve(__dirname, './src/web/mocks/mmkv.ts'),
      'react-native-permissions': resolve(__dirname, './src/web/mocks/permissions.ts'),
      'react-native-purchases': resolve(__dirname, './src/web/mocks/purchases.ts'),
      'react-native-gesture-handler': resolve(__dirname, './src/web/mocks/gesture-handler.tsx'),
      'react-native-safe-area-context': resolve(__dirname, './src/web/mocks/safe-area-context.ts'),
      'react-native/Libraries/Utilities/codegenNativeComponent': resolve(__dirname, './src/web/mocks/codegenNativeComponent.ts'),
      'react-native/Libraries/ReactNative/AppContainer': resolve(__dirname, './src/web/mocks/react-native/Libraries/ReactNative/AppContainer.tsx'),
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
  optimizeDeps: {
    exclude: [
      'react-native',
      'react-native-gesture-handler',
      'react-native-safe-area-context',
      'react-native-reanimated',
      'react-native-device-info',
      'react-native-keychain',
      'react-native-mmkv',
    ],
  },
});
