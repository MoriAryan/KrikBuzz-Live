import { useEffect, useRef, useState } from "react";

function buildWsUrl(matchId, since) {
    const apiBase = (import.meta.env.VITE_API_BASE_URL || "").trim();

    if (apiBase) {
        const wsOrigin = apiBase
            .replace(/\/$/, "")
            .replace(/^http/, "ws");
        return `${wsOrigin}/ws?matchId=${encodeURIComponent(matchId)}&since=${since}`;
    }

    // Local dev uses Vite proxy (/ws -> ws://localhost:3000)
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    return `${protocol}//${window.location.host}/ws?matchId=${encodeURIComponent(matchId)}&since=${since}`;
}

export function useMatchSocket({ matchId, enabled, initialSeq = 0, onEvent }) {
    const [connectionState, setConnectionState] = useState("connecting");
    const lastSeqRef = useRef(initialSeq);
    const onEventRef = useRef(onEvent);

    // Keep latest callback ref without forcing socket reconnects
    useEffect(() => {
        onEventRef.current = onEvent;
    }, [onEvent]);

    // Sync initialSeq upward once initial REST load completes
    useEffect(() => {
        if (initialSeq > lastSeqRef.current) {
            lastSeqRef.current = initialSeq;
        }
    }, [initialSeq]);

    useEffect(() => {
        if (!enabled || !matchId) return undefined;

        let active = true;
        let ws = null;
        let reconnectTimer = null;
        let attempt = 0;

        function connect() {
            if (!active) return;

            setConnectionState(attempt === 0 ? "connecting" : "reconnecting");
            const url = buildWsUrl(matchId, lastSeqRef.current);

            try {
                ws = new WebSocket(url);
            } catch {
                scheduleReconnect();
                return;
            }

            ws.onopen = () => {
                if (!active) {
                    ws.close();
                    return;
                }
                attempt = 0;
                setConnectionState("live");
            };

            ws.onmessage = (event) => {
                if (!active) return;
                let data;
                try {
                    data = JSON.parse(event.data);
                } catch {
                    return;
                }

                // Client-side deduplication as second safety layer after server replay buffer
                if (data.type === "ball" && typeof data.seq === "number") {
                    if (data.seq <= lastSeqRef.current) return;
                    lastSeqRef.current = data.seq;
                }

                onEventRef.current?.(data);
            };

            ws.onclose = () => {
                if (!active) return;
                scheduleReconnect();
            };

            ws.onerror = () => {
                if (!active) return;
                ws?.close();
            };
        }

        function scheduleReconnect() {
            if (!active) return;
            attempt += 1;
            setConnectionState(navigator.onLine ? "reconnecting" : "offline");
            // Exponential backoff capped at 10s + small jitter
            const delay = Math.min(10000, 1000 * 2 ** (attempt - 1));
            const jitter = Math.floor(Math.random() * 400);
            reconnectTimer = window.setTimeout(connect, delay + jitter);
        }

        function handleOnline() {
            if (!active) return;
            if (!ws || ws.readyState === WebSocket.CLOSED) {
                if (reconnectTimer) window.clearTimeout(reconnectTimer);
                connect();
            }
        }

        function handleOffline() {
            if (!active) return;
            setConnectionState("offline");
        }

        window.addEventListener("online", handleOnline);
        window.addEventListener("offline", handleOffline);
        connect();

        return () => {
            active = false;
            window.removeEventListener("online", handleOnline);
            window.removeEventListener("offline", handleOffline);
            if (reconnectTimer) window.clearTimeout(reconnectTimer);
            if (ws) ws.close();
        };
    }, [matchId, enabled]);

    return { connectionState };
}
