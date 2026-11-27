import { NextRequest } from "next/server";
import { isSupabaseConfigured, supabase } from "./supabase";

interface RateLimitStore {
  count: number;
  resetTime: number;
}

const MAX_RATE_LIMIT_KEYS = 5000;

// In-memory sliding window rate limit map (bounded fallback per serverless instance)
const rateLimitMap = new Map<string, RateLimitStore>();

let distributedRpcAvailable = true;

// Cleanup stale entries every 5 minutes
if (typeof setInterval !== "undefined") {
  setInterval(() => {
    const now = Date.now();
    rateLimitMap.forEach((store, key) => {
      if (now > store.resetTime) {
        rateLimitMap.delete(key);
      }
    });
  }, 5 * 60 * 1000);
}

export interface RateLimitConfig {
  limit: number;       // Max requests allowed in the window
  windowMs: number;    // Time window in milliseconds
}

export interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;       // Unix timestamp (seconds)
}

/**
 * Extracts a robust client IP identifier from request headers
 */
export function getClientIp(req: NextRequest): string {
  const forwardedFor = req.headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0].trim();
  }
  const realIp = req.headers.get("x-real-ip");
  if (realIp) {
    return realIp.trim();
  }
  return "127.0.0.1";
}

/**
 * Synchronous in-memory sliding window rate limiter (fallback & fast local guard)
 */
export function rateLimit(
  identifier: string,
  config: RateLimitConfig = { limit: 30, windowMs: 60 * 1000 }
): RateLimitResult {
  const now = Date.now();
  const store = rateLimitMap.get(identifier);

  if (!store || now > store.resetTime) {
    if (rateLimitMap.size >= MAX_RATE_LIMIT_KEYS) {
      const oldestKey = rateLimitMap.keys().next().value;
      if (oldestKey) rateLimitMap.delete(oldestKey);
    }
    const resetTime = now + config.windowMs;
    rateLimitMap.set(identifier, { count: 1, resetTime });
    return {
      success: true,
      limit: config.limit,
      remaining: config.limit - 1,
      reset: Math.ceil(resetTime / 1000),
    };
  }

  if (store.count >= config.limit) {
    return {
      success: false,
      limit: config.limit,
      remaining: 0,
      reset: Math.ceil(store.resetTime / 1000),
    };
  }

  store.count += 1;
  return {
    success: true,
    limit: config.limit,
    remaining: Math.max(0, config.limit - store.count),
    reset: Math.ceil(store.resetTime / 1000),
  };
}

/**
 * Distributed rate limiter backed by Supabase PostgreSQL RPC (`check_rate_limit`).
 * Automatically degrades to bounded in-memory limiter if Supabase or RPC is unavailable.
 */
export async function rateLimitDistributed(
  identifier: string,
  config: RateLimitConfig = { limit: 30, windowMs: 60 * 1000 }
): Promise<RateLimitResult> {
  if (isSupabaseConfigured && supabase && distributedRpcAvailable) {
    try {
      const windowSeconds = Math.max(1, Math.ceil(config.windowMs / 1000));
      const { data, error } = await supabase.rpc("check_rate_limit", {
        p_key: identifier,
        p_max_requests: config.limit,
        p_window_seconds: windowSeconds,
      });

      if (!error && Array.isArray(data) && data[0]) {
        const row = data[0] as { allowed: boolean; remaining: number; reset_epoch: number };
        return {
          success: Boolean(row.allowed),
          limit: config.limit,
          remaining: Number(row.remaining ?? 0),
          reset: Number(row.reset_epoch ?? Math.ceil((Date.now() + config.windowMs) / 1000)),
        };
      }

      if (error && error.code === "PGRST202") {
        // RPC function not created on Supabase instance yet; disable remote retries until restart
        distributedRpcAvailable = false;
      }
    } catch {
      // Fall through to in-memory limiter
    }
  }

  return rateLimit(identifier, config);
}
