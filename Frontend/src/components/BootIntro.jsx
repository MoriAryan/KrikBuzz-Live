import { useEffect, useState } from "react";
import { useBoot } from "../context/BootContext.jsx";
import { BrandMark } from "./BrandLogo.jsx";

const INTRO_SESSION_KEY = "krikbuzz-intro-seen";
const MIN_INTRO_MS = 2550;
const MAX_INTRO_MS = 3600;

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
 * Lively non-blocking boot storyboard (~2.6s).
 * Mounts over the live app so initial REST & WS calls happen underneath.
 * Sequence: stumps sketch -> leather ball bowls & bounces with turf puff ->
 * willow bat drives through -> krik[kb]buzz locks in on one italic baseline.
 * Can also be replayed anytime via window event "krikbuzz:replay-intro".
 */
export function BootIntro() {
    const { appReady } = useBoot();
    const [runId, setRunId] = useState(0);
    const [visible, setVisible] = useState(shouldShowIntro);
    const [leaving, setLeaving] = useState(false);
    const [minElapsed, setMinElapsed] = useState(false);
    const [forceElapsed, setForceElapsed] = useState(false);

    useEffect(() => {
        const onReplay = () => {
            setLeaving(false);
            setMinElapsed(false);
            setForceElapsed(false);
            setRunId((n) => n + 1);
            setVisible(true);
        };
        window.addEventListener("krikbuzz:replay-intro", onReplay);
        return () => window.removeEventListener("krikbuzz:replay-intro", onReplay);
    }, []);

    useEffect(() => {
        if (!visible) return;

        const minTimer = setTimeout(() => setMinElapsed(true), MIN_INTRO_MS);
        const maxTimer = setTimeout(() => setForceElapsed(true), MAX_INTRO_MS);

        return () => {
            clearTimeout(minTimer);
            clearTimeout(maxTimer);
        };
    }, [visible, runId]);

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
        setTimeout(() => setVisible(false), 380);
    }

    if (!visible) return null;

    return (
        <div
            key={runId}
            role="status"
            aria-label="Loading KrikBuzz Live"
            onClick={dismiss}
            className={`fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center bg-kb-canvas ${
                leaving ? "kb-intro-leaving" : ""
            }`}
        >
            {/* Ambient floodlight & outfield circles */}
            <svg
                aria-hidden="true"
                viewBox="0 0 800 500"
                className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.09]"
                preserveAspectRatio="xMidYMid slice"
            >
                <ellipse cx="400" cy="250" rx="310" ry="185" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="8 8" />
                <ellipse cx="400" cy="250" rx="185" ry="108" fill="none" stroke="currentColor" strokeWidth="1" />
                <rect x="348" y="182" width="104" height="136" rx="4" fill="none" stroke="currentColor" strokeWidth="1.2" />
            </svg>

            <div className="relative flex h-44 w-full max-w-md items-center justify-center overflow-hidden px-4">
                {/* Sketched wooden stumps that fade out as wordmark locks */}
                <svg
                    aria-hidden="true"
                    viewBox="0 0 120 90"
                    fill="none"
                    className="kb-intro-stumps pointer-events-none absolute h-24 w-32 text-kb-amber"
                >
                    <line x1="20" y1="74" x2="100" y2="74" stroke="var(--kb-border-strong)" strokeWidth="2" />
                    <line x1="48" y1="22" x2="48" y2="73" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                    <line x1="60" y1="20" x2="60" y2="73" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                    <line x1="72" y1="22" x2="72" y2="73" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                    <path d="M46 19H58M62 19H74" stroke="var(--kb-cherry)" strokeWidth="3" strokeLinecap="round" />
                </svg>

                {/* Turf bounce puff */}
                <span
                    aria-hidden="true"
                    className="kb-intro-puff pointer-events-none absolute h-2.5 w-14 rounded-full bg-kb-turf/45 blur-[2px]"
                />

                {/* Willow bat drive sweep */}
                <span
                    aria-hidden="true"
                    className="kb-intro-bat pointer-events-none absolute h-3.5 w-48 rounded-full bg-gradient-to-r from-kb-amber/20 via-kb-amber to-kb-ink/80"
                />

                {/* Unified optical wordmark */}
                <div className="relative flex items-center justify-center select-none leading-none">
                    <span className="kb-intro-left kb-slant font-display text-5xl font-extrabold tracking-[-0.04em] text-kb-ink sm:text-6xl">
                        krik
                    </span>
                    <span className="kb-intro-ball mx-1 inline-flex shrink-0 drop-shadow-md">
                        <BrandMark size={66} />
                    </span>
                    <span className="kb-intro-right kb-slant font-display text-5xl font-extrabold tracking-[-0.04em] text-kb-turf sm:text-6xl">
                        buzz
                    </span>
                </div>
            </div>

            <div className="kb-intro-tag mt-2 flex flex-col items-center gap-2">
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.26em] text-kb-muted">
                    Live ball by ball
                </p>
                <div className="flex items-center gap-2 text-[11px] text-kb-turf">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-kb-cherry" />
                    <span className="font-mono text-[10px] uppercase tracking-widest">
                        {appReady ? "Match ready" : "Opening the pitch"}
                    </span>
                </div>
            </div>

            <p className="absolute bottom-7 font-mono text-[10px] uppercase tracking-[0.2em] text-kb-muted/75">
                Tap anywhere to skip
            </p>
        </div>
    );
}
