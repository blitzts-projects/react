/// <reference path="./blitz.d.ts" />
//! Web Storage API (`localStorage` / `sessionStorage`) backed by in-process maps.

/** String key/value storage shared by all documents in the process. */
export class Storage {
  private items: Map<string, string> = new Map<string, string>();

  get length(): number {
    return this.items.size;
  }
  key(index: number): string | null {
    if (index < 0) return null;
    const keys: string[] = [];
    this.items.forEach((_value: string, k: string) => {
      keys.push(k);
    });
    if (index >= keys.length) return null;
    return keys[index];
  }
  getItem(key: string): string | null {
    const value = this.items.get(key);
    return value === undefined ? null : value;
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
  removeItem(key: string): void {
    this.items.delete(key);
  }
  clear(): void {
    this.items.clear();
  }
}

/** Persistent (process-lifetime) storage. */
export const localStorage = new Storage();
/** Per-session storage. */
export const sessionStorage = new Storage();
