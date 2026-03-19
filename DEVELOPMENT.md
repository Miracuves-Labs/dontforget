# Development Guide - Don't Forget

## 🚀 Quick Reference

### Essential Commands
```bash
# Start everything (recommended)
./dev-start.sh

# Individual services
cd apps/server && PORT=3001 npx nest start --watch    # Backend
cd apps/mobile && npx expo start --clear --ios        # Mobile

# Cleanup & Reset
./dev-start.sh --kill-only    # Kill processes and free ports
rm -rf apps/mobile/.expo apps/mobile/.metro apps/mobile/node_modules/.cache
```

### Key URLs & Ports
- **Backend API**: `http://localhost:3001/api`
- **Health Check**: `http://localhost:3001/api/health`
- **Mobile App**: Metro runs on port 8081, connects via Expo Go
- **iOS Simulator**: Auto-launched with iPhone 16 Plus

---

## 📱 Mobile App Development

### Architecture Overview
```
apps/mobile/src/
├── App.tsx              # Enhanced entry point with development dashboard
├── config/
│   └── development.ts   # Comprehensive development configuration
├── components/          # Reusable UI components
├── screens/             # Main app screens (Home, Settings, etc.)
├── data/               # SQLite database layer and repositories
├── navigation/         # React Navigation configuration
└── domain/             # Business logic and entities
```

### Key Development Features

#### Enhanced App.tsx
- **Connection Testing**: One-tap backend connectivity validation
- **Status Dashboard**: Real-time system component monitoring
- **Debug Information**: Environment, configuration, and network details
- **Error Handling**: Comprehensive error states and recovery options
- **Loading States**: Professional loading indicators with progress

#### Development Configuration (`config/development.ts`)
```typescript
export const CONFIG = {
  network: {
    apiBaseUrl: 'http://localhost:3001/api',
    timeoutMs: 10000,        // Extended for debugging
    retryAttempts: 3,        // Auto-retry failed requests
    connectTimeoutMs: 5000   // Connection timeout
  },
  analytics: {
    enabled: false,          // Disabled in development
    sentryDsn: '',
    posthogApiKey: ''
  },
  features: {
    debugMode: true,         // Enhanced debugging
    offlineMode: true,       // Offline capabilities
    pushNotifications: false // Disabled in dev
  },
  sync: {
    intervalMs: 30000,       # Frequent sync for development
    batchSize: 100,
    maxRetries: 3
  },
  storage: {
    encryptionEnabled: false, // Disabled for easier debugging
    cacheSizeMB: 50,
    autoCleanup: true
  },
  ui: {
    animationsEnabled: true,
    hapticFeedback: true,
    darkMode: 'auto'
  },
  devTools: {
    showPerformanceMetrics: true,
    logNetworkRequests: true,
    showStateChanges: true,
    enableHotReload: true
  }
};
```

### Mobile Testing Workflow

1. **Start Development**
   ```bash
   ./dev-start.sh  # Auto-starts backend and mobile
   ```

2. **Test Backend Connection**
   - Open app in iOS Simulator (auto-launched)
   - Tap "Test Connection" button
   - Verify green status and response time

3. **Monitor Development**
   - Check "Debug Information" section for:
     - Environment details
     - Configuration status
     - Network connectivity
     - Performance metrics

4. **Development Tips**
   - Changes auto-reload with Metro Fast Refresh
   - Backend connection status updates in real-time
   - Use debug panel to monitor API calls and responses
   - Error states show detailed information for debugging

---

## 🖥️ Backend Development

### Architecture Overview
```
apps/server/src/
├── main.ts              # NestJS application entry point
├── app.module.ts        # Root application module
├── auth/               # Authentication module (JWT, validation)
├── health/             # Health check endpoints and monitoring
├── sync/               # Data synchronization services
└── prisma/             # Database service and configuration
```

### Key Features

#### Health Monitoring (`health/`)
- **Endpoint**: `GET /api/health`
- **Features**: Database connectivity, uptime, version info
- **Response Example**:
  ```json
  {
    "status": "ok",
    "timestamp": "2025-01-02T15:33:12.966Z",
    "uptime": 6852.934244583,
    "database": "connected",
    "version": "0.1.0"
  }
  ```

#### Development Features
- **Hot Reload**: Auto-restart on file changes with `--watch`
- **Structured Logging**: Detailed request/response logging
- **Error Handling**: Comprehensive error reporting and stack traces
- **CORS**: Configured for local development
- **Validation**: Request/response validation with class-validator

### Backend Testing Workflow

1. **Start Development Server**
   ```bash
   cd apps/server
   PORT=3001 npx nest start --watch
   ```

2. **Test Endpoints**
   ```bash
   # Health check
   curl http://localhost:3001/api/health
   
   # Test with mobile app's built-in connection tester
   ```

3. **Monitor Logs**
   - Watch terminal output for detailed request logs
   - Error stack traces show exact file and line numbers
   - Database queries logged in development mode

4. **Database Management**
   ```bash
   # Generate Prisma client
   npx prisma generate
   
   # Run migrations
   npx prisma migrate dev
   
   # View database
   npx prisma studio
   ```

