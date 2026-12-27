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
        <main className="mx-auto flex min-h-[calc(100vh-58px)] max-w-md items-center px-4 py-10">
            <section className="kb-card w-full rounded-2xl p-6 sm:p-8">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-kb-turf">
                    Member Access
                </p>
                <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-kb-ink">
                    Log in to KrikBuzz Live
                </h1>
                <p className="mt-1 text-sm text-kb-muted">
                    Join over predictions, fan chat, and track your leaderboard standing.
                </p>

                {error && (
                    <div
                        role="alert"
                        className="mt-4 rounded-md border border-kb-cherry/40 bg-kb-cherry-soft px-3.5 py-2.5 text-sm text-kb-cherry"
                    >
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                    <div>
                        <label
                            htmlFor="login-email"
                            className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-kb-muted"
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
                            className="mt-1.5 w-full rounded-md border border-kb-border bg-kb-canvas px-3.5 py-2.5 text-sm text-kb-ink placeholder-kb-muted/60 focus:border-kb-turf focus:outline-none"
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="login-password"
                            className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-kb-muted"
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
                            placeholder="Enter password"
                            className="mt-1.5 w-full rounded-md border border-kb-border bg-kb-canvas px-3.5 py-2.5 text-sm text-kb-ink placeholder-kb-muted/60 focus:border-kb-turf focus:outline-none"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={submitting}
                        className="w-full rounded-full bg-kb-turf px-4 py-2.5 text-sm font-bold text-kb-turf-ink transition hover:bg-kb-turf-strong disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {submitting ? "Logging in..." : "Log in"}
                    </button>
                </form>

                <p className="mt-5 border-t border-kb-border pt-4 text-center text-xs text-kb-muted">
                    New here?{" "}
                    <Link
                        to="/signup"
                        className="font-semibold text-kb-turf hover:underline"
                    >
                        Create an account
                    </Link>
                </p>
            </section>
        </main>
    );
}
