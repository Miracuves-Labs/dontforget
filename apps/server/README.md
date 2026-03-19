# DontForget Server

The backend API server for the DontForget mobile application, built with NestJS, Prisma, and PostgreSQL.

## Features

- **Authentication**: Apple Sign-In and Google OAuth integration
- **Sync Service**: Real-time data synchronization with conflict resolution
- **Device Management**: Multi-device user support
- **Database**: PostgreSQL with Prisma ORM
- **Security**: JWT-based authentication, rate limiting, CORS protection
- **Health Checks**: Built-in health monitoring endpoints

## Quick Start

### Prerequisites

- Node.js 18+ 
- PostgreSQL 15+
- pnpm package manager

### Installation

1. **Clone and install dependencies:**
   ```bash
   cd apps/server
   pnpm install
   ```

2. **Set up environment variables:**
   ```bash
   cp .env.example .env
   ```
   
   Update `.env` with your configuration:
   ```env
   PORT=3000
   NODE_ENV=development
   DATABASE_URL="postgresql://username:password@localhost:5432/dontforget_dev"
   JWT_SECRET="your-super-secret-jwt-key"
   JWT_EXPIRES_IN="7d"
   ```

3. **Set up the database:**
   ```bash
   # Start PostgreSQL (if using Homebrew)
   brew services start postgresql@15
   
   # Create database
   createdb dontforget_dev
   
   # Run migrations
   pnpm db:push
   ```

4. **Start the development server:**
   ```bash
   pnpm dev
   ```

The server will be available at `http://localhost:3000/api`

## API Endpoints

### Authentication
- `POST /api/auth/session` - Create user session with OAuth token
- `POST /api/auth/device` - Register device for user (requires auth)

### Sync
- `POST /api/sync/push` - Push local changes to server (requires auth)
- `GET /api/sync/pull` - Pull server changes (requires auth)

### Health
- `GET /api/health` - Health check endpoint

## Database Schema

### User
- `id` - Unique identifier (CUID)
- `email` - User email address
- `name` - Display name
- `appleId` - Apple Sign-In identifier
- `googleId` - Google OAuth identifier
- `createdAt`, `updatedAt` - Timestamps
- `lastSyncAt` - Last synchronization time

### List
- `id` - Unique identifier (CUID)
- `userId` - Foreign key to User
- `name` - List name
- `description` - Optional description
- `isDeleted` - Soft delete flag
- `createdAt`, `updatedAt` - Timestamps

### Task
- `id` - Unique identifier (CUID)
- `listId` - Foreign key to List
- `content` - Task content
- `notes` - Optional notes
- `completed` - Completion status
- `completedAt` - Completion timestamp
- `dueDate` - Optional due date
- `priority` - Optional priority level
- `isDeleted` - Soft delete flag
- `createdAt`, `updatedAt` - Timestamps

### Reminder
- `id` - Unique identifier (CUID)
- `taskId` - Foreign key to Task
- `type` - Reminder type (time, location)
- `scheduledAt` - Scheduled time
- `locationLatitude`, `locationLongitude` - GPS coordinates
- `locationRadius` - Geofence radius
- `locationName` - Location description
- `isActive` - Active status
- `isDeleted` - Soft delete flag
- `createdAt`, `updatedAt` - Timestamps

### Device
- `id` - Unique device identifier
- `userId` - Foreign key to User
- `lastSyncAt` - Last synchronization time
- `createdAt`, `updatedAt` - Timestamps

## Development

### Available Scripts

```bash
# Development
pnpm dev              # Start development server with hot reload
pnpm build            # Build for production
pnpm start:prod       # Start production server

# Database
pnpm db:generate      # Generate Prisma client
pnpm db:push          # Push schema changes to database
pnpm db:migrate       # Create and run migrations
pnpm db:studio        # Open Prisma Studio

# Testing
pnpm test             # Run unit tests
pnpm test:e2e         # Run end-to-end tests
pnpm test:cov         # Run tests with coverage

# Code Quality
pnpm lint             # Run ESLint
pnpm typecheck        # Run TypeScript compiler check
```

### Project Structure

