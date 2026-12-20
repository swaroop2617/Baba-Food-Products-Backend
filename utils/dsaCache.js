/**
 * O(1) Doubly-Linked-List + HashMap LRU Cache with TTL support.
 * Keeps hot catalog & query reads in RAM so concurrent traffic scales to lakhs of requests.
 */
class LRUNode {
  constructor(key, value, expiresAt) {
    this.key = key;
    this.value = value;
    this.expiresAt = expiresAt;
    this.prev = null;
    this.next = null;
  }
}

export class LRUCache {
  constructor(capacity = 500, defaultTtlMs = 60_000) {
    this.capacity = Math.max(1, capacity);
    this.defaultTtlMs = defaultTtlMs;
    this.map = new Map();
    // Sentinel head (most recent) and tail (least recent)
    this.head = new LRUNode(null, null, 0);
    this.tail = new LRUNode(null, null, 0);
    this.head.next = this.tail;
    this.tail.prev = this.head;
  }

  _removeNode(node) {
    node.prev.next = node.next;
    node.next.prev = node.prev;
  }

  _insertFront(node) {
    node.next = this.head.next;
    node.prev = this.head;
    this.head.next.prev = node;
    this.head.next = node;
  }

  get(key) {
    const node = this.map.get(key);
    if (!node) return undefined;

    if (node.expiresAt && Date.now() > node.expiresAt) {
      this._removeNode(node);
      this.map.delete(key);
      return undefined;
    }

    // Move to MRU front in O(1)
    this._removeNode(node);
    this._insertFront(node);
    return node.value;
  }

  set(key, value, ttlMs = this.defaultTtlMs) {
    const expiresAt = ttlMs > 0 ? Date.now() + ttlMs : 0;
    const existing = this.map.get(key);
    if (existing) {
      existing.value = value;
      existing.expiresAt = expiresAt;
      this._removeNode(existing);
      this._insertFront(existing);
      return;
    }

    if (this.map.size >= this.capacity) {
      const lru = this.tail.prev;
      if (lru && lru !== this.head) {
        this._removeNode(lru);
        this.map.delete(lru.key);
      }
    }

    const node = new LRUNode(key, value, expiresAt);
    this._insertFront(node);
    this.map.set(key, node);
  }

  delete(key) {
    const node = this.map.get(key);
    if (!node) return false;
    this._removeNode(node);
    this.map.delete(key);
    return true;
  }

  clear() {
    this.map.clear();
    this.head.next = this.tail;
    this.tail.prev = this.head;
  }
}

/**
 * O(1) Token Bucket Rate Limiter backed by LRUCache so memory stays strictly bounded
 * even under heavy concurrent bursts or bot traffic.
 */
export class TokenBucketLimiter {
  constructor({ maxTokens = 120, refillPerSec = 40, maxClients = 20_000 } = {}) {
    this.maxTokens = maxTokens;
    this.refillPerSec = refillPerSec;
    this.buckets = new LRUCache(maxClients, 10 * 60_000);
  }

  allow(clientKey) {
    const now = Date.now();
    let bucket = this.buckets.get(clientKey);
    if (!bucket) {
      bucket = { tokens: this.maxTokens - 1, lastRefill: now };
      this.buckets.set(clientKey, bucket);
      return true;
    }

    const elapsedSec = Math.max(0, (now - bucket.lastRefill) / 1000);
    bucket.tokens = Math.min(this.maxTokens, bucket.tokens + elapsedSec * this.refillPerSec);
    bucket.lastRefill = now;

    if (bucket.tokens < 1) {
      this.buckets.set(clientKey, bucket);
      return false;
    }

    bucket.tokens -= 1;
    this.buckets.set(clientKey, bucket);
    return true;
  }
}

// Shared catalog LRU cache (5 minutes TTL, invalidated immediately on product writes)
export const catalogCache = new LRUCache(500, 5 * 60_000);

export const invalidateCatalogCache = () => {
  catalogCache.clear();
};
