export function ConnectionBadge({ state = "connecting" }) {
    if (state === "live") {
        return (
            <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300"
            >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Live · Connected
            </span>
        );
    }

    if (state === "reconnecting") {
        return (
            <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-200"
            >
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
                Reconnecting · Catching up...
            </span>
        );
    }

    if (state === "offline") {
        return (
            <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-0.5 text-[11px] font-medium text-red-300"
            >
                <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                Offline
            </span>
        );
    }

    return (
        <span
            role="status"
            aria-live="polite"
            className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-800/70 px-2.5 py-0.5 text-[11px] font-medium text-zinc-300"
        >
            <span className="h-1.5 w-1.5 rounded-full bg-zinc-400 animate-pulse" />
            Connecting...
        </span>
    );
}
