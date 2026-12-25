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
        <main className="mx-auto flex min-h-[calc(100vh-57px)] max-w-md items-center px-4 py-10">
            <section className="w-full rounded-2xl border border-zinc-800 bg-zinc-900/80 p-6 shadow-xl">
                <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
                    Join the crowd
                </p>
                <h1 className="mt-1 text-2xl font-bold text-white">
                    Create your account
                </h1>
                <p className="mt-1 text-sm text-zinc-400">
                    Predict every over, climb the leaderboard, and chat live.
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
                            htmlFor="signup-name"
                            className="block text-xs font-medium uppercase tracking-wide text-zinc-400"
                        >
                            Name
                        </label>
                        <input
                            id="signup-name"
                            type="text"
                            required
                            autoComplete="name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Aryan"
                            className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="signup-email"
                            className="block text-xs font-medium uppercase tracking-wide text-zinc-400"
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
                            className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="signup-password"
                            className="block text-xs font-medium uppercase tracking-wide text-zinc-400"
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
                            className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={submitting}
                        className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {submitting ? "Creating account..." : "Sign up"}
                    </button>
                </form>

                <p className="mt-5 text-center text-sm text-zinc-400">
                    Already have an account?{" "}
                    <Link
                        to="/login"
                        className="font-medium text-emerald-400 hover:text-emerald-300"
                    >
                        Log in
                    </Link>
                </p>
            </section>
        </main>
    );
}
