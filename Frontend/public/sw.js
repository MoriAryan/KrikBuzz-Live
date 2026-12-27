const CACHE_NAME = "krikbuzz-shell-v1";
const APP_SHELL = ["/", "/manifest.webmanifest", "/icon-krikbuzz.svg"];

self.addEventListener("install", (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
    );
    self.skipWaiting();
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(
                keys
                    .filter((key) => key !== CACHE_NAME)
                    .map((key) => caches.delete(key))
            )
        )
    );
    self.clients.claim();
});

self.addEventListener("fetch", (event) => {
    const req = event.request;
    if (req.method !== "GET") return;

    const url = new URL(req.url);

    // NEVER cache API calls, WebSockets, or cross-origin backend responses
    if (
        url.origin !== self.location.origin ||
        url.pathname.startsWith("/api") ||
        url.pathname.startsWith("/ws")
    ) {
        return;
    }

    // Navigation requests: network-first, fall back to cached SPA shell offline
    if (req.mode === "navigate") {
        event.respondWith(
            fetch(req)
                .then((res) => {
                    const copy = res.clone();
                    caches.open(CACHE_NAME).then((c) => c.put("/", copy));
                    return res;
                })
                .catch(() => caches.match("/"))
        );
        return;
    }

    // Static assets (JS/CSS/SVG): stale-while-revalidate
    event.respondWith(
        caches.match(req).then((cached) => {
            const fetched = fetch(req)
                .then((res) => {
                    if (res.ok) {
                        const copy = res.clone();
                        caches.open(CACHE_NAME).then((c) => c.put(req, copy));
                    }
                    return res;
                })
                .catch(() => cached);
            return cached || fetched;
        })
    );
});
