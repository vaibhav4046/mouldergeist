// src/lib/cache.ts
// Hybrid Redis + bounded in-memory TTL cache.
// Falls back silently to memory when REDIS_URL is absent or Redis is unreachable.

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

// ---------------------------------------------------------------------------
// In-memory store
// ---------------------------------------------------------------------------
const MAX_MEMORY_ENTRIES = 500;
const memoryStore = new Map<string, CacheEntry<unknown>>();

function memoryGet<T>(key: string): T | null {
  const entry = memoryStore.get(key) as CacheEntry<T> | undefined;
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryStore.delete(key);
    return null;
  }
  return entry.value;
}

function memorySet<T>(key: string, value: T, ttlSeconds: number): void {
  if (memoryStore.size >= MAX_MEMORY_ENTRIES) {
    // Evict the oldest entry
    const firstKey = memoryStore.keys().next().value;
    if (firstKey !== undefined) memoryStore.delete(firstKey);
  }
  memoryStore.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
}

// ---------------------------------------------------------------------------
// Redis lazy singleton
// ---------------------------------------------------------------------------
let redisClient: import("ioredis").Redis | null = null;
let redisConnected = false;
let redisAttempted = false;

async function getRedis(): Promise<import("ioredis").Redis | null> {
  const url = process.env.REDIS_URL?.trim();
  if (!url) return null;

  if (redisAttempted && !redisConnected) return null;
  if (redisClient && redisConnected) return redisClient;

  redisAttempted = true;
  try {
    const { default: Redis } = await import("ioredis");
    const client = new Redis(url, {
      maxRetriesPerRequest: 1,
      connectTimeout: 1500,
      lazyConnect: true,
      enableOfflineQueue: false,
    });

    client.on("error", () => {
      redisConnected = false;
    });
    client.on("ready", () => {
      redisConnected = true;
    });

    await client.connect().catch(() => {
      redisConnected = false;
    });

    if (redisConnected) {
      redisClient = client;
      return redisClient;
    }
    return null;
  } catch {
    redisConnected = false;
    return null;
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export async function cacheGet<T>(key: string): Promise<T | null> {
  const redis = await getRedis();
  if (redis) {
    try {
      const raw = await redis.get(key);
      if (raw === null) return null;
      return JSON.parse(raw) as T;
    } catch {
      redisConnected = false;
      // fall through to memory
    }
  }
  return memoryGet<T>(key);
}

export async function cacheSet<T>(
  key: string,
  value: T,
  ttlSeconds: number
): Promise<void> {
  const redis = await getRedis();
  if (redis) {
    try {
      await redis.set(key, JSON.stringify(value), "EX", ttlSeconds);
      return;
    } catch {
      redisConnected = false;
      // fall through to memory
    }
  }
  memorySet(key, value, ttlSeconds);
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