```
src/
├── auth/                 # Authentication module
│   ├── auth.controller.ts
│   ├── auth.service.ts
│   ├── auth.module.ts
│   ├── jwt-auth.guard.ts
│   └── dto/
│       └── create-session.dto.ts
├── sync/                 # Synchronization module
│   ├── sync.controller.ts
│   ├── sync.service.ts
│   ├── sync.module.ts
│   └── dto/
│       └── push-sync.dto.ts
├── prisma/              # Database module
│   ├── prisma.service.ts
│   └── prisma.module.ts
├── health/              # Health check module
│   ├── health.controller.ts
│   ├── health.service.ts
│   └── health.module.ts
├── app.module.ts        # Main application module
└── main.ts              # Application entry point

prisma/
└── schema.prisma        # Database schema definition
```

## Deployment

### Environment Variables

For production deployment, ensure these environment variables are set:

```env
NODE_ENV=production
PORT=3000
DATABASE_URL="postgresql://user:pass@host:5432/dontforget_prod"
JWT_SECRET="your-production-jwt-secret"
JWT_EXPIRES_IN="7d"
```

### Docker Deployment

1. **Build Docker image:**
   ```bash
   docker build -t dontforget-server .
   ```

2. **Run with Docker Compose:**
   ```yaml
   version: '3.8'
   services:
     server:
       image: dontforget-server
       ports:
         - "3000:3000"
       environment:
         - NODE_ENV=production
         - DATABASE_URL=postgresql://user:pass@db:5432/dontforget
         - JWT_SECRET=your-secret
       depends_on:
         - db
     
     db:
       image: postgres:15
       environment:
         - POSTGRES_DB=dontforget
         - POSTGRES_USER=user
         - POSTGRES_PASSWORD=pass
       volumes:
         - postgres_data:/var/lib/postgresql/data
   
   volumes:
     postgres_data:
   ```

### Production Checklist

- [ ] Set strong JWT secret
- [ ] Configure proper CORS origins
- [ ] Set up SSL/TLS termination
- [ ] Configure rate limiting
- [ ] Set up database backups
- [ ] Configure logging
- [ ] Set up monitoring/alerting
- [ ] Security audit
- [ ] Load testing

## Security

### Authentication Flow

1. **Client Authentication:**
   - Mobile app gets OAuth token from Apple/Google
   - Sends token to `/auth/session` endpoint
   - Server verifies token with provider
   - Returns JWT for subsequent requests

2. **API Authentication:**
   - All sync endpoints require JWT in `Authorization: Bearer <token>` header
   - JWT contains user ID and expiration
   - Tokens expire in 7 days by default

### Rate Limiting

- Implemented using `@nestjs/throttler`
- Default: 100 requests per minute per IP
- Configurable per endpoint

### CORS

- Configured to allow requests from mobile app origins
- Customizable in production for web clients

## Monitoring

### Health Checks

- `/api/health` - Basic health check
- Returns database connection status
- Used by load balancers and monitoring systems

### Logging

- Structured logging with NestJS Logger
- Logs include request IDs for tracing
- Configurable log levels

## Troubleshooting

### Common Issues

1. **Database Connection Failed**
   ```bash
   # Check PostgreSQL is running
   brew services list | grep postgres
   
   # Verify connection string
   psql $DATABASE_URL
   ```

2. **Prisma Client Out of Sync**
   ```bash
   # Regenerate client
   pnpm db:generate
   
   # Reset database if needed
   pnpm db:push --force-reset
   ```

3. **JWT Token Invalid**
   - Check JWT_SECRET matches between requests
   - Verify token hasn't expired
   - Check clock synchronization

### Performance Optimization

1. **Database Indexing**
   - User email (unique index)
   - List userId (foreign key index)
   - Task listId (foreign key index)
   - Reminder taskId (foreign key index)

2. **Query Optimization**
   - Use Prisma's include/select for efficient queries
   - Implement pagination for large datasets
   - Consider read replicas for scaling

3. **Caching**
   - Redis for session storage
   - API response caching
   - Database query result caching

## Contributing

1. **Code Style**
   - Follow NestJS conventions
   - Use Prettier for formatting
   - Run ESLint before commits

2. **Testing**
   - Write unit tests for services
   - Add integration tests for controllers
   - Maintain test coverage above 80%

3. **Documentation**
   - Update API documentation
   - Add JSDoc comments
   - Update README for new features

## License

[Your License Here]