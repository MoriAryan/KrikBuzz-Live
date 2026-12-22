import { useEffect, useState } from "react";
import { apiFetch } from "./lib/api.js";

function App() {
    const [status, setStatus] = useState("loading");
    const [responseData, setResponseData] = useState(null);
    const [errorMessage, setErrorMessage] = useState("");

    async function checkHealth() {
        setStatus("loading");
        setErrorMessage("");

        try {
            const data = await apiFetch("/api/health");
            setResponseData(data);
            setStatus("connected");
        } catch (err) {
            setResponseData(null);
            setErrorMessage(err.message || "Could not reach backend");
            setStatus("error");
        }
    }

    useEffect(() => {
        let active = true;

        apiFetch("/api/health")
            .then((data) => {
                if (!active) return;
                setResponseData(data);
                setStatus("connected");
            })
            .catch((err) => {
                if (!active) return;
                setResponseData(null);
                setErrorMessage(err.message || "Could not reach backend");
                setStatus("error");
            });

        return () => {
            active = false;
        };
    }, []);

    return (
        <main className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-6">
            <section className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900/80 p-6 shadow-lg">
                <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
                    KrikBuzz Live
                </p>
                <h1 className="mt-1 text-2xl font-bold tracking-tight">
                    System Connection Check
                </h1>
                <p className="mt-2 text-sm text-zinc-400">
                    Verifies the React frontend can talk to{" "}
                    <code className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-200">
                        GET /api/health
                    </code>
                    .
                </p>

                <div className="mt-6 rounded-xl border border-zinc-800 bg-zinc-950/70 p-4">
                    {status === "loading" && (
                        <div className="flex items-center gap-3 text-sm text-zinc-300">
                            <span className="h-2.5 w-2.5 rounded-full bg-amber-400 animate-pulse" />
                            <span>Checking backend connection...</span>
                        </div>
                    )}

                    {status === "connected" && (
                        <div className="space-y-2">
                            <div className="flex items-center gap-3 text-sm font-medium text-emerald-400">
                                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                                <span>Backend connected</span>
                            </div>
                            <pre className="rounded-lg bg-zinc-900 p-3 text-xs text-zinc-300 overflow-x-auto">
                                {JSON.stringify(responseData, null, 2)}
                            </pre>
                        </div>
                    )}

                    {status === "error" && (
                        <div className="space-y-2">
                            <div className="flex items-center gap-3 text-sm font-medium text-red-400">
                                <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
                                <span>Backend unreachable</span>
                            </div>
                            <p className="text-xs text-zinc-400">
                                {errorMessage}
                            </p>
                        </div>
                    )}
                </div>

                <button
                    type="button"
                    onClick={checkHealth}
                    disabled={status === "loading"}
                    className="mt-5 w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    {status === "loading" ? "Checking..." : "Re-check health"}
                </button>
            </section>
        </main>
    );
}

export default App;
