export function ScoreboardCard({
    match,
    currentInnings,
    inningsList,
    playerStats,
    currentOver,
    connectionBadge,
}) {
    const isLive = match.status === "LIVE";
    const isCompleted = match.status === "COMPLETED";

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

    const canonicalInnings = inningsList?.length ? inningsList : match.innings || [];
    const firstInnings = canonicalInnings.find((inn) => inn.inningsNumber === 1);

    return (
        <section
            aria-label="Live scoreboard"
            className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900 via-zinc-900 to-emerald-950/30 p-5 sm:p-6 shadow-xl"
        >
            {/* Header row */}
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${
                            isLive
                                ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                                : isCompleted
                                  ? "bg-zinc-800 text-zinc-300 border border-zinc-700"
                                  : "bg-sky-500/15 text-sky-300 border border-sky-500/30"
                        }`}
                    >
                        {isLive && (
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        )}
                        {match.status}
                    </span>
                    <span className="text-xs text-zinc-400">
                        {match.seriesName} · {match.oversPerInnings} ov
                    </span>
                </div>

                {connectionBadge || (
                    <span className="text-xs text-zinc-500">
                        Cycle {match.cycle}
                    </span>
                )}
            </div>

            {/* Teams & Main Score */}
            <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                        {match.teams.teamA.name}{" "}
                        <span className="text-zinc-500 font-normal">vs</span>{" "}
                        {match.teams.teamB.name}
                    </h1>
                    {currentInnings ? (
                        <p className="mt-1 text-xs uppercase tracking-wider text-emerald-400">
                            Innings {currentInnings.inningsNumber} ·{" "}
                            {currentInnings.battingTeam} batting
                        </p>
                    ) : (
                        <p className="mt-1 text-xs text-zinc-400">
                            Match has not started yet
                        </p>
                    )}
                </div>

                {currentInnings && (
                    <div className="flex items-baseline gap-3">
                        <span
                            aria-live="polite"
                            className="text-4xl font-extrabold tabular-nums tracking-tight text-white sm:text-5xl"
                        >
                            {currentInnings.runs}/{currentInnings.wickets}
                        </span>
                        <span className="text-base font-medium tabular-nums text-zinc-400">
                            ({currentInnings.overs} ov)
                        </span>
                    </div>
                )}
            </div>

            {/* Key Rates / Target / Result */}
            {currentInnings && (
                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-zinc-800/80 pt-3 text-xs text-zinc-300">
                    <span>
                        CRR{" "}
                        <strong className="tabular-nums text-white">
                            {currentInnings.runRate.toFixed(2)}
                        </strong>
                    </span>
                    {currentInnings.target && (
                        <>
                            <span>
                                Target{" "}
                                <strong className="tabular-nums text-white">
                                    {currentInnings.target}
                                </strong>
                            </span>
                            <span>
                                Need{" "}
                                <strong className="tabular-nums text-emerald-300">
                                    {Math.max(
                                        0,
                                        currentInnings.target -
                                            currentInnings.runs
                                    )}
                                </strong>
                            </span>
                            {currentInnings.requiredRunRate !== null && (
                                <span>
                                    RRR{" "}
                                    <strong className="tabular-nums text-white">
                                        {currentInnings.requiredRunRate.toFixed(
                                            2
                                        )}
                                    </strong>
                                </span>
                            )}
                        </>
                    )}
                    {firstInnings && currentInnings.inningsNumber === 2 && (
                        <span className="text-zinc-400">
                            1st inn: {firstInnings.battingTeam}{" "}
                            {firstInnings.runs}/{firstInnings.wickets} (
                            {firstInnings.overs})
                        </span>
                    )}
                    {match.resultDescription && (
                        <span className="font-semibold text-emerald-300">
                            {match.resultDescription}
                        </span>
                    )}
                </div>
            )}

            {/* Active Batters & Bowler */}
            {isLive && currentInnings && (
                <div className="mt-4 grid gap-3 border-t border-zinc-800/80 pt-4 sm:grid-cols-2">
                    <div className="rounded-xl bg-zinc-950/60 p-3 text-xs">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                            Batting
                        </p>
                        <div className="mt-1.5 space-y-1">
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
                                        className="flex items-center justify-between text-zinc-200"
                                    >
                                        <span className="font-medium">
                                            {b.name}
                                            {b.strike && (
                                                <span className="ml-1 text-emerald-400">
                                                    *
                                                </span>
                                            )}
                                        </span>
                                        <span className="tabular-nums text-zinc-400">
                                            <strong className="text-white">
                                                {b.stats?.runs ?? 0}
                                            </strong>{" "}
                                            ({b.stats?.balls ?? 0})
                                        </span>
                                    </div>
                                ))}
                        </div>
                    </div>

                    <div className="rounded-xl bg-zinc-950/60 p-3 text-xs">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                            Bowling
                        </p>
                        {currentInnings.currentBowler ? (
                            <div className="mt-1.5 flex items-center justify-between text-zinc-200">
                                <span className="font-medium">
                                    {currentInnings.currentBowler}
                                </span>
                                <span className="tabular-nums text-zinc-400">
                                    <strong className="text-white">
                                        {bowlerStats?.wickets ?? 0}/
                                        {bowlerStats?.runsConceded ?? 0}
                                    </strong>{" "}
                                    ({bowlerStats?.overs ?? "0.0"})
                                </span>
                            </div>
                        ) : (
                            <p className="mt-1.5 text-zinc-500">—</p>
                        )}

                        {/* Current over ball chips */}
                        {currentOver?.balls?.length > 0 && (
                            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                                <span className="text-[10px] uppercase text-zinc-500 mr-1">
                                    Ov {currentOver.overNumber}
                                </span>
                                {currentOver.balls.map((chip) => (
                                    <span
                                        key={chip.seq}
                                        className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full border px-1.5 text-[11px] font-semibold ${
                                            chip.isWicket
                                                ? "bg-red-500/20 text-red-300 border-red-500/40"
                                                : chip.batterRuns === 4 ||
                                                    chip.batterRuns === 6
                                                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                                                  : "bg-zinc-800 text-zinc-200 border-zinc-700"
                                        }`}
                                    >
                                        {chip.label}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </section>
    );
}
