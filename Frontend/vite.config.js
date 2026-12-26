import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";

function quietRestartProxy(proxy) {
    proxy.on("error", (err, _req, res) => {
        if (err?.code === "ECONNRESET" || err?.code === "ECONNREFUSED") {
            console.warn(`[vite-proxy] backend temporarily unavailable (${err.code})`);
            if (res && typeof res.writeHead === "function" && !res.headersSent) {
                res.writeHead(502, { "Content-Type": "application/json" });
                res.end(JSON.stringify({ success: false, message: "Backend restarting, retry shortly." }));
            }
            return;
        }
        console.error("[vite-proxy] error:", err.message);
    });
}

// https://vite.dev/config/
export default defineConfig({
    plugins: [react(), tailwindcss()],
    server: {
        proxy: {
            "/api": {
                target: "http://127.0.0.1:3000",
                changeOrigin: true,
                configure: quietRestartProxy,
            },
            "/ws": {
                target: "ws://127.0.0.1:3000",
                ws: true,
                configure: quietRestartProxy,
            },
        },
    },
});
