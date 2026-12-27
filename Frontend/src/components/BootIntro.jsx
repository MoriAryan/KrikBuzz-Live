import { useEffect, useState } from "react";
import { useBoot } from "../context/BootContext.jsx";
import { BrandMark } from "./BrandLogo.jsx";

const INTRO_SESSION_KEY = "krikbuzz-intro-seen";
const MIN_INTRO_MS = 1050;
const MAX_INTRO_MS = 1850;

function shouldShowIntro() {
    if (typeof window === "undefined") return false;
    try {
        if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
            return false;
        }
        return sessionStorage.getItem(INTRO_SESSION_KEY) !== "1";
    } catch {
        return false;
    }
}

/**
 * Non-blocking boot intro overlay.
 * Renders ABOVE the already-mounted app so API/WS loading happens
 * underneath in parallel — exits as soon as the short lockup animation
 * completes AND the app signals ready (capped at MAX_INTRO_MS so a
 * slow cold server never traps the user).
 */
export function BootIntro() {
    const { appReady } = useBoot();
    const [visible, setVisible] = useState(shouldShowIntro);
    const [leaving, setLeaving] = useState(false);
    const [minElapsed, setMinElapsed] = useState(false);
    const [forceElapsed, setForceElapsed] = useState(false);

    useEffect(() => {
        if (!visible) return;

        const minTimer = setTimeout(() => setMinElapsed(true), MIN_INTRO_MS);
        const maxTimer = setTimeout(() => setForceElapsed(true), MAX_INTRO_MS);

        return () => {
            clearTimeout(minTimer);
            clearTimeout(maxTimer);
        };
    }, [visible]);

    useEffect(() => {
        if (!visible || leaving) return;
        if ((minElapsed && appReady) || forceElapsed) {
            dismiss();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [minElapsed, appReady, forceElapsed, visible, leaving]);

    useEffect(() => {
        if (!visible) return;
        const onKeyDown = (e) => {
            if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
                dismiss();
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [visible]);

    function dismiss() {
        if (leaving) return;
        try {
            sessionStorage.setItem(INTRO_SESSION_KEY, "1");
        } catch {
            // ignore
        }
        setLeaving(true);
        setTimeout(() => setVisible(false), 280);
    }

    if (!visible) return null;

    return (
        <div
            role="status"
            aria-label="Loading KrikBuzz Live"
            onClick={dismiss}
            className={`fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center bg-kb-canvas ${
                leaving ? "kb-intro-leaving" : ""
            }`}
        >
            {/* Subtle crease geometry background */}
            <svg
                aria-hidden="true"
                viewBox="0 0 800 400"
                className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.06]"
                preserveAspectRatio="xMidYMid slice"
            >
                <line x1="0" y1="200" x2="800" y2="200" stroke="currentColor" strokeWidth="1.5" />
                <line x1="300" y1="0" x2="300" y2="400" stroke="currentColor" strokeWidth="1" />
                <line x1="500" y1="0" x2="500" y2="400" stroke="currentColor" strokeWidth="1" />
                <circle cx="400" cy="200" r="140" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="6 6" />
            </svg>

            <div className="relative flex items-center justify-center overflow-hidden px-6 py-4">
                {/* Diagonal bat sweep accent */}
                <span
                    aria-hidden="true"
                    className="kb-intro-bat pointer-events-none absolute h-2.5 w-64 rounded-full bg-kb-amber/80"
                />

                <div className="relative flex items-center gap-1 select-none">
                    <span className="kb-intro-left font-display text-5xl font-extrabold italic tracking-tight text-kb-ink sm:text-6xl">
                        krik
                    </span>
                    <span className="kb-intro-ball mx-1 inline-flex shrink-0">
                        <BrandMark size={62} />
                    </span>
                    <span className="kb-intro-right font-display text-5xl font-extrabold italic tracking-tight text-kb-turf sm:text-6xl">
                        buzz
                    </span>
                </div>
            </div>

            <div className="mt-4 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.22em] text-kb-muted">
                <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-kb-turf" />
                <span>{appReady ? "Ready" : "Syncing live feed"}</span>
            </div>

            <p className="absolute bottom-6 font-mono text-[10px] uppercase tracking-[0.18em] text-kb-muted/70">
                Tap anywhere to skip
            </p>
        </div>
    );
}
