import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../lib/api.js";

const SUGGESTED_QUESTIONS = [
    "Who is the top scorer?",
    "Who is the top wicket-taker?",
    "What happened in the last over?",
    "What is the current run rate?",
];

function getSpeechRecognitionCtor() {
    if (typeof window === "undefined") return null;
    return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function AskMatchPanel({ matchId, history = [], onAddEntry }) {
    const [question, setQuestion] = useState("");
    const [asking, setAsking] = useState(false);
    const [listening, setListening] = useState(false);
    const [error, setError] = useState("");

    const recognitionRef = useRef(null);
    // Refs prevent stale-closure duplicate submissions from rapid Web Speech events
    const askingRef = useRef(false);
    const voiceSubmittedRef = useRef(false);
    const lastSubmitRef = useRef({ text: "", at: 0 });

    const speechSupported = Boolean(getSpeechRecognitionCtor());

    useEffect(() => {
        return () => {
            recognitionRef.current?.abort?.();
        };
    }, []);

    async function submitQuestion(rawText) {
        const trimmed = String(rawText || "").trim();
        if (!trimmed || askingRef.current) return;

        // Guard against accidental double-submit of identical question within 1.5s
        const now = Date.now();
        if (
            lastSubmitRef.current.text.toLowerCase() === trimmed.toLowerCase() &&
            now - lastSubmitRef.current.at < 1500
        ) {
            return;
        }

        askingRef.current = true;
        lastSubmitRef.current = { text: trimmed, at: now };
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
            askingRef.current = false;
            setAsking(false);
        }
    }

    function handleSubmit(event) {
        event.preventDefault();
        submitQuestion(question);
    }

    function toggleVoiceInput() {
        const SpeechRecognition = getSpeechRecognitionCtor();
        if (!SpeechRecognition) return;

        if (listening && recognitionRef.current) {
            recognitionRef.current.stop();
            setListening(false);
            return;
        }

        setError("");
        voiceSubmittedRef.current = false;

        const recognition = new SpeechRecognition();
        recognition.lang = "en-IN";
        recognition.continuous = false;
        // Stream interim words into the input box, then submit ONCE on final result
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => setListening(true);
        recognition.onend = () => {
            setListening(false);
            recognitionRef.current = null;
        };
        recognition.onerror = (event) => {
            setListening(false);
            recognitionRef.current = null;
            if (event.error !== "no-speech" && event.error !== "aborted") {
                setError("Voice input unavailable — please type your question.");
            }
        };
        recognition.onresult = (event) => {
            if (voiceSubmittedRef.current) return;

            let interimTranscript = "";
            let finalTranscript = "";

            for (let i = event.resultIndex; i < event.results.length; i++) {
                const res = event.results[i];
                const piece = res?.[0]?.transcript || "";
                if (res.isFinal) {
                    finalTranscript += piece;
                } else {
                    interimTranscript += piece;
                }
            }

            if (finalTranscript.trim()) {
                // Single-shot lock: stop mic immediately and send ONE clean request
                voiceSubmittedRef.current = true;
                try {
                    recognition.stop();
                } catch {
                    // ignore
                }
                const clean = finalTranscript.trim();
                setQuestion(clean);
                submitQuestion(clean);
            } else if (interimTranscript.trim()) {
                setQuestion(interimTranscript.trim());
            }
        };

        recognitionRef.current = recognition;
        try {
            recognition.start();
        } catch {
            setListening(false);
            recognitionRef.current = null;
        }
    }

    return (
        <section
            aria-label="Ask the Match AI"
            className="flex h-[28rem] flex-col rounded-2xl border border-zinc-800 bg-zinc-900/75"
        >
            <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
                <div>
                    <h2 className="text-sm font-bold text-white">Ask the Match</h2>
                    <p className="text-[10px] text-zinc-500">
                        Public Q&amp;A grounded strictly in stored match data
                    </p>
                </div>
                {speechSupported && (
                    <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-[10px] text-zinc-400">
                        Voice ready
                    </span>
                )}
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
                {history.length === 0 ? (
                    <div className="space-y-3 pt-2">
                        <p className="text-xs text-zinc-400">
                            Try asking (or tap the mic on supported browsers):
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

                {listening && (
                    <div className="flex items-center gap-2 text-[11px] text-red-300">
                        <span className="h-2 w-2 rounded-full bg-red-400 animate-pulse" />
                        <span>Listening... speak one question</span>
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
                {speechSupported && (
                    <button
                        type="button"
                        onClick={toggleVoiceInput}
                        disabled={asking}
                        aria-label={listening ? "Stop voice input" : "Ask using voice"}
                        title={listening ? "Stop listening" : "Ask using voice"}
                        className={`shrink-0 rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                            listening
                                ? "border-red-500 bg-red-500/20 text-red-200 animate-pulse"
                                : "border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-emerald-500/60 hover:text-emerald-200"
                        }`}
                    >
                        {listening ? "Stop" : "Mic"}
                    </button>
                )}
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
