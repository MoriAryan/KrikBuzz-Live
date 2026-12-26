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
}) {
    const hits = new Map();

    // Periodic cleanup prevents unbounded memory growth from inactive users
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
        const key = req.user?._id ? String(req.user._id) : req.ip || "anon";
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

export const chatRateLimit = createSlidingWindowLimiter({
    maxRequests: CHAT_RATE_LIMIT.MAX_MESSAGES,
    windowMs: CHAT_RATE_LIMIT.WINDOW_MS,
    message: `Rate limit reached: max ${CHAT_RATE_LIMIT.MAX_MESSAGES} messages per ${
        CHAT_RATE_LIMIT.WINDOW_MS / 1000
    } seconds.`,
});
