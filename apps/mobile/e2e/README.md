# Mobile E2E Testing (Maestro)

This folder contains the end-to-end suite for critical user journeys.

## Prerequisites

- Install Maestro CLI:

```bash
curl -Ls "https://get.maestro.mobile.dev" | bash
```

- Boot an iOS simulator or Android emulator.
- Build and install the app in debug mode.

## Test Structure

- `test-suite.yaml` - entrypoint that runs all critical flows.
- `flows/critical-auth-and-first-task.yaml` - sign in and create first reminder.
- `flows/critical-two-tap-reminder.yaml` - 2-tap core reminder creation.
- `flows/critical-sync-retry.yaml` - offline-to-online sync recovery path.

## Run E2E Suite

```bash
maestro test e2e/test-suite.yaml
```

## Run Single Flow

```bash
maestro test e2e/flows/critical-two-tap-reminder.yaml
```

## Stability Notes

- Prefer stable text selectors and explicit waits.
- Keep each flow independent and restart app between flows.
- Mock network/test accounts in CI to avoid flaky external dependencies.
