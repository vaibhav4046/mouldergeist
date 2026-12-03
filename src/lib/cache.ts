// src/lib/cache.ts
// Hybrid Redis + bounded true-LRU in-memory TTL cache with single-flight coalescing
// and 30-second circuit-breaker recovery if Redis temporarily drops.

import { singleFlight } from "@/lib/single-flight";

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const MAX_MEMORY_ENTRIES = 600;
const memoryStore = new Map<string, CacheEntry<unknown>>();

function memoryGet<T>(key: string): T | null {
  const entry = memoryStore.get(key) as CacheEntry<T> | undefined;
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryStore.delete(key);
    return null;
  }
  // True LRU promotion: move accessed key to newest slot
  memoryStore.delete(key);
  memoryStore.set(key, entry);
  return entry.value;
}

function memorySet<T>(key: string, value: T, ttlSeconds: number): void {
  if (memoryStore.has(key)) {
    memoryStore.delete(key);
  } else if (memoryStore.size >= MAX_MEMORY_ENTRIES) {
    const oldestKey = memoryStore.keys().next().value;
    if (oldestKey !== undefined) memoryStore.delete(oldestKey);
  }
  memoryStore.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
}

// Redis lazy singleton with single in-flight connect lock and 30s self-healing retry cooldown
const REDIS_RETRY_COOLDOWN_MS = 30_000;
let redisClient: import("ioredis").Redis | null = null;
let redisConnected = false;
let redisAttempted = false;
let redisNextRetryAt = 0;
let redisConnectPromise: Promise<import("ioredis").Redis | null> | null = null;

async function getRedis(): Promise<import("ioredis").Redis | null> {
  const url = process.env.REDIS_URL?.trim();
  if (!url) return null;

  if (redisClient && (redisConnected || redisClient.status === "ready")) {
    redisConnected = true;
    return redisClient;
  }
  if (redisConnectPromise) return redisConnectPromise;
  if (redisAttempted && !redisConnected && Date.now() < redisNextRetryAt) return null;

  redisAttempted = true;
  redisNextRetryAt = Date.now() + REDIS_RETRY_COOLDOWN_MS;

  redisConnectPromise = (async () => {
    try {
      if (redisClient) {
        redisClient.disconnect();
        redisClient = null;
      }
      const { default: Redis } = await import("ioredis");
      const client = new Redis(url, {
        maxRetriesPerRequest: 1,
        connectTimeout: 1500,
        lazyConnect: true,
        enableOfflineQueue: false,
      });

      client.on("error", () => {
        redisConnected = false;
        redisNextRetryAt = Date.now() + REDIS_RETRY_COOLDOWN_MS;
      });
      client.on("ready", () => {
        redisConnected = true;
      });

      await client.connect().catch(() => {
        redisConnected = false;
      });

      if (redisConnected || client.status === "ready" || client.status === "connect") {
        redisConnected = true;
        redisClient = client;
        return redisClient;
      }
      client.disconnect();
      return null;
    } catch {
      redisConnected = false;
      return null;
    } finally {
      redisConnectPromise = null;
    }
  })();

  return redisConnectPromise;
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const redis = await getRedis();
  if (redis) {
    try {
      const raw = await redis.get(key);
      if (raw === null) return null;
      return JSON.parse(raw) as T;
    } catch {
      redisConnected = false;
      redisNextRetryAt = Date.now() + REDIS_RETRY_COOLDOWN_MS;
    }
  }
  return memoryGet<T>(key);
}

export async function cacheSet<T>(
  key: string,
  value: T,
  ttlSeconds: number,
): Promise<void> {
  const redis = await getRedis();
  if (redis) {
    try {
      await redis.set(key, JSON.stringify(value), "EX", ttlSeconds);
      return;
    } catch {
      redisConnected = false;
      redisNextRetryAt = Date.now() + REDIS_RETRY_COOLDOWN_MS;
    }
  }
  memorySet(key, value, ttlSeconds);
}

/**
 * Cache-aside helper with single-flight coalescing so concurrent callers for
 * the same cold key share a single upstream load.
 */
export async function cacheGetOrLoad<T>(
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>,
  shouldCache: (val: T) => boolean = () => true,
): Promise<T> {
  const hit = await cacheGet<T>(key);
  if (hit !== null) return hit;

  return singleFlight(key, async () => {
    const doubleCheck = await cacheGet<T>(key);
    if (doubleCheck !== null) return doubleCheck;
    const value = await loader();
    if (shouldCache(value)) {
      await cacheSet(key, value, ttlSeconds);
    }
    return value;
  });
}

export function getCacheStatus(): { backend: "redis" | "memory"; connected: boolean } {
  const url = process.env.REDIS_URL?.trim();
  if (url && redisConnected) {
    return { backend: "redis", connected: true };
  }
  if (url && redisAttempted && !redisConnected) {
    return { backend: "redis", connected: false };
  }
  return { backend: "memory", connected: true };
}
