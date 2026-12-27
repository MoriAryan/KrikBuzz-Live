import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { apiFetch } from "../lib/api.js";
import { useAuth } from "../context/AuthContext.jsx";

const BUCKETS = [
    { id: "0-5", label: "0–5", hint: "Quiet" },
    { id: "6-10", label: "6–10", hint: "Steady" },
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
                `Locked ${created.bucket} for Innings ${created.innings}, Over ${created.over}.`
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
            className="kb-panel space-y-4 rounded-2xl p-4"
        >
            <div className="flex items-start justify-between gap-2 border-b border-kb-border pb-2.5">
                <div>
                    <h2 className="font-display text-lg font-bold tracking-tight text-kb-ink">
                        Over Predictions
                    </h2>
                    <p className="font-mono text-[10px] text-kb-muted">
                        10 exact · 3 adjacent · 0 other
                    </p>
                </div>
                {isAuthenticated && (
                    <span className="kb-tabular rounded-sm border border-kb-turf/40 bg-kb-turf-soft px-2 py-0.5 font-mono text-xs font-bold text-kb-turf">
                        {totalPoints} pts
                    </span>
                )}
            </div>

            {!isAuthenticated ? (
                <div className="rounded-md border border-dashed border-kb-border bg-kb-canvas/60 p-4 text-center">
                    <p className="text-xs text-kb-ink-soft">
                        Log in to predict runs in the next over and climb the leaderboard.
                    </p>
                    <Link
                        to="/login"
                        state={{ from: location.pathname }}
                        className="mt-3 inline-block rounded-md bg-kb-turf px-3.5 py-1.5 text-xs font-bold text-kb-turf-ink transition hover:bg-kb-turf-strong"
                    >
                        Log in to predict
                    </Link>
                </div>
            ) : !canPredictOver ? (
                <p className="rounded-md border border-dashed border-kb-border p-4 text-center text-xs text-kb-muted">
                    {isLive
                        ? "Final over underway — next innings opens shortly."
                        : "Predictions are open only during live matches."}
                </p>
            ) : existingForNextOver ? (
                <div className="rounded-md border border-kb-amber/40 bg-kb-amber-soft p-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-kb-amber">
                            Locked · Ov {nextOverNumber}
                        </span>
                        <span className="rounded-sm border border-kb-amber/40 bg-kb-surface px-2 py-0.5 font-mono font-bold text-kb-ink">
                            {existingForNextOver.bucket} runs
                        </span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-kb-ink-soft">
                        Scores automatically when over {nextOverNumber} concludes.
                    </p>
                </div>
            ) : (
                <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs">
                        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-kb-turf">
                            Open · Inn {currentInnings.inningsNumber}, Ov{" "}
                            {nextOverNumber}
                        </span>
                        <span className="font-mono text-[10px] text-kb-muted">
                            Locks ball 1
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
                                    className={`rounded-md border px-2 py-2.5 text-center transition ${
                                        active
                                            ? "border-kb-turf bg-kb-turf-soft text-kb-ink"
                                            : "border-kb-border bg-kb-canvas text-kb-ink-soft hover:border-kb-border-strong"
                                    }`}
                                >
                                    <div className="font-display text-lg font-extrabold leading-none">
                                        {bucket.label}
                                    </div>
                                    <div className="mt-1 font-mono text-[10px] text-kb-muted">
                                        {bucket.hint}
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    {error && (
                        <p
                            role="alert"
                            className="rounded-md border border-kb-cherry/40 bg-kb-cherry-soft px-3 py-2 text-xs text-kb-cherry"
                        >
                            {error}
                        </p>
                    )}

                    {feedback && (
                        <p className="rounded-md border border-kb-turf/40 bg-kb-turf-soft px-3 py-2 text-xs text-kb-turf">
                            {feedback}
                        </p>
                    )}

                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={submitting}
                        className="w-full rounded-md bg-kb-turf px-3 py-2 text-xs font-bold text-kb-turf-ink transition hover:bg-kb-turf-strong disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {submitting
                            ? "Locking pick..."
                            : `Lock ${selectedBucket} runs`}
                    </button>
                </div>
            )}

            {isAuthenticated && myPredictions.length > 0 && (
                <div className="border-t border-kb-border pt-3">
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-kb-muted">
                        Recent Picks
                    </p>
                    <ul className="mt-2 max-h-48 space-y-1.5 overflow-y-auto pr-1">
                        {myPredictions.slice(0, 6).map((pred) => {
                            const settled = pred.status === "SETTLED";
                            const isVoid = pred.status === "VOID";
                            return (
                                <li
                                    key={pred._id}
                                    className="flex items-center justify-between rounded-sm border border-kb-border bg-kb-canvas/70 px-2.5 py-2 text-[11px]"
                                >
                                    <div className="text-kb-ink-soft">
                                        <span className="font-mono font-semibold text-kb-ink">
                                            C{pred.cycle} · I{pred.innings} · O
                                            {pred.over}
                                        </span>
                                        <span className="ml-1.5 text-kb-muted">
                                            ({pred.bucket})
                                        </span>
                                        {settled && (
                                            <span className="ml-1.5 font-mono text-kb-muted">
                                                → {pred.actualRuns}
                                            </span>
                                        )}
                                    </div>
                                    <span
                                        className={`kb-tabular font-mono font-bold ${
                                            isVoid
                                                ? "text-kb-muted"
                                                : !settled
                                                  ? "text-kb-amber"
                                                  : pred.points === 10
                                                    ? "text-kb-turf"
                                                    : pred.points === 3
                                                      ? "text-kb-ink"
                                                      : "text-kb-muted"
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
