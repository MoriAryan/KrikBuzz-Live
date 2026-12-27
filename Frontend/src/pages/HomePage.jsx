import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../lib/api.js";
import {
    formatScheduledTime,
    formatTossText,
    getTeamPalette,
} from "../lib/cricket.js";
import { useMatchSocket } from "../hooks/useMatchSocket.js";
import { useBoot } from "../context/BootContext.jsx";
import { BrandLogo } from "../components/BrandLogo.jsx";
import {
    BatBallEmblem,
    MatchOvalMini,
    StadiumPitchIllustration,
} from "../components/CricketArt.jsx";

const HOME_CACHE_KEY = "krikbuzz:homeMatches";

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
    const teamA = getTeamPalette(match.teams.teamA.shortName);
    const teamB = getTeamPalette(match.teams.teamB.shortName);

    return (
        <Link
            to={`/matches/${match._id}`}
            className="kb-card group relative block overflow-hidden rounded-2xl transition hover:-translate-y-0.5 hover:border-kb-border-strong"
        >
            {/* Dynamic team-color duel strip across top edge */}
            <div
                aria-hidden="true"
                className="h-1.5 w-full"
                style={{
                    background: `linear-gradient(90deg, ${teamA.primary} 0%, ${teamA.primary} 48%, ${teamB.primary} 52%, ${teamB.primary} 100%)`,
                }}
            />

            <div className="relative grid gap-5 p-5 sm:p-7 lg:grid-cols-[1fr_280px] lg:items-center">
                <div className="space-y-5">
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
                                <div className="flex items-center gap-2">
                                    <span
                                        className="inline-flex h-7 items-center rounded-full px-2.5 font-display text-xs font-extrabold tracking-wide text-white"
                                        style={{ backgroundColor: teamA.primary }}
                                    >
                                        {match.teams.teamA.shortName}
                                    </span>
                                    <span className="font-mono text-[10px] uppercase tracking-widest text-kb-muted">
                                        vs
                                    </span>
                                    <span
                                        className="inline-flex h-7 items-center rounded-full px-2.5 font-display text-xs font-extrabold tracking-wide text-white"
                                        style={{ backgroundColor: teamB.primary }}
                                    >
                                        {match.teams.teamB.shortName}
                                    </span>
                                </div>

                                <h2 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-kb-ink sm:text-4xl">
                                    {match.teams.teamA.name} vs{" "}
                                    {match.teams.teamB.name}
                                </h2>

                                {runsNeeded !== null ? (
                                    <p className="font-display text-xl font-bold text-kb-ink sm:text-2xl">
                                        <span className="text-kb-turf">
                                            {battingSide?.shortName}
                                        </span>{" "}
                                        need{" "}
                                        <span className="kb-tabular">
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
                                    className="kb-tabular font-display text-5xl font-extrabold leading-none tracking-tight text-kb-ink sm:text-6xl"
                                >
                                    {current.runs}/{current.wickets}
                                </span>
                                <span className="kb-tabular font-mono text-xs font-medium text-kb-muted">
                                    ({current.overs})
                                </span>
                            </div>
                        </div>
                    )}

                    <div className="kb-ticket-rule flex flex-wrap items-center justify-between gap-3 pt-3.5 text-xs">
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
                                <span className="hidden sm:inline">
                                    {tossText}
                                </span>
                            )}
                        </div>

                        <span className="inline-flex items-center gap-1 rounded-full bg-kb-turf px-3.5 py-1.5 font-mono text-[11px] font-bold text-kb-turf-ink transition group-hover:bg-kb-turf-strong">
                            Enter Match Centre →
                        </span>
                    </div>
                </div>

                {/* Hand-crafted team-tinted stadium pitch illustration */}
                <div className="lg:block">
                    <StadiumPitchIllustration
                        teamAColor={teamA.primary}
                        teamBColor={teamB.primary}
                        className="mx-auto w-full max-w-[260px] lg:max-w-none"
                    />
                    <p className="mt-1.5 text-center font-mono text-[9.5px] uppercase tracking-[0.18em] text-kb-muted">
                        Live delivery feed · 3s pace
                    </p>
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
    const teamA = getTeamPalette(match.teams.teamA.shortName);
    const teamB = getTeamPalette(match.teams.teamB.shortName);

    return (
        <Link
            to={`/matches/${match._id}`}
            className="kb-panel group block overflow-hidden rounded-xl transition hover:-translate-y-0.5 hover:border-kb-border-strong"
        >
            <div className="p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <MatchOvalMini
                            teamAColor={teamA.primary}
                            teamBColor={teamB.primary}
                            className="shrink-0"
                        />
                        <span className="truncate text-[11px] font-medium text-kb-muted">
                            {match.seriesName}
                        </span>
                    </div>
                    <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-wider ${
                            isCompleted
                                ? "border-kb-border bg-kb-elevated text-kb-muted"
                                : "border-kb-turf/40 bg-kb-turf-soft text-kb-turf"
                        }`}
                    >
                        {match.status}
                    </span>
                </div>

                {isCompleted ? (
                    <div className="mt-3.5 space-y-1.5">
                        <div className="flex items-center justify-between text-sm">
                            <span className="flex items-center gap-2 font-semibold text-kb-ink">
                                <span
                                    className="h-2.5 w-2.5 rounded-full"
                                    style={{ backgroundColor: teamA.primary }}
                                />
                                {match.teams.teamA.name}
                            </span>
                            <span className="kb-tabular font-mono text-xs text-kb-ink-soft">
                                {inn1
                                    ? `${inn1.runs}/${inn1.wickets} (${inn1.overs})`
                                    : "—"}
                            </span>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                            <span className="flex items-center gap-2 font-semibold text-kb-ink">
                                <span
                                    className="h-2.5 w-2.5 rounded-full"
                                    style={{ backgroundColor: teamB.primary }}
                                />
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
                    <div className="mt-3.5">
                        <h3 className="font-display text-2xl font-bold leading-tight text-kb-ink">
                            {match.teams.teamA.name} vs{" "}
                            {match.teams.teamB.name}
                        </h3>
                        <p className="mt-1 text-xs text-kb-muted">
                            {match.scheduledAt
                                ? `Scheduled · ${formatScheduledTime(match.scheduledAt)}`
                                : "Queued next in live rotation"}
                        </p>
                    </div>
                )}

                <div className="kb-ticket-rule mt-3.5 flex items-center justify-between gap-2 pt-2.5 text-[11px]">
                    <span className="truncate text-kb-muted">
                        {tossText || "Scorecard & match log"}
                    </span>
                    <span className="shrink-0 font-mono font-semibold text-kb-turf group-hover:underline">
                        {isCompleted ? "Scorecard →" : "Details →"}
                    </span>
                </div>
            </div>
        </Link>
    );
}

const PILLARS = [
    {
        title: "Sub-second replay",
        body: "Dropped signal on the train? Our WebSocket ring buffer fills every missed ball in order the moment you reconnect.",
        accent: "var(--kb-turf)",
    },
    {
        title: "Grounded match Q&A",
        body: "Ask about run rates, extras, or who is on fire. Answers come strictly from saved balls — zero invented future scores.",
        accent: "var(--kb-cherry)",
    },
    {
        title: "Over-by-over picks",
        body: "Call the next over's runs before ball one. Exact hits score 10, adjacent calls score 3, settled automatically.",
        accent: "var(--kb-amber)",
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

    function handleReplayIntro() {
        window.dispatchEvent(new CustomEvent("krikbuzz:replay-intro"));
    }

    return (
        <main className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-6 sm:py-9">
            <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="flex items-start gap-3">
                    <BatBallEmblem size={42} className="mt-0.5 hidden shrink-0 sm:block" />
                    <div>
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-kb-cherry">
                            Matchday Desk · Live T20 Rotation
                        </p>
                        <h1 className="mt-0.5 font-display text-3xl font-extrabold leading-tight tracking-tight text-kb-ink sm:text-4xl">
                            Built for the second screen.
                        </h1>
                    </div>
                </div>
                <p className="max-w-xs text-xs leading-relaxed text-kb-muted sm:text-right">
                    Live scores, missed-ball catch-up, honest stats, and fan chat — tuned for one thumb on mobile.
                </p>
            </header>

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
                            <div className="rounded-2xl border border-dashed border-kb-border bg-kb-surface/60 p-8 text-center text-sm text-kb-muted">
                                No live matches right now. Browse upcoming fixtures and recent results below.
                            </div>
                        )}
                    </section>

                    {/* Open editorial pillars — separated by top accent bars instead of monotonous grid boxes */}
                    <section
                        aria-label="What KrikBuzz Live is"
                        className="grid gap-6 pt-2 md:grid-cols-3"
                    >
                        {PILLARS.map((pillar, i) => (
                            <article
                                key={pillar.title}
                                className="border-t-2 pt-3.5"
                                style={{ borderColor: pillar.accent }}
                            >
                                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-kb-muted">
                                    0{i + 1}
                                </span>
                                <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-kb-ink">
                                    {pillar.title}
                                </h2>
                                <p className="mt-1.5 text-xs leading-relaxed text-kb-muted sm:text-[13px]">
                                    {pillar.body}
                                </p>
                            </article>
                        ))}
                    </section>

                    {/* Up Next & Recent Results */}
                    <div className="grid gap-6 md:grid-cols-2">
                        <section aria-label="Upcoming matches" className="space-y-3">
                            <div className="flex items-center justify-between">
                                <h2 className="font-display text-xl font-bold tracking-tight text-kb-ink">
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
                            <div className="flex items-center justify-between">
                                <h2 className="font-display text-xl font-bold tracking-tight text-kb-ink">
                                    Recent Results
                                </h2>
                                <span className="font-mono text-[10px] uppercase tracking-widest text-kb-muted">
                                    Archive
                                </span>
                            </div>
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

            <footer className="kb-ticket-rule flex flex-wrap items-center justify-between gap-3 pt-6 text-xs text-kb-muted">
                <BrandLogo size="sm" />
                <div className="flex flex-wrap items-center gap-4">
                    <button
                        type="button"
                        onClick={handleReplayIntro}
                        className="font-mono text-[10px] uppercase tracking-wider text-kb-muted underline decoration-kb-border-strong underline-offset-4 transition hover:text-kb-ink"
                    >
                        Replay intro
                    </button>
                    <span className="font-mono text-[10px] uppercase tracking-wider">
                        Day &amp; Night modes · Live T20 demo
                    </span>
                </div>
            </footer>
        </main>
    );
}
