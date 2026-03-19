# Don't Forget - Personal Task Management App

> Set a reminder in two taps; it fires with high reliability at the right time/place.

A modern, feature-rich mobile application built with React Native and NestJS for managing personal tasks, reminders, and productivity.

## 🚀 Quick Start

### Prerequisites

- **Node.js 18+** (recommended: use nvm for version management)
- **npm or pnpm** package manager
- **iOS Simulator** (for iOS development)
- **Expo Go** app installed on your device/simulator

### One-Command Development Setup

```bash
# Start everything with one command
./dev-start.sh
```

This script will:
- ✅ Check all prerequisites (Node.js version, dependencies)
- 🧹 Clean caches and free ports (3001, 8081)
- 🚀 Start backend server with hot reload
- 📱 Start mobile app with Expo and iOS Simulator
- 🔄 Monitor services and auto-restart on failures

### Manual Setup (Alternative)

1. **Install Dependencies**
   ```bash
   pnpm install
   ```

2. **Start Backend Server**
   ```bash
   cd apps/server
   PORT=3001 npx nest start --watch
   ```

3. **Start Mobile App** (in a new terminal)
   ```bash
   cd apps/mobile
   npx expo start --clear --ios
   ```

## 📱 Architecture

### Backend (NestJS)
- **Framework**: NestJS with TypeScript
- **Database**: Prisma ORM with SQLite (development)
- **API**: RESTful endpoints with JWT authentication
- **Features**: Health checks, data sync, user management
- **Ports**: Backend runs on `localhost:3001/api`

### Mobile (React Native + Expo)
- **Framework**: React Native with Expo SDK 54
- **Navigation**: React Navigation 6
- **UI**: Custom components with enhanced development dashboard
- **State**: Context API and custom hooks
- **Features**: Real-time backend testing, debug information, connection monitoring

### Shared
- **Types**: Shared TypeScript definitions
- **Utils**: Common utilities and helpers
- **Configuration**: Centralized development settings

## 🛠️ Development Features

### Enhanced Mobile App
- 🎨 **Modern UI**: Clean interface with comprehensive loading states
- 🔄 **Auto-Testing**: One-tap backend connectivity testing
- 🐛 **Debug Dashboard**: Real-time system status and configuration info
- 📊 **Connection Monitor**: Live backend connection status with timing
- ⚡ **Fast Development**: Instant code updates with Metro fast refresh

### Backend Capabilities
- 🔒 **Security**: Comprehensive middleware and validation
- 📝 **Logging**: Structured logging with detailed request tracking
- 🏥 **Health Monitoring**: Real-time health checks at `/api/health`
- 🔄 **Hot Reload**: Automatic restart on code changes
- 📊 **API Endpoints**: Auth, sync, and health management

### Development Tools
- 🚀 **Automated Setup**: Single script handles entire development environment
- 🧹 **Smart Cleanup**: Automatic cache clearing and port management
- 🔍 **Error Recovery**: Comprehensive error handling and service restart
- 📱 **Multi-Platform**: iOS Simulator integration with device fallback
- 🌐 **Network Diagnostics**: Built-in connectivity and performance testing

## 📂 Project Structure

```
dontforget/
├── apps/
│   ├── mobile/           # React Native app (Expo SDK 54)
│   │   ├── src/
│   │   │   ├── components/    # Reusable UI components
│   │   │   ├── config/        # App configuration (development.ts)
│   │   │   ├── data/          # Database layer (SQLite)
│   │   │   ├── domain/        # Business logic and entities
│   │   │   ├── screens/       # App screens (Home, Settings, etc.)
│   │   │   ├── navigation/    # Navigation configuration
│   │   │   └── App.tsx        # Enhanced app entry point
│   │   ├── app.json          # Expo configuration
│   │   ├── main.js           # App entry point (fixed module resolution)
│   │   └── package.json      # Mobile app dependencies
│   │
│   └── server/              # NestJS API server
│       ├── src/
│       │   ├── auth/         # Authentication module
│       │   ├── health/       # Health check endpoints
│       │   ├── sync/         # Data synchronization
│       │   ├── prisma/       # Database service
│       │   └── main.ts       # Server entry point
│       ├── prisma/           # Database schema and migrations
│       └── package.json      # Server dependencies
│
├── packages/
│   ├── shared/              # Shared TypeScript types and utilities
│   │   ├── src/
│   │   │   ├── domain.ts     # Domain entities and types
│   │   │   ├── types.ts      # Shared type definitions
│   │   │   └── utils.ts      # Common utility functions
│   │   └── package.json      # Shared package configuration
│   │
│   ├── eslint-config/       # Shared ESLint configurations
│   └── tsconfig/            # Shared TypeScript configurations
│
├── dev-start.sh             # Comprehensive development startup script
├── package.json             # Root package configuration
├── pnpm-workspace.yaml      # Monorepo workspace configuration
└── README.md                # This comprehensive documentation
```

## 🔧 Configuration

### Environment Variables

The app uses optimized development configuration with built-in defaults:

**Backend Configuration** (automatically managed):
```env
DATABASE_URL="file:./dev.db"
JWT_SECRET="development-secret"
PORT=3001
NODE_ENV=development
```

**Mobile Configuration** (in `apps/mobile/src/config/development.ts`):
```typescript
export const CONFIG = {
  network: {
    apiBaseUrl: 'http://localhost:3001/api',
    timeoutMs: 10000,           // Extended for debugging
    retryAttempts: 3
  },
  analytics: {
    enabled: false,             // Disabled in development
    sentryDsn: '',
    posthogApiKey: ''
  },
  features: {
    debugMode: true,            // Enhanced debugging
    offlineMode: true,
    pushNotifications: false
  }
};
```

