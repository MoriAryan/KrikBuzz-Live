import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { apiFetch } from "../lib/api.js";
import { useAuth } from "../context/AuthContext.jsx";

function formatTime(isoString) {
    if (!isoString) return "";
    try {
        return new Date(isoString).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
        });
    } catch {
        return "";
    }
}

export function ChatPanel({ matchId, messages = [], onMessageSent }) {
    const { user, isAuthenticated } = useAuth();
    const location = useLocation();

    const [text, setText] = useState("");
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");
    const [errorType, setErrorType] = useState(""); // "moderation" | "ratelimit" | "generic"
    const bottomRef = useRef(null);

    // Keep latest message visible without jumping the whole page
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, [messages.length]);

    async function handleSubmit(event) {
        event.preventDefault();
        const trimmed = text.trim();
        if (!trimmed || sending) return;

        setSending(true);
        setError("");
        setErrorType("");

        try {
            const created = await apiFetch(`/api/matches/${matchId}/chat`, {
                method: "POST",
                body: JSON.stringify({ text: trimmed }),
            });
            setText("");
            onMessageSent?.(created);
        } catch (err) {
            setError(err.message || "Could not send message");
            if (err.status === 422) setErrorType("moderation");
            else if (err.status === 429) setErrorType("ratelimit");
            else setErrorType("generic");
        } finally {
            setSending(false);
        }
    }

    return (
        <section
            aria-label="Fan chat"
            className="flex h-[28rem] flex-col rounded-2xl border border-zinc-800 bg-zinc-900/75"
        >
            <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
                <div>
                    <h2 className="text-sm font-bold text-white">Fan Chat</h2>
                    <p className="text-[10px] text-zinc-500">
                        Max 5 messages / 10s · AI moderated
                    </p>
                </div>
                <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-[10px] font-medium tabular-nums text-zinc-400">
                    {messages.length} msgs
                </span>
            </div>

            {/* Messages list */}
            <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-3">
                {messages.length === 0 ? (
                    <div className="flex h-full items-center justify-center text-center">
                        <div>
                            <p className="text-xs font-medium text-zinc-300">
                                Quiet in the stands...
                            </p>
                            <p className="mt-1 text-[11px] text-zinc-500">
                                Kick off the match banter with the first message!
                            </p>
                        </div>
                    </div>
                ) : (
                    messages.map((msg) => {
                        const isMine =
                            user && String(msg.userId) === String(user._id);
                        return (
                            <div
                                key={msg._id}
                                className={`flex flex-col ${
                                    isMine ? "items-end" : "items-start"
                                }`}
                            >
                                <div className="mb-0.5 flex items-center gap-1.5 text-[10px] text-zinc-500">
                                    <span className="font-medium text-zinc-400">
                                        {isMine ? "You" : msg.userName}
                                    </span>
                                    <span>{formatTime(msg.createdAt)}</span>
                                </div>
                                <div
                                    className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed break-words ${
                                        isMine
                                            ? "rounded-tr-sm bg-emerald-600/25 border border-emerald-500/35 text-emerald-50"
                                            : "rounded-tl-sm bg-zinc-950/80 border border-zinc-800 text-zinc-200"
                                    }`}
                                >
                                    {msg.text}
                                </div>
                            </div>
                        );
                    })
                )}
                <div ref={bottomRef} />
            </div>

            {/* Error banner */}
            {error && (
                <div
                    role="alert"
                    className={`mx-3 mb-2 rounded-xl border px-3 py-2 text-[11px] ${
                        errorType === "moderation"
                            ? "border-red-500/40 bg-red-500/15 text-red-200"
                            : errorType === "ratelimit"
                              ? "border-amber-500/40 bg-amber-500/15 text-amber-200"
                              : "border-zinc-700 bg-zinc-800 text-zinc-200"
                    }`}
                >
                    <strong className="mr-1 uppercase">
                        {errorType === "moderation"
                            ? "Blocked:"
                            : errorType === "ratelimit"
                              ? "Slow down:"
                              : "Error:"}
                    </strong>
                    {error}
                </div>
            )}

            {/* Composer */}
            <div className="border-t border-zinc-800 p-3">
                {isAuthenticated ? (
                    <form onSubmit={handleSubmit} className="flex items-center gap-2">
                        <label htmlFor="chat-input" className="sr-only">
                            Chat message
                        </label>
                        <input
                            id="chat-input"
                            type="text"
                            maxLength={500}
                            value={text}
                            onChange={(e) => setText(e.target.value)}
                            placeholder="React to the match..."
                            className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                        />
                        <button
                            type="submit"
                            disabled={sending || !text.trim()}
                            className="shrink-0 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {sending ? "..." : "Send"}
                        </button>
                    </form>
                ) : (
                    <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                        <span>Log in to join the match chat.</span>
                        <Link
                            to="/login"
                            state={{ from: location.pathname }}
                            className="shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-500"
                        >
                            Log in
                        </Link>
                    </div>
                )}
            </div>
        </section>
    );
}
