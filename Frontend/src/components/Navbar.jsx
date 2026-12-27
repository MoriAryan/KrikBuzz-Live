import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useTheme } from "../context/ThemeContext.jsx";
import { BrandLogo } from "./BrandLogo.jsx";
import { Avatar } from "./Avatar.jsx";

function ThemeToggleIcon({ resolvedTheme }) {
    if (resolvedTheme === "dark") {
        return (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="4.5" />
                <line x1="12" y1="2.5" x2="12" y2="5" />
                <line x1="12" y1="19" x2="12" y2="21.5" />
                <line x1="2.5" y1="12" x2="5" y2="12" />
                <line x1="19" y1="12" x2="21.5" y2="12" />
                <line x1="5.3" y1="5.3" x2="7.1" y2="7.1" />
                <line x1="16.9" y1="16.9" x2="18.7" y2="18.7" />
                <line x1="18.7" y1="5.3" x2="16.9" y2="7.1" />
                <line x1="7.1" y1="16.9" x2="5.3" y2="18.7" />
            </svg>
        );
    }

    return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z" />
        </svg>
    );
}

export function Navbar() {
    const { user, loading, logout } = useAuth();
    const { resolvedTheme, toggleTheme } = useTheme();
    const navigate = useNavigate();

    async function handleLogout() {
        await logout();
        navigate("/");
    }

    return (
        <header className="sticky top-0 z-20 border-b border-kb-border bg-kb-canvas/95 backdrop-blur-sm">
            <nav className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
                <Link
                    to="/"
                    aria-label="KrikBuzz Live home"
                    className="inline-flex items-center rounded-sm transition hover:opacity-90"
                >
                    <BrandLogo size="sm" showTag />
                </Link>

                <div className="flex items-center gap-2 sm:gap-3 text-sm">
                    <button
                        type="button"
                        onClick={toggleTheme}
                        aria-label={`Switch to ${resolvedTheme === "dark" ? "light" : "dark"} mode`}
                        title={`Switch to ${resolvedTheme === "dark" ? "light" : "dark"} mode`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-kb-border bg-kb-surface text-kb-muted transition hover:border-kb-border-strong hover:text-kb-ink active:scale-95"
                    >
                        <ThemeToggleIcon resolvedTheme={resolvedTheme} />
                    </button>

                    {loading ? (
                        <span className="font-mono text-[11px] uppercase tracking-wider text-kb-muted">
                            Sync
                        </span>
                    ) : user ? (
                        <>
                            <Link
                                to="/profile"
                                className="inline-flex items-center gap-2 rounded-full border border-kb-border bg-kb-surface py-0.5 pl-1 pr-2.5 text-kb-ink transition hover:border-kb-border-strong"
                            >
                                <Avatar
                                    avatarId={user.avatar || "turf-crease"}
                                    name={user.name}
                                    size={24}
                                />
                                <span className="hidden max-w-[120px] truncate text-xs font-semibold sm:inline">
                                    {user.name}
                                </span>
                                {user.role === "admin" && (
                                    <span className="hidden border border-kb-amber/40 bg-kb-amber-soft px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-kb-amber sm:inline">
                                        Admin
                                    </span>
                                )}
                            </Link>
                            <button
                                type="button"
                                onClick={handleLogout}
                                className="rounded-full border border-kb-border px-3 py-1.5 text-xs font-semibold text-kb-muted transition hover:border-kb-border-strong hover:text-kb-ink"
                            >
                                Log out
                            </button>
                        </>
                    ) : (
                        <>
                            <Link
                                to="/login"
                                className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-kb-ink-soft transition hover:text-kb-ink"
                            >
                                Log in
                            </Link>
                            <Link
                                to="/signup"
                                className="rounded-full bg-kb-turf px-3.5 py-1.5 text-xs font-bold text-kb-turf-ink transition hover:bg-kb-turf-strong"
                            >
                                Sign up
                            </Link>
                        </>
                    )}
                </div>
            </nav>
        </header>
    );
}
