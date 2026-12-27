import {
    getBallBadgeClass,
    getBallLabel,
    getBallTooltip,
} from "../lib/cricket.js";
import { BatBallEmblem } from "./CricketArt.jsx";

export function BallFeed({ balls = [] }) {
    if (!balls.length) {
        return (
            <div className="kb-panel flex flex-col items-center justify-center rounded-2xl border-dashed p-10 text-center">
                <BatBallEmblem size={40} />
                <p className="mt-3 font-display text-xl font-bold text-kb-ink">
                    Waiting on the first delivery
                </p>
                <p className="mt-1 max-w-xs text-xs text-kb-muted">
                    Ball-by-ball commentary streams in here automatically as soon as play starts.
                </p>
            </div>
        );
    }

    return (
        <ul
            className="space-y-2"
            aria-label="Ball by ball feed"
        >
            {balls.map((ball) => {
                const highlight = ball.isWicket
                    ? "border-kb-cherry/45 bg-kb-cherry-soft/35"
                    : ball.batterRuns === 6
                      ? "border-[var(--kb-six-bg)]/45 bg-[var(--kb-six-bg)]/8"
                      : ball.batterRuns === 4
                        ? "border-[var(--kb-four-bg)]/40 bg-[var(--kb-four-bg)]/8"
                        : "border-kb-border bg-kb-surface";

                return (
                    <li
                        key={ball.seq}
                        className={`flex items-start gap-3.5 rounded-xl border p-3.5 transition hover:border-kb-border-strong sm:px-4 ${highlight}`}
                    >
                        <div className="flex w-11 shrink-0 flex-col items-center gap-1">
                            <span className="kb-tabular font-mono text-[10.5px] font-semibold text-kb-muted">
                                {ball.over - 1}.{ball.ballInOver}
                            </span>
                            <span
                                title={getBallTooltip(ball)}
                                className={`kb-tabular inline-flex h-8 min-w-8 items-center justify-center rounded-full border px-1.5 font-mono text-xs font-bold ${getBallBadgeClass(
                                    ball
                                )}`}
                            >
                                {getBallLabel(ball)}
                            </span>
                        </div>

                        <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="font-bold text-kb-ink">
                                    {ball.bowler} to {ball.batter}
                                </span>
                                <span className="kb-tabular font-mono text-[10.5px] text-kb-muted">
                                    {ball.score.runs}/{ball.score.wickets} ({ball.score.overs})
                                </span>
                            </div>
                            <p className="mt-1 text-sm leading-relaxed text-kb-ink-soft">
                                {ball.commentary || "Delivery bowled."}
                            </p>
                        </div>
                    </li>
                );
            })}
        </ul>
    );
}
