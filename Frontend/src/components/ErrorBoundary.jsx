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
                <main className="flex min-h-screen items-center justify-center bg-kb-canvas p-6 text-kb-ink">
                    <section
                        role="alert"
                        className="kb-card w-full max-w-md space-y-3 rounded-lg border-kb-cherry/40 p-6 text-center"
                    >
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-kb-cherry">
                            Signal Interrupted
                        </p>
                        <h1 className="font-display text-2xl font-bold tracking-tight text-kb-ink">
                            Something went wrong
                        </h1>
                        <p className="text-xs text-kb-muted">
                            {this.state.message}
                        </p>
                        <button
                            type="button"
                            onClick={() => window.location.assign("/")}
                            className="rounded-md bg-kb-turf px-4 py-2 text-xs font-bold text-kb-turf-ink transition hover:bg-kb-turf-strong"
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
