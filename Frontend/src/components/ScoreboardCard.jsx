import {
    formatTossText,
    getBallBadgeClass,
    getBallTooltip,
    getMatchupColors,
    getTeamPaletteByName,
} from "../lib/cricket.js";
import { TeamFlag } from "./TeamFlag.jsx";

function BoundaryGraphic({ type }) {
    if (type === "FOUR") {
        return (
            <div
                className="inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 shadow-sm"
                style={{
                    backgroundColor: "var(--kb-four-bg)",
                    color: "var(--kb-four-ink)",
                }}
            >
                <svg width="20" height="14" viewBox="0 0 24 16" fill="none" aria-hidden="true">
                    {/* Boundary rope + speeding ball skim */}
                    <line x1="2" y1="12.5" x2="21" y2="12.5" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="3 2.5" />
                    <line x1="21" y1="3" x2="21" y2="13.5" stroke="currentColor" strokeOpacity="0.85" strokeWidth="1.8" strokeLinecap="round" />
                    <circle cx="5" cy="8.5" r="3" fill="currentColor" className="kb-four-ball" />
                </svg>
                <span className="font-display text-xs font-extrabold uppercase leading-none tracking-wide">
                    4 · Four
                </span>
            </div>
        );
    }

    if (type === "SIX") {
        return (
            <div
                className="inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 shadow-sm"
                style={{
                    backgroundColor: "var(--kb-six-bg)",
                    color: "var(--kb-six-ink)",
                }}
            >
                <svg width="22" height="14" viewBox="0 0 26 16" fill="none" aria-hidden="true">
                    {/* High lofted arc sailing cleanly over the boundary */}
                    <path d="M2 13 Q 11 -1, 22 9" stroke="currentColor" strokeOpacity="0.7" strokeWidth="1.5" strokeDasharray="2.5 2" strokeLinecap="round" />
                    <line x1="18.5" y1="9.5" x2="18.5" y2="14" stroke="currentColor" strokeOpacity="0.65" strokeWidth="1.6" strokeLinecap="round" />
                    <circle cx="5" cy="10" r="2.8" fill="currentColor" className="kb-six-ball" />
                </svg>
                <span className="font-display text-xs font-extrabold uppercase leading-none tracking-wide">
                    6 · Six
                </span>
            </div>
        );
    }

    if (type === "WICKET") {
        return (
            <div className="inline-flex h-6 items-center gap-1.5 rounded-full bg-kb-cherry-solid px-2.5 text-white shadow-sm">
                <svg width="16" height="14" viewBox="0 0 24 20" fill="none" aria-hidden="true">
                    <line x1="6" y1="6.5" x2="6" y2="18" stroke="#F5EFE3" strokeWidth="2.1" strokeLinecap="round" />
                    <line x1="12" y1="6.5" x2="12" y2="18" stroke="#F5EFE3" strokeWidth="2.1" strokeLinecap="round" />
                    <line x1="18" y1="6.5" x2="18" y2="18" stroke="#F5EFE3" strokeWidth="2.1" strokeLinecap="round" />
                    <rect x="5" y="3.5" width="6" height="2" rx="1" fill="#F5C056" className="kb-bail-tilt" />
                    <rect x="13" y="3.5" width="6" height="2" rx="1" fill="#F5C056" />
                </svg>
                <span className="font-display text-xs font-extrabold uppercase leading-none tracking-wide">
                    W · Out
                </span>
            </div>
        );
    }

    return null;
}

/**
 * Classy, respectful in-box victory flag celebration overlay (~3.4s).
 * Used on both the Homepage Live Card and the Match Centre Scoreboard.
 */
