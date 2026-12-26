import { useAuth } from "../context/AuthContext.jsx";

export function LeaderboardPanel({ leaderboard = [], lastSettled = null }) {
    const { user } = useAuth();

    return (
        <section
            aria-label="Prediction leaderboard"
            className="rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4 space-y-3"
        >
            <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-white">Leaderboard</h2>
                {lastSettled && (
                    <span className="text-[10px] text-zinc-400 tabular-nums">
                        Ov {lastSettled.over}: {lastSettled.actualRuns} runs (
                        {lastSettled.actualBucket})
                    </span>
                )}
            </div>

            {leaderboard.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-950/50 p-5 text-center">
                    <p className="text-xs font-medium text-zinc-300">
                        No scores yet
                    </p>
                    <p className="mt-1 text-[11px] text-zinc-500">
                        Rankings appear automatically once the first predicted
                        over finishes.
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
                                className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                                    isMe
                                        ? "border-emerald-500/40 bg-emerald-500/10"
                                        : "border-zinc-800/80 bg-zinc-950/60"
                                }`}
                            >
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <span
                                        className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold tabular-nums ${
                                            entry.rank === 1
                                                ? "bg-amber-400/20 text-amber-300"
                                                : entry.rank === 2
                                                  ? "bg-zinc-400/20 text-zinc-200"
                                                  : entry.rank === 3
                                                    ? "bg-orange-400/20 text-orange-300"
                                                    : "bg-zinc-800 text-zinc-400"
                                        }`}
                                    >
                                        {entry.rank}
                                    </span>
                                    <div className="min-w-0">
                                        <p className="truncate font-medium text-white">
                                            {entry.name}
                                            {isMe && (
                                                <span className="ml-1 text-[10px] text-emerald-400">
                                                    (You)
                                                </span>
                                            )}
                                        </p>
                                        <p className="text-[10px] text-zinc-500 tabular-nums">
                                            {entry.correct} exact ·{" "}
                                            {entry.adjacent} close ·{" "}
                                            {entry.total} picks
                                        </p>
                                    </div>
                                </div>
                                <span className="font-bold tabular-nums text-emerald-300">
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
