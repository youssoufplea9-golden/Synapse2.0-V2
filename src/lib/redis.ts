import Redis from "ioredis";

/**
 * Singleton Redis client for caching, rate limiting, and session store.
 * Connection is reused across hot reloads in development.
 */

let redis: Redis | null = null;

export function getRedisClient(): Redis {
  if (redis) return redis;

  const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";
  const redisPassword = process.env.REDIS_PASSWORD;

  redis = new Redis(redisUrl, {
    password: redisPassword,
    maxRetriesPerRequest: 3,
    retryStrategy(times) {
      const delay = Math.min(times * 50, 2000);
      return delay;
    },
    lazyConnect: true,
  });

  redis.on("error", (err) => {
    console.error("[Redis] Connection error:", err.message);
  });

  redis.on("connect", () => {
    console.log("[Redis] Connected successfully");
  });

  return redis;
}

/**
 * Rate limiter using Redis sliding window.
 * Returns { allowed: boolean, remaining: number, resetAt: Date }
 */
export async function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<{ allowed: boolean; remaining: number; resetAt: Date }> {
  const client = getRedisClient();
  const now = Date.now();
  const windowKey = `rate_limit:${key}`;

  // Use a pipeline for atomicity
  const pipeline = client.pipeline();
  pipeline.zremrangebyscore(windowKey, 0, now - windowMs);
  pipeline.zcard(windowKey);
  pipeline.zadd(windowKey, now, `${now}-${Math.random()}`);
  pipeline.pexpire(windowKey, windowMs);

  const results = await pipeline.exec();
  const currentCount = (results?.[1]?.[1] as number) || 0;

  return {
    allowed: currentCount < maxRequests,
    remaining: Math.max(0, maxRequests - currentCount - 1),
    resetAt: new Date(now + windowMs),
  };
}

/**
 * Simple cache get/set with TTL.
 */
export async function cacheGet<T>(key: string): Promise<T | null> {
  const client = getRedisClient();
  const value = await client.get(`cache:${key}`);
  return value ? (JSON.parse(value) as T) : null;
}

export async function cacheSet<T>(
  key: string,
  value: T,
  ttlSeconds: number = 300
): Promise<void> {
  const client = getRedisClient();
  await client.setex(`cache:${key}`, ttlSeconds, JSON.stringify(value));
}

export async function cacheDelete(key: string): Promise<void> {
  const client = getRedisClient();
  await client.del(`cache:${key}`);
}
