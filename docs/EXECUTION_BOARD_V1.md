# DontForget Execution Board v1

## Objective
Build the highest-trust reminder product by optimizing three moats in order:
1. Capture speed (text/voice in under 10s)
2. Reliability (reminders fire when expected)
3. Privacy-first intelligence (useful without data creep)

## Program KPIs
- Quick Add success rate >= 99%
- Voice capture completion rate >= 90%
- Time-to-first-reminder <= 60s median
- Reminder delivery reliability >= 99.5%
- Notification open-to-complete conversion +20%
- Day-7 retention +15%

## Priority Stack
- P0: Voice reliability, permission recovery, crash-free scheduling paths
- P1: Reminder delivery robustness, telemetry, parser confidence UX
- P2: Growth loops, ASO, conversion optimization, monetization expansion

## Epic Board

### Epic A: Voice Capture Reliability (P0)
- Scope
  - Remove duplicate voice packages
  - Add blocked-permission recovery and settings deeplink
  - Add listening timeout guardrail
  - Add confidence-aware fallback UX and transcript confirmation
- Deliverables
  - Stable voice module behavior across iOS/Android
  - Reduced stuck-listening and permission dead-end states
- Success metrics
  - Voice error rate < 5%
  - Abandoned voice sessions reduced by 30%

### Epic B: Notification and Reminder Delivery (P0)
- Scope
  - Validate DST/timezone transitions
  - Validate reboot/reinstall/revoke-permission scenarios
  - Add recovery jobs for failed schedules
  - OEM battery optimization guidance and retries
- Deliverables
  - Delivery SLO dashboard and alerting
- Success metrics
  - Fired-on-time >= 99.5%

### Epic C: Telemetry and Observability (P1)
- Scope
  - Instrument funnel events: intent -> parse -> preview -> create -> fire -> complete
  - Add error taxonomy for voice and schedule failures
  - Add correlation IDs to creation and delivery pipeline
- Deliverables
  - Weekly reliability and conversion report
- Success metrics
  - < 5% unknown-error bucket

### Epic D: NLP and UX Quality (P1)
- Scope
  - Confidence thresholds and clarification prompts
  - Better partial-result handling
  - Locale and phrasing coverage expansion
- Deliverables
  - Parser confidence policy and user-facing fallback copy
- Success metrics
  - Parse accuracy +15%

### Epic E: Security and Privacy Hardening (P1)
- Scope
  - Transcript retention policy and redaction controls
  - Consent boundaries for analytics
  - Data minimization checks in voice and reminders
- Deliverables
  - Privacy controls checklist + implementation map
- Success metrics
  - Zero high-risk privacy findings

### Epic F: Growth and Monetization (P2)
- Scope
  - Activation experiments in Add Quick flow
  - Reminder streak loops and habit nudges
  - Premium packaging around advanced intelligence
- Deliverables
  - Experiment backlog with hypotheses and metrics
- Success metrics
  - Trial-to-paid +10%, D30 retention +10%

## 12-Week Runway

### Weeks 1-2
- Ship Voice P0 baseline hardening
- Start reliability telemetry instrumentation
- Build first delivery SLO board

### Weeks 3-4
- Close top delivery failure modes
- Add parser confidence fallback UX
- Roll out permission recovery upgrades

### Weeks 5-8
- Expand test matrix (reboot/DST/OEM)
- Launch 3 funnel experiments
- Implement transcript privacy controls

### Weeks 9-12
- Scale winning experiments
- Polish premium conversion moments
- Prepare launch narrative around reliability moat

## Risks and Mitigations
- SDK deprecation risk (current voice package archived)
  - Mitigation: plan migration to expo-speech-recognition in Phase 2
- OEM-specific notification behavior
  - Mitigation: device matrix tests + fallback schedule checks
- Permission denial reducing activation
  - Mitigation: rationale copy A/B tests + settings deep-links
- Event schema drift
  - Mitigation: versioned analytics schema and validation tests

## Immediate Next Work Order
1. Complete voice stack stabilization (in progress)
2. Add parser confidence fallback and transcript confirmation UX
3. Add voice and reminder telemetry events
4. Add reliability regression tests for reboot/timezone/DST
5. Draft migration PR to expo-speech-recognition with compatibility checklist
