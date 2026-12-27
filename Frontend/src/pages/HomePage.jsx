import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../lib/api.js";
import {
    formatScheduledTime,
    formatTossText,
    getMatchupColors,
    getTeamPaletteByName,
} from "../lib/cricket.js";
import { useMatchSocket } from "../hooks/useMatchSocket.js";
import { useBoot } from "../context/BootContext.jsx";
import { MakerFooter } from "../components/MakerFooter.jsx";
import { TeamFlag } from "../components/TeamFlag.jsx";
import { VictoryOverlay } from "../components/ScoreboardCard.jsx";
import { Avatar } from "../components/Avatar.jsx";

const HOME_CACHE_KEY = "krikbuzz:homeMatches";

function LiveHeroCard({ match, connectionState, victory = null }) {
    const current = match.currentInnings;
    const inn1 = match.innings?.find((i) => i.inningsNumber === 1);
    const maxLegalBalls = (match.oversPerInnings || 20) * 6;
    const ballsRemaining = current
        ? Math.max(0, maxLegalBalls - (current.legalBalls || 0))
        : 0;
    const runsNeeded =
        current?.target != null
            ? Math.max(0, current.target - (current.runs || 0))
            : null;
    const battingSide =
        current?.battingTeam === match.teams.teamA.name
            ? match.teams.teamA
            : match.teams.teamB;
    const tossText = formatTossText(match, inn1);
    const { teamA, teamB } = getMatchupColors(
        match.teams.teamA.shortName,
        match.teams.teamB.shortName
    );
    const battingColor =
        battingSide?.shortName === match.teams.teamA.shortName
            ? teamA.primary
            : teamB.primary;
    const chaseProgress =
        current?.target > 0
            ? Math.min(100, Math.max(4, Math.round((current.runs / current.target) * 100)))
            : null;
    const requiredRate =
        runsNeeded !== null && ballsRemaining > 0
            ? ((runsNeeded * 6) / ballsRemaining).toFixed(2)
            : null;

    return (
        <Link
            to={`/matches/${match._id}`}
            className="kb-card group relative block overflow-hidden rounded-2xl transition hover:-translate-y-0.5 hover:border-kb-border-strong"
        >
            {/* Collision-safe team color duel band */}
            <div
                aria-hidden="true"
                className="h-1.5 w-full"
                style={{
                    background: `linear-gradient(90deg, ${teamA.primary} 0%, ${teamA.primary} 48%, ${teamB.primary} 52%, ${teamB.primary} 100%)`,
                }}
            />

            {/* Respectful in-box victory flag spotlight when a cycle finishes */}
            <VictoryOverlay victory={victory} teams={match.teams} />

            <div className="grid gap-4 p-4 sm:gap-5 sm:p-7 lg:grid-cols-[1fr_250px] lg:items-center">
                <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-kb-cherry/45 bg-kb-cherry-soft px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-kb-cherry">
                                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-kb-cherry" />
                                Live Now
                            </span>
                            <span className="text-xs font-medium text-kb-muted">
                                {match.seriesName} · {match.oversPerInnings} ov
                            </span>
                        </div>

                        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-kb-turf">
                            {connectionState === "live"
                                ? "Live sync"
                                : connectionState === "reconnecting"
                                  ? "Reconnecting"
                                  : "Match feed"}
                        </span>
                    </div>

                    {current && (
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                            <div className="space-y-2">
                                <div className="flex flex-wrap items-center gap-2.5">
                                    <span className="inline-flex items-center gap-1.5 rounded-full border border-kb-border bg-kb-elevated/70 px-2.5 py-1 text-xs font-bold text-kb-ink">
                                        <TeamFlag shortName={match.teams.teamA.shortName} size={14} />
                                        {match.teams.teamA.shortName}
                                    </span>
                                    <span className="font-mono text-[10px] uppercase tracking-widest text-kb-muted">
                                        vs
                                    </span>
                                    <span className="inline-flex items-center gap-1.5 rounded-full border border-kb-border bg-kb-elevated/70 px-2.5 py-1 text-xs font-bold text-kb-ink">
                                        <TeamFlag shortName={match.teams.teamB.shortName} size={14} />
                                        {match.teams.teamB.shortName}
                                    </span>
                                </div>

                                <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-kb-ink sm:text-4xl">
                                    {match.teams.teamA.name} vs{" "}
                                    {match.teams.teamB.name}
                                </h1>

                                {runsNeeded !== null ? (
                                    <p className="font-display text-xl font-bold text-kb-ink sm:text-2xl">
                                        <span style={{ color: battingColor }}>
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
                                ) : (
                                    <p className="font-mono text-xs uppercase tracking-wider text-kb-turf">
                                        Innings {current.inningsNumber} ·{" "}
                                        {current.battingTeam} batting
                                    </p>
                                )}
                            </div>

                            <div className="flex items-baseline gap-2">
                                <span
                                    aria-live="polite"
                                    className="kb-tabular font-display text-6xl font-extrabold leading-none tracking-tight text-kb-ink sm:text-7xl"
                                >
                                    {current.runs}/{current.wickets}
                                </span>
                                <span className="kb-tabular font-mono text-xs font-medium text-kb-muted sm:text-sm">
                                    ({current.overs})
                                </span>
                            </div>
                        </div>
                    )}

                    {chaseProgress !== null && (
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-kb-elevated">
                            <div
                                className="h-full rounded-full transition-all duration-500"
                                style={{
                                    width: `${chaseProgress}%`,
                                    backgroundColor: battingColor,
                                }}
                            />
                        </div>
                    )}

                    <div className="kb-ticket-rule flex flex-wrap items-center justify-between gap-3 pt-3 text-xs">
                        <span className="text-kb-muted">
                            {tossText || "Tap in for live commentary, chat & predictions"}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-kb-turf px-4 py-1.5 font-mono text-[11px] font-bold text-kb-turf-ink transition group-hover:bg-kb-turf-strong">
                            Watch Live →
                        </span>
                    </div>
                </div>

                {/* Clean broadcast Match Snapshot panel (replaces awkward oval SVG) */}
                {current && (
                    <div className="rounded-xl border border-kb-border bg-kb-elevated/45 p-4 lg:border-l">
                        <div className="flex items-center justify-center gap-3 pb-3">
                            <TeamFlag shortName={match.teams.teamA.shortName} size={22} />
                            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-kb-muted">
                                Live Readout
                            </span>
                            <TeamFlag shortName={match.teams.teamB.shortName} size={22} />
                        </div>

                        <dl className="kb-ticket-rule grid grid-cols-2 gap-3 pt-3 text-center">
                            <div>
                                <dt className="font-mono text-[9.5px] uppercase tracking-wider text-kb-muted">
                                    Current RR
                                </dt>
                                <dd className="kb-tabular mt-0.5 font-display text-2xl font-extrabold text-kb-ink">
                                    {Number(current.runRate || 0).toFixed(2)}
                                </dd>
                            </div>
                            <div>
                                <dt className="font-mono text-[9.5px] uppercase tracking-wider text-kb-muted">
                                    {requiredRate ? "Required RR" : "Overs Left"}
                                </dt>
                                <dd className="kb-tabular mt-0.5 font-display text-2xl font-extrabold text-kb-amber">
                                    {requiredRate ??
                                        `${Math.floor(ballsRemaining / 6)}.${ballsRemaining % 6}`}
                                </dd>
                            </div>
                            <div>
                                <dt className="font-mono text-[9.5px] uppercase tracking-wider text-kb-muted">
                                    Target
                                </dt>
                                <dd className="kb-tabular mt-0.5 font-mono text-sm font-bold text-kb-ink">
                                    {current.target ?? "Setting"}
                                </dd>
                            </div>
                            <div>
                                <dt className="font-mono text-[9.5px] uppercase tracking-wider text-kb-muted">
                                    Balls Left
                                </dt>
                                <dd className="kb-tabular mt-0.5 font-mono text-sm font-bold text-kb-ink">
                                    {ballsRemaining}
                                </dd>
                            </div>
                        </dl>
                    </div>
                )}
            </div>
        </Link>
    );
}

