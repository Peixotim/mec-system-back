import { Storage } from './storage.js';

// Stands in for the bucket in tests.
export class MemoryStorage extends Storage {
  private readonly files = new Map<string, Buffer>();

  put(key: string, bytes: Buffer) {
    this.files.set(key, Buffer.from(bytes));
    return Promise.resolve();
  }

  get(key: string) {
    return Promise.resolve(this.files.get(key) ?? null);
  }

  remove(keys: string[]) {
    for (const key of keys) this.files.delete(key);
    return Promise.resolve();
  }

  keys() {
    return [...this.files.keys()];
  }

  clear() {
    this.files.clear();
  }
}
