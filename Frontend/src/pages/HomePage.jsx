import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../lib/api.js";
import { formatScheduledTime } from "../lib/cricket.js";
import { useMatchSocket } from "../hooks/useMatchSocket.js";

const HOME_CACHE_KEY = "krikbuzz:homeMatches";

function MatchCard({ match, connectionState }) {
    const isLive = match.status === "LIVE";
    const isCompleted = match.status === "COMPLETED";
    const inn1 = match.innings?.find((i) => i.inningsNumber === 1);
    const inn2 = match.innings?.find((i) => i.inningsNumber === 2);
    const current = match.currentInnings;

    return (
        <Link
            to={`/matches/${match._id}`}
            className={`block rounded-2xl border p-5 transition ${
                isLive
                    ? "border-emerald-500/40 bg-gradient-to-br from-zinc-900 via-zinc-900 to-emerald-950/35 hover:border-emerald-400/70 shadow-lg"
                    : "border-zinc-800 bg-zinc-900/70 hover:border-zinc-600"
            }`}
        >
            <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-zinc-400">
                    {match.seriesName} · {match.format}
                </span>
                <div className="flex items-center gap-2">
                    {isLive && connectionState === "live" && (
                        <span className="text-[10px] text-emerald-400/80 hidden sm:inline">
                            Live sync
                        </span>
                    )}
                    <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                            isLive
                                ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                                : isCompleted
                                  ? "bg-zinc-800 text-zinc-300"
                                  : "bg-sky-500/15 text-sky-300"
                        }`}
                    >
                        {isLive && (
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        )}
                        {match.status}
                    </span>
                </div>
            </div>

            {isLive && current ? (
                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <h2 className="text-xl font-bold text-white sm:text-2xl">
                            {match.teams.teamA.shortName}{" "}
                            <span className="text-zinc-500 font-normal">vs</span>{" "}
                            {match.teams.teamB.shortName}
                        </h2>
                        <p className="mt-1 text-xs text-zinc-400">
                            {current.battingTeam} batting · CRR{" "}
                            {Number(current.runRate || 0).toFixed(2)}
                            {current.target ? ` · Target ${current.target}` : ""}
                        </p>
                    </div>
                    <div className="flex items-baseline gap-2.5">
                        <span
                            aria-live="polite"
                            className="text-3xl font-extrabold tabular-nums text-white sm:text-4xl"
                        >
                            {current.runs}/{current.wickets}
                        </span>
                        <span className="text-sm tabular-nums text-zinc-400">
                            ({current.overs} ov)
                        </span>
                    </div>
                </div>
            ) : isCompleted ? (
                <div className="mt-3 space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold text-white">
                            {match.teams.teamA.name}
                        </span>
                        <span className="tabular-nums text-zinc-300">
                            {inn1
                                ? `${inn1.runs}/${inn1.wickets} (${inn1.overs})`
                                : "—"}
                        </span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold text-white">
                            {match.teams.teamB.name}
                        </span>
                        <span className="tabular-nums text-zinc-300">
                            {inn2
                                ? `${inn2.runs}/${inn2.wickets} (${inn2.overs})`
                                : "—"}
                        </span>
                    </div>
                    {match.resultDescription && (
                        <p className="pt-1 text-xs font-medium text-emerald-300">
                            {match.resultDescription}
                        </p>
                    )}
                </div>
            ) : (
                <div className="mt-3">
                    <h3 className="text-base font-bold text-white">
                        {match.teams.teamA.name} vs {match.teams.teamB.name}
                    </h3>
                    <p className="mt-1 text-xs text-zinc-400">
                        {match.scheduledAt
                            ? `Scheduled · ${formatScheduledTime(match.scheduledAt)}`
                            : "Up next after current live match"}
                    </p>
                </div>
            )}

            <div className="mt-4 text-xs font-medium text-emerald-400">
                {isLive ? "Follow live →" : "View match details →"}
            </div>
        </Link>
    );
}

export function HomePage() {
    const [matches, setMatches] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [isOfflineCache, setIsOfflineCache] = useState(false);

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
            });

        return () => {
            active = false;
        };
    }, []);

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

            // When a match finishes & rotates, reload catalogue so Recent Results & Up Next update automatically!
            if (event.type === "match_cycle") {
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

    return (
        <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
            <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
                    Every ball. Every moment. Every fan.
                </p>
                <h1 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                    Match Centre
                </h1>
            </div>

            {isOfflineCache && (
                <div
                    role="status"
                    className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200"
                >
                    <strong>Offline mode:</strong> showing your last cached match
                    list. Tap a match to view its saved scorecard.
                </div>
            )}

            {loading && (
                <div className="space-y-4">
                    <div className="h-36 rounded-2xl bg-zinc-900/70 animate-pulse border border-zinc-800" />
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="h-28 rounded-2xl bg-zinc-900/70 animate-pulse border border-zinc-800" />
                        <div className="h-28 rounded-2xl bg-zinc-900/70 animate-pulse border border-zinc-800" />
                    </div>
                </div>
            )}

            {!loading && error && (
                <div
                    role="alert"
                    className="rounded-2xl border border-red-500/30 bg-red-500/10 p-5 text-sm text-red-200"
                >
                    <p>{error}</p>
                    <button
                        type="button"
                        onClick={fetchMatches}
                        className="mt-3 rounded-lg bg-red-500/20 px-3 py-1.5 text-xs font-semibold text-red-100 hover:bg-red-500/30"
                    >
                        Try again
                    </button>
                </div>
            )}

            {!loading && !error && (
                <>
                    {/* Live Section */}
                    <section aria-label="Live matches" className="space-y-3">
                        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                            Live Now
                        </h2>
                        {liveMatches.length > 0 ? (
                            <div className="space-y-4">
                                {liveMatches.map((m) => (
                                    <MatchCard
                                        key={m._id}
                                        match={m}
                                        connectionState={connectionState}
                                    />
                                ))}
                            </div>
                        ) : (
                            <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 p-6 text-center text-sm text-zinc-400">
                                No live matches right now. Check upcoming
                                fixtures and recent results below.
                            </div>
                        )}
                    </section>

                    {/* Upcoming & Completed */}
                    <div className="grid gap-6 md:grid-cols-2">
                        <section
                            aria-label="Upcoming matches"
                            className="space-y-3"
                        >
                            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                                Up Next
                            </h2>
                            {upcomingMatches.length > 0 ? (
                                upcomingMatches.map((m) => (
                                    <MatchCard key={m._id} match={m} />
                                ))
                            ) : (
                                <p className="text-xs text-zinc-500">
                                    No upcoming matches scheduled.
                                </p>
                            )}
                        </section>

                        <section
                            aria-label="Recent results"
                            className="space-y-3"
                        >
                            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                                Recent Results
                            </h2>
                            {completedMatches.length > 0 ? (
                                completedMatches.map((m) => (
                                    <MatchCard key={m._id} match={m} />
                                ))
                            ) : (
                                <p className="text-xs text-zinc-500">
                                    No recent results yet.
                                </p>
                            )}
                        </section>
                    </div>
                </>
            )}
        </main>
    );
}
