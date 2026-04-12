# Expo Strategy Analysis: Eject vs EAS vs EAS

## Decision: EAS Custom Dev Clients

### Feature Requirements

**Widgets (iOS/Android, watch companions):**

- Data sync: Full CRUD on shared lists (read-optimized on widget, write via deep link/app intent)
- Deep linking: `dontforget://reminder/{id}` and `dontforget://shared-list/{id}`

**Siri Shortcuts:**

- Voice input capture for quick reminder creation via App Intents/Siri donation

**Apple Watch / Wear OS:**

- 2-tap capture from wrist
- Notifications for created reminders and handoff into phone app

### Why this decision fits this codebase

- `apps/mobile-backup/package.json` already includes native modules (`@notifee/react-native`, `@react-native-quick-sqlite`, `@react-native-voice`) and `react-native` CLI scripts, so the app is already in a native-capable setup.
- Expo SDK 54 is present (`expo` dependency), which supports EAS Build + custom dev clients for iterative native development without fully abandoning Expo tooling.
- `apps/mobile-backup/app.json` is minimal today; this is a good baseline for adding EAS profiles, URL schemes, and config plugin-driven native targets.
- Existing architecture is service-oriented (`src/services/*`) and shared-type driven (`packages/shared/src/*`), which maps cleanly to an EAS custom client + plugin approach.

### Implementation Options

#### Option A: Expo Managed Workflow (Expo Go only)

**Pros:**

- Fastest JavaScript iteration
- Lowest native surface area

**Cons:**

- Cannot ship custom widget/watch/Siri native targets in Expo Go
- Limited ability to validate native integrations end-to-end

#### Option B: Full Eject (pure React Native, no Expo runtime)

**Pros:**

- Maximum native control
- No Expo runtime constraints

**Cons:**

- Higher maintenance cost (manual native config drift)
- Loses Expo-managed upgrade/build ergonomics
- Not necessary for current requirements

#### Option C: EAS Custom Dev Clients (Recommended)

**Pros:**

- Native targets supported (widgets/watch/Siri via native projects + plugins)
- Keep Expo SDK ergonomics (updates, config plugins, EAS CI)
- Better long-term upgrade path than full eject
- Clean separation: shared types/domain in `packages/shared`, native bridges in mobile app

**Cons:**

- Requires native target setup and plugin maintenance
- Slightly slower iteration than pure Expo Go

### Recommendation

Adopt **EAS Custom Dev Clients**. Do **not** fully eject.

---

## Architecture Guidance for Required Features

### Shared Lists & Collaboration

- Source of truth: server (`apps/server`) + Prisma models
- Client cache + optimistic UI: mobile repositories/services
- Shared contracts/types: `packages/shared/src`

### Widgets

- Widget reads from app group/shared storage snapshot (not direct network).
- App performs sync, writes compact widget snapshot, widget renders fast offline-first state.
- Taps route via deep links into app screens.

### Deep Linking

- Canonical URLs:
  - `dontforget://reminder/{id}`
  - `dontforget://shared-list/{id}`
  - `dontforget://capture?source=widget|watch|siri`
- Navigation layer maps URLs to `TaskDetail` / shared list screen.

### Siri + Watch

- Siri/Watch create a lightweight capture payload.
- Mobile app ingests payload through deep-link/controller service and persists via existing service layer.

---

## Phased Implementation Plan (EAS Custom Dev Clients)

### Phase 1: Platform foundation

1. Add deep link scheme + linking map in mobile navigator
2. Add shared list DTOs/services on server + shared package contracts
3. Add mobile deep-link controller + shared list header UI hooks

### Phase 2: Feature services (high-impact)

1. Implement attachment and recurring-template server/mobile contracts
2. Add watch/siri/push service interfaces in mobile (scaffold + integration points)
3. Add widget repository/provider in mobile for snapshot generation

### Phase 3: Native integration (EAS)

1. Configure EAS profiles and custom dev client flow
2. Add native widget/watch/siri targets with config plugins
3. Validate deep links from native surfaces

### Phase 4: Verification

1. Integration tests for shared lists and deep-link handling
2. Sync endpoint tests for collaboration conflicts
3. Mobile repository tests for widget snapshot correctness

---

## Outcome

- Chosen strategy: **EAS Custom Dev Clients**
- Rationale: meets native feature needs while preserving Expo SDK velocity and architecture cleanliness
- Next action: implement shared-list/deep-link/widget-ready service scaffolding before native target wiring