### Development Optimizations
- **Network Timeouts**: Extended timeouts for better debugging experience
- **Auto-Testing**: Automatic backend connectivity validation on app start
- **Debug Tools**: Comprehensive logging and real-time status monitoring
- **Fast Sync**: Reduced sync intervals for immediate development feedback

## 📱 Testing & Development

### Mobile App Testing
1. **iOS Simulator**: Automatically opens with `./dev-start.sh`
2. **Physical Device**: Scan QR code in terminal with Expo Go app
3. **Development Dashboard**: Built-in testing tools in the app

### Backend Testing
- **Health Check**: Visit `http://localhost:3001/api/health`
- **Direct API Testing**: Use curl or Postman with base URL `http://localhost:3001/api`
- **Database**: Access SQLite database in `apps/server/prisma/dev.db`

### Built-in Testing Features
- ✅ **One-Tap Testing**: Test backend connectivity directly from mobile app
- 📊 **Status Dashboard**: Real-time monitoring of all system components
- 🐛 **Debug Information**: Comprehensive environment and configuration display
- ⚡ **Performance Metrics**: Network timing and response analysis
- 🔄 **Connection Status**: Live connection monitoring with auto-retry

## 🚀 Production Deployment

### Backend Deployment
```bash
cd apps/server
npm run build
npm run start:prod
```

### Mobile App Deployment
```bash
cd apps/mobile
expo build:ios      # iOS App Store
expo build:android  # Google Play Store
```

## 🛠️ Troubleshooting

### Common Issues & Solutions

**"Unable to resolve module" Errors**
- ✅ **Fixed**: The app now uses `main.js` entry point instead of `index.js`
- If issues persist: `rm -rf node_modules/.cache && ./dev-start.sh`

**Port Already in Use (3001 or 8081)**
- ✅ **Auto-Fixed**: `./dev-start.sh` automatically handles port cleanup
- Manual fix: `lsof -ti:3001,8081 | xargs kill -9`

**iOS Simulator Not Opening**
- ✅ **Auto-Handled**: Script automatically opens simulator
- Manual fix: `xcrun simctl boot "iPhone 16 Plus"`

**Backend Connection Failed**
- ✅ **Auto-Diagnosed**: Mobile app shows connection status and error details
- Check backend logs in terminal and use built-in connection test

**Metro Bundler Cache Issues**
- ✅ **Auto-Cleared**: `--clear` flag used automatically
- Manual fix: `cd apps/mobile && rm -rf .expo .metro node_modules/.cache`

### Development Commands

```bash
# Complete environment management
./dev-start.sh                    # Start everything with cleanup
./dev-start.sh --kill-only        # Just cleanup ports and processes

# Individual service management
pnpm dev:server                   # Backend only
pnpm dev:mobile                   # Mobile only
pnpm install                      # Install all dependencies
pnpm build                        # Build all packages
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Make your changes and test using built-in tools
4. Test backend connectivity with mobile app dashboard
5. Ensure all services start properly with `./dev-start.sh`
6. Commit changes: `git commit -m 'Add amazing feature'`
7. Push to branch: `git push origin feature/amazing-feature`
8. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

---

## 🎉 You're All Set!

Your Don't Forget development environment is now **perfectly configured** with:

- ✅ **One-Command Startup**: `./dev-start.sh` handles everything
- 🎨 **Enhanced Mobile UI**: Comprehensive development dashboard with testing tools
- 🔄 **Auto-Restart Backend**: NestJS with watch mode and instant updates
- 📱 **iOS Simulator Integration**: Automatic simulator management
- 🐛 **Debug-Friendly Setup**: Extensive logging and error reporting
- 🚀 **Production-Ready Architecture**: Scalable, maintainable codebase
- 🔧 **Smart Configuration**: Optimized settings for development workflow
- 📊 **Real-Time Monitoring**: Built-in status dashboard and connection testing

### Quick Start Checklist

1. ✅ Run `./dev-start.sh`
2. ✅ Wait for both services to start (backend + mobile)
3. ✅ iOS Simulator opens automatically with the app
4. ✅ Test backend connection using the "Test Connection" button in app
5. ✅ Check the debug information panel for system status
6. ✅ Start developing! Both services auto-restart on code changes

**Happy coding!** 🚀 Your fully optimized Don't Forget development environment is ready for productive work.

## Core Features

### Mobile App
- Ultra-fast reminder creation (2 taps)
- Location-based reminders with geofencing
- Voice input for quick capture
- Offline-first with local SQLite storage
- Push notifications via FCM
- Privacy-focused design

### Backend API
- User authentication and authorization
- Selective cloud sync for reminders
- Real-time notifications
- Rate limiting and security
- PostgreSQL with Prisma ORM

## Tech Stack

### Mobile Dependencies
- React Native (CLI) with TypeScript
- Navigation: `@react-navigation/native`
- Local Storage: `react-native-mmkv` (secure KV), `react-native-quick-sqlite`
- Notifications: `@notifee/react-native`, `@react-native-firebase/messaging`
- Voice: `react-native-voice`
- Utils: `zod`, `dayjs`, `rrule`, `chrono-node`

### Backend Dependencies
- NestJS framework
- Validation: `class-validator`, `zod`
- Database: `prisma` (PostgreSQL)
- Jobs: `bullmq` (Redis)
- Security: `helmet`, `rate-limiter-flexible`
- Logging: `pino`

## License

MIT License - see [LICENSE](./LICENSE) for details.