---

## 🔧 Configuration Management

### Environment Variables
The app uses smart defaults for development, but you can customize:

**Backend (apps/server/.env)**:
```env
DATABASE_URL="file:./dev.db"
JWT_SECRET="development-secret"  
PORT=3001
NODE_ENV=development
LOG_LEVEL=debug
```

**Mobile**: Configuration is centralized in `apps/mobile/src/config/development.ts`

### Network Configuration
- **API Base URL**: Auto-detects local IP for device testing
- **Timeouts**: Extended for debugging (10s request, 5s connection)
- **Retries**: Automatic retry on network failures
- **Error Handling**: Detailed error messages and recovery options

---

## 🐛 Debugging & Troubleshooting

### Mobile App Debugging

#### Built-in Debug Tools
1. **Connection Status**: Real-time backend connectivity indicator
2. **Debug Information Panel**: 
   - Environment details (NODE_ENV, API URL)
   - Configuration status
   - Network timing and performance
   - Error details and stack traces

3. **Test Connection Button**: One-tap backend validation with:
   - Response time measurement
   - Success/error status
   - Detailed error messages
   - Network timing analysis

#### Common Mobile Issues

**Metro Bundler Cache**
```bash
# Auto-handled by dev-start.sh
rm -rf apps/mobile/.expo apps/mobile/.metro apps/mobile/node_modules/.cache
npx expo start --clear
```

**Module Resolution Errors**
- ✅ Fixed with `main.js` entry point
- If issues persist: check Metro config and clear caches

**iOS Simulator Issues**
```bash
# Reset simulator
xcrun simctl shutdown all
xcrun simctl boot "iPhone 16 Plus"
```

### Backend Debugging

#### Logging
- **Request Logs**: Every API call logged with timing
- **Database Logs**: SQL queries in development mode
- **Error Logs**: Full stack traces with context
- **Health Logs**: Service status and monitoring

#### Common Backend Issues

**Port Already in Use**
```bash
# Auto-handled by dev-start.sh
lsof -ti:3001 | xargs kill -9
```

**Database Issues**
```bash
# Reset database
rm apps/server/prisma/dev.db
npx prisma migrate dev
```

**Module Import Issues**
```bash
# Clear Node.js cache
rm -rf apps/server/dist apps/server/node_modules/.cache
```

---

## 🚀 Performance Optimization

### Mobile Performance
- **Fast Refresh**: Instant code updates without app restart
- **Optimized Renders**: Efficient component re-rendering
- **Image Optimization**: Automatic image compression and caching
- **Bundle Size**: Tree-shaking and code splitting

### Backend Performance  
- **Hot Reload**: Fast development iteration
- **Database Optimization**: Efficient queries and indexing
- **Caching**: Response caching for frequent requests
- **Memory Management**: Efficient resource utilization

---

## 📊 Monitoring & Analytics

### Development Metrics
- **Network Performance**: Request/response timing in mobile app
- **Backend Health**: Real-time status monitoring
- **Error Tracking**: Comprehensive error reporting
- **Performance Monitoring**: Memory, CPU, and network usage

### Built-in Monitoring Tools
1. **Mobile App Status Dashboard**: Real-time system monitoring
2. **Backend Health Endpoint**: Service status and metrics  
3. **Development Logs**: Detailed debugging information
4. **Performance Metrics**: Network timing and analysis

---

## 🔄 Development Workflow

### Recommended Daily Workflow

1. **Start Development Environment**
   ```bash
   ./dev-start.sh
   ```

2. **Verify System Status**
   - Check mobile app loads successfully
   - Test backend connection (green status)
   - Verify all components in debug panel

3. **Development Cycle**
   - Make code changes
   - Auto-reload handles updates
   - Test changes in simulator/device
   - Monitor logs for issues

4. **Testing**
   - Use built-in connection tester
   - Monitor debug information
   - Check backend health endpoint
   - Verify error handling

5. **End Development**
   ```bash
   # Automatic cleanup when stopping dev-start.sh
   # Or manual cleanup:
   ./dev-start.sh --kill-only
   ```

### Git Workflow
```bash
# Feature development
git checkout -b feature/new-feature
# Make changes...
./dev-start.sh  # Test changes
git add .
git commit -m "Add new feature"
git push origin feature/new-feature
```

---

## 🛠️ Advanced Development

### Custom Configuration
You can extend the development configuration by modifying:
- `apps/mobile/src/config/development.ts` - Mobile app settings
- `apps/server/.env` - Backend environment variables
- `dev-start.sh` - Development script customization

### Adding New Features
1. **Backend**: Add new modules in `apps/server/src/`
2. **Mobile**: Add new screens in `apps/mobile/src/screens/`
3. **Shared**: Add common types in `packages/shared/src/`

### Testing New Integrations
Use the mobile app's built-in testing tools to validate:
- API endpoint connectivity
- Response timing and format
- Error handling and recovery
- Network performance

---

This comprehensive development guide covers everything you need for productive Don't Forget development! 🚀