export function VictoryOverlay({ victory, teams }) {
    if (!victory) return null;

    const winnerName = victory.winner || "";
    const winnerShort =
        teams?.teamA?.name === winnerName
            ? teams.teamA.shortName
            : teams?.teamB?.name === winnerName
              ? teams.teamB.shortName
              : "";
    const winnerPalette = getTeamPaletteByName(winnerName, teams);

    return (
        <div
            role="status"
            aria-live="polite"
            className="kb-victory-overlay pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center rounded-2xl px-6 text-center backdrop-blur-[3px]"
            style={{
                background: `linear-gradient(135deg, ${winnerPalette.soft} 0%, var(--kb-surface) 48%, ${winnerPalette.soft} 100%)`,
                border: `2px solid ${winnerPalette.primary}`,
            }}
        >
            <div className="kb-victory-flag flex flex-col items-center gap-2.5">
                {winnerShort && (
                    <div
                        className="rounded-md p-1 shadow-lg"
                        style={{ border: `2px solid ${winnerPalette.primary}` }}
                    >
                        <TeamFlag shortName={winnerShort} size={46} />
                    </div>
                )}
                <p
                    className="font-mono text-[10px] font-bold uppercase tracking-[0.26em]"
                    style={{ color: winnerPalette.primary }}
                >
                    Match Result
                </p>
                <p className="font-display text-3xl font-extrabold leading-tight text-kb-ink sm:text-4xl">
                    {victory.resultDescription || `${winnerName || "Match"} won`}
                </p>
            </div>
        </div>
    );
}

