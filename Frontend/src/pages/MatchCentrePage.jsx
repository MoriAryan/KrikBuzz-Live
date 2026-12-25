import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiFetch } from "../lib/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { ScoreboardCard } from "../components/ScoreboardCard.jsx";
import { BallFeed } from "../components/BallFeed.jsx";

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
];

export function MatchCentrePage() {
    const { id } = useParams();
    const { user } = useAuth();

    const [matchData, setMatchData] = useState(null);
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

        return () => {
            active = false;
        };
    }, [id]);

    async function handleSimulate() {
        setSimulating(true);
        try {
            await apiFetch(`/api/matches/${id}/simulate`, { method: "POST" });
            await loadMatch();
        } catch (err) {
            setError(err.message || "Could not simulate ball");
        } finally {
            setSimulating(false);
        }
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
            />

            {/* Main content tabs */}
            <div
                role="tablist"
                aria-label="Match views"
                className="flex gap-2 border-b border-zinc-800 pb-2"
            >
                {TABS.map((tab) => (
                    <button
                        key={tab.id}
                        role="tab"
                        aria-selected={activeTab === tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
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
                    {activeTab === "feed" ? (
                        <BallFeed balls={recentBalls} />
                    ) : (
                        <ScorecardTable playerStats={playerStats} />
                    )}
                </div>

                {/* Right rail placeholder ready for Phases 4–6 */}
                <aside className="space-y-4">
                    <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 p-5 text-xs text-zinc-400 space-y-2">
                        <p className="font-semibold text-zinc-200">
                            Coming in Phases 3–6
                        </p>
                        <ul className="space-y-1 text-zinc-500 list-disc list-inside">
                            <li>Realtime WebSocket stream & replay</li>
                            <li>Over predictions & leaderboard</li>
                            <li>Moderated fan chat</li>
                            <li>Grounded Ask the Match AI</li>
                        </ul>
                    </div>
                </aside>
            </div>
        </main>
    );
}
