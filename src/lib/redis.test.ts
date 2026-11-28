import { describe, it, expect, vi, beforeEach } from "vitest";
import { checkRateLimit, cacheGet, cacheSet, cacheDelete } from "@/lib/redis";

// Mock ioredis
vi.mock("ioredis", () => {
  const store = new Map<string, string>();
  const sortedSets = new Map<string, Map<string, number>>();

  const MockRedis = vi.fn().mockImplementation(() => ({
    on: vi.fn(),
    get: vi.fn(async (key: string) => store.get(key) ?? null),
    setex: vi.fn(async (key: string, _ttl: number, value: string) => {
      store.set(key, value);
    }),
    del: vi.fn(async (key: string) => {
      store.delete(key);
    }),
    pipeline: vi.fn(() => ({
      zremrangebyscore: vi.fn(),
      zcard: vi.fn(),
      zadd: vi.fn(),
      pexpire: vi.fn(),
      exec: vi.fn(async () => [
        [null, 0],
        [null, 3], // currentCount
        [null, 1],
        [null, 1],
      ]),
    })),
  }));

  return { default: MockRedis };
});

describe("checkRateLimit", () => {
  it("returns allowed when under limit", async () => {
    const result = await checkRateLimit("test-key", 10, 60000);
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBeGreaterThanOrEqual(0);
    expect(result.resetAt).toBeInstanceOf(Date);
  });

  it("returns resetAt in the future", async () => {
    const result = await checkRateLimit("test-key", 10, 60000);
    expect(result.resetAt.getTime()).toBeGreaterThan(Date.now());
  });
});

describe("cache helpers", () => {
  it("returns null for missing cache keys", async () => {
    const result = await cacheGet("nonexistent");
    expect(result).toBeNull();
  });

  it("sets and gets cached values", async () => {
    await cacheSet("test-cache", { hello: "world" }, 60);
    const result = await cacheGet<{ hello: string }>("test-cache");
    expect(result).toEqual({ hello: "world" });
  });

  it("deletes cached values", async () => {
    await cacheSet("to-delete", "value", 60);
    await cacheDelete("to-delete");
    const result = await cacheGet("to-delete");
    expect(result).toBeNull();
  });
});
