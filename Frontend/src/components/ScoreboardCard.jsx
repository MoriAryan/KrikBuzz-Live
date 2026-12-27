import {
    formatTossText,
    getBallBadgeClass,
    getBallTooltip,
    getTeamPalette,
} from "../lib/cricket.js";
import { StadiumPitchIllustration } from "./CricketArt.jsx";

function WicketStumpsGraphic() {
    return (
        <svg
            width="30"
            height="30"
            viewBox="0 0 36 36"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
        >
            <line x1="11" y1="12" x2="11" y2="31" stroke="var(--kb-cherry)" strokeWidth="2.8" strokeLinecap="round" />
            <line x1="18" y1="12" x2="18" y2="31" stroke="var(--kb-cherry)" strokeWidth="2.8" strokeLinecap="round" />
            <line x1="25" y1="12" x2="25" y2="31" stroke="var(--kb-cherry)" strokeWidth="2.8" strokeLinecap="round" />
            <rect x="9.5" y="8" width="8" height="2.6" rx="1.2" fill="var(--kb-amber)" className="kb-bail-tilt" />
            <rect x="18.5" y="8" width="8" height="2.6" rx="1.2" fill="var(--kb-amber)" />
        </svg>
    );
}

function SixArcGraphic() {
    return (
        <svg
            viewBox="0 0 220 44"
            fill="none"
            aria-hidden="true"
            className="pointer-events-none absolute right-5 top-3 h-11 w-44 opacity-95 sm:w-56"
        >
            <path
                d="M8 39 C64 4, 148 4, 212 36"
                stroke="var(--kb-turf)"
                strokeWidth="2.4"
                strokeLinecap="round"
                className="kb-arc-draw"
            />
            <circle cx="212" cy="36" r="3.5" fill="var(--kb-turf)" />
        </svg>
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

    const teamA = getTeamPalette(match.teams.teamA.shortName);
    const teamB = getTeamPalette(match.teams.teamB.shortName);
    const tossText = formatTossText(match, firstInnings);
    const celebrationType = celebration?.type || null;

    return (
        <section
            aria-label="Live scoreboard"
            className={`kb-card relative overflow-hidden rounded-2xl transition-shadow ${
                celebrationType === "WICKET"
                    ? "kb-wicket-pulse border-kb-cherry/70"
                    : ""
            }`}
        >
            {/* Team-colored top duel band */}
            <div
                aria-hidden="true"
                className="h-1.5 w-full"
                style={{
                    background: `linear-gradient(90deg, ${teamA.primary} 0%, ${teamA.primary} 48%, ${teamB.primary} 52%, ${teamB.primary} 100%)`,
                }}
            />

            {/* Subtle directional boundary rail sweep on 4 / 6 / W */}
            {celebrationType === "FOUR" && (
                <span
                    key={celebration.seq}
                    aria-hidden="true"
                    className="kb-rail-sweep pointer-events-none absolute inset-x-0 top-1.5 h-1 bg-kb-amber"
                />
            )}
            {celebrationType === "SIX" && (
                <>
                    <span
                        key={`${celebration.seq}-rail`}
                        aria-hidden="true"
                        className="kb-rail-sweep pointer-events-none absolute inset-x-0 top-1.5 h-1 bg-kb-turf"
                    />
                    <SixArcGraphic key={`${celebration.seq}-arc`} />
                </>
            )}
            {celebrationType === "WICKET" && (
                <span
                    key={celebration.seq}
                    aria-hidden="true"
                    className="kb-rail-sweep pointer-events-none absolute inset-x-0 top-1.5 h-1 bg-kb-cherry"
                />
            )}

            {/* Ambient pitch graphic tucked cleanly in top-right on larger screens */}
            <StadiumPitchIllustration
                teamAColor={teamA.primary}
                teamBColor={teamB.primary}
                className="pointer-events-none absolute -right-10 top-6 hidden w-72 opacity-30 md:block"
            />

            <div className="relative p-4 sm:p-6">
                {/* 1. Match context */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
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
                        <span className="text-xs font-medium text-kb-muted">
                            {match.seriesName} · {match.oversPerInnings} ov
                        </span>
                    </div>

                    <div className="flex items-center gap-2">
                        {celebrationType && (
                            <span
                                key={`${celebration.seq}-stamp`}
                                className={`kb-banner-in inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 font-display text-sm font-extrabold uppercase tracking-wider ${
                                    celebrationType === "WICKET"
                                        ? "bg-kb-cherry-solid text-white"
                                        : celebrationType === "SIX"
                                          ? "bg-kb-turf text-kb-turf-ink"
                                          : "bg-kb-amber-soft border border-kb-amber text-kb-amber"
                                }`}
                            >
                                {celebrationType}
                            </span>
                        )}
                        {connectionBadge || (
                            <span className="font-mono text-[10px] uppercase tracking-wider text-kb-muted">
                                Match #{match.cycle}
                            </span>
                        )}
                    </div>
                </div>

                {/* 2. Teams & Score */}
                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <span
                                className="inline-flex h-6 items-center rounded-full px-2 font-display text-[11px] font-extrabold tracking-wide text-white"
                                style={{ backgroundColor: teamA.primary }}
                            >
                                {match.teams.teamA.shortName}
                            </span>
                            <h1 className="font-display text-2xl font-extrabold leading-tight tracking-tight text-kb-ink sm:text-3xl">
                                {match.teams.teamA.name}{" "}
                                <span className="font-sans text-xs font-normal uppercase tracking-widest text-kb-muted">
                                    vs
                                </span>{" "}
                                {match.teams.teamB.name}
                            </h1>
                            <span
                                className="inline-flex h-6 items-center rounded-full px-2 font-display text-[11px] font-extrabold tracking-wide text-white"
                                style={{ backgroundColor: teamB.primary }}
                            >
                                {match.teams.teamB.shortName}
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
                        <div className="flex items-center gap-3">
                            {celebrationType === "WICKET" && (
                                <WicketStumpsGraphic />
                            )}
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
                        </div>
                    )}
                </div>

                {/* 3. Hero Chase / Result / Projected Equation */}
                {currentInnings && (
                    <div className="kb-ticket-rule mt-4 flex flex-wrap items-center justify-between gap-3 pt-3.5">
                        <div className="space-y-0.5">
                            {match.resultDescription ? (
                                <p className="font-display text-xl font-bold tracking-tight text-kb-turf sm:text-2xl">
                                    {match.resultDescription}
                                </p>
                            ) : runsNeeded !== null ? (
                                <p className="font-display text-xl font-bold tracking-tight text-kb-ink sm:text-2xl">
                                    <span className="text-kb-turf">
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
                                        at current run rate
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
                                        {currentInnings.requiredRunRate.toFixed(
                                            2
                                        )}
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
                )}

                {/* 4. Active Crease & This Over — clean open columns instead of nested boxy rectangles */}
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

                            {/* Readable Over Strip */}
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
