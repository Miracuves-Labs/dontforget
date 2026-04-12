# Don't Forget

> Set a reminder in two taps. It fires — reliably — at the right time and place.

A privacy-first mobile reminder app built with React Native and NestJS. Offline by default, syncs when you want, never forgets what you tell it.

An open-source initiative by [Miracuves](https://miracuves.com) — building tools for the people, by the people, of the people.

---

## What It Does

- **Two-tap reminders** — Create a reminder faster than you can unlock your phone
- **Location-based alerts** — Geofencing triggers reminders when you arrive or leave
- **Voice capture** — Speak naturally, the app figures out the time and place
- **Offline-first** — Everything works without internet; SQLite + MMKV on device
- **Push notifications** — Firebase Cloud Messaging with high-priority delivery
- **Selective cloud sync** — You choose what gets backed up; nothing leaves your phone without permission
- **Shared lists** — Collaborate with others on task lists with role-based access
- **File attachments** — Attach photos and documents to any list via S3-compatible storage

## Tech Stack

| Layer             | Tech                                                      |
| ----------------- | --------------------------------------------------------- |
| **Mobile**        | React Native, Expo SDK 54, TypeScript                     |
| **Backend**       | NestJS, Prisma ORM, PostgreSQL                            |
| **Storage**       | MMKV (secure key-value), SQLite (local), S3 (attachments) |
| **Auth**          | Apple Sign-In, Google OAuth, JWT                          |
| **Notifications** | Firebase Cloud Messaging, Notifee                         |
| **Voice**         | react-native-voice with natural language date parsing     |
| **Infra**         | Docker, GitHub Actions CI/CD, GHCR                        |

## Quick Start

### Prerequisites

- Node.js 18+
- pnpm
- iOS Simulator / Android Studio
- PostgreSQL (local Docker or cloud)

### Setup

```bash
# Clone
git clone https://github.com/miracuves/dontforget.git
cd dontforget

# Install
pnpm install

# Configure environment
cp apps/server/.env.example apps/server/.env
# Edit .env with your database URL, JWT secret, S3 credentials, etc.

# Database
cd apps/server
npx prisma migrate dev
cd ../..

# Start backend
cd apps/server && npx nest start --watch

# Start mobile (new terminal)
cd apps/mobile && npx expo start --clear --ios
```

## Project Structure

```
dontforget/
├── apps/
│   ├── mobile/              # Expo app entry + config
│   ├── mobile-backup/       # React Native source (screens, services, contexts)
│   └── server/              # NestJS API (auth, lists, attachments, sync)
├── packages/
│   └── shared/              # Shared TypeScript types and utilities
├── .github/workflows/       # CI (lint, test, build) + CD (GHCR + deploy)
└── apps/server/Dockerfile   # Multi-stage production build
```

## API Overview

| Endpoint                 | Method   | Description                      |
| ------------------------ | -------- | -------------------------------- |
| `/auth/session`          | POST     | Exchange OAuth token for app JWT |
| `/lists`                 | GET/POST | CRUD for task lists              |
| `/lists/:id/members`     | GET/POST | Manage shared list members       |
| `/lists/:id/attachments` | GET/POST | List and upload attachments      |
| `/sync`                  | POST     | Bidirectional reminder sync      |
| `/health`                | GET      | Service health check             |

## Deployment

### Server (Docker)

```bash
# Build and push to GHCR
docker build -t ghcr.io/miracuves/dontforget-server ./apps/server
docker push ghcr.io/miracuves/dontforget-server
```

The included GitHub Actions workflow handles this automatically on push to `main`.

### Mobile

```bash
cd apps/mobile
eas build --platform ios
eas build --platform android
```

## Environment Variables

```env
# Server
DATABASE_URL=postgresql://user:pass@host:5432/dontforget
JWT_SECRET=your-secret-here
PORT=3001

# OAuth
APPLE_CLIENT_ID=com.dontforget.app
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com

# S3 Attachments
S3_ENDPOINT=https://your-bucket.r2.cloudflarestorage.com
S3_BUCKET=dontforget-attachments
S3_ACCESS_KEY=your-access-key
S3_SECRET_KEY=your-secret-key
```

## Contributing

1. Fork the repo
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Make your changes
4. Ensure types check: `pnpm -C apps/server exec tsc --noEmit`
5. Commit and push: `git commit -m 'Add your feature' && git push origin feature/your-feature`
6. Open a pull request

## License

MIT License — see [LICENSE](./LICENSE) for details.

---

Built with care by [Miracuves](https://miracuves.com). For the people, by the people, of the people.
