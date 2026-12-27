// Lightweight zero-dependency security headers middleware (replaces heavy helmet config)
export function securityHeaders(req, res, next) {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("X-DNS-Prefetch-Control", "off");
    // Allow cross-origin fetch from deployed Vercel frontend while blocking sniffing/framing
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    res.setHeader(
        "Permissions-Policy",
        "microphone=(self), camera=(), geolocation=()"
    );

    if (process.env.NODE_ENV === "production") {
        res.setHeader(
            "Strict-Transport-Security",
            "max-age=31536000; includeSubDomains"
        );
    }

    // Never allow proxies/browsers to cache authenticated session responses
    if (req.path.startsWith("/api/auth")) {
        res.setHeader("Cache-Control", "no-store");
    }

    next();
}
