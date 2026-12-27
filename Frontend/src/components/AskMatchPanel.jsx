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

function MicWaveformIcon({ listening }) {
    return (
        <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
        >
            <line x1="4" y1={listening ? "8" : "10"} x2="4" y2={listening ? "16" : "14"} />
            <line x1="8" y1={listening ? "5" : "8"} x2="8" y2={listening ? "19" : "16"} />
            <line x1="12" y1="4" x2="12" y2="20" />
            <line x1="16" y1={listening ? "6" : "9"} x2="16" y2={listening ? "18" : "15"} />
            <line x1="20" y1={listening ? "9" : "11"} x2="20" y2={listening ? "15" : "13"} />
        </svg>
    );
}

export function AskMatchPanel({ matchId, history = [], onAddEntry }) {
    const [question, setQuestion] = useState("");
    const [asking, setAsking] = useState(false);
    const [listening, setListening] = useState(false);
    const [copiedId, setCopiedId] = useState(null);
    const [error, setError] = useState("");

    const recognitionRef = useRef(null);
    const askingRef = useRef(false);
    const voiceSubmittedRef = useRef(false);
    const lastSubmitRef = useRef({ text: "", at: 0 });
    const copyTimerRef = useRef(null);

    const speechSupported = Boolean(getSpeechRecognitionCtor());

    useEffect(() => {
        return () => {
            recognitionRef.current?.abort?.();
            if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
        };
    }, []);

    async function handleCopy(item) {
        try {
            await navigator.clipboard.writeText(item.answer);
            setCopiedId(item.id);
            if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
            copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 1600);
        } catch {
            // Clipboard unavailable in restricted context
        }
    }

    async function submitQuestion(rawText) {
        const trimmed = String(rawText || "").trim();
        if (!trimmed || askingRef.current) return;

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
            aria-label="Ask the Match stats assistant"
            className="kb-card flex h-[30rem] flex-col overflow-hidden rounded-lg"
        >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-kb-border bg-kb-elevated/45 px-4 py-3">
                <div>
                    <div className="flex items-center gap-2">
                        <h2 className="font-display text-lg font-bold leading-none tracking-tight text-kb-ink">
                            Ask the Match
                        </h2>
                        <span className="border border-kb-turf/40 bg-kb-turf-soft px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-kb-turf">
                            Grounded Stats
                        </span>
                    </div>
                    <p className="mt-1 font-mono text-[10px] text-kb-muted">
                        Answers strictly from stored match deliveries — never invents future scores
                    </p>
                </div>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {history.length === 0 ? (
                    <div className="space-y-4">
                        <p className="text-xs leading-relaxed text-kb-muted">
                            Ask a factual question about the current innings, players, extras, or last over:
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2">
                            {SUGGESTED_QUESTIONS.map((q) => (
                                <button
                                    key={q}
                                    type="button"
                                    disabled={asking}
                                    onClick={() => submitQuestion(q)}
                                    className="rounded-md border border-kb-border bg-kb-canvas/70 px-3 py-2.5 text-left text-xs font-medium text-kb-ink-soft transition hover:border-kb-turf hover:text-kb-ink disabled:opacity-50"
                                >
                                    {q}
                                </button>
                            ))}
                        </div>
                    </div>
                ) : (
                    <div className="divide-y divide-kb-border rounded-md border border-kb-border bg-kb-canvas/45">
                        {history.map((item) => (
                            <article key={item.id} className="space-y-2 p-3.5">
                                <div className="flex items-start gap-2.5">
                                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-sm border border-kb-border-strong bg-kb-elevated font-mono text-[10px] font-bold text-kb-ink">
                                        Q
                                    </span>
                                    <p className="text-xs font-semibold text-kb-ink">
                                        {item.question}
                                    </p>
                                </div>
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-start gap-2.5">
                                        <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-sm border border-kb-turf/45 bg-kb-turf-soft font-mono text-[10px] font-bold text-kb-turf">
                                            A
                                        </span>
                                        <p className="text-xs leading-relaxed text-kb-ink-soft sm:text-[13px]">
                                            {item.answer}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleCopy(item)}
                                        className="shrink-0 rounded-sm border border-kb-border px-2 py-0.5 font-mono text-[10px] text-kb-muted transition hover:border-kb-border-strong hover:text-kb-ink"
                                    >
                                        {copiedId === item.id ? "Copied" : "Copy"}
                                    </button>
                                </div>
                            </article>
                        ))}
                    </div>
                )}

                {asking && (
                    <div className="flex items-center gap-2 font-mono text-[11px] text-kb-muted">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-kb-turf" />
                        <span>Querying match ledger...</span>
                    </div>
                )}

                {listening && (
                    <div className="flex items-center gap-2 font-mono text-[11px] text-kb-cherry">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-kb-cherry" />
                        <span>Listening — ask one question</span>
                    </div>
                )}
            </div>

            {error && (
                <p
                    role="alert"
                    className="mx-3 mb-2 rounded-md border border-kb-cherry/40 bg-kb-cherry-soft px-3 py-2 text-[11px] text-kb-cherry"
                >
                    {error}
                </p>
            )}

            <form
                onSubmit={handleSubmit}
                className="flex items-center gap-2 border-t border-kb-border bg-kb-canvas/55 p-3"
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
                    className="flex-1 rounded-md border border-kb-border bg-kb-surface px-3 py-2 text-xs text-kb-ink placeholder-kb-muted/65 focus:border-kb-turf focus:outline-none"
                />
                {speechSupported && (
                    <button
                        type="button"
                        onClick={toggleVoiceInput}
                        disabled={asking}
                        aria-label={listening ? "Stop voice input" : "Ask using voice"}
                        title={listening ? "Stop listening" : "Ask using voice"}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-2 font-mono text-[11px] font-semibold transition ${
                            listening
                                ? "border-kb-cherry bg-kb-cherry-soft text-kb-cherry"
                                : "border-kb-border bg-kb-surface text-kb-muted hover:border-kb-turf hover:text-kb-ink"
                        }`}
                    >
                        <MicWaveformIcon listening={listening} />
                        <span className="hidden sm:inline">
                            {listening ? "Stop" : "Voice"}
                        </span>
                    </button>
                )}
                <button
                    type="submit"
                    disabled={asking || !question.trim()}
                    className="shrink-0 rounded-md bg-kb-turf px-3.5 py-2 text-xs font-bold text-kb-turf-ink transition hover:bg-kb-turf-strong disabled:cursor-not-allowed disabled:opacity-50"
                >
                    Ask
                </button>
            </form>
        </section>
    );
}
