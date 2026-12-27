import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { apiFetch } from "../lib/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { AVATAR_OPTIONS, Avatar } from "./Avatar.jsx";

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

function getFallbackAvatar(seed = "") {
    let hash = 0;
    const str = String(seed);
    for (let i = 0; i < str.length; i++) {
        hash = (hash * 31 + str.charCodeAt(i)) % AVATAR_OPTIONS.length;
    }
    return AVATAR_OPTIONS[hash]?.id || "turf-crease";
}

export function ChatPanel({ matchId, messages = [], onMessageSent }) {
    const { user, isAuthenticated } = useAuth();
    const location = useLocation();

    const [text, setText] = useState("");
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");
    const [errorType, setErrorType] = useState("");
    const bottomRef = useRef(null);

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
            className="kb-card flex h-[30rem] flex-col overflow-hidden rounded-lg"
        >
            <div className="flex items-center justify-between border-b border-kb-border bg-kb-elevated/45 px-4 py-3">
                <div>
                    <h2 className="font-display text-lg font-bold leading-none tracking-tight text-kb-ink">
                        Fan Chat
                    </h2>
                    <p className="mt-1 font-mono text-[10px] text-kb-muted">
                        5 msgs / 10s · Automated moderation active
                    </p>
                </div>
                <span className="kb-tabular rounded-sm border border-kb-border bg-kb-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-kb-muted">
                    {messages.length} lines
                </span>
            </div>

            {/* Editorial transcript feed */}
            <div className="flex-1 overflow-y-auto">
                {messages.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                        <p className="text-sm font-semibold text-kb-ink">
                            Quiet in the stands
                        </p>
                        <p className="mt-1 max-w-xs text-xs text-kb-muted">
                            Start the match thread with your take on the pitch, the chase, or that last over.
                        </p>
                    </div>
                ) : (
                    <div className="divide-y divide-kb-border/70">
                        {messages.map((msg, idx) => {
                            const isMine =
                                user && String(msg.userId) === String(user._id);
                            const prev = messages[idx - 1];
                            const sameAuthor =
                                prev && String(prev.userId) === String(msg.userId);
                            const avatarId = isMine
                                ? user?.avatar || "turf-crease"
                                : msg.userAvatar || getFallbackAvatar(msg.userId || msg.userName);

                            return (
                                <article
                                    key={msg._id}
                                    className={`flex gap-3 px-4 transition ${
                                        sameAuthor ? "py-1.5" : "py-3"
                                    } ${
                                        isMine
                                            ? "border-l-2 border-l-kb-turf bg-kb-turf-soft/30"
                                            : "hover:bg-kb-elevated/30"
                                    }`}
                                >
                                    <div className="w-7 shrink-0">
                                        {!sameAuthor && (
                                            <Avatar
                                                avatarId={avatarId}
                                                name={isMine ? user?.name || "You" : msg.userName}
                                                size={28}
                                            />
                                        )}
                                    </div>

                                    <div className="min-w-0 flex-1">
                                        {!sameAuthor && (
                                            <div className="mb-0.5 flex items-baseline justify-between gap-2">
                                                <span className="truncate text-xs font-bold text-kb-ink">
                                                    {isMine ? "You" : msg.userName}
                                                </span>
                                                <span className="kb-tabular shrink-0 font-mono text-[10px] text-kb-muted">
                                                    {formatTime(msg.createdAt)}
                                                </span>
                                            </div>
                                        )}
                                        <p className="break-words text-xs leading-relaxed text-kb-ink-soft sm:text-[13px]">
                                            {msg.text}
                                        </p>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}
                <div ref={bottomRef} />
            </div>

            {error && (
                <div
                    role="alert"
                    className={`mx-3 mb-2 rounded-md border px-3 py-2 text-[11px] ${
                        errorType === "moderation"
                            ? "border-kb-cherry/45 bg-kb-cherry-soft text-kb-cherry"
                            : errorType === "ratelimit"
                              ? "border-kb-amber/45 bg-kb-amber-soft text-kb-amber"
                              : "border-kb-border bg-kb-elevated text-kb-ink"
                    }`}
                >
                    <strong className="mr-1 font-mono uppercase">
                        {errorType === "moderation"
                            ? "Blocked:"
                            : errorType === "ratelimit"
                              ? "Rate limit:"
                              : "Error:"}
                    </strong>
                    {error}
                </div>
            )}

            <div className="border-t border-kb-border bg-kb-canvas/55 p-3">
                {isAuthenticated ? (
                    <form onSubmit={handleSubmit} className="space-y-1.5">
                        <div className="flex items-center gap-2">
                            <label htmlFor="chat-input" className="sr-only">
                                Chat message
                            </label>
                            <input
                                id="chat-input"
                                type="text"
                                maxLength={500}
                                value={text}
                                onChange={(e) => setText(e.target.value)}
                                placeholder="Post a reaction to the match..."
                                className="flex-1 rounded-md border border-kb-border bg-kb-surface px-3 py-2 text-xs text-kb-ink placeholder-kb-muted/65 focus:border-kb-turf focus:outline-none"
                            />
                            <button
                                type="submit"
                                disabled={sending || !text.trim()}
                                className="shrink-0 rounded-md bg-kb-turf px-3.5 py-2 text-xs font-bold text-kb-turf-ink transition hover:bg-kb-turf-strong disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {sending ? "Sending" : "Post"}
                            </button>
                        </div>
                        <div className="flex justify-end">
                            <span className="kb-tabular font-mono text-[10px] text-kb-muted">
                                {text.length}/500
                            </span>
                        </div>
                    </form>
                ) : (
                    <div className="flex items-center justify-between gap-2 text-xs text-kb-muted">
                        <span>Log in to join the match thread.</span>
                        <Link
                            to="/login"
                            state={{ from: location.pathname }}
                            className="shrink-0 rounded-md bg-kb-turf px-3 py-1.5 text-xs font-bold text-kb-turf-ink transition hover:bg-kb-turf-strong"
                        >
                            Log in
                        </Link>
                    </div>
                )}
            </div>
        </section>
    );
}
