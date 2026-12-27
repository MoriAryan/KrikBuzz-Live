import { useAuth } from "../context/AuthContext.jsx";

export function LeaderboardPanel({ leaderboard = [], lastSettled = null }) {
    const { user } = useAuth();

    return (
        <section
            aria-label="Prediction leaderboard"
            className="kb-panel space-y-3 rounded-2xl p-4"
        >
            <div className="flex items-center justify-between gap-2 border-b border-kb-border pb-2.5">
                <h2 className="font-display text-lg font-bold tracking-tight text-kb-ink">
                    Leaderboard
                </h2>
                {lastSettled && (
                    <span className="kb-tabular font-mono text-[10px] text-kb-muted">
                        Ov {lastSettled.over}: {lastSettled.actualRuns}r (
                        {lastSettled.actualBucket})
                    </span>
                )}
            </div>

            {leaderboard.length === 0 ? (
                <div className="rounded-md border border-dashed border-kb-border bg-kb-canvas/60 p-5 text-center">
                    <p className="text-xs font-semibold text-kb-ink">
                        No scores yet
                    </p>
                    <p className="mt-1 text-[11px] text-kb-muted">
                        Rankings update once the first predicted over wraps up.
                    </p>
                </div>
            ) : (
                <ol className="space-y-1.5">
                    {leaderboard.slice(0, 10).map((entry) => {
                        const isMe =
                            user &&
                            String(entry.userId) === String(user._id);
                        return (
                            <li
                                key={entry.userId}
                                className={`flex items-center justify-between rounded-sm border px-3 py-2 text-xs ${
                                    isMe
                                        ? "border-kb-turf/45 bg-kb-turf-soft"
                                        : "border-kb-border bg-kb-canvas/65"
                                }`}
                            >
                                <div className="flex min-w-0 items-center gap-2.5">
                                    <span
                                        className={`kb-tabular inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-sm border font-mono text-[10px] font-bold ${
                                            entry.rank === 1
                                                ? "border-kb-amber/60 bg-kb-amber-soft text-kb-amber"
                                                : entry.rank === 2
                                                  ? "border-kb-border-strong bg-kb-elevated text-kb-ink"
                                                  : entry.rank === 3
                                                    ? "border-kb-border-strong bg-kb-elevated text-kb-ink-soft"
                                                    : "border-kb-border bg-kb-surface text-kb-muted"
                                        }`}
                                    >
                                        {entry.rank}
                                    </span>
                                    <div className="min-w-0">
                                        <p className="truncate font-semibold text-kb-ink">
                                            {entry.name}
                                            {isMe && (
                                                <span className="ml-1.5 font-mono text-[10px] font-normal text-kb-turf">
                                                    YOU
                                                </span>
                                            )}
                                        </p>
                                        <p className="kb-tabular font-mono text-[10px] text-kb-muted">
                                            {entry.correct} exact ·{" "}
                                            {entry.adjacent} close ·{" "}
                                            {entry.total} picks
                                        </p>
                                    </div>
                                </div>
                                <span className="kb-tabular font-display text-lg font-extrabold text-kb-turf">
                                    {entry.points}
                                </span>
                            </li>
                        );
                    })}
                </ol>
            )}
        </section>
    );
}
