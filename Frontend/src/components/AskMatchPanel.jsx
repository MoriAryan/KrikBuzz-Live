import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../lib/api.js";

const SUGGESTED_QUESTIONS = [
    "Who is the top scorer?",
    "Top wicket-taker?",
    "Last over recap?",
    "Current run rate?",
];

function getSpeechRecognitionCtor() {
    if (typeof window === "undefined") return null;
    return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function MicIcon() {
    return (
        <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <rect x="9" y="2.5" width="6" height="11" rx="3" />
            <path d="M5.5 11a6.5 6.5 0 0 0 13 0" />
            <line x1="12" y1="17.5" x2="12" y2="21.5" />
            <line x1="8.5" y1="21.5" x2="15.5" y2="21.5" />
        </svg>
    );
}

function StopSquareIcon() {
    return (
        <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
        >
            <rect x="6" y="6" width="12" height="12" rx="2.5" />
        </svg>
    );
}

export function AskMatchPanel({
    matchId,
    history = [],
    onAddEntry,
    onClose = null,
}) {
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
            // Clipboard unavailable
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
            className="kb-panel flex h-[29rem] flex-col overflow-hidden rounded-2xl lg:h-[31rem]"
        >
            <div className="flex items-center justify-between gap-2 border-b border-kb-border px-4 py-3">
                <div>
                    <div className="flex items-center gap-2">
                        <h2 className="font-display text-lg font-bold leading-none tracking-tight text-kb-ink">
                            Ask the Scorer
                        </h2>
                        <span className="rounded-full border border-kb-turf/40 bg-kb-turf-soft px-2 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-kb-turf">
                            Live Facts
                        </span>
                    </div>
                    <p className="mt-0.5 font-mono text-[9.5px] text-kb-muted">
                        Reads saved balls only — zero guesswork
                    </p>
                </div>
                {onClose && (
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close Ask the Scorer"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-kb-border text-kb-muted transition hover:border-kb-border-strong hover:text-kb-ink"
                    >
                        ×
                    </button>
                )}
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
                {history.length === 0 ? (
                    <div className="space-y-3 pt-1">
                        <p className="text-xs leading-relaxed text-kb-muted">
                            Forgot who's got the most wickets? Ask — I only read the scorecard, no wild guesses.
                        </p>
                        <div className="flex flex-wrap gap-2">
                            {SUGGESTED_QUESTIONS.map((q) => (
                                <button
                                    key={q}
                                    type="button"
                                    disabled={asking}
                                    onClick={() => submitQuestion(q)}
                                    className="rounded-full border border-kb-border bg-kb-elevated/55 px-3 py-1.5 text-xs font-medium text-kb-ink-soft transition hover:border-kb-turf hover:bg-kb-turf-soft hover:text-kb-turf active:scale-95 disabled:opacity-50"
                                >
                                    {q}
                                </button>
                            ))}
                        </div>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {history.map((item) => (
                            <article key={item.id} className="space-y-1.5">
                                <div className="flex justify-end">
                                    <p className="max-w-[86%] rounded-2xl rounded-br-sm bg-kb-elevated px-3.5 py-2 text-xs font-semibold text-kb-ink">
                                        {item.question}
                                    </p>
                                </div>
                                <div className="rounded-2xl rounded-bl-sm border border-kb-turf/30 bg-kb-turf-soft/65 p-3">
                                    <p className="text-xs leading-relaxed text-kb-ink sm:text-[13px]">
                                        {item.answer}
                                    </p>
                                    <div className="mt-1.5 flex justify-end">
                                        <button
                                            type="button"
                                            onClick={() => handleCopy(item)}
                                            className="rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold text-kb-turf transition hover:bg-kb-turf/15"
                                        >
                                            {copiedId === item.id ? "Copied" : "Copy"}
                                        </button>
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                )}

                {asking && (
                    <div className="flex items-center gap-2 font-mono text-[11px] text-kb-muted">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-kb-turf" />
                        <span>Checking saved scorecard...</span>
                    </div>
                )}
            </div>

            {/* Live listening banner (especially intuitive on mobile!) */}
            {listening && (
                <div
                    role="status"
                    className="mx-3 mb-2 flex items-center justify-between gap-2 rounded-full border border-kb-cherry/45 bg-kb-cherry-soft px-3.5 py-1.5 text-[11px] font-semibold text-kb-cherry"
                >
                    <span className="flex items-center gap-2">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-kb-cherry" />
                        Listening... ask one question
                    </span>
                    <button
                        type="button"
                        onClick={toggleVoiceInput}
                        className="underline"
                    >
                        Stop
                    </button>
                </div>
            )}

            {error && (
                <p
                    role="alert"
                    className="mx-3 mb-2 rounded-xl border border-kb-cherry/40 bg-kb-cherry-soft px-3 py-2 text-[11px] text-kb-cherry"
                >
                    {error}
                </p>
            )}

            <form
                onSubmit={handleSubmit}
                className="border-t border-kb-border bg-kb-canvas/60 p-3"
            >
                <div className="flex items-center gap-1.5 rounded-full border border-kb-border bg-kb-surface p-1 pl-3.5 focus-within:border-kb-turf">
                    <label htmlFor="ask-input" className="sr-only">
                        Ask a question about this match
                    </label>
                    <input
                        id="ask-input"
                        type="text"
                        maxLength={300}
                        value={question}
                        onChange={(e) => setQuestion(e.target.value)}
                        placeholder={
                            listening ? "Speak now..." : "Ask score, scorer, extras..."
                        }
                        className="min-w-0 flex-1 bg-transparent py-1.5 text-xs text-kb-ink placeholder-kb-muted/70 focus:outline-none"
                    />
                    {speechSupported && (
                        <button
                            type="button"
                            onClick={toggleVoiceInput}
                            disabled={asking}
                            aria-label={
                                listening ? "Stop voice input" : "Ask using microphone"
                            }
                            aria-pressed={listening}
                            title={listening ? "Stop listening" : "Speak a question"}
                            className={`group relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition active:scale-95 ${
                                listening
                                    ? "border-kb-cherry bg-kb-cherry-solid text-white"
                                    : "border-kb-border bg-kb-elevated text-kb-ink-soft hover:border-kb-turf hover:bg-kb-turf-soft hover:text-kb-turf"
                            }`}
                        >
                            {listening && (
                                <span
                                    aria-hidden="true"
                                    className="kb-mic-ring pointer-events-none absolute inset-0 rounded-full border border-kb-cherry"
                                />
                            )}
                            {listening ? <StopSquareIcon /> : <MicIcon />}
                        </button>
                    )}
                    <button
                        type="submit"
                        disabled={asking || !question.trim()}
                        className="shrink-0 rounded-full bg-kb-turf px-3.5 py-1.5 text-xs font-bold text-kb-turf-ink transition hover:bg-kb-turf-strong active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        Ask
                    </button>
                </div>
            </form>
        </section>
    );
}
