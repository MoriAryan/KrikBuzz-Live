import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export function SignupPage() {
    const { signup } = useAuth();
    const navigate = useNavigate();

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");
        setSubmitting(true);

        try {
            await signup({ name, email, password });
            navigate("/", { replace: true });
        } catch (err) {
            setError(err.message || "Could not create account");
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <main className="mx-auto flex min-h-[calc(100vh-58px)] max-w-md items-center px-4 py-10">
            <section className="kb-card w-full rounded-2xl p-6 sm:p-8">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-kb-turf">
                    Join the Stand
                </p>
                <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-kb-ink">
                    Create your account
                </h1>
                <p className="mt-1 text-sm text-kb-muted">
                    Predict every over, climb the board, and chat ball by ball.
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
                            htmlFor="signup-name"
                            className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-kb-muted"
                        >
                            Display Name
                        </label>
                        <input
                            id="signup-name"
                            type="text"
                            required
                            autoComplete="name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Aryan"
                            className="mt-1.5 w-full rounded-md border border-kb-border bg-kb-canvas px-3.5 py-2.5 text-sm text-kb-ink placeholder-kb-muted/60 focus:border-kb-turf focus:outline-none"
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="signup-email"
                            className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-kb-muted"
                        >
                            Email
                        </label>
                        <input
                            id="signup-email"
                            type="email"
                            required
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="fan@example.com"
                            className="mt-1.5 w-full rounded-md border border-kb-border bg-kb-canvas px-3.5 py-2.5 text-sm text-kb-ink placeholder-kb-muted/60 focus:border-kb-turf focus:outline-none"
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="signup-password"
                            className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-kb-muted"
                        >
                            Password
                        </label>
                        <input
                            id="signup-password"
                            type="password"
                            required
                            minLength={6}
                            autoComplete="new-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="At least 6 characters"
                            className="mt-1.5 w-full rounded-md border border-kb-border bg-kb-canvas px-3.5 py-2.5 text-sm text-kb-ink placeholder-kb-muted/60 focus:border-kb-turf focus:outline-none"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={submitting}
                        className="w-full rounded-full bg-kb-turf px-4 py-2.5 text-sm font-bold text-kb-turf-ink transition hover:bg-kb-turf-strong disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {submitting ? "Creating account..." : "Sign up"}
                    </button>
                </form>

                <p className="mt-5 border-t border-kb-border pt-4 text-center text-xs text-kb-muted">
                    Already have an account?{" "}
                    <Link
                        to="/login"
                        className="font-semibold text-kb-turf hover:underline"
                    >
                        Log in
                    </Link>
                </p>
            </section>
        </main>
    );
}