export function ScoreboardCard({
    match,
    currentInnings,
    inningsList,
    playerStats,
    currentOver,
    connectionBadge,
    celebration = null,
    victory = null,
}) {
    const isLive = match.status === "LIVE";
    const isCompleted = match.status === "COMPLETED";

    const scoreKey = currentInnings
        ? `${currentInnings.inningsNumber}-${currentInnings.runs}-${currentInnings.wickets}`
        : "none";

    const battingMap = new Map(
        (playerStats?.batting || []).map((b) => [b.name, b])
    );
    const bowlingMap = new Map(
        (playerStats?.bowling || []).map((bw) => [bw.name, bw])
    );

    const strikerStats = currentInnings?.striker
        ? battingMap.get(currentInnings.striker)
        : null;
    const nonStrikerStats = currentInnings?.nonStriker
        ? battingMap.get(currentInnings.nonStriker)
        : null;
    const bowlerStats = currentInnings?.currentBowler
        ? bowlingMap.get(currentInnings.currentBowler)
        : null;

    const canonicalInnings = inningsList?.length
        ? inningsList
        : match.innings || [];
    const firstInnings = canonicalInnings.find((inn) => inn.inningsNumber === 1);

    const maxLegalBalls = (match.oversPerInnings || 20) * 6;
    const ballsRemaining = currentInnings
        ? Math.max(0, maxLegalBalls - (currentInnings.legalBalls || 0))
        : 0;
    const runsNeeded =
        currentInnings?.target != null
            ? Math.max(0, currentInnings.target - (currentInnings.runs || 0))
            : null;
    const battingSide =
        currentInnings?.battingTeam === match.teams.teamA.name
            ? match.teams.teamA
            : match.teams.teamB;
    const projectedScore =
        currentInnings &&
        currentInnings.inningsNumber === 1 &&
        currentInnings.legalBalls >= 6
            ? Math.round(currentInnings.runRate * (match.oversPerInnings || 20))
            : null;

    const { teamA, teamB } = getMatchupColors(
        match.teams.teamA.shortName,
        match.teams.teamB.shortName
    );
    const winnerPalette = match.winner
        ? getTeamPaletteByName(match.winner, match.teams)
        : null;
    const winnerShort =
        match.winner === match.teams.teamA.name
            ? match.teams.teamA.shortName
            : match.winner === match.teams.teamB.name
              ? match.teams.teamB.shortName
              : "";
    const tossText = formatTossText(match, firstInnings);
    const celebrationType = celebration?.type || null;

    // Chase progress bar (0–100%)
    const chaseProgress =
        currentInnings?.target > 0
            ? Math.min(
                  100,
                  Math.max(
                      4,
                      Math.round((currentInnings.runs / currentInnings.target) * 100)
                  )
              )
            : null;

    return (
        <section
            aria-label="Live scoreboard"
            className={`kb-card relative overflow-hidden rounded-2xl transition-shadow ${
                celebrationType === "WICKET" ? "kb-wicket-pulse border-kb-cherry/70" : ""
            }`}
        >
            {/* Team-colored top duel band (never collided by FOUR/SIX lines!) */}
            <div
                aria-hidden="true"
                className="h-1.5 w-full"
                style={{
                    background: `linear-gradient(90deg, ${teamA.primary} 0%, ${teamA.primary} 48%, ${teamB.primary} 52%, ${teamB.primary} 100%)`,
                }}
            />

            {/* Respectful in-box victory flag spotlight */}
            <VictoryOverlay victory={victory} teams={match.teams} />

            <div className="relative p-3.5 sm:p-6">
                {/* 1. Fixed-height match context row — FOUR/SIX/WICKET renders here beside LIVE badge with zero layout shift */}
                <div className="flex min-h-[28px] flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <span
                            className={`inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
                                isLive
                                    ? "border-kb-cherry/45 bg-kb-cherry-soft text-kb-cherry"
                                    : isCompleted
                                      ? "border-kb-border bg-kb-elevated text-kb-muted"
                                      : "border-kb-turf/40 bg-kb-turf-soft text-kb-turf"
                            }`}
                        >
                            {isLive && (
                                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-kb-cherry" />
                            )}
                            {match.status}
                        </span>
                        <span className="hidden text-xs font-medium text-kb-muted sm:inline">
                            {match.seriesName} · {match.oversPerInnings} ov
                        </span>
                    </div>

                    <div className="flex h-6 items-center gap-2">
                        {celebrationType && (
                            <span
                                key={celebration.seq}
                                className="kb-banner-in inline-flex items-center"
                            >
                                <BoundaryGraphic type={celebrationType} />
                            </span>
                        )}
                        {connectionBadge || (
                            <span className="font-mono text-[10px] uppercase tracking-wider text-kb-muted">
                                Match #{match.cycle}
                            </span>
                        )}
                    </div>
                </div>

                {/* 2. Teams (with crisp SVG flags) & Score — height stays rock-steady */}
                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <span className="inline-flex items-center gap-1.5 font-display text-2xl font-extrabold leading-tight tracking-tight text-kb-ink sm:text-3xl">
                                <TeamFlag shortName={match.teams.teamA.shortName} size={20} />
                                {match.teams.teamA.name}
                            </span>
                            <span className="font-mono text-[11px] uppercase tracking-widest text-kb-muted">
                                vs
                            </span>
                            <span className="inline-flex items-center gap-1.5 font-display text-2xl font-extrabold leading-tight tracking-tight text-kb-ink sm:text-3xl">
                                <TeamFlag shortName={match.teams.teamB.shortName} size={20} />
                                {match.teams.teamB.name}
                            </span>
                        </div>

                        {currentInnings ? (
                            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-kb-turf">
                                Innings {currentInnings.inningsNumber} ·{" "}
                                {currentInnings.battingTeam} batting
                            </p>
                        ) : (
                            <p className="text-xs text-kb-muted">
                                Match has not started yet
                            </p>
                        )}
                    </div>

                    {currentInnings && (
                        <div className="flex items-baseline gap-2">
                            <span
                                key={scoreKey}
                                aria-live="polite"
                                className="kb-digit-pop kb-tabular font-display text-5xl font-extrabold leading-none tracking-tight text-kb-ink sm:text-7xl"
                            >
                                {currentInnings.runs}/
                                {currentInnings.wickets}
                            </span>
                            <span className="kb-tabular font-mono text-xs font-medium text-kb-muted sm:text-sm">
                                ({currentInnings.overs}/{match.oversPerInnings})
                            </span>
                        </div>
                    )}
                </div>

                {/* 3. Hero Chase / Result / Projected Equation + subtle progress bar */}
                {currentInnings && (
                    <div className="kb-ticket-rule mt-4 space-y-3 pt-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="space-y-0.5">
                                {match.resultDescription ? (
                                    <div
                                        className="inline-flex flex-wrap items-center gap-2 rounded-full border px-3 py-1"
                                        style={{
                                            borderColor: winnerPalette?.primary || "var(--kb-turf)",
                                            backgroundColor: winnerPalette?.soft || "var(--kb-turf-soft)",
                                        }}
                                    >
                                        {winnerShort && (
                                            <TeamFlag shortName={winnerShort} size={14} />
                                        )}
                                        <span className="font-display text-lg font-extrabold tracking-tight text-kb-ink">
                                            {match.resultDescription}
                                        </span>
                                    </div>
                                ) : runsNeeded !== null ? (
                                    <p className="font-display text-xl font-bold tracking-tight text-kb-ink sm:text-2xl">
                                        <span
                                            style={{
                                                color:
                                                    battingSide?.shortName ===
                                                    match.teams.teamA.shortName
                                                        ? teamA.primary
                                                        : teamB.primary,
                                            }}
                                        >
                                            {battingSide?.shortName}
                                        </span>{" "}
                                        need{" "}
                                        <span className="kb-tabular underline decoration-kb-amber decoration-2 underline-offset-4">
                                            {runsNeeded}
                                        </span>{" "}
                                        {runsNeeded === 1 ? "run" : "runs"} off{" "}
                                        <span className="kb-tabular">
                                            {ballsRemaining}
                                        </span>{" "}
                                        {ballsRemaining === 1 ? "ball" : "balls"}
                                    </p>
                                ) : projectedScore ? (
                                    <p className="font-display text-lg font-bold tracking-tight text-kb-ink sm:text-xl">
                                        Projected total:{" "}
                                        <span className="kb-tabular text-kb-turf">
                                            {projectedScore}
                                        </span>{" "}
                                        <span className="font-sans text-xs font-normal text-kb-muted">
                                            at current rate
                                        </span>
                                    </p>
                                ) : (
                                    <p className="font-display text-lg font-semibold text-kb-muted">
                                        First innings underway
                                    </p>
                                )}

                                {tossText && (
                                    <p className="text-xs text-kb-muted">
                                        Toss: {tossText}
                                    </p>
                                )}
                            </div>

                            <div className="kb-tabular flex flex-wrap items-center gap-3.5 font-mono text-xs text-kb-muted">
                                <span>
                                    CRR{" "}
                                    <strong className="text-kb-ink">
                                        {currentInnings.runRate.toFixed(2)}
                                    </strong>
                                </span>
                                {currentInnings.target != null && (
                                    <span>
                                        Target{" "}
                                        <strong className="text-kb-ink">
                                            {currentInnings.target}
                                        </strong>
                                    </span>
                                )}
                                {currentInnings.requiredRunRate !== null && (
                                    <span>
                                        RRR{" "}
                                        <strong className="text-kb-amber">
                                            {currentInnings.requiredRunRate.toFixed(2)}
                                        </strong>
                                    </span>
                                )}
                                {firstInnings &&
                                    currentInnings.inningsNumber === 2 && (
                                        <span className="text-kb-ink-soft sm:border-l sm:border-kb-border sm:pl-3.5">
                                            1st Inn: {firstInnings.battingTeam}{" "}
                                            {firstInnings.runs}/
                                            {firstInnings.wickets} (
                                            {firstInnings.overs})
                                        </span>
                                    )}
                            </div>
                        </div>

                        {chaseProgress !== null && !isCompleted && (
                            <div className="space-y-1">
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-kb-elevated">
                                    <div
                                        className="h-full rounded-full transition-all duration-500"
                                        style={{
                                            width: `${chaseProgress}%`,
                                            backgroundColor:
                                                battingSide?.shortName ===
                                                match.teams.teamA.shortName
                                                    ? teamA.primary
                                                    : teamB.primary,
                                        }}
                                    />
                                </div>
                                <div className="flex justify-between font-mono text-[9.5px] text-kb-muted">
                                    <span>{currentInnings.runs} scored</span>
                                    <span>Target {currentInnings.target}</span>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* 4. Active Crease & This Over */}
                {isLive && currentInnings && (
                    <div className="mt-4 grid gap-4 border-t border-kb-border pt-4 sm:grid-cols-2">
                        <div className="space-y-2 text-xs">
                            <div className="flex items-center justify-between font-mono text-[10px] font-semibold uppercase tracking-wider text-kb-muted">
                                <span>At the crease</span>
                                <span>R (B) · SR</span>
                            </div>
                            <div className="space-y-1.5">
                                {[
                                    {
                                        name: currentInnings.striker,
                                        stats: strikerStats,
                                        strike: true,
                                    },
                                    {
                                        name: currentInnings.nonStriker,
                                        stats: nonStrikerStats,
                                        strike: false,
                                    },
                                ]
                                    .filter((b) => b.name)
                                    .map((b) => (
                                        <div
                                            key={b.name}
                                            className="flex items-center justify-between rounded-lg bg-kb-elevated/55 px-3 py-1.5 text-kb-ink"
                                        >
                                            <span className="flex items-center gap-2 font-semibold">
                                                <span
                                                    className={`inline-block h-2 w-2 rounded-full ${
                                                        b.strike
                                                            ? "bg-kb-turf"
                                                            : "border border-kb-border-strong bg-transparent"
                                                    }`}
                                                    title={
                                                        b.strike
                                                            ? "On strike"
                                                            : "Non-striker"
                                                    }
                                                />
                                                {b.name}
                                            </span>
                                            <span className="kb-tabular font-mono text-[11px] text-kb-muted">
                                                <strong className="text-kb-ink">
                                                    {b.stats?.runs ?? 0}
                                                </strong>{" "}
                                                ({b.stats?.balls ?? 0}) ·{" "}
                                                {b.stats?.strikeRate ?? 0}
                                            </span>
                                        </div>
                                    ))}
                            </div>
                        </div>

                        <div className="space-y-2 text-xs sm:border-l sm:border-kb-border sm:pl-4">
                            <div className="flex items-center justify-between font-mono text-[10px] font-semibold uppercase tracking-wider text-kb-muted">
                                <span>Bowling</span>
                                <span>W/R (O) · Econ</span>
                            </div>
                            {currentInnings.currentBowler ? (
                                <div className="flex items-center justify-between rounded-lg bg-kb-elevated/55 px-3 py-1.5 text-kb-ink">
                                    <span className="font-semibold">
                                        {currentInnings.currentBowler}
                                    </span>
                                    <span className="kb-tabular font-mono text-[11px] text-kb-muted">
                                        <strong className="text-kb-ink">
                                            {bowlerStats?.wickets ?? 0}/
                                            {bowlerStats?.runsConceded ?? 0}
                                        </strong>{" "}
                                        ({bowlerStats?.overs ?? "0.0"}) ·{" "}
                                        {(bowlerStats?.economy ?? 0).toFixed(2)}
                                    </span>
                                </div>
                            ) : (
                                <p className="text-kb-muted">—</p>
                            )}

                            {currentOver?.balls?.length > 0 && (
                                <div className="space-y-1.5 pt-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="mr-1 font-mono text-[10px] font-bold uppercase tracking-wider text-kb-muted">
                                            Ov {currentOver.overNumber}
                                        </span>
                                        {currentOver.balls.map((chip) => (
                                            <span
                                                key={chip.seq}
                                                title={getBallTooltip(chip)}
                                                className={`kb-tabular inline-flex h-7 min-w-7 items-center justify-center rounded-full border px-1.5 font-mono text-[11px] font-bold ${getBallBadgeClass(
                                                    chip
                                                )}`}
                                            >
                                                {chip.label}
                                            </span>
                                        ))}
                                    </div>
                                    <p className="font-mono text-[9.5px] tracking-wide text-kb-muted">
                                        WD Wide · NB No ball · LB Leg bye · B Bye · W Wicket
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </section>
    );
}
