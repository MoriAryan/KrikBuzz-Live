import { getBallBadgeClass, getBallLabel } from "../lib/cricket.js";

export function BallFeed({ balls = [] }) {
    if (!balls.length) {
        return (
            <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 p-8 text-center">
                <p className="text-sm font-medium text-zinc-300">
                    No deliveries yet
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                    Ball-by-ball updates will appear here as soon as play begins.
                </p>
            </div>
        );
    }

    return (
        <ul className="space-y-2.5" aria-label="Ball by ball feed">
            {balls.map((ball) => (
                <li
                    key={ball.seq}
                    className="flex items-start gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/70 p-3.5 transition hover:border-zinc-700"
                >
                    <div className="flex flex-col items-center gap-1 shrink-0 w-12">
                        <span className="text-[11px] font-semibold tabular-nums text-zinc-400">
                            {ball.over - 1}.{ball.ballInOver}
                        </span>
                        <span
                            className={`inline-flex h-7 min-w-7 items-center justify-center rounded-full border px-2 text-xs font-bold ${getBallBadgeClass(
                                ball
                            )}`}
                        >
                            {getBallLabel(ball)}
                        </span>
                    </div>

                    <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-zinc-200">
                                {ball.bowler} to {ball.batter}
                            </span>
                            <span className="tabular-nums text-[11px] text-zinc-500">
                                #{ball.seq} · {ball.score.runs}/
                                {ball.score.wickets} ({ball.score.overs})
                            </span>
                        </div>
                        <p className="mt-1 text-sm text-zinc-300 leading-snug">
                            {ball.commentary || "Delivery bowled."}
                        </p>
                    </div>
                </li>
            ))}
        </ul>
    );
}
