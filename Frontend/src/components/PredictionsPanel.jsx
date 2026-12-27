import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { apiFetch } from "../lib/api.js";
import { useAuth } from "../context/AuthContext.jsx";

const BUCKETS = [
    { id: "0-5", label: "0–5", hint: "Quiet over" },
    { id: "6-10", label: "6–10", hint: "Steady over" },
    { id: "11+", label: "11+", hint: "Big over" },
];

export function PredictionsPanel({
    match,
    currentInnings,
    currentOver,
    myPredictions = [],
    totalPoints = 0,
    onPredictionCreated,
}) {
    const { isAuthenticated } = useAuth();
    const location = useLocation();

    const [selectedBucket, setSelectedBucket] = useState("6-10");
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [feedback, setFeedback] = useState("");

    const isLive = match.status === "LIVE" && currentInnings;
    const hasBallsInCurrentOver = (currentOver?.balls?.length || 0) > 0;
    const nextOverNumber = isLive
        ? hasBallsInCurrentOver
            ? currentOver.overNumber + 1
            : currentOver.overNumber || 1
        : null;
    const canPredictOver =
        Boolean(isLive) && nextOverNumber <= match.oversPerInnings;

    const existingForNextOver = canPredictOver
        ? myPredictions.find(
              (p) =>
                  p.cycle === match.cycle &&
                  p.innings === currentInnings.inningsNumber &&
                  p.over === nextOverNumber
          )
        : null;

    async function handleSubmit() {
        if (!canPredictOver || existingForNextOver) return;
        setSubmitting(true);
        setError("");
        setFeedback("");

        try {
            const created = await apiFetch(
                `/api/matches/${match._id}/predictions`,
                {
                    method: "POST",
                    body: JSON.stringify({
                        innings: currentInnings.inningsNumber,
                        over: nextOverNumber,
                        bucket: selectedBucket,
                    }),
                }
            );
            setFeedback(
                `Locked ${created.bucket} for Innings ${created.innings}, Over ${created.over}!`
            );
            onPredictionCreated?.(created);
        } catch (err) {
            setError(err.message || "Could not submit prediction");
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <section
            aria-label="Over predictions"
            className="rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4 space-y-4"
        >
            <div className="flex items-center justify-between gap-2">
                <div>
                    <h2 className="text-sm font-bold text-white">
                        Over Predictions
                    </h2>
                    <p className="text-[11px] text-zinc-400">
                        10 pts exact · 3 pts adjacent · 0 other
                    </p>
                </div>
                {isAuthenticated && (
                    <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-bold tabular-nums text-emerald-300">
                        {totalPoints} pts
                    </span>
                )}
            </div>

            {!isAuthenticated ? (
                <div className="rounded-xl border border-dashed border-zinc-700 bg-zinc-950/60 p-4 text-center">
                    <p className="text-xs text-zinc-300">
                        Log in to predict runs in the next over and climb the
                        leaderboard.
                    </p>
                    <Link
                        to="/login"
                        state={{ from: location.pathname }}
                        className="mt-3 inline-block rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
                    >
                        Log in to predict
                    </Link>
                </div>
            ) : !canPredictOver ? (
                <p className="rounded-xl border border-dashed border-zinc-800 p-4 text-center text-xs text-zinc-400">
                    {isLive
                        ? "Final over is underway — next innings opens shortly."
                        : "Predictions are only open during live matches."}
                </p>
            ) : existingForNextOver ? (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs">
                    <div className="flex items-center justify-between">
                        <span className="font-semibold text-amber-200">
                            LOCKED · Over {nextOverNumber}
                        </span>
                        <span className="rounded-full bg-amber-500/20 px-2 py-0.5 font-bold text-amber-100">
                            {existingForNextOver.bucket} runs
                        </span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-amber-100/75">
                        Result scores automatically when over {nextOverNumber}{" "}
                        finishes.
                    </p>
                </div>
            ) : (
                <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-emerald-300">
                            OPEN · Innings {currentInnings.inningsNumber}, Over{" "}
                            {nextOverNumber}
                        </span>
                        <span className="text-[11px] text-zinc-500">
                            Locks on 1st ball
                        </span>
                    </div>

                    <div
                        className="grid grid-cols-3 gap-2"
                        role="radiogroup"
                        aria-label={`Runs bucket for over ${nextOverNumber}`}
                    >
                        {BUCKETS.map((bucket) => {
                            const active = selectedBucket === bucket.id;
                            return (
                                <button
                                    key={bucket.id}
                                    type="button"
                                    role="radio"
                                    aria-checked={active}
                                    onClick={() => setSelectedBucket(bucket.id)}
                                    className={`rounded-xl border px-2 py-2.5 text-center transition ${
                                        active
                                            ? "border-emerald-400 bg-emerald-500/20 text-white"
                                            : "border-zinc-700 bg-zinc-950/70 text-zinc-300 hover:border-zinc-500"
                                    }`}
                                >
                                    <div className="text-sm font-bold">
                                        {bucket.label}
                                    </div>
                                    <div className="text-[10px] text-zinc-400">
                                        {bucket.hint}
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    {error && (
                        <p
                            role="alert"
                            className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300"
                        >
                            {error}
                        </p>
                    )}

                    {feedback && (
                        <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                            {feedback}
                        </p>
                    )}

                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={submitting}
                        className="w-full rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {submitting
                            ? "Locking prediction..."
                            : `Predict ${selectedBucket} runs`}
                    </button>
                </div>
            )}

            {/* Recent prediction history */}
            {isAuthenticated && myPredictions.length > 0 && (
                <div className="border-t border-zinc-800/80 pt-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        Your Recent Picks
                    </p>
                    <ul className="mt-2 space-y-1.5 max-h-48 overflow-y-auto pr-1">
                        {myPredictions.slice(0, 6).map((pred) => {
                            const settled = pred.status === "SETTLED";
                            const isVoid = pred.status === "VOID";
                            return (
                                <li
                                    key={pred._id}
                                    className="flex items-center justify-between rounded-lg bg-zinc-950/60 px-2.5 py-2 text-[11px]"
                                >
                                    <div className="text-zinc-300">
                                        <span className="font-semibold text-white">
                                            C{pred.cycle} · I{pred.innings} · Ov{" "}
                                            {pred.over}
                                        </span>
                                        <span className="ml-1.5 text-zinc-400">
                                            ({pred.bucket})
                                        </span>
                                        {settled && (
                                            <span className="ml-1.5 text-zinc-500">
                                                → {pred.actualRuns} (
                                                {pred.actualBucket})
                                            </span>
                                        )}
                                    </div>
                                    <span
                                        className={`font-bold tabular-nums ${
                                            isVoid
                                                ? "text-zinc-500"
                                                : !settled
                                                  ? "text-amber-300"
                                                  : pred.points === 10
                                                    ? "text-emerald-400"
                                                    : pred.points === 3
                                                      ? "text-sky-300"
                                                      : "text-zinc-500"
                                        }`}
                                    >
                                        {isVoid
                                            ? "VOID"
                                            : settled
                                              ? `+${pred.points}`
                                              : "LOCKED"}
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            )}
        </section>
    );
}
