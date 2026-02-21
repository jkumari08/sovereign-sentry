/**
 * Agent rate limiting and scope controls.
 *
 * Prevents runaway spending and enforces per-session budgets.
 * Required by Kite AI bounty for security & safety.
 */

export interface RateLimitConfig {
  maxRequestsPerMinute: number;
  maxSpendPerSessionUSDC: number;
  maxSpendPerRequestUSDC: number;
  allowedActions: string[];
  cooldownMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  reason?: string;
  remaining?: number;
  resetAt?: number;
}

const DEFAULT_CONFIG: RateLimitConfig = {
  maxRequestsPerMinute: 10,
  maxSpendPerSessionUSDC: 1.0,
  maxSpendPerRequestUSDC: 0.05,
  allowedActions: [
    "forensic-audit",
    "tx-analysis",
    "risk-scoring",
  ],
  cooldownMs: 2000,
};

interface BucketEntry {
  timestamps: number[];
  totalSpent: number;
  lastRequest: number;
}

const g = globalThis as unknown as { __rateBuckets?: Map<string, BucketEntry> };
if (!g.__rateBuckets) g.__rateBuckets = new Map();
const buckets = g.__rateBuckets;

export function checkRateLimit(
  sessionId: string,
  action: string,
  costUSDC: number,
  config: RateLimitConfig = DEFAULT_CONFIG
): RateLimitResult {
  const now = Date.now();
  let bucket = buckets.get(sessionId);

  if (!bucket) {
    bucket = { timestamps: [], totalSpent: 0, lastRequest: 0 };
    buckets.set(sessionId, bucket);
  }

  if (!config.allowedActions.includes(action)) {
    return { allowed: false, reason: `Action "${action}" not in allowed scope` };
  }

  if (costUSDC > config.maxSpendPerRequestUSDC) {
    return {
      allowed: false,
      reason: `Request cost $${costUSDC} exceeds per-request limit $${config.maxSpendPerRequestUSDC}`,
    };
  }

  if (bucket.totalSpent + costUSDC > config.maxSpendPerSessionUSDC) {
    return {
      allowed: false,
      reason: `Session budget exhausted: spent $${bucket.totalSpent.toFixed(4)} of $${config.maxSpendPerSessionUSDC} limit`,
    };
  }

  if (now - bucket.lastRequest < config.cooldownMs) {
    return {
      allowed: false,
      reason: `Cooldown active: ${config.cooldownMs - (now - bucket.lastRequest)}ms remaining`,
      resetAt: bucket.lastRequest + config.cooldownMs,
    };
  }

  const windowStart = now - 60_000;
  bucket.timestamps = bucket.timestamps.filter((t) => t > windowStart);

  if (bucket.timestamps.length >= config.maxRequestsPerMinute) {
    return {
      allowed: false,
      reason: `Rate limit: ${config.maxRequestsPerMinute} requests/min exceeded`,
      remaining: 0,
      resetAt: bucket.timestamps[0] + 60_000,
    };
  }

  bucket.timestamps.push(now);
  bucket.totalSpent += costUSDC;
  bucket.lastRequest = now;

  return {
    allowed: true,
    remaining: config.maxRequestsPerMinute - bucket.timestamps.length,
  };
}

export function getSessionStats(sessionId: string) {
  const bucket = buckets.get(sessionId);
  if (!bucket) return null;
  return {
    requestCount: bucket.timestamps.length,
    totalSpent: bucket.totalSpent,
    lastRequest: bucket.lastRequest,
  };
}

export function revokeSession(sessionId: string) {
  buckets.delete(sessionId);
}

export { DEFAULT_CONFIG as RATE_LIMIT_DEFAULTS };
