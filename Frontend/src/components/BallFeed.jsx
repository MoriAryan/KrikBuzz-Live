import {
    getBallBadgeClass,
    getBallLabel,
    getBallTooltip,
} from "../lib/cricket.js";

export function BallFeed({ balls = [] }) {
    if (!balls.length) {
        return (
            <div className="rounded-lg border border-dashed border-kb-border bg-kb-surface/60 p-8 text-center">
                <p className="text-sm font-semibold text-kb-ink">
                    No deliveries yet
                </p>
                <p className="mt-1 text-xs text-kb-muted">
                    Ball-by-ball commentary appears here as soon as the first ball is bowled.
                </p>
            </div>
        );
    }

    return (
        <ul className="divide-y divide-kb-border rounded-lg border border-kb-border bg-kb-surface" aria-label="Ball by ball feed">
            {balls.map((ball) => (
                <li
                    key={ball.seq}
                    className={`flex items-start gap-3.5 p-3.5 transition hover:bg-kb-elevated/45 sm:px-4 ${
                        ball.isWicket
                            ? "border-l-2 border-l-kb-cherry bg-kb-cherry-soft/35"
                            : ball.batterRuns === 6
                              ? "border-l-2 border-l-kb-turf bg-kb-turf-soft/35"
                              : ball.batterRuns === 4
                                ? "border-l-2 border-l-kb-amber bg-kb-amber-soft/25"
                                : ""
                    }`}
                >
                    <div className="flex w-12 shrink-0 flex-col items-center gap-1">
                        <span className="kb-tabular font-mono text-[11px] font-semibold text-kb-muted">
                            {ball.over - 1}.{ball.ballInOver}
                        </span>
                        <span
                            title={getBallTooltip(ball)}
                            className={`kb-tabular inline-flex h-7 min-w-7 items-center justify-center rounded-sm border px-1.5 font-mono text-xs font-bold ${getBallBadgeClass(
                                ball
                            )}`}
                        >
                            {getBallLabel(ball)}
                        </span>
                    </div>

                    <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-kb-ink">
                                {ball.bowler} to {ball.batter}
                            </span>
                            <span className="kb-tabular font-mono text-[10.5px] text-kb-muted">
                                #{ball.seq} · {ball.score.runs}/
                                {ball.score.wickets} ({ball.score.overs})
                            </span>
                        </div>
                        <p className="mt-1 text-sm leading-relaxed text-kb-ink-soft">
                            {ball.commentary || "Delivery bowled."}
                        </p>
                    </div>
                </li>
            ))}
        </ul>
    );
}
