export class MMKV {
  private store = new Map<string, string>();
  constructor(_options?: { id: string }) {}
  set(key: string, value: string | number | boolean) { this.store.set(key, JSON.stringify(value)); }
  getString(key: string): string | null { return this.store.get(key) ?? null; }
  getBoolean(key: string): boolean | null { const raw = this.store.get(key); if (raw === null || raw === undefined) return null; return JSON.parse(raw) as boolean; }
  getNumber(key: string): number | null { const raw = this.store.get(key); if (raw === null || raw === undefined) return null; return JSON.parse(raw) as number; }
  delete(key: string) { this.store.delete(key); }
}