// Web build (Vite) uses module aliases in vite.config.ts to replace these
// native packages with web mocks at bundle time. The packages themselves
// ship their own TypeScript declarations, so no ambient `declare module`
// shims are needed here — doing so would shadow the real types and cause
// TS2709 "Cannot use namespace as a type" errors in the React Native build.
