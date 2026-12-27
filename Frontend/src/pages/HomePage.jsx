import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../lib/api.js";
import { formatScheduledTime, formatTossText } from "../lib/cricket.js";
import { useMatchSocket } from "../hooks/useMatchSocket.js";
import { useBoot } from "../context/BootContext.jsx";
import { BrandLogo } from "../components/BrandLogo.jsx";

const HOME_CACHE_KEY = "krikbuzz:homeMatches";

function PitchCreaseBackdrop() {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 640 220"
            fill="none"
            className="pointer-events-none absolute inset-y-0 right-0 h-full w-auto opacity-[0.07]"
            preserveAspectRatio="xMaxYMid slice"
        >
            <rect x="240" y="34" width="320" height="152" stroke="currentColor" strokeWidth="1.5" />
            <line x1="286" y1="20" x2="286" y2="200" stroke="currentColor" strokeWidth="1.5" />
            <line x1="514" y1="20" x2="514" y2="200" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="400" cy="110" r="88" stroke="currentColor" strokeWidth="1.2" strokeDasharray="5 6" />
            <line x1="274" y1="100" x2="274" y2="120" stroke="currentColor" strokeWidth="2.5" />
            <line x1="526" y1="100" x2="526" y2="120" stroke="currentColor" strokeWidth="2.5" />
        </svg>
    );
}

