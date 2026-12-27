import { Link } from "react-router-dom";

/**
 * Dismissible broadcast strip shown right after a match cycle completes.
 * Surfaces the outgoing result + archived scorecard link and announces
 * the new match that just started inside the live demo feed.
 */
export function MatchSwitchBanner({ transition, onDismiss }) {
    if (!transition) return null;

    const { previousMatch, nextTitle } = transition;

    return (
        <div
            role="status"
            aria-live="polite"
            className="kb-banner-in flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-kb-turf/45 bg-kb-surface px-4 py-3 text-xs shadow-sm"
        >
            <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="border border-kb-amber/45 bg-kb-amber-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-kb-amber">
                        Match Switch
                    </span>
                    <span className="font-semibold text-kb-ink">
                        {previousMatch?.resultDescription ||
                            `${previousMatch?.title || "Previous match"} completed`}
                    </span>
                </div>
                <p className="text-kb-muted">
                    Now live:{" "}
                    <strong className="text-kb-ink">
                        {nextTitle || "Next fixture"}
                    </strong>{" "}
                    — starting from over 1.
                </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
                {previousMatch?.archiveId && (
                    <Link
                        to={`/matches/${previousMatch.archiveId}`}
                        className="rounded-md border border-kb-turf/50 bg-kb-turf-soft px-2.5 py-1 font-semibold text-kb-turf transition hover:bg-kb-turf hover:text-kb-turf-ink"
                    >
                        View scorecard
                    </Link>
                )}
                <button
                    type="button"
                    onClick={onDismiss}
                    aria-label="Dismiss match switch banner"
                    className="rounded-md border border-kb-border px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-kb-muted transition hover:border-kb-border-strong hover:text-kb-ink"
                >
                    Close
                </button>
            </div>
        </div>
    );
}
