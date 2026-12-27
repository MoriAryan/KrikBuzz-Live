import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiFetch } from "../lib/api.js";
import { getBallLabel } from "../lib/cricket.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useMatchSocket } from "../hooks/useMatchSocket.js";
import { ScoreboardCard } from "../components/ScoreboardCard.jsx";
import { BallFeed } from "../components/BallFeed.jsx";
import { ConnectionBadge } from "../components/ConnectionBadge.jsx";
import { PredictionsPanel } from "../components/PredictionsPanel.jsx";
import { LeaderboardPanel } from "../components/LeaderboardPanel.jsx";
import { ChatPanel } from "../components/ChatPanel.jsx";
import { AskMatchPanel } from "../components/AskMatchPanel.jsx";
import { InningsSummaryCard } from "../components/InningsSummaryCard.jsx";

function updatePlayerStatsWithBall(prevStats, ball) {
    const batting = [...(prevStats?.batting || [])].map((b) => ({ ...b }));
    const bowling = [...(prevStats?.bowling || [])].map((bw) => ({ ...bw }));

    let batter = batting.find((b) => b.name === ball.batter);
    if (!batter) {
        batter = {
            name: ball.batter,
            runs: 0,
            balls: 0,
            fours: 0,
            sixes: 0,
            isOut: false,
            dismissal: null,
            strikeRate: 0,
        };
        batting.push(batter);
    }

    let bowler = bowling.find((bw) => bw.name === ball.bowler);
    if (!bowler) {
        bowler = {
            name: ball.bowler,
            legalBalls: 0,
            runsConceded: 0,
            wickets: 0,
            overs: "0.0",
            economy: 0,
        };
        bowling.push(bowler);
    }

    const batterRuns = Number(ball.batterRuns) || 0;
    const extraRuns = Number(ball.extraRuns) || 0;
    const extraType = ball.extraType || "NONE";

    batter.runs += batterRuns;
    if (extraType !== "WIDE") batter.balls += 1;
    if (batterRuns === 4) batter.fours += 1;
    if (batterRuns === 6) batter.sixes += 1;
    batter.strikeRate =
        batter.balls > 0
            ? Number(((batter.runs * 100) / batter.balls).toFixed(1))
            : 0;

    if (ball.isLegalDelivery) bowler.legalBalls += 1;
    if (
        extraType !== "BYE" &&
        extraType !== "LEG_BYE" &&
        extraType !== "PENALTY"
    ) {
        bowler.runsConceded += batterRuns + extraRuns;
    }

    if (ball.isWicket) {
        const outName = ball.playerOut || ball.batter;
        let outBatter = batting.find((b) => b.name === outName);
        if (!outBatter) {
            outBatter = { ...batter, name: outName };
            batting.push(outBatter);
        }
        outBatter.isOut = true;
        outBatter.dismissal = ball.wicketType || "OUT";
        if (ball.wicketType !== "RUN_OUT") bowler.wickets += 1;
    }

    bowler.overs = `${Math.floor(bowler.legalBalls / 6)}.${bowler.legalBalls % 6}`;
    bowler.economy =
        bowler.legalBalls > 0
            ? Number(((bowler.runsConceded * 6) / bowler.legalBalls).toFixed(2))
            : 0;

    return { batting, bowling };
}

