import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export function Navbar() {
    const { user, loading, logout } = useAuth();
    const navigate = useNavigate();

    async function handleLogout() {
        await logout();
        navigate("/");
    }

    return (
        <header className="sticky top-0 z-20 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur">
            <nav className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
                <Link
                    to="/"
                    className="flex items-center gap-2 text-lg font-bold tracking-tight text-white"
                >
                    <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-400" />
                    <span>
                        KrikBuzz <span className="text-emerald-400">Live</span>
                    </span>
                </Link>

                <div className="flex items-center gap-3 text-sm">
                    {loading ? (
                        <span className="text-xs text-zinc-500">
                            Loading...
                        </span>
                    ) : user ? (
                        <>
                            <div className="hidden items-center gap-2 sm:flex">
                                <span className="text-zinc-200 font-medium">
                                    {user.name}
                                </span>
                                <span
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                                        user.role === "admin"
                                            ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                                            : "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                                    }`}
                                >
                                    {user.role}
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={handleLogout}
                                className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-500 hover:text-white"
                            >
                                Log out
                            </button>
                        </>
                    ) : (
                        <>
                            <Link
                                to="/login"
                                className="rounded-lg px-3 py-1.5 text-zinc-300 transition hover:text-white"
                            >
                                Log in
                            </Link>
                            <Link
                                to="/signup"
                                className="rounded-lg bg-emerald-600 px-3.5 py-1.5 font-semibold text-white transition hover:bg-emerald-500"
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
