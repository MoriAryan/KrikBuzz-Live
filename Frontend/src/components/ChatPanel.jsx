import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { apiFetch } from "../lib/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { AVATAR_OPTIONS, Avatar } from "./Avatar.jsx";

const QUICK_REACTIONS = ["Shot!", "What a ball", "Gone!", "Crucial over"];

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

function SendArrowIcon() {
    return (
        <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <line x1="22" y1="2" x2="11" y2="13" />
            <polygon points="22 2 15 22 11 13 2 9 22 2" />
        </svg>
    );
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

    async function sendText(raw) {
        const trimmed = String(raw || "").trim();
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

    function handleSubmit(event) {
        event.preventDefault();
        sendText(text);
    }

    return (
        <section
            aria-label="Fan chat"
            className="kb-panel flex h-[29rem] flex-col overflow-hidden rounded-2xl lg:h-[31rem]"
        >
            {/* Terrace header */}
            <div className="flex items-center justify-between border-b border-kb-border px-4 py-3">
                <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-kb-turf" />
                    <div>
                        <h2 className="font-display text-lg font-bold leading-none tracking-tight text-kb-ink">
                            Fan Terrace
                        </h2>
                        <p className="mt-0.5 font-mono text-[9.5px] text-kb-muted">
                            Live crowd · Moderated
                        </p>
                    </div>
                </div>
                <span className="kb-tabular rounded-full bg-kb-elevated px-2.5 py-0.5 font-mono text-[10px] font-semibold text-kb-muted">
                    {messages.length}
                </span>
            </div>

            {/* Warm asymmetric conversation bubbles */}
            <div className="flex-1 space-y-2.5 overflow-y-auto px-3.5 py-3.5">
                {messages.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                        <p className="font-display text-lg font-bold text-kb-ink">
                            Quiet in the stands
                        </p>
                        <p className="mt-1 max-w-[220px] text-xs text-kb-muted">
                            Drop the first shout on the match — reaction pills below work in one tap.
                        </p>
                    </div>
                ) : (
                    messages.map((msg, idx) => {
                        const isMine =
                            user && String(msg.userId) === String(user._id);
                        const prev = messages[idx - 1];
                        const sameAuthor =
                            prev && String(prev.userId) === String(msg.userId);
                        const avatarId = isMine
                            ? user?.avatar || "turf-crease"
                            : msg.userAvatar ||
                              getFallbackAvatar(msg.userId || msg.userName);

                        return (
                            <div
                                key={msg._id}
                                className={`flex items-end gap-2 ${
                                    isMine ? "flex-row-reverse" : "flex-row"
                                } ${sameAuthor ? "!mt-1" : "mt-2.5"}`}
                            >
                                <div className="w-7 shrink-0">
                                    {!sameAuthor && (
                                        <Avatar
                                            avatarId={avatarId}
                                            name={
                                                isMine
                                                    ? user?.name || "You"
                                                    : msg.userName
                                            }
                                            size={28}
                                        />
                                    )}
                                </div>

                                <div
                                    className={`flex max-w-[82%] flex-col ${
                                        isMine ? "items-end" : "items-start"
                                    }`}
                                >
                                    {!sameAuthor && (
                                        <div className="mb-1 flex items-center gap-1.5 px-1">
                                            <span className="text-[10.5px] font-bold text-kb-ink-soft">
                                                {isMine ? "You" : msg.userName}
                                            </span>
                                            <span className="kb-tabular font-mono text-[9.5px] text-kb-muted">
                                                {formatTime(msg.createdAt)}
                                            </span>
                                        </div>
                                    )}
                                    <p
                                        className={`break-words px-3.5 py-2 text-xs leading-relaxed sm:text-[13px] ${
                                            isMine
                                                ? "rounded-2xl rounded-br-sm bg-kb-turf font-medium text-kb-turf-ink"
                                                : "rounded-2xl rounded-bl-sm border border-kb-border bg-kb-elevated/70 text-kb-ink"
                                        }`}
                                    >
                                        {msg.text}
                                    </p>
                                </div>
                            </div>
                        );
                    })
                )}
                <div ref={bottomRef} />
            </div>

            {error && (
                <div
                    role="alert"
                    className={`mx-3 mb-2 rounded-xl border px-3 py-2 text-[11px] ${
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
                              ? "Hold on:"
                              : "Error:"}
                    </strong>
                    {error}
                </div>
            )}

            {/* One-tap text reaction pills + rounded composer */}
            <div className="space-y-2 border-t border-kb-border bg-kb-canvas/60 p-3">
                {isAuthenticated ? (
                    <>
                        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                            {QUICK_REACTIONS.map((label) => (
                                <button
                                    key={label}
                                    type="button"
                                    disabled={sending}
                                    onClick={() => sendText(label)}
                                    className="shrink-0 rounded-full border border-kb-border bg-kb-surface px-2.5 py-1 text-[11px] font-semibold text-kb-ink-soft transition hover:border-kb-turf hover:bg-kb-turf-soft hover:text-kb-turf active:scale-95 disabled:opacity-50"
                                >
                                    {label}
                                </button>
                            ))}
                        </div>

                        <form
                            onSubmit={handleSubmit}
                            className="flex items-center gap-2 rounded-full border border-kb-border bg-kb-surface p-1 pl-3.5 focus-within:border-kb-turf"
                        >
                            <label htmlFor="chat-input" className="sr-only">
                                Chat message
                            </label>
                            <input
                                id="chat-input"
                                type="text"
                                maxLength={500}
                                value={text}
                                onChange={(e) => setText(e.target.value)}
                                placeholder="Say something to the crowd..."
                                className="min-w-0 flex-1 bg-transparent py-1.5 text-xs text-kb-ink placeholder-kb-muted/70 focus:outline-none"
                            />
                            <span className="kb-tabular hidden font-mono text-[9.5px] text-kb-muted sm:inline">
                                {text.length}/500
                            </span>
                            <button
                                type="submit"
                                disabled={sending || !text.trim()}
                                aria-label="Send message"
                                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-kb-turf text-kb-turf-ink transition hover:bg-kb-turf-strong active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                <SendArrowIcon />
                            </button>
                        </form>
                    </>
                ) : (
                    <div className="flex items-center justify-between gap-2 text-xs text-kb-muted">
                        <span>Log in to join the stand chat.</span>
                        <Link
                            to="/login"
                            state={{ from: location.pathname }}
                            className="shrink-0 rounded-full bg-kb-turf px-3.5 py-1.5 text-xs font-bold text-kb-turf-ink transition hover:bg-kb-turf-strong"
                        >
                            Log in
                        </Link>
                    </div>
                )}
            </div>
        </section>
    );
}
