import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export function LoginPage() {
    const { login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const redirectTo = location.state?.from || "/";

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");
        setSubmitting(true);

        try {
            await login({ email, password });
            navigate(redirectTo, { replace: true });
        } catch (err) {
            setError(err.message || "Could not log in");
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <main className="mx-auto flex min-h-[calc(100vh-57px)] max-w-md items-center px-4 py-10">
            <section className="w-full rounded-2xl border border-zinc-800 bg-zinc-900/80 p-6 shadow-xl">
                <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
                    Welcome back
                </p>
                <h1 className="mt-1 text-2xl font-bold text-white">
                    Log in to KrikBuzz Live
                </h1>
                <p className="mt-1 text-sm text-zinc-400">
                    Join predictions, fan chat, and live match moments.
                </p>

                {error && (
                    <div
                        role="alert"
                        className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300"
                    >
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                    <div>
                        <label
                            htmlFor="login-email"
                            className="block text-xs font-medium uppercase tracking-wide text-zinc-400"
                        >
                            Email
                        </label>
                        <input
                            id="login-email"
                            type="email"
                            required
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="fan@krikbuzz.live"
                            className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="login-password"
                            className="block text-xs font-medium uppercase tracking-wide text-zinc-400"
                        >
                            Password
                        </label>
                        <input
                            id="login-password"
                            type="password"
                            required
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={submitting}
                        className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {submitting ? "Logging in..." : "Log in"}
                    </button>
                </form>

                <p className="mt-5 text-center text-sm text-zinc-400">
                    New to KrikBuzz?{" "}
                    <Link
                        to="/signup"
                        className="font-medium text-emerald-400 hover:text-emerald-300"
                    >
                        Create an account
                    </Link>
                </p>
            </section>
        </main>
    );
}