function ScorecardTable({ playerStats }) {
    const batting = playerStats?.batting || [];
    const bowling = playerStats?.bowling || [];

    if (!batting.length && !bowling.length) {
        return (
            <p className="rounded-xl border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-500">
                Scorecard stats will appear once deliveries are bowled.
            </p>
        );
    }

    return (
        <div className="space-y-5">
            <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900/70">
                <table className="w-full text-left text-xs">
                    <thead className="border-b border-zinc-800 text-[10px] uppercase tracking-wider text-zinc-500">
                        <tr>
                            <th className="px-3 py-2.5">Batter</th>
                            <th className="px-2 py-2.5 text-right">R</th>
                            <th className="px-2 py-2.5 text-right">B</th>
                            <th className="px-2 py-2.5 text-right">4s</th>
                            <th className="px-2 py-2.5 text-right">6s</th>
                            <th className="px-3 py-2.5 text-right">SR</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/70">
                        {batting.map((b) => (
                            <tr key={b.name} className="text-zinc-200">
                                <td className="px-3 py-2">
                                    <span className="font-medium">{b.name}</span>
                                    {b.isOut && (
                                        <span className="ml-1.5 text-[10px] uppercase text-red-400">
                                            {b.dismissal?.replace("_", " ")}
                                        </span>
                                    )}
                                </td>
                                <td className="px-2 py-2 text-right font-semibold tabular-nums text-white">
                                    {b.runs}
                                </td>
                                <td className="px-2 py-2 text-right tabular-nums text-zinc-400">
                                    {b.balls}
                                </td>
                                <td className="px-2 py-2 text-right tabular-nums text-zinc-400">
                                    {b.fours}
                                </td>
                                <td className="px-2 py-2 text-right tabular-nums text-zinc-400">
                                    {b.sixes}
                                </td>
                                <td className="px-3 py-2 text-right tabular-nums text-zinc-400">
                                    {b.strikeRate}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900/70">
                <table className="w-full text-left text-xs">
                    <thead className="border-b border-zinc-800 text-[10px] uppercase tracking-wider text-zinc-500">
                        <tr>
                            <th className="px-3 py-2.5">Bowler</th>
                            <th className="px-2 py-2.5 text-right">O</th>
                            <th className="px-2 py-2.5 text-right">R</th>
                            <th className="px-2 py-2.5 text-right">W</th>
                            <th className="px-3 py-2.5 text-right">Econ</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/70">
                        {bowling.map((bw) => (
                            <tr key={bw.name} className="text-zinc-200">
                                <td className="px-3 py-2 font-medium">
                                    {bw.name}
                                </td>
                                <td className="px-2 py-2 text-right tabular-nums text-zinc-400">
                                    {bw.overs}
                                </td>
                                <td className="px-2 py-2 text-right tabular-nums text-zinc-400">
                                    {bw.runsConceded}
                                </td>
                                <td className="px-2 py-2 text-right font-semibold tabular-nums text-white">
                                    {bw.wickets}
                                </td>
                                <td className="px-3 py-2 text-right tabular-nums text-zinc-400">
                                    {bw.economy.toFixed(2)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

const TABS = [
    { id: "feed", label: "Live Feed" },
    { id: "scorecard", label: "Scorecard" },
    { id: "chat", label: "Fan Chat" },
    { id: "ask", label: "Ask AI" },
    { id: "predictions", label: "Predictions", mobileOnly: true },
    { id: "leaderboard", label: "Leaderboard", mobileOnly: true },
];

export function MatchCentrePage() {
    const { id } = useParams();
    const { user, isAuthenticated } = useAuth();

    const [matchData, setMatchData] = useState(null);
    const [leaderboard, setLeaderboard] = useState([]);
    const [lastSettled, setLastSettled] = useState(null);
    const [myPredictions, setMyPredictions] = useState([]);
    const [totalPoints, setTotalPoints] = useState(0);
    const [chatMessages, setChatMessages] = useState([]);
    const [askHistory, setAskHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [activeTab, setActiveTab] = useState("feed");
    const [simulating, setSimulating] = useState(false);

    const loadMatch = useCallback(async () => {
        setError("");
        try {
            const data = await apiFetch(`/api/matches/${id}`);
            setMatchData(data);
        } catch (err) {
            setError(err.message || "Could not load match");
        } finally {
            setLoading(false);
        }
    }, [id]);

    const loadMyPredictions = useCallback(async () => {
        if (!isAuthenticated) {
            setMyPredictions([]);
            setTotalPoints(0);
            return;
        }
        try {
            const data = await apiFetch(`/api/matches/${id}/predictions/me`);
            setMyPredictions(data.predictions || []);
            setTotalPoints(data.totalPoints || 0);
        } catch {
            // Leave existing state intact on transient errors
        }
    }, [id, isAuthenticated]);

    useEffect(() => {
        let active = true;
        apiFetch(`/api/matches/${id}`)
            .then((data) => {
                if (active) setMatchData(data);
            })
            .catch((err) => {
                if (active) setError(err.message || "Could not load match");
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        apiFetch(`/api/matches/${id}/leaderboard`)
            .then((data) => {
                if (active) setLeaderboard(data.leaderboard || []);
            })
            .catch(() => {});

        apiFetch(`/api/matches/${id}/chat`)
            .then((data) => {
                if (active) setChatMessages(data.messages || []);
            })
            .catch(() => {});

        return () => {
            active = false;
        };
    }, [id]);

    useEffect(() => {
        if (!isAuthenticated) return undefined;
        let active = true;
        apiFetch(`/api/matches/${id}/predictions/me`)
            .then((data) => {
                if (!active) return;
                setMyPredictions(data.predictions || []);
                setTotalPoints(data.totalPoints || 0);
            })
            .catch(() => {});

        return () => {
            active = false;
        };
    }, [id, isAuthenticated]);

    const handleSocketEvent = useCallback(
        (event) => {
            if (event.type === "ball") {
                setMatchData((prev) => {
                    if (!prev) return prev;
                    if (prev.recentBalls.some((b) => b.seq === event.seq)) {
                        return prev;
                    }

                    const switchedInnings =
                        prev.currentInnings &&
                        (event.innings !== prev.currentInnings.inningsNumber ||
                            event.cycle !== prev.match.cycle);

                    const nextInnings = event.inningsState
                        ? {
                              ...event.inningsState,
                              overs:
                                  event.score?.overs ??
                                  event.inningsState.overs,
                              runRate:
                                  event.score?.runRate ??
                                  event.inningsState.runRate,
                          }
                        : {
                              ...prev.currentInnings,
                              runs: event.score.runs,
                              wickets: event.score.wickets,
                              legalBalls: event.score.legalBalls,
                              overs: event.score.overs,
                              runRate: event.score.runRate,
                              inningsNumber: event.innings,
                          };

                    const nextBalls = switchedInnings
                        ? [event]
                        : [event, ...prev.recentBalls].slice(0, 50);

                    const prevOverNum = switchedInnings
                        ? 0
                        : prev.currentOver?.overNumber || 0;
                    const nextChip = {
                        seq: event.seq,
                        label: getBallLabel(event),
                        isWicket: Boolean(event.isWicket),
                        batterRuns: event.batterRuns,
                        extraType: event.extraType,
                    };
                    const nextOver =
                        event.over !== prevOverNum
                            ? { overNumber: event.over, balls: [nextChip] }
                            : {
                                  overNumber: event.over,
                                  balls: [
                                      ...(prev.currentOver?.balls || []),
                                      nextChip,
                                  ],
                              };

                    const nextPlayerStats = switchedInnings
                        ? updatePlayerStatsWithBall(
                              { batting: [], bowling: [] },
                              event
                          )
                        : updatePlayerStatsWithBall(prev.playerStats, event);

                    return {
                        ...prev,
                        match: {
                            ...prev.match,
                            cycle: event.cycle ?? prev.match.cycle,
                            lastSeq: Math.max(
                                prev.match.lastSeq || 0,
                                event.seq
                            ),
                            currentInningsNumber: event.innings,
                        },
                        currentInnings: nextInnings,
                        currentOver: nextOver,
                        playerStats: nextPlayerStats,
                        recentBalls: nextBalls,
                    };
                });
            }

            if (event.type === "leaderboard") {
                if (Array.isArray(event.leaderboard)) {
                    setLeaderboard(event.leaderboard);
                }
                if (typeof event.over === "number") {
                    setLastSettled({
                        over: event.over,
                        actualRuns: event.actualRuns,
                        actualBucket: event.actualBucket,
                    });
                }
                if (isAuthenticated && event.settledCount > 0) {
                    loadMyPredictions();
                }
            }

            if (event.type === "chat" && event.message) {
                setChatMessages((prev) => {
                    if (prev.some((m) => m._id === event.message._id)) {
                        return prev;
                    }
                    return [...prev, event.message].slice(-100);
                });
            }

            if (event.type === "commentary") {
                setMatchData((prev) => {
                    if (!prev) return prev;
                    return {
                        ...prev,
                        recentBalls: prev.recentBalls.map((b) =>
                            b.seq === event.seq
                                ? { ...b, commentary: event.commentary }
                                : b
                        ),
                    };
                });
            }

            if (event.type === "innings_summary" && event.summary) {
                setMatchData((prev) => {
                    if (!prev) return prev;
                    const existing = prev.innings || [];
                    const idx = existing.findIndex(
                        (i) =>
                            i.cycle === event.cycle &&
                            i.inningsNumber === event.inningsNumber
                    );
                    const updatedEntry = {
                        cycle: event.cycle,
                        inningsNumber: event.inningsNumber,
                        battingTeam: event.battingTeam,
                        runs: event.runs,
                        wickets: event.wickets,
                        summary: event.summary,
                    };
                    const nextInningsList =
                        idx >= 0
                            ? existing.map((item, i) =>
                                  i === idx ? { ...item, ...updatedEntry } : item
                              )
                            : [...existing, updatedEntry];
                    return { ...prev, innings: nextInningsList };
                });
            }

            if (event.type === "match_cycle") {
                setMatchData((prev) => {
                    if (!prev) return prev;
                    return {
                        ...prev,
                        match: {
                            ...prev.match,
                            cycle: event.cycle,
                            currentInningsNumber: 1,
                        },
                        currentInnings: event.innings,
                        playerStats: { batting: [], bowling: [] },
                        currentOver: { overNumber: 1, balls: [] },
                        recentBalls: [],
                    };
                });
            }
        },
        [isAuthenticated, loadMyPredictions]
    );

    const isLive = matchData?.match?.status === "LIVE";
    const { connectionState } = useMatchSocket({
        matchId: id,
        enabled: Boolean(matchData && isLive),
        initialSeq: matchData?.match?.lastSeq || 0,
        onEvent: handleSocketEvent,
    });

    async function handleSimulate() {
        setSimulating(true);
        setError("");
        try {
            await apiFetch(`/api/matches/${id}/simulate`, { method: "POST" });
            if (!isLive) await loadMatch();
        } catch (err) {
            setError(err.message || "Could not simulate ball");
        } finally {
            setSimulating(false);
        }
    }

    function handlePredictionCreated(created) {
        setMyPredictions((prev) => [created, ...prev]);
    }

    function handleChatMessageSent(created) {
        setChatMessages((prev) => {
            if (prev.some((m) => m._id === created._id)) return prev;
            return [...prev, created].slice(-100);
        });
    }

    function handleAskEntry(entry) {
        setAskHistory((prev) => [...prev, entry]);
    }

    if (loading) {
        return (
            <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-4">
                <div className="h-44 rounded-2xl border border-zinc-800 bg-zinc-900/70 animate-pulse" />
                <div className="h-24 rounded-xl border border-zinc-800 bg-zinc-900/70 animate-pulse" />
                <div className="h-24 rounded-xl border border-zinc-800 bg-zinc-900/70 animate-pulse" />
            </main>
        );
    }

    if (error && !matchData) {
        return (
            <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
                <div
                    role="alert"
                    className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-200"
                >
                    <p>{error}</p>
                    <div className="mt-4 flex gap-3">
                        <button
                            type="button"
                            onClick={loadMatch}
                            className="rounded-lg bg-red-500/20 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500/30"
                        >
                            Retry
                        </button>
                        <Link
                            to="/"
                            className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-200 hover:text-white"
                        >
                            Back to matches
                        </Link>
                    </div>
                </div>
            </main>
        );
    }

    const { match, currentInnings, playerStats, currentOver, recentBalls } =
        matchData;

    const visibleMyPredictions = isAuthenticated ? myPredictions : [];
    const visibleTotalPoints = isAuthenticated ? totalPoints : 0;

    return (
        <main className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <Link
                    to="/"
                    className="text-xs font-medium text-zinc-400 hover:text-white"
                >
                    ← All matches
                </Link>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={loadMatch}
                        className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-500 hover:text-white"
                    >
                        Refresh
                    </button>
                    {user?.role === "admin" && (
                        <button
                            type="button"
                            onClick={handleSimulate}
                            disabled={simulating}
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                        >
                            {simulating ? "Bowling..." : "Next Ball (Admin)"}
                        </button>
                    )}
                </div>
            </div>

            {error && (
                <div
                    role="alert"
                    className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-200"
                >
                    {error}
                </div>
            )}

            <ScoreboardCard
                match={match}
                currentInnings={currentInnings}
                playerStats={playerStats}
                currentOver={currentOver}
                connectionBadge={
                    isLive ? (
                        <ConnectionBadge state={connectionState} />
                    ) : undefined
                }
            />

            <InningsSummaryCard summaries={matchData.innings || []} />

            {/* Main content tabs */}
            <div
                role="tablist"
                aria-label="Match views"
                className="flex flex-wrap gap-2 border-b border-zinc-800 pb-2"
            >
                {TABS.map((tab) => (
                    <button
                        key={tab.id}
                        role="tab"
                        aria-selected={activeTab === tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`${
                            tab.mobileOnly ? "lg:hidden" : ""
                        } rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                            activeTab === tab.id
                                ? "bg-emerald-600 text-white"
                                : "text-zinc-400 hover:bg-zinc-900 hover:text-white"
                        }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
                <div className="lg:col-span-2">
                    {activeTab === "scorecard" ? (
                        <ScorecardTable playerStats={playerStats} />
                    ) : activeTab === "chat" ? (
                        <ChatPanel
                            matchId={id}
                            messages={chatMessages}
                            onMessageSent={handleChatMessageSent}
                        />
                    ) : activeTab === "ask" ? (
                        <AskMatchPanel
                            matchId={id}
                            history={askHistory}
                            onAddEntry={handleAskEntry}
                        />
                    ) : activeTab === "predictions" ? (
                        <div className="lg:hidden">
                            <PredictionsPanel
                                match={match}
                                currentInnings={currentInnings}
                                currentOver={currentOver}
                                myPredictions={visibleMyPredictions}
                                totalPoints={visibleTotalPoints}
                                onPredictionCreated={handlePredictionCreated}
                            />
                        </div>
                    ) : activeTab === "leaderboard" ? (
                        <div className="lg:hidden">
                            <LeaderboardPanel
                                leaderboard={leaderboard}
                                lastSettled={lastSettled}
                            />
                        </div>
                    ) : (
                        <BallFeed balls={recentBalls} />
                    )}
                </div>

                {/* Desktop side rail: Predictions + Leaderboard always visible */}
                <aside className="hidden lg:block space-y-4">
                    <PredictionsPanel
                        match={match}
                        currentInnings={currentInnings}
                        currentOver={currentOver}
                        myPredictions={visibleMyPredictions}
                        totalPoints={visibleTotalPoints}
                        onPredictionCreated={handlePredictionCreated}
                    />
                    <LeaderboardPanel
                        leaderboard={leaderboard}
                        lastSettled={lastSettled}
                    />
                </aside>
            </div>
        </main>
    );
}
