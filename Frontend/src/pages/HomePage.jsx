import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { apiFetch } from "../lib/api.js";

export function HomePage() {
    const { user, loading } = useAuth();
    const [apiStatus, setApiStatus] = useState("checking");

    useEffect(() => {
        let active = true;

        apiFetch("/api/health")
            .then(() => {
                if (active) setApiStatus("ok");
            })
            .catch(() => {
                if (active) setApiStatus("error");
            });

        return () => {
            active = false;
        };
    }, []);

    return (
        <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
            <section className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
                        Every ball. Every moment. Every fan.
                    </span>
                    <span className="inline-flex items-center gap-2 rounded-full border border-zinc-700 bg-zinc-950 px-3 py-1 text-xs text-zinc-300">
                        <span
                            className={`h-2 w-2 rounded-full ${
                                apiStatus === "ok"
                                    ? "bg-emerald-400"
                                    : apiStatus === "error"
                                      ? "bg-red-400"
                                      : "bg-amber-400 animate-pulse"
                            }`}
                        />
                        {apiStatus === "ok"
                            ? "API online"
                            : apiStatus === "error"
                              ? "API unreachable"
                              : "Checking API..."}
                    </span>
                </div>

                <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                    KrikBuzz Live
                </h1>

                {loading ? (
                    <p className="mt-3 text-sm text-zinc-400">
                        Restoring session...
                    </p>
                ) : user ? (
                    <div className="mt-5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
                        <p className="text-sm text-zinc-200">
                            Signed in as{" "}
                            <span className="font-semibold text-white">
                                {user.name}
                            </span>{" "}
                            <span className="text-zinc-400">({user.email})</span>
                        </p>
                        <p className="mt-1 text-xs text-emerald-300">
                            Role: <strong className="uppercase">{user.role}</strong>
                        </p>
                    </div>
                ) : (
                    <div className="mt-5 flex flex-wrap gap-3">
                        <Link
                            to="/signup"
                            className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500"
                        >
                            Create fan account
                        </Link>
                        <Link
                            to="/login"
                            className="rounded-xl border border-zinc-700 px-4 py-2.5 text-sm font-medium text-zinc-200 transition hover:border-zinc-500 hover:text-white"
                        >
                            Log in
                        </Link>
                    </div>
                )}

                <p className="mt-6 text-xs text-zinc-500">
                    Phase 1 complete — live match catalogue, scoreboard, and ball
                    simulator connect here in Phase 2.
                </p>
            </section>
        </main>
    );
}
