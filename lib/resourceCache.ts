/**
 * A small LRU cache for promises backing React `use()` resources.
 *
 * - Repeated `get(key)` calls with the same key share one promise, so multiple
 *   components reading the same resource trigger a single fetch.
 * - Most-recently-used entries survive eviction; oldest entries drop first.
 * - Rejected promises are evicted when they settle, so a retry (re-render)
 *   starts a fresh fetch instead of replaying the cached rejection.
 */
export class PromiseCache<T> {
  private readonly entries = new Map<string, Promise<T>>();

  constructor(
    private readonly maxSize: number,
    private readonly loader: (key: string) => Promise<T>
  ) {}

  get(key: string): Promise<T> {
    const existing = this.entries.get(key);
    if (existing) {
      this.entries.delete(key);
      this.entries.set(key, existing);
      return existing;
    }

    const promise = this.loader(key).catch((error: unknown) => {
      // Evict only if this is still the live entry for the key — an LRU
      // eviction + re-insert while this promise was pending must not drop
      // the newer promise.
      if (this.entries.get(key) === promise) {
        this.entries.delete(key);
      }
      throw error;
    });

    this.entries.set(key, promise);
    while (this.entries.size > this.maxSize) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }

    return promise;
  }

  delete(key: string): void {
    this.entries.delete(key);
  }

  clear(): void {
    this.entries.clear();
  }
}
