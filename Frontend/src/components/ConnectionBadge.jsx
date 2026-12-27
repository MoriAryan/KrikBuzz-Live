export function ConnectionBadge({ state = "connecting" }) {
    if (state === "live") {
        return (
            <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1.5 rounded-full border border-kb-turf/35 bg-kb-turf-soft px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-kb-turf"
            >
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-kb-turf" />
                Live
            </span>
        );
    }

    if (state === "reconnecting") {
        return (
            <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1.5 rounded-full border border-kb-amber/40 bg-kb-amber-soft px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-kb-amber"
            >
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-kb-amber" />
                Reconnecting
            </span>
        );
    }

    if (state === "offline") {
        return (
            <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1.5 rounded-full border border-kb-cherry/40 bg-kb-cherry-soft px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-kb-cherry"
            >
                <span className="h-1.5 w-1.5 rounded-full bg-kb-cherry" />
                Offline
            </span>
        );
    }

    return (
        <span
            role="status"
            aria-live="polite"
            className="inline-flex items-center gap-1.5 rounded-full border border-kb-border bg-kb-elevated px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-kb-muted"
        >
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-kb-muted" />
            Syncing
        </span>
    );
}
