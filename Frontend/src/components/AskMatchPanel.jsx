import { useState } from "react";
import { apiFetch } from "../lib/api.js";

const SUGGESTED_QUESTIONS = [
    "Who is the top scorer?",
    "Who is the top wicket-taker?",
    "What happened in the last over?",
    "What is the current run rate?",
];

export function AskMatchPanel({
    matchId,
    history = [],
    onAddEntry,
}) {
    const [question, setQuestion] = useState("");
    const [asking, setAsking] = useState(false);
    const [error, setError] = useState("");

    async function submitQuestion(rawText) {
        const trimmed = String(rawText || "").trim();
        if (!trimmed || asking) return;

        setAsking(true);
        setError("");
        setQuestion("");

        try {
            const data = await apiFetch(`/api/matches/${matchId}/ask`, {
                method: "POST",
                body: JSON.stringify({ question: trimmed }),
            });
            onAddEntry?.({
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                question: trimmed,
                answer: data.answer || "No answer returned.",
            });
        } catch (err) {
            setError(err.message || "Could not get an answer right now");
            setQuestion(trimmed);
        } finally {
            setAsking(false);
        }
    }

    function handleSubmit(event) {
        event.preventDefault();
        submitQuestion(question);
    }

    return (
        <section
            aria-label="Ask the Match AI"
            className="flex h-[28rem] flex-col rounded-2xl border border-zinc-800 bg-zinc-900/75"
        >
            <div className="border-b border-zinc-800 px-4 py-3">
                <h2 className="text-sm font-bold text-white">Ask the Match</h2>
                <p className="text-[10px] text-zinc-500">
                    Grounded strictly in stored match data — never invents stats
                </p>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
                {history.length === 0 ? (
                    <div className="space-y-3 pt-2">
                        <p className="text-xs text-zinc-400">
                            Try asking about the live match:
                        </p>
                        <div className="flex flex-wrap gap-2">
                            {SUGGESTED_QUESTIONS.map((q) => (
                                <button
                                    key={q}
                                    type="button"
                                    disabled={asking}
                                    onClick={() => submitQuestion(q)}
                                    className="rounded-full border border-zinc-700 bg-zinc-950/70 px-3 py-1.5 text-[11px] text-zinc-200 transition hover:border-emerald-500/60 hover:text-emerald-200 disabled:opacity-50"
                                >
                                    {q}
                                </button>
                            ))}
                        </div>
                    </div>
                ) : (
                    history.map((item) => (
                        <div key={item.id} className="space-y-1.5">
                            <div className="flex justify-end">
                                <p className="max-w-[85%] rounded-2xl rounded-tr-sm border border-emerald-500/30 bg-emerald-600/20 px-3.5 py-2 text-xs text-emerald-50">
                                    {item.question}
                                </p>
                            </div>
                            <div className="flex justify-start">
                                <p className="max-w-[90%] rounded-2xl rounded-tl-sm border border-zinc-800 bg-zinc-950/80 px-3.5 py-2 text-xs leading-relaxed text-zinc-200">
                                    {item.answer}
                                </p>
                            </div>
                        </div>
                    ))
                )}

                {asking && (
                    <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                        <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                        <span>Checking match data...</span>
                    </div>
                )}
            </div>

            {error && (
                <p
                    role="alert"
                    className="mx-3 mb-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-[11px] text-red-200"
                >
                    {error}
                </p>
            )}

            <form
                onSubmit={handleSubmit}
                className="flex items-center gap-2 border-t border-zinc-800 p-3"
            >
                <label htmlFor="ask-input" className="sr-only">
                    Ask a question about this match
                </label>
                <input
                    id="ask-input"
                    type="text"
                    maxLength={300}
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="Ask about score, top scorer, extras..."
                    className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                />
                <button
                    type="submit"
                    disabled={asking || !question.trim()}
                    className="shrink-0 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    Ask
                </button>
            </form>
        </section>
    );
}