function FixtureCard({ match }) {
    const isCompleted = match.status === "COMPLETED";
    const inn1 = match.innings?.find((i) => i.inningsNumber === 1);
    const inn2 = match.innings?.find((i) => i.inningsNumber === 2);
    const tossText = formatTossText(match, inn1);
    const { teamA, teamB } = getMatchupColors(
        match.teams.teamA.shortName,
        match.teams.teamB.shortName
    );
    const winnerPalette = match.winner
        ? getTeamPaletteByName(match.winner, match.teams)
        : null;
    const teamAWon = match.winner === match.teams.teamA.name;
    const teamBWon = match.winner === match.teams.teamB.name;

    return (
        <Link
            to={`/matches/${match._id}`}
            className="kb-panel group flex overflow-hidden rounded-xl transition hover:-translate-y-0.5 hover:border-kb-border-strong"
        >
            {/* Winner's flag-derived color stripe on completed cards */}
            <div
                aria-hidden="true"
                className="w-1.5 shrink-0"
                style={{
                    background: isCompleted && winnerPalette
                        ? winnerPalette.primary
                        : `linear-gradient(180deg, ${teamA.primary} 0%, ${teamA.primary} 48%, ${teamB.primary} 52%, ${teamB.primary} 100%)`,
                }}
            />

            <div className="min-w-0 flex-1 p-4">
                <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[11px] font-medium text-kb-muted">
                        {match.seriesName} · {match.format}
                    </span>
                    <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-wider ${
                            isCompleted
                                ? "border-kb-border bg-kb-elevated text-kb-muted"
                                : "border-kb-turf/40 bg-kb-turf-soft text-kb-turf"
                        }`}
                    >
                        {isCompleted ? "Final" : "Up Next"}
                    </span>
                </div>

                {isCompleted ? (
                    <div className="mt-3 space-y-2">
                        {[
                            { side: match.teams.teamA, inn: inn1, won: teamAWon },
                            { side: match.teams.teamB, inn: inn2, won: teamBWon },
                        ].map(({ side, inn, won }) => (
                            <div
                                key={side.shortName}
                                className="flex items-center justify-between gap-2 text-sm"
                            >
                                <span
                                    className={`flex min-w-0 items-center gap-2 ${
                                        won ? "font-extrabold text-kb-ink" : "font-medium text-kb-muted"
                                    }`}
                                >
                                    <TeamFlag shortName={side.shortName} size={15} />
                                    <span className="truncate">{side.name}</span>
                                    {won && winnerPalette && (
                                        <span
                                            className="rounded-full px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase tracking-wider text-white"
                                            style={{ backgroundColor: winnerPalette.primary }}
                                        >
                                            Won
                                        </span>
                                    )}
                                </span>
                                <span
                                    className={`kb-tabular shrink-0 font-mono text-xs ${
                                        won ? "font-bold text-kb-ink" : "text-kb-muted"
                                    }`}
                                >
                                    {inn
                                        ? `${inn.runs}/${inn.wickets} (${inn.overs})`
                                        : "—"}
                                </span>
                            </div>
                        ))}
                        {match.resultDescription && (
                            <p
                                className="pt-1 text-xs font-bold"
                                style={{
                                    color: winnerPalette?.primary || "var(--kb-turf)",
                                }}
                            >
                                {match.resultDescription}
                            </p>
                        )}
                    </div>
                ) : (
                    <div className="mt-3 space-y-2">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <span className="inline-flex items-center gap-1.5 font-display text-xl font-bold text-kb-ink">
                                <TeamFlag shortName={match.teams.teamA.shortName} size={16} />
                                {match.teams.teamA.name}
                            </span>
                            <span className="font-mono text-[10px] uppercase text-kb-muted">
                                vs
                            </span>
                            <span className="inline-flex items-center gap-1.5 font-display text-xl font-bold text-kb-ink">
                                <TeamFlag shortName={match.teams.teamB.shortName} size={16} />
                                {match.teams.teamB.name}
                            </span>
                        </div>
                        <p className="text-xs text-kb-muted">
                            {match.scheduledAt
                                ? `Scheduled · ${formatScheduledTime(match.scheduledAt)}`
                                : "Lines up right after the current match"}
                        </p>
                    </div>
                )}

                <div className="kb-ticket-rule mt-3 flex items-center justify-between gap-2 pt-2.5 text-[11px]">
                    <span className="truncate text-kb-muted">
                        {tossText || "Match preview & scorecard"}
                    </span>
                    <span className="shrink-0 font-mono font-semibold text-kb-turf group-hover:underline">
                        {isCompleted ? "Scorecard →" : "Preview →"}
                    </span>
                </div>
            </div>
        </Link>
    );
}

const FEATURES = [
    {
        num: "01",
        title: "Lost signal? Still caught up.",
        body: "Wi-Fi drops on the train? Reconnect and every missed ball fills right back in order.",
        accent: "var(--kb-turf)",
    },
    {
        num: "02",
        title: "Stats that don't make stuff up.",
        body: "Ask who's top-scoring or what just happened last over. It checks saved balls — zero wild guesses.",
        accent: "var(--kb-cherry)",
    },
    {
        num: "03",
        title: "Call the next over.",
        body: "Pick 0–5, 6–10, or 11+ before ball one. Nail it for 10 points, close calls earn 3.",
        accent: "var(--kb-amber)",
    },
];

export function HomePage() {
    const { markAppReady } = useBoot();
    const [matches, setMatches] = useState([]);
    const [topPredictors, setTopPredictors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [isOfflineCache, setIsOfflineCache] = useState(false);
    const [homeVictory, setHomeVictory] = useState(null);
    const [showAllResults, setShowAllResults] = useState(false);
    const victoryTimerRef = useRef(null);

    useEffect(() => {
        return () => {
            if (victoryTimerRef.current) window.clearTimeout(victoryTimerRef.current);
        };
    }, []);

    const fetchMatches = useCallback(async () => {
        setError("");
        try {
            const data = await apiFetch("/api/matches");
            const list = data.matches || [];
            setMatches(list);
            setIsOfflineCache(false);
            try {
                localStorage.setItem(HOME_CACHE_KEY, JSON.stringify(list));
            } catch {
                // ignore storage quota
            }
        } catch (err) {
            try {
                const cached = localStorage.getItem(HOME_CACHE_KEY);
                if (cached) {
                    const list = JSON.parse(cached);
                    if (Array.isArray(list) && list.length > 0) {
                        setMatches(list);
                        setIsOfflineCache(true);
                        return;
                    }
                }
            } catch {
                // fall through
            }
            setError(err.message || "Failed to load matches");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        let active = true;

        apiFetch("/api/matches")
            .then((data) => {
                if (!active) return;
                const list = data.matches || [];
                setMatches(list);
                setIsOfflineCache(false);
                try {
                    localStorage.setItem(HOME_CACHE_KEY, JSON.stringify(list));
                } catch {
                    // ignore storage quota
                }
            })
            .catch((err) => {
                if (!active) return;
                try {
                    const cached = localStorage.getItem(HOME_CACHE_KEY);
                    if (cached) {
                        const list = JSON.parse(cached);
                        if (Array.isArray(list) && list.length > 0) {
                            setMatches(list);
                            setIsOfflineCache(true);
                            return;
                        }
                    }
                } catch {
                    // fall through
                }
                setError(err.message || "Failed to load matches");
            })
            .finally(() => {
                if (active) setLoading(false);
                markAppReady();
            });

        apiFetch("/api/matches/demo/leaderboard")
            .then((data) => {
                if (active) setTopPredictors((data.leaderboard || []).slice(0, 3));
            })
            .catch(() => {});

        return () => {
            active = false;
        };
    }, [markAppReady]);

    const liveMatch = matches.find((m) => m.status === "LIVE");

    const handleLiveEvent = useCallback(
        (event) => {
            if (event.type === "ball") {
                setIsOfflineCache(false);
                setMatches((prev) =>
                    prev.map((m) => {
                        if (m._id !== event.matchId) return m;
                        const nextCurrent = event.inningsState
                            ? {
                                  ...event.inningsState,
                                  overs: event.score.overs,
                                  runRate: event.score.runRate,
                              }
                            : {
                                  ...m.currentInnings,
                                  runs: event.score.runs,
                                  wickets: event.score.wickets,
                                  legalBalls: event.score.legalBalls,
                                  overs: event.score.overs,
                                  runRate: event.score.runRate,
                                  inningsNumber: event.innings,
                              };
                        return {
                            ...m,
                            cycle: event.cycle ?? m.cycle,
                            lastSeq: Math.max(m.lastSeq || 0, event.seq),
                            currentInningsNumber: event.innings,
                            currentInnings: nextCurrent,
                        };
                    })
                );
            }

            if (event.type === "leaderboard" && Array.isArray(event.leaderboard)) {
                setTopPredictors(event.leaderboard.slice(0, 3));
            }

            if (event.type === "match_cycle") {
                if (event.previousMatch) {
                    setHomeVictory({
                        winner: event.previousMatch.winner,
                        resultDescription: event.previousMatch.resultDescription,
                    });
                    if (victoryTimerRef.current) {
                        window.clearTimeout(victoryTimerRef.current);
                    }
                    victoryTimerRef.current = window.setTimeout(
                        () => setHomeVictory(null),
                        3600
                    );
                }
                fetchMatches();
            }
        },
        [fetchMatches]
    );

    const { connectionState } = useMatchSocket({
        matchId: liveMatch?._id || "",
        enabled: Boolean(liveMatch),
        initialSeq: liveMatch?.lastSeq || 0,
        onEvent: handleLiveEvent,
    });

    const liveMatches = matches.filter((m) => m.status === "LIVE");
    const upcomingMatches = matches.filter((m) => m.status === "UPCOMING");
    const completedMatches = matches.filter((m) => m.status === "COMPLETED");

    function handleReplayIntro() {
        window.dispatchEvent(new CustomEvent("krikbuzz:replay-intro"));
    }

    return (
        <main className="mx-auto max-w-6xl space-y-8 px-3.5 pb-12 pt-4 sm:space-y-10 sm:px-6 sm:pt-7">
            {isOfflineCache && (
                <div
                    role="status"
                    className="rounded-xl border border-kb-amber/45 bg-kb-amber-soft px-4 py-2.5 text-xs text-kb-ink"
                >
                    <strong>Offline mode:</strong> showing your last cached match list. Open a match to view its saved scorecard.
                </div>
            )}

            {loading && (
                <div className="space-y-4">
                    <div className="h-56 animate-pulse rounded-2xl border border-kb-border bg-kb-surface" />
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="h-36 animate-pulse rounded-xl border border-kb-border bg-kb-surface" />
                        <div className="h-36 animate-pulse rounded-xl border border-kb-border bg-kb-surface" />
                    </div>
                </div>
            )}

            {!loading && error && (
                <div
                    role="alert"
                    className="rounded-xl border border-kb-cherry/40 bg-kb-cherry-soft p-5 text-sm text-kb-cherry"
                >
                    <p>{error}</p>
                    <button
                        type="button"
                        onClick={fetchMatches}
                        className="mt-3 rounded-full bg-kb-cherry-solid px-4 py-1.5 text-xs font-bold text-white"
                    >
                        Try again
                    </button>
                </div>
            )}

            {!loading && !error && (
                <>
                    {/* 1. Live Match takes #1 focus right above the fold */}
                    <section aria-label="Live matches" className="space-y-4">
                        {liveMatches.length > 0 ? (
                            liveMatches.map((m) => (
                                <LiveHeroCard
                                    key={m._id}
                                    match={m}
                                    connectionState={connectionState}
                                    victory={homeVictory}
                                />
                            ))
                        ) : (
                            <div className="rounded-2xl border border-dashed border-kb-border bg-kb-surface/60 p-8 text-center text-sm text-kb-muted">
                                No live matches right now. Browse upcoming fixtures and recent results below.
                            </div>
                        )}
                    </section>

                    {/* 2. Fixtures immediately follow — fans want matches before marketing */}
                    <div className="grid gap-6 md:grid-cols-2">
                        <section aria-label="Upcoming matches" className="space-y-3">
                            <div className="flex items-baseline justify-between border-b border-kb-border pb-2">
                                <h2 className="font-display text-xl font-extrabold tracking-tight text-kb-ink">
                                    Up Next
                                </h2>
                                <span className="font-mono text-[10px] uppercase tracking-widest text-kb-muted">
                                    Rotation
                                </span>
                            </div>
                            {upcomingMatches.length > 0 ? (
                                <div className="space-y-3">
                                    {upcomingMatches.map((m) => (
                                        <FixtureCard key={m._id} match={m} />
                                    ))}
                                </div>
                            ) : (
                                <p className="text-xs text-kb-muted">
                                    No upcoming matches scheduled.
                                </p>
                            )}
                        </section>

                        <section aria-label="Recent results" className="space-y-3">
                            <div className="flex items-baseline justify-between border-b border-kb-border pb-2">
                                <h2 className="font-display text-xl font-extrabold tracking-tight text-kb-ink">
                                    Recent Results
                                </h2>
                                <span className="font-mono text-[10px] uppercase tracking-widest text-kb-muted">
                                    {completedMatches.length} saved
                                </span>
                            </div>
                            {completedMatches.length > 0 ? (
                                <div className="relative">
                                    <div
                                        className={`space-y-3 overflow-hidden transition-all duration-300 ${
                                            !showAllResults &&
                                            completedMatches.length > 1
                                                ? "max-h-[345px]"
                                                : ""
                                        }`}
                                    >
                                        {completedMatches.map((m) => (
                                            <FixtureCard key={m._id} match={m} />
                                        ))}
                                    </div>

                                    {completedMatches.length > 1 &&
                                        !showAllResults && (
                                            <div
                                                className="absolute inset-x-0 bottom-0 flex h-16 items-end justify-center pb-1"
                                                style={{
                                                    background:
                                                        "linear-gradient(to bottom, transparent 0%, color-mix(in srgb, var(--kb-canvas) 82%, transparent) 55%, var(--kb-canvas) 96%)",
                                                }}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setShowAllResults(true)
                                                    }
                                                    className="rounded-full border border-kb-border-strong bg-kb-surface px-4 py-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-kb-ink shadow-sm transition hover:-translate-y-0.5 hover:border-kb-turf hover:text-kb-turf"
                                                >
                                                    View more ↓
                                                </button>
                                            </div>
                                        )}

                                    {completedMatches.length > 1 &&
                                        showAllResults && (
                                            <div className="mt-3 flex justify-center">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setShowAllResults(false)
                                                    }
                                                    className="rounded-full border border-kb-border bg-kb-surface px-4 py-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-kb-muted transition hover:border-kb-border-strong hover:text-kb-ink"
                                                >
                                                    Show less ↑
                                                </button>
                                            </div>
                                        )}
                                </div>
                            ) : (
                                <p className="text-xs text-kb-muted">
                                    No completed results yet.
                                </p>
                            )}
                        </section>
                    </div>

                    {/* 3. Live 4-Match Series Rotation Strip */}
                    <section aria-label="Series rotation schedule" className="space-y-3">
                        <div className="flex items-baseline justify-between border-b border-kb-border pb-2">
                            <h2 className="font-display text-xl font-extrabold tracking-tight text-kb-ink">
                                Series Lineup
                            </h2>
                            <span className="font-mono text-[10px] uppercase tracking-widest text-kb-muted">
                                Continuous T20 loop
                            </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                            {[
                                { a: "IND", b: "AUS", label: "India vs Australia" },
                                { a: "ENG", b: "NZ", label: "England vs New Zealand" },
                                { a: "SA", b: "PAK", label: "South Africa vs Pakistan" },
                                { a: "IND", b: "SA", label: "India vs South Africa" },
                            ].map((fx, idx) => {
                                const isCurrent =
                                    liveMatch?.teams?.teamA?.shortName === fx.a &&
                                    liveMatch?.teams?.teamB?.shortName === fx.b;
                                return (
                                    <div
                                        key={`${fx.a}-${fx.b}`}
                                        className={`flex flex-col gap-1.5 rounded-xl border px-3 py-2.5 text-xs ${
                                            isCurrent
                                                ? "border-kb-turf/60 bg-kb-turf-soft"
                                                : "border-kb-border bg-kb-surface"
                                        }`}
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-kb-muted">
                                                Match {idx + 1}
                                            </span>
                                            {isCurrent && (
                                                <span className="h-1.5 w-1.5 rounded-full bg-kb-cherry animate-pulse" />
                                            )}
                                        </div>
                                        <div className="flex items-center gap-1.5 font-display text-sm font-extrabold text-kb-ink">
                                            <TeamFlag shortName={fx.a} size={13} />
                                            <span>{fx.a}</span>
                                            <span className="font-mono text-[9px] font-normal text-kb-muted">
                                                v
                                            </span>
                                            <TeamFlag shortName={fx.b} size={13} />
                                            <span>{fx.b}</span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>

                    {/* 4. Human, witty intro + Live Top-3 Leaderboard teaser */}
                    <section className="grid gap-5 lg:grid-cols-12">
                        <div className="kb-panel relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl p-5 sm:p-6 lg:col-span-7">
                            {/* Subtle editorial cricket batsman silhouette watermark (inline path) */}
                            <svg
                                viewBox="0 0 120 140"
                                fill="none"
                                aria-hidden="true"
                                className="pointer-events-none absolute -bottom-3 right-3 hidden h-36 w-32 text-kb-ink opacity-[0.06] sm:block"
                            >
                                <circle cx="62" cy="24" r="10" fill="currentColor" />
                                <path
                                    d="M52 38L74 42L68 82L84 128H72L56 88L40 128H28L46 78L52 38Z"
                                    fill="currentColor"
                                />
                                <path
                                    d="M74 44L98 62L92 70L68 54Z"
                                    fill="currentColor"
                                />
                                <rect
                                    x="94"
                                    y="58"
                                    width="8"
                                    height="42"
                                    rx="2"
                                    transform="rotate(-24 94 58)"
                                    fill="currentColor"
                                />
                            </svg>
                            <div className="relative">
                                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-kb-cherry">
                                    Why keep this tab open
                                </p>
                                <h2 className="mt-2 font-display text-2xl font-extrabold leading-snug tracking-tight text-kb-ink sm:text-3xl">
                                    For the fan who refreshes the score during boring meetings.
                                </h2>
                                <p className="mt-2 max-w-lg text-sm leading-relaxed text-kb-muted">
                                    Every ball lands live, bad Wi-Fi never eats a wicket, and you can actually ask the scorecard a question without wading through pop-ups.
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-3">
                                <Link
                                    to={liveMatch ? `/matches/${liveMatch._id}` : "/login"}
                                    className="rounded-full bg-kb-turf px-4 py-2 text-xs font-bold text-kb-turf-ink transition hover:bg-kb-turf-strong"
                                >
                                    Jump into the live match →
                                </Link>
                                <Link
                                    to="/profile"
                                    className="rounded-full border border-kb-border px-4 py-2 text-xs font-semibold text-kb-ink-soft transition hover:border-kb-border-strong hover:text-kb-ink"
                                >
                                    Pick your avatar
                                </Link>
                            </div>
                        </div>

                        <div className="kb-panel rounded-2xl p-6 lg:col-span-5">
                            <div className="flex items-baseline justify-between border-b border-kb-border pb-2.5">
                                <h2 className="font-display text-xl font-extrabold tracking-tight text-kb-ink">
                                    Top Predictors
                                </h2>
                                <Link
                                    to="/matches/demo"
                                    className="font-mono text-[10px] font-semibold uppercase tracking-wider text-kb-turf hover:underline"
                                >
                                    Play →
                                </Link>
                            </div>

                            {topPredictors.length === 0 ? (
                                <p className="py-6 text-center text-xs text-kb-muted">
                                    Board opens as soon as the first predicted over wraps up.
                                </p>
                            ) : (
                                <ol className="mt-3 space-y-2">
                                    {topPredictors.map((entry) => (
                                        <li
                                            key={entry.userId}
                                            className="flex items-center justify-between gap-3 rounded-xl bg-kb-elevated/55 px-3 py-2"
                                        >
                                            <div className="flex min-w-0 items-center gap-2.5">
                                                <span className="kb-tabular w-4 font-mono text-xs font-bold text-kb-amber">
                                                    #{entry.rank}
                                                </span>
                                                <Avatar
                                                    name={entry.name}
                                                    avatarId={
                                                        entry.rank === 1
                                                            ? "amber-stump"
                                                            : entry.rank === 2
                                                              ? "turf-crease"
                                                              : "cherry-seam"
                                                    }
                                                    size={28}
                                                />
                                                <div className="min-w-0">
                                                    <p className="truncate text-xs font-bold text-kb-ink">
                                                        {entry.name}
                                                    </p>
                                                    <p className="kb-tabular font-mono text-[10px] text-kb-muted">
                                                        {entry.correct} exact · {entry.total} picks
                                                    </p>
                                                </div>
                                            </div>
                                            <span className="kb-tabular font-display text-xl font-extrabold text-kb-turf">
                                                {entry.points}
                                            </span>
                                        </li>
                                    ))}
                                </ol>
                            )}
                        </div>
                    </section>

                    {/* 4. Clean spaced bottom how-it-works strip */}
                    <section
                        aria-label="How KrikBuzz Live works"
                        className="grid gap-6 pt-1 md:grid-cols-3"
                    >
                        {FEATURES.map((item) => (
                            <article
                                key={item.num}
                                className="border-t-2 pt-3.5"
                                style={{ borderColor: item.accent }}
                            >
                                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-kb-muted">
                                    {item.num}
                                </span>
                                <h3 className="mt-1 font-display text-xl font-bold tracking-tight text-kb-ink">
                                    {item.title}
                                </h3>
                                <p className="mt-1.5 text-xs leading-relaxed text-kb-muted sm:text-[13px]">
                                    {item.body}
                                </p>
                            </article>
                        ))}
                    </section>
                </>
            )}

            <MakerFooter onReplayIntro={handleReplayIntro} />
        </main>
    );
}