function LiveHeroCard({ match, connectionState }) {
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

    return (
        <Link
            to={`/matches/${match._id}`}
            className="kb-card group relative block overflow-hidden rounded-lg border-kb-turf/45 p-5 transition hover:border-kb-turf sm:p-7"
        >
            <PitchCreaseBackdrop />

            <div className="relative space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <span className="inline-flex items-center gap-1.5 rounded-sm border border-kb-cherry/50 bg-kb-cherry-soft px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-kb-cherry">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-kb-cherry" />
                            Live Now
                        </span>
                        <span className="text-xs font-medium text-kb-muted">
                            {match.seriesName} · {match.format} ·{" "}
                            {match.oversPerInnings} overs
                        </span>
                    </div>

                    <span className="font-mono text-[10px] uppercase tracking-wider text-kb-turf">
                        {connectionState === "live"
                            ? "Live Sync"
                            : connectionState === "reconnecting"
                              ? "Reconnecting"
                              : "Match Feed"}
                    </span>
                </div>

                {current && (
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                        <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex h-7 items-center rounded-sm border border-kb-border-strong bg-kb-elevated px-2 font-display text-sm font-bold text-kb-ink">
                                    {match.teams.teamA.shortName}
                                </span>
                                <span className="font-mono text-[10px] uppercase tracking-widest text-kb-muted">
                                    vs
                                </span>
                                <span className="inline-flex h-7 items-center rounded-sm border border-kb-border-strong bg-kb-elevated px-2 font-display text-sm font-bold text-kb-ink">
                                    {match.teams.teamB.shortName}
                                </span>
                            </div>

                            <h2 className="font-display text-3xl font-extrabold tracking-tight text-kb-ink sm:text-4xl">
                                {match.teams.teamA.name} vs {match.teams.teamB.name}
                            </h2>

                            {runsNeeded !== null ? (
                                <p className="font-display text-xl font-bold text-kb-ink sm:text-2xl">
                                    <span className="text-kb-turf">
                                        {battingSide?.shortName}
                                    </span>{" "}
                                    need{" "}
                                    <span className="kb-tabular">{runsNeeded}</span>{" "}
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

                        <div className="flex items-baseline gap-2.5">
                            <span
                                aria-live="polite"
                                className="kb-tabular font-display text-6xl font-extrabold leading-none tracking-tight text-kb-ink sm:text-7xl"
                            >
                                {current.runs}/{current.wickets}
                            </span>
                            <span className="kb-tabular font-mono text-sm text-kb-muted">
                                ({current.overs} ov)
                            </span>
                        </div>
                    </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-kb-border pt-3.5 text-xs">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-kb-muted">
                        {current && (
                            <span className="kb-tabular font-mono">
                                CRR{" "}
                                <strong className="text-kb-ink">
                                    {Number(current.runRate || 0).toFixed(2)}
                                </strong>
                            </span>
                        )}
                        {current?.target != null && (
                            <span className="kb-tabular font-mono">
                                Target{" "}
                                <strong className="text-kb-ink">
                                    {current.target}
                                </strong>
                            </span>
                        )}
                        {tossText && (
                            <span className="hidden sm:inline">{tossText}</span>
                        )}
                    </div>

                    <span className="font-mono text-xs font-bold uppercase tracking-wider text-kb-turf transition group-hover:translate-x-0.5">
                        Open Match Centre →
                    </span>
                </div>
            </div>
        </Link>
    );
}

function FixtureCard({ match }) {
    const isCompleted = match.status === "COMPLETED";
    const inn1 = match.innings?.find((i) => i.inningsNumber === 1);
    const inn2 = match.innings?.find((i) => i.inningsNumber === 2);
    const tossText = formatTossText(match, inn1);

    return (
        <Link
            to={`/matches/${match._id}`}
            className="kb-card group block rounded-lg p-4 transition hover:border-kb-border-strong sm:p-5"
        >
            <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-kb-muted">
                    {match.seriesName} · {match.format}
                </span>
                <span
                    className={`rounded-sm border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                        isCompleted
                            ? "border-kb-border bg-kb-elevated text-kb-muted"
                            : "border-kb-turf/40 bg-kb-turf-soft text-kb-turf"
                    }`}
                >
                    {match.status}
                </span>
            </div>

            {isCompleted ? (
                <div className="mt-3 space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold text-kb-ink">
                            {match.teams.teamA.name}
                        </span>
                        <span className="kb-tabular font-mono text-xs text-kb-ink-soft">
                            {inn1
                                ? `${inn1.runs}/${inn1.wickets} (${inn1.overs})`
                                : "—"}
                        </span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold text-kb-ink">
                            {match.teams.teamB.name}
                        </span>
                        <span className="kb-tabular font-mono text-xs text-kb-ink-soft">
                            {inn2
                                ? `${inn2.runs}/${inn2.wickets} (${inn2.overs})`
                                : "—"}
                        </span>
                    </div>
                    {match.resultDescription && (
                        <p className="pt-1 text-xs font-semibold text-kb-turf">
                            {match.resultDescription}
                        </p>
                    )}
                </div>
            ) : (
                <div className="mt-3">
                    <h3 className="font-display text-xl font-bold text-kb-ink">
                        {match.teams.teamA.name} vs {match.teams.teamB.name}
                    </h3>
                    <p className="mt-1 text-xs text-kb-muted">
                        {match.scheduledAt
                            ? `Scheduled · ${formatScheduledTime(match.scheduledAt)}`
                            : "Queued next in live rotation"}
                    </p>
                </div>
            )}

            <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-kb-border pt-2.5 text-[11px]">
                <span className="truncate text-kb-muted">
                    {tossText || "Full scorecard & history"}
                </span>
                <span className="shrink-0 font-mono font-semibold text-kb-turf group-hover:underline">
                    {isCompleted ? "Scorecard →" : "Details →"}
                </span>
            </div>
        </Link>
    );
}

const PILLARS = [
    {
        title: "Sub-second replay",
        body: "WebSocket fan-out backed by a 1,500-ball RAM ring buffer lets dropped clients catch up without missing a delivery.",
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
        ),
    },
    {
        title: "Grounded match Q&A",
        body: "Ask about run rates, top scorers, or the last over. Answers come strictly from persisted match data — never guesses.",
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <line x1="7" y1="9" x2="17" y2="9" />
                <line x1="7" y1="13" x2="14" y2="13" />
                <line x1="7" y1="17" x2="11" y2="17" />
            </svg>
        ),
    },
    {
        title: "Over-by-over picks",
        body: "Lock a runs bucket before ball one, settle automatically when the over closes, and track your rank across cycles.",
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="6" y1="20" x2="6" y2="14" />
                <line x1="12" y1="20" x2="12" y2="9" />
                <line x1="18" y1="20" x2="18" y2="4" />
            </svg>
        ),
    },
];

export function HomePage() {
    const { markAppReady } = useBoot();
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
                markAppReady();
            });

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
        <main className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-6 sm:py-8">
            <header className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-kb-turf">
                        Match Centre · Real-Time Desk
                    </p>
                    <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-kb-ink sm:text-4xl">
                        Every ball. Clear at a glance.
                    </h1>
                </div>
                <p className="max-w-sm text-xs text-kb-muted sm:text-right">
                    Built for fans keeping a second screen open — live scores, ball replay, grounded stats, and over predictions.
                </p>
            </header>

            {isOfflineCache && (
                <div
                    role="status"
                    className="rounded-md border border-kb-amber/45 bg-kb-amber-soft px-4 py-2.5 text-xs text-kb-ink"
                >
                    <strong>Offline mode:</strong> showing your last cached match list. Open a match to view its saved scorecard.
                </div>
            )}

            {loading && (
                <div className="space-y-4">
                    <div className="h-52 animate-pulse rounded-lg border border-kb-border bg-kb-surface" />
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="h-32 animate-pulse rounded-lg border border-kb-border bg-kb-surface" />
                        <div className="h-32 animate-pulse rounded-lg border border-kb-border bg-kb-surface" />
                    </div>
                </div>
            )}

            {!loading && error && (
                <div
                    role="alert"
                    className="rounded-lg border border-kb-cherry/40 bg-kb-cherry-soft p-5 text-sm text-kb-cherry"
                >
                    <p>{error}</p>
                    <button
                        type="button"
                        onClick={fetchMatches}
                        className="mt-3 rounded-md bg-kb-cherry px-3 py-1.5 text-xs font-bold text-white"
                    >
                        Try again
                    </button>
                </div>
            )}

            {!loading && !error && (
                <>
                    {/* Live Centerpiece */}
                    <section aria-label="Live matches" className="space-y-3">
                        {liveMatches.length > 0 ? (
                            <div className="space-y-4">
                                {liveMatches.map((m) => (
                                    <LiveHeroCard
                                        key={m._id}
                                        match={m}
                                        connectionState={connectionState}
                                    />
                                ))}
                            </div>
                        ) : (
                            <div className="rounded-lg border border-dashed border-kb-border bg-kb-surface/60 p-8 text-center text-sm text-kb-muted">
                                No live matches right now. Browse upcoming fixtures and recent results below.
                            </div>
                        )}
                    </section>

                    {/* Restrained editorial overview strip */}
                    <section
                        aria-label="What KrikBuzz Live is"
                        className="grid gap-px overflow-hidden rounded-lg border border-kb-border bg-kb-border md:grid-cols-3"
                    >
                        {PILLARS.map((pillar) => (
                            <article
                                key={pillar.title}
                                className="bg-kb-surface p-5"
                            >
                                <div className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-kb-turf/35 bg-kb-turf-soft text-kb-turf">
                                    {pillar.icon}
                                </div>
                                <h2 className="mt-3 font-display text-xl font-bold tracking-tight text-kb-ink">
                                    {pillar.title}
                                </h2>
                                <p className="mt-1 text-xs leading-relaxed text-kb-muted">
                                    {pillar.body}
                                </p>
                            </article>
                        ))}
                    </section>

                    {/* Up Next & Recent Results */}
                    <div className="grid gap-6 md:grid-cols-2">
                        <section aria-label="Upcoming matches" className="space-y-3">
                            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-kb-muted">
                                Up Next
                            </h2>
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
                            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-kb-muted">
                                Recent Results
                            </h2>
                            {completedMatches.length > 0 ? (
                                <div className="space-y-3">
                                    {completedMatches.map((m) => (
                                        <FixtureCard key={m._id} match={m} />
                                    ))}
                                </div>
                            ) : (
                                <p className="text-xs text-kb-muted">
                                    No completed results yet.
                                </p>
                            )}
                        </section>
                    </div>
                </>
            )}

            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-kb-border pt-6 text-xs text-kb-muted">
                <BrandLogo size="sm" />
                <p className="font-mono text-[10px] uppercase tracking-wider">
                    Live demo rotates T20 fixtures continuously · Light &amp; Dark ready
                </p>
            </footer>
        </main>
    );
}
