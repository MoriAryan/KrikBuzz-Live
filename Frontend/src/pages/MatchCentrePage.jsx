import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiFetch } from "../lib/api.js";
import { getBallLabel } from "../lib/cricket.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useBoot } from "../context/BootContext.jsx";
import { useMatchSocket } from "../hooks/useMatchSocket.js";
import { ScoreboardCard } from "../components/ScoreboardCard.jsx";
import { MatchSwitchBanner } from "../components/MatchSwitchBanner.jsx";
import { BallFeed } from "../components/BallFeed.jsx";
import { ConnectionBadge } from "../components/ConnectionBadge.jsx";
import { PredictionsPanel } from "../components/PredictionsPanel.jsx";
import { LeaderboardPanel } from "../components/LeaderboardPanel.jsx";
import { ChatPanel } from "../components/ChatPanel.jsx";
import { AskMatchPanel } from "../components/AskMatchPanel.jsx";
import { InningsSummaryCard } from "../components/InningsSummaryCard.jsx";
import { StumpsIcon } from "../components/CricketArt.jsx";
import { BrandMark } from "../components/BrandLogo.jsx";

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
            <p className="rounded-2xl border border-dashed border-kb-border bg-kb-surface/60 p-8 text-center text-xs text-kb-muted">
                Scorecard stats will appear once deliveries are bowled.
            </p>
        );
    }

    return (
        <div className="space-y-4">
            <div className="kb-panel overflow-x-auto rounded-2xl">
                <table className="w-full text-left text-xs">
                    <thead className="border-b border-kb-border bg-kb-elevated/55 font-mono text-[10px] uppercase tracking-wider text-kb-muted">
                        <tr>
                            <th className="px-4 py-3">Batter</th>
                            <th className="px-2 py-3 text-right">R</th>
                            <th className="px-2 py-3 text-right">B</th>
                            <th className="px-2 py-3 text-right">4s</th>
                            <th className="px-2 py-3 text-right">6s</th>
                            <th className="px-4 py-3 text-right">SR</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-kb-border/70">
                        {batting.map((b) => (
                            <tr key={b.name} className="text-kb-ink-soft hover:bg-kb-elevated/35">
                                <td className="px-4 py-2.5">
                                    <span className="font-semibold text-kb-ink">{b.name}</span>
                                    {b.isOut && (
                                        <span className="ml-2 font-mono text-[10px] uppercase text-kb-cherry">
                                            {b.dismissal?.replace("_", " ")}
                                        </span>
                                    )}
                                </td>
                                <td className="kb-tabular px-2 py-2.5 text-right font-mono font-bold text-kb-ink">
                                    {b.runs}
                                </td>
                                <td className="kb-tabular px-2 py-2.5 text-right font-mono text-kb-muted">
                                    {b.balls}
                                </td>
                                <td className="kb-tabular px-2 py-2.5 text-right font-mono text-kb-muted">
                                    {b.fours}
                                </td>
                                <td className="kb-tabular px-2 py-2.5 text-right font-mono text-kb-muted">
                                    {b.sixes}
                                </td>
                                <td className="kb-tabular px-4 py-2.5 text-right font-mono text-kb-muted">
                                    {b.strikeRate}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div className="kb-panel overflow-x-auto rounded-2xl">
                <table className="w-full text-left text-xs">
                    <thead className="border-b border-kb-border bg-kb-elevated/55 font-mono text-[10px] uppercase tracking-wider text-kb-muted">
                        <tr>
                            <th className="px-4 py-3">Bowler</th>
                            <th className="px-2 py-3 text-right">O</th>
                            <th className="px-2 py-3 text-right">R</th>
                            <th className="px-2 py-3 text-right">W</th>
                            <th className="px-4 py-3 text-right">Econ</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-kb-border/70">
                        {bowling.map((bw) => (
                            <tr key={bw.name} className="text-kb-ink-soft hover:bg-kb-elevated/35">
                                <td className="px-4 py-2.5 font-semibold text-kb-ink">
                                    {bw.name}
                                </td>
                                <td className="kb-tabular px-2 py-2.5 text-right font-mono text-kb-muted">
                                    {bw.overs}
                                </td>
                                <td className="kb-tabular px-2 py-2.5 text-right font-mono text-kb-muted">
                                    {bw.runsConceded}
                                </td>
                                <td className="kb-tabular px-2 py-2.5 text-right font-mono font-bold text-kb-ink">
                                    {bw.wickets}
                                </td>
                                <td className="kb-tabular px-4 py-2.5 text-right font-mono text-kb-muted">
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

const DESK_VIEWS = [
    { id: "feed", label: "Live Feed" },
    { id: "scorecard", label: "Scorecard" },
];

const RAIL_VIEWS = [
    { id: "chat", label: "Fan Chat" },
    { id: "predictions", label: "Predictions" },
];

const MOBILE_DOCK = [
    { id: "feed", label: "Feed" },
    { id: "scorecard", label: "Score" },
    { id: "chat", label: "Chat" },
    { id: "ask", label: "Scorer" },
    { id: "predictions", label: "Predict" },
];

function DockIcon({ id }) {
    if (id === "feed") return <StumpsIcon size={17} />;
    if (id === "scorecard") {
        return (
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <line x1="3" y1="10" x2="21" y2="10" />
                <line x1="9" y1="10" x2="9" y2="20" />
            </svg>
        );
    }
    if (id === "chat") {
        return (
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 15a2 2 0 0 1-2 2H8l-4 4V5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2z" />
            </svg>
        );
    }
    if (id === "ask") {
        return (
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="9" y="2.5" width="6" height="11" rx="3" />
                <path d="M5.5 11a6.5 6.5 0 0 0 13 0" />
                <line x1="12" y1="17.5" x2="12" y2="21.5" />
            </svg>
        );
    }
    return (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <line x1="6" y1="20" x2="6" y2="13" />
            <line x1="12" y1="20" x2="12" y2="7" />
            <line x1="18" y1="20" x2="18" y2="11" />
        </svg>
    );
}

export function MatchCentrePage() {
    const { id } = useParams();
    const { user, isAuthenticated } = useAuth();
    const { markAppReady } = useBoot();

    const [matchData, setMatchData] = useState(null);
    const [leaderboard, setLeaderboard] = useState([]);
    const [lastSettled, setLastSettled] = useState(null);
    const [myPredictions, setMyPredictions] = useState([]);
    const [totalPoints, setTotalPoints] = useState(0);
    const [chatMessages, setChatMessages] = useState([]);
    const [askHistory, setAskHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [isOfflineSnapshot, setIsOfflineSnapshot] = useState(false);
    const [snapshotSavedAt, setSnapshotSavedAt] = useState(null);
    const [wicketToast, setWicketToast] = useState(null);
    const [celebration, setCelebration] = useState(null);
    const [victory, setVictory] = useState(null);
    const [matchSwitch, setMatchSwitch] = useState(null);
    const [askDrawerOpen, setAskDrawerOpen] = useState(false);
    const [alertsEnabled, setAlertsEnabled] = useState(() => {
        try {
            return localStorage.getItem("krikbuzz:wicketAlerts") === "1";
        } catch {
            return false;
        }
    });
    const [desktopMainView, setDesktopMainView] = useState("feed");
    const [desktopRailView, setDesktopRailView] = useState("chat");
    const [mobileView, setMobileView] = useState("feed");
    const [simulating, setSimulating] = useState(false);
    const alertsRef = useRef(alertsEnabled);
    const toastTimerRef = useRef(null);
    const celebrationTimerRef = useRef(null);
    const victoryTimerRef = useRef(null);
    const switchTimerRef = useRef(null);

    useEffect(() => {
        alertsRef.current = alertsEnabled;
    }, [alertsEnabled]);

    useEffect(() => {
        if (!askDrawerOpen) return;
        const onKey = (e) => {
            if (e.key === "Escape") setAskDrawerOpen(false);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [askDrawerOpen]);

    useEffect(() => {
        return () => {
            if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
            if (celebrationTimerRef.current) window.clearTimeout(celebrationTimerRef.current);
            if (victoryTimerRef.current) window.clearTimeout(victoryTimerRef.current);
            if (switchTimerRef.current) window.clearTimeout(switchTimerRef.current);
        };
    }, []);

    // Persist latest match snapshot locally for PWA offline scorecard fallback
    useEffect(() => {
        if (!matchData || isOfflineSnapshot) return;
        try {
            localStorage.setItem(
                `krikbuzz:snapshot:${id}`,
                JSON.stringify({ savedAt: Date.now(), data: matchData })
            );
        } catch {
            // Ignore storage quota errors
        }
    }, [id, matchData, isOfflineSnapshot]);

    const loadMatch = useCallback(async () => {
        setError("");
        try {
            const data = await apiFetch(`/api/matches/${id}`);
            setMatchData(data);
            setIsOfflineSnapshot(false);
            setSnapshotSavedAt(null);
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
                if (!active) return;
                setMatchData(data);
                setIsOfflineSnapshot(false);
                setSnapshotSavedAt(null);
            })
            .catch((err) => {
                if (!active) return;
                // PWA offline fallback: show last cached scorecard instead of a dead error screen
                try {
                    const cached = localStorage.getItem(`krikbuzz:snapshot:${id}`);
                    if (cached) {
                        const parsed = JSON.parse(cached);
                        if (parsed?.data) {
                            setMatchData(parsed.data);
                            setIsOfflineSnapshot(true);
                            setSnapshotSavedAt(parsed.savedAt || null);
                            return;
                        }
                    }
                } catch {
                    // Fall through to normal error banner
                }
                setError(err.message || "Could not load match");
            })
            .finally(() => {
                if (active) setLoading(false);
                markAppReady();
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
    }, [id, markAppReady]);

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

    const showWicketAlert = useCallback((ball) => {
        const dismissal = (ball.wicketType || "out").toLowerCase().replace("_", " ");
        const title = `WICKET! ${ball.playerOut || ball.batter} out`;
        const body = `${dismissal} off ${ball.bowler} · Score: ${ball.score.runs}/${ball.score.wickets} (${ball.score.overs} ov)`;

        setWicketToast({ title, body, seq: ball.seq });
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = window.setTimeout(() => {
            setWicketToast(null);
        }, 6000);

        if (
            typeof Notification !== "undefined" &&
            Notification.permission === "granted"
        ) {
            try {
                new Notification(title, {
                    body,
                    icon: "/icon-krikbuzz.svg",
                    tag: `wicket-${ball.seq}`,
                });
            } catch {
                // In-app toast already shown
            }
        }
    }, []);

    const handleSocketEvent = useCallback(
        (event) => {
            if (event.type === "ball") {
                setIsOfflineSnapshot(false);
                if (!event.replay) {
                    const celebType = event.isWicket
                        ? "WICKET"
                        : event.batterRuns === 6
                          ? "SIX"
                          : event.batterRuns === 4
                            ? "FOUR"
                            : null;
                    if (celebType) {
                        setCelebration({ type: celebType, seq: event.seq });
                        if (celebrationTimerRef.current) {
                            window.clearTimeout(celebrationTimerRef.current);
                        }
                        celebrationTimerRef.current = window.setTimeout(
                            () => setCelebration(null),
                            celebType === "WICKET" ? 2500 : 2100
                        );
                    }
                }
                if (
                    event.isWicket &&
                    !event.replay &&
                    alertsRef.current
                ) {
                    showWicketAlert(event);
                }
                setMatchData((prev) => {
                    if (!prev) return prev;
                    if (prev.recentBalls.some((b) => b.seq === event.seq)) {
                        return prev;
                    }

                    const switchedInnings =
                        prev.currentInnings &&
                        (event.innings !== prev.currentInnings.inningsNumber ||
                            event.cycle !== prev.match.cycle);

                    const maxOvers = prev.match.oversPerInnings || 20;
                    const baseRuns =
                        event.inningsState?.runs ?? event.score.runs;
                    const baseWickets =
                        event.inningsState?.wickets ?? event.score.wickets;
                    const baseLegalBalls =
                        event.inningsState?.legalBalls ?? event.score.legalBalls;
                    const baseTarget =
                        event.inningsState?.target ??
                        prev.currentInnings?.target ??
                        null;
                    const ballsRemaining = Math.max(
                        0,
                        maxOvers * 6 - baseLegalBalls
                    );
                    const consistentOvers = `${Math.floor(baseLegalBalls / 6)}.${baseLegalBalls % 6}`;
                    const consistentRunRate =
                        baseLegalBalls > 0
                            ? Number(((baseRuns * 6) / baseLegalBalls).toFixed(2))
                            : 0;
                    const consistentRRR =
                        baseTarget && ballsRemaining > 0
                            ? Number(
                                  (
                                      (Math.max(0, baseTarget - baseRuns) * 6) /
                                      ballsRemaining
                                  ).toFixed(2)
                              )
                            : null;

                    const nextInnings = event.inningsState
                        ? {
                              ...event.inningsState,
                              runs: baseRuns,
                              wickets: baseWickets,
                              legalBalls: baseLegalBalls,
                              overs: consistentOvers,
                              runRate: consistentRunRate,
                              requiredRunRate: consistentRRR,
                          }
                        : {
                              ...prev.currentInnings,
                              runs: baseRuns,
                              wickets: baseWickets,
                              legalBalls: baseLegalBalls,
                              overs: consistentOvers,
                              runRate: consistentRunRate,
                              requiredRunRate: consistentRRR,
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

                    const existingInningsList = prev.innings || [];
                    const innIdx = existingInningsList.findIndex(
                        (i) => i.inningsNumber === nextInnings.inningsNumber
                    );
                    const nextInningsList =
                        switchedInnings && event.innings !== prev.currentInnings?.inningsNumber && event.innings === 1
                            ? [nextInnings]
                            : innIdx >= 0
                              ? existingInningsList.map((item, i) =>
                                    i === innIdx
                                        ? { ...item, ...nextInnings }
                                        : item
                                )
                              : [...existingInningsList, nextInnings];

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
                            innings: nextInningsList,
                        },
                        innings: nextInningsList,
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
                if (event.previousMatch) {
                    setVictory({
                        winner: event.previousMatch.winner,
                        resultDescription: event.previousMatch.resultDescription,
                    });
                    if (victoryTimerRef.current) {
                        window.clearTimeout(victoryTimerRef.current);
                    }
                    victoryTimerRef.current = window.setTimeout(
                        () => setVictory(null),
                        3600
                    );
                }
                setMatchSwitch({
                    previousMatch: event.previousMatch || null,
                    nextTitle: event.title || "Next match",
                });
                if (switchTimerRef.current) {
                    window.clearTimeout(switchTimerRef.current);
                }
                switchTimerRef.current = window.setTimeout(
                    () => setMatchSwitch(null),
                    12000
                );
                setMatchData((prev) => {
                    if (!prev) return prev;
                    return {
                        ...prev,
                        match: {
                            ...prev.match,
                            title: event.title || prev.match.title,
                            seriesName:
                                event.seriesName || prev.match.seriesName,
                            teams: event.teams || prev.match.teams,
                            toss: event.toss ?? null,
                            cycle: event.cycle,
                            currentInningsNumber: 1,
                            innings: event.innings ? [event.innings] : [],
                        },
                        innings: event.innings ? [event.innings] : [],
                        currentInnings: event.innings,
                        playerStats: { batting: [], bowling: [] },
                        currentOver: { overNumber: 1, balls: [] },
                        recentBalls: [],
                    };
                });
            }
        },
        [isAuthenticated, loadMyPredictions, showWicketAlert]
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

    async function toggleWicketAlerts() {
        const next = !alertsEnabled;
        setAlertsEnabled(next);
        try {
            localStorage.setItem("krikbuzz:wicketAlerts", next ? "1" : "0");
        } catch {
            // ignore
        }

        if (
            next &&
            typeof Notification !== "undefined" &&
            Notification.permission === "default"
        ) {
            try {
                await Notification.requestPermission();
            } catch {
                // In-app toast fallback works even if browser notifications are declined
            }
        }
    }

    if (loading) {
        return (
            <main className="mx-auto max-w-6xl space-y-4 px-4 py-8 sm:px-6">
                <div className="h-48 animate-pulse rounded-lg border border-kb-border bg-kb-surface" />
                <div className="h-24 animate-pulse rounded-lg border border-kb-border bg-kb-surface" />
                <div className="h-24 animate-pulse rounded-lg border border-kb-border bg-kb-surface" />
            </main>
        );
    }

    if (error && !matchData) {
        return (
            <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
                <div
                    role="alert"
                    className="rounded-lg border border-kb-cherry/40 bg-kb-cherry-soft p-6 text-sm text-kb-cherry"
                >
                    <p>{error}</p>
                    <div className="mt-4 flex gap-3">
                        <button
                            type="button"
                            onClick={loadMatch}
                            className="rounded-md bg-kb-cherry px-3 py-1.5 text-xs font-bold text-white"
                        >
                            Retry
                        </button>
                        <Link
                            to="/"
                            className="rounded-md border border-kb-border bg-kb-surface px-3 py-1.5 text-xs text-kb-ink"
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
        <main className="mx-auto max-w-6xl space-y-4 px-3.5 pb-24 pt-4 sm:space-y-5 sm:px-6 sm:pt-5 lg:pb-10">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <Link
                    to="/"
                    className="font-mono text-[11px] font-medium uppercase tracking-wider text-kb-muted transition hover:text-kb-ink"
                >
                    ← All matches
                </Link>

                <div className="flex flex-wrap items-center gap-2">
                    {isLive && (
                        <button
                            type="button"
                            onClick={toggleWicketAlerts}
                            aria-pressed={alertsEnabled}
                            className={`rounded-md border px-2.5 py-1.5 text-xs font-semibold transition ${
                                alertsEnabled
                                    ? "border-kb-cherry/50 bg-kb-cherry-soft text-kb-cherry"
                                    : "border-kb-border bg-kb-surface text-kb-muted hover:border-kb-border-strong hover:text-kb-ink"
                            }`}
                        >
                            {alertsEnabled ? "Wicket Alerts ON" : "Wicket Alerts"}
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={loadMatch}
                        className="rounded-md border border-kb-border bg-kb-surface px-2.5 py-1.5 text-xs font-semibold text-kb-ink-soft transition hover:border-kb-border-strong hover:text-kb-ink"
                    >
                        Refresh
                    </button>
                    {user?.role === "admin" && (
                        <button
                            type="button"
                            onClick={handleSimulate}
                            disabled={simulating}
                            className="rounded-md bg-kb-turf px-3 py-1.5 text-xs font-bold text-kb-turf-ink transition hover:bg-kb-turf-strong disabled:opacity-50"
                        >
                            {simulating ? "Bowling..." : "Next Ball"}
                        </button>
                    )}
                </div>
            </div>

            <MatchSwitchBanner
                transition={matchSwitch}
                onDismiss={() => setMatchSwitch(null)}
            />

            {isOfflineSnapshot && (
                <div
                    role="status"
                    className="rounded-md border border-kb-amber/40 bg-kb-amber-soft px-4 py-2.5 text-xs text-kb-ink"
                >
                    <strong>Offline snapshot:</strong> showing last synced scorecard
                    {snapshotSavedAt
                        ? ` from ${new Date(snapshotSavedAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                          })}`
                        : ""}
                    . Live updates resume automatically once you're back online.
                </div>
            )}

            {wicketToast && (
                <div
                    role="alert"
                    aria-live="assertive"
                    className="kb-banner-in fixed bottom-20 right-4 left-4 z-50 max-w-xs rounded-2xl border border-kb-cherry bg-kb-surface p-4 shadow-xl sm:left-auto lg:bottom-4"
                >
                    <div className="flex items-start justify-between gap-3">
                        <div>
                            <p className="font-display text-base font-extrabold uppercase tracking-wide text-kb-cherry">
                                {wicketToast.title}
                            </p>
                            <p className="mt-0.5 text-xs text-kb-ink-soft">
                                {wicketToast.body}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setWicketToast(null)}
                            aria-label="Dismiss wicket alert"
                            className="font-mono text-xs text-kb-muted hover:text-kb-ink"
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}

            {error && (
                <div
                    role="alert"
                    className="rounded-md border border-kb-cherry/40 bg-kb-cherry-soft px-4 py-2.5 text-xs text-kb-cherry"
                >
                    {error}
                </div>
            )}

            <ScoreboardCard
                match={match}
                currentInnings={currentInnings}
                inningsList={matchData.innings || []}
                playerStats={playerStats}
                currentOver={currentOver}
                celebration={celebration}
                victory={victory}
                connectionBadge={
                    isLive ? (
                        <ConnectionBadge state={connectionState} />
                    ) : undefined
                }
            />

            <InningsSummaryCard summaries={matchData.innings || []} />

            {/* Desktop Split Matchday Desk: Live Feed/Scorecard on left + Sticky Chat/Ask/Picks rail on right */}
            <div className="hidden gap-6 lg:grid lg:grid-cols-12 lg:items-start">
                <section className="space-y-4 lg:col-span-7">
                    <div
                        role="tablist"
                        aria-label="Match action view"
                        className="inline-flex rounded-full border border-kb-border bg-kb-surface p-1"
                    >
                        {DESK_VIEWS.map((tab) => (
                            <button
                                key={tab.id}
                                role="tab"
                                aria-selected={desktopMainView === tab.id}
                                type="button"
                                onClick={() => setDesktopMainView(tab.id)}
                                className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                                    desktopMainView === tab.id
                                        ? "bg-kb-turf text-kb-turf-ink"
                                        : "text-kb-muted hover:text-kb-ink"
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    {desktopMainView === "scorecard" ? (
                        <ScorecardTable playerStats={playerStats} />
                    ) : (
                        <BallFeed balls={recentBalls} />
                    )}
                </section>

                <aside className="space-y-3 lg:sticky lg:top-16 lg:col-span-5">
                    <div
                        role="tablist"
                        aria-label="Fan Chat and Predictions"
                        className="grid grid-cols-2 gap-1 rounded-full border border-kb-border bg-kb-surface p-1"
                    >
                        {RAIL_VIEWS.map((tab) => (
                            <button
                                key={tab.id}
                                role="tab"
                                aria-selected={desktopRailView === tab.id}
                                type="button"
                                onClick={() => setDesktopRailView(tab.id)}
                                className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                                    desktopRailView === tab.id
                                        ? "bg-kb-elevated text-kb-ink"
                                        : "text-kb-muted hover:text-kb-ink"
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    {desktopRailView === "predictions" ? (
                        <div className="space-y-4">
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
                        </div>
                    ) : (
                        <ChatPanel
                            matchId={id}
                            messages={chatMessages}
                            onMessageSent={handleChatMessageSent}
                        />
                    )}
                </aside>
            </div>

            {/* Quiet desktop-only "Ask the Scorer" stadium-desk drawer (no cheesy AI bot bubble) */}
            <div className="hidden lg:block">
                {askDrawerOpen && (
                    <div className="kb-drawer-in fixed bottom-20 right-6 z-40 w-[370px] shadow-2xl">
                        <AskMatchPanel
                            matchId={id}
                            history={askHistory}
                            onAddEntry={handleAskEntry}
                            onClose={() => setAskDrawerOpen(false)}
                        />
                    </div>
                )}

                <button
                    type="button"
                    onClick={() => setAskDrawerOpen((open) => !open)}
                    aria-expanded={askDrawerOpen}
                    className="fixed bottom-5 right-6 z-40 inline-flex items-center gap-2.5 rounded-full border border-kb-border-strong bg-kb-surface py-2 pl-2 pr-4 text-xs font-bold text-kb-ink shadow-lg transition hover:-translate-y-0.5 hover:border-kb-turf active:scale-95"
                >
                    <BrandMark size={24} />
                    <span>{askDrawerOpen ? "Hide Scorer" : "Ask the Scorer"}</span>
                </button>
            </div>

            {/* Mobile single-column view driven by sticky bottom thumb-zone dock */}
            <div className="lg:hidden">
                {mobileView === "scorecard" ? (
                    <ScorecardTable playerStats={playerStats} />
                ) : mobileView === "chat" ? (
                    <ChatPanel
                        matchId={id}
                        messages={chatMessages}
                        onMessageSent={handleChatMessageSent}
                    />
                ) : mobileView === "ask" ? (
                    <AskMatchPanel
                        matchId={id}
                        history={askHistory}
                        onAddEntry={handleAskEntry}
                    />
                ) : mobileView === "predictions" ? (
                    <div className="space-y-4">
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
                    </div>
                ) : (
                    <BallFeed balls={recentBalls} />
                )}
            </div>

            {/* Mobile thumb-zone sticky dock */}
            <nav
                aria-label="Match navigation"
                className="fixed inset-x-0 bottom-0 z-30 border-t border-kb-border bg-kb-canvas/95 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden"
            >
                <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
                    {MOBILE_DOCK.map((item) => {
                        const active = mobileView === item.id;
                        return (
                            <button
                                key={item.id}
                                type="button"
                                aria-current={active ? "page" : undefined}
                                onClick={() => setMobileView(item.id)}
                                className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition active:scale-95 ${
                                    active
                                        ? "bg-kb-turf-soft text-kb-turf"
                                        : "text-kb-muted"
                                }`}
                            >
                                <DockIcon id={item.id} />
                                <span>{item.label}</span>
                            </button>
                        );
                    })}
                </div>
            </nav>
        </main>
    );
}
