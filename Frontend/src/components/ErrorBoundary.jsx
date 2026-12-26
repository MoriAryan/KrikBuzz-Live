import { Component } from "react";

export class ErrorBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, message: "" };
    }

    static getDerivedStateFromError(error) {
        return {
            hasError: true,
            message: error?.message || "Something went wrong rendering this page.",
        };
    }

    componentDidCatch(error) {
        console.error("UI ErrorBoundary caught:", error);
    }

    render() {
        if (this.state.hasError) {
            return (
                <main className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-6">
                    <section
                        role="alert"
                        className="w-full max-w-md rounded-2xl border border-red-500/30 bg-zinc-900 p-6 text-center space-y-3"
                    >
                        <h1 className="text-lg font-bold text-white">
                            Something went wrong
                        </h1>
                        <p className="text-xs text-zinc-400">
                            {this.state.message}
                        </p>
                        <button
                            type="button"
                            onClick={() => window.location.assign("/")}
                            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                        >
                            Back to Match Centre
                        </button>
                    </section>
                </main>
            );
        }

        return this.props.children;
    }
}
