// src/lib/api-guard.ts
// Lightweight stdlib sliding-window rate limiting and consistent request tracing
// for production API routes.

import crypto from "node:crypto";
import { NextResponse } from "next/server";

interface BucketState {
  hits: number[];
}

const MAX_TRACKED_KEYS = 2000;
const buckets = new Map<string, BucketState>();

export function createRequestId(): string {
  return crypto.randomBytes(6).toString("hex");
}

export function getClientIp(request: Request): string {
  const vercelIp = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if (vercelIp) return vercelIp;
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "local";
}

export async function readJsonWithLimit(
  request: Request,
  maxBytes = 32_768,
): Promise<{ ok: true; data: unknown } | { ok: false; status: 400 | 413; error: string }> {
  const contentLen = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLen) && contentLen > maxBytes) {
    return { ok: false, status: 413, error: `Request payload exceeds ${maxBytes} byte limit.` };
  }
  let text: string;
  try {
    text = await request.text();
  } catch {
    return { ok: false, status: 400, error: "Could not read request body." };
  }
  if (Buffer.byteLength(text, "utf8") > maxBytes) {
    return { ok: false, status: 413, error: `Request payload exceeds ${maxBytes} byte limit.` };
  }
  try {
    return { ok: true, data: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, status: 400, error: "Request body must be valid JSON." };
  }
}

export function checkRateLimit(
  request: Request,
  scope: string,
  maxRequests: number,
  windowMs: number,
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const key = `${scope}:${getClientIp(request)}`;

  const existing = buckets.get(key);
  const recent = existing ? existing.hits.filter((ts) => ts > cutoff) : [];

  if (recent.length >= maxRequests) {
    const oldest = recent[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, { hits: recent });
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  recent.push(now);
  if (buckets.has(key)) {
    buckets.delete(key);
  } else if (buckets.size >= MAX_TRACKED_KEYS) {
    const firstKey = buckets.keys().next().value;
    if (firstKey !== undefined) buckets.delete(firstKey);
  }
  buckets.set(key, { hits: recent });

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - recent.length),
    retryAfterSec: 0,
  };
}

export function resetRateLimitsForTest(): void {
  buckets.clear();
}

export function rateLimitResponse(retryAfterSec: number, requestId: string): NextResponse {
  return NextResponse.json(
    {
      error: "Too many requests right now. Please pause briefly and try again.",
      code: "RATE_LIMITED",
      retryAfterSec,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSec),
        "Cache-Control": "no-store",
        "X-Request-Id": requestId,
      },
    },
  );
}
