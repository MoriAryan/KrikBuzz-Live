import { CHAT_RATE_LIMIT } from "../constants.js";
import { ApiError } from "../utils/apiError.js";

/**
 * Reusable in-memory sliding-window rate limiter factory.
 * Note: For multi-instance horizontal scaling (100k fans), swap this Map for Redis sorted sets.
 */
export function createSlidingWindowLimiter({
    maxRequests,
    windowMs,
    message = "Too many requests. Please slow down.",
    keyFn = null,
    skip = null,
}) {
    const hits = new Map();

    // Periodic cleanup prevents unbounded memory growth from inactive users/IPs
    const cleanupTimer = setInterval(() => {
        const cutoff = Date.now() - windowMs;
        for (const [key, timestamps] of hits.entries()) {
            const active = timestamps.filter((ts) => ts > cutoff);
            if (active.length === 0) {
                hits.delete(key);
            } else {
                hits.set(key, active);
            }
        }
    }, Math.max(windowMs * 3, 30000));
    cleanupTimer.unref?.();

    return function rateLimitMiddleware(req, res, next) {
        if (skip && skip(req)) return next();

        const key = keyFn
            ? keyFn(req)
            : req.user?._id
              ? `u:${req.user._id}`
              : `ip:${req.ip || "anon"}`;

        const now = Date.now();
        const cutoff = now - windowMs;

        const existing = hits.get(key) || [];
        const recent = existing.filter((ts) => ts > cutoff);

        if (recent.length >= maxRequests) {
            const retryAfterSec = Math.max(
                1,
                Math.ceil((recent[0] + windowMs - now) / 1000)
            );
            res.setHeader("Retry-After", String(retryAfterSec));
            return next(
                new ApiError(
                    429,
                    `${message} Retry in ${retryAfterSec}s.`
                )
            );
        }

        recent.push(now);
        hits.set(key, recent);
        return next();
    };
}

// Contract-required chat limit: strictly 5 messages per 10 seconds per user
export const chatRateLimit = createSlidingWindowLimiter({
    maxRequests: CHAT_RATE_LIMIT.MAX_MESSAGES,
    windowMs: CHAT_RATE_LIMIT.WINDOW_MS,
    message: `Easy on the keyboard — max ${CHAT_RATE_LIMIT.MAX_MESSAGES} chat messages per ${
        CHAT_RATE_LIMIT.WINDOW_MS / 1000
    } seconds.`,
});

// Generous global API ceiling (protects from HTTP floods without tripping 50-client tests)
export const globalApiLimit = createSlidingWindowLimiter({
    maxRequests: 300,
    windowMs: 60 * 1000,
    keyFn: (req) => `ip:${req.ip || "anon"}`,
    skip: (req) => req.path === "/health",
    message:
        "Fast bowling is welcome, request floods aren't — rate limit reached.",
});

// Auth brute-force & account-spam protection (allows test runners creating multiple accounts)
export const authRateLimit = createSlidingWindowLimiter({
    maxRequests: 60,
    windowMs: 60 * 1000,
    keyFn: (req) => `auth:${req.ip || "anon"}`,
    message: "Too many auth attempts from this IP — take a quick breather.",
});

// Protects Gemini free-tier quota from automated /ask draining
export const askRateLimit = createSlidingWindowLimiter({
    maxRequests: 30,
    windowMs: 60 * 1000,
    message: "Too many Ask AI questions right now — give the umpire a moment.",
});

// Protects admin simulate endpoint from accidental floods while keeping tests smooth
export const simulateRateLimit = createSlidingWindowLimiter({
    maxRequests: 60,
    windowMs: 60 * 1000,
    message: "Too many manual balls requested — let the bowler breathe.",
});
