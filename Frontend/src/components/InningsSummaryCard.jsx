export function InningsSummaryCard({ summaries = [] }) {
    const visible = summaries.filter(
        (inn) => inn?.summary?.highlights?.length > 0
    );

    if (visible.length === 0) return null;

    return (
        <section
            aria-label="AI innings summaries"
            className="space-y-3"
        >
            {visible.map((inn) => (
                <article
                    key={`${inn.cycle}-${inn.inningsNumber}`}
                    className="rounded-2xl border border-emerald-500/25 bg-emerald-950/20 p-4"
                >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[10px] font-semibold uppercase tracking-widest text-emerald-400">
                            AI Innings {inn.inningsNumber} Summary ·{" "}
                            {inn.battingTeam}
                        </span>
                        <span className="text-[10px] tabular-nums text-zinc-400">
                            {inn.runs}/{inn.wickets}
                        </span>
                    </div>
                    {inn.summary.text && (
                        <p className="mt-1.5 text-xs font-medium text-white">
                            {inn.summary.text}
                        </p>
                    )}
                    <ul className="mt-2.5 space-y-1 text-xs text-zinc-300">
                        {inn.summary.highlights.map((highlight, idx) => (
                            <li
                                key={idx}
                                className="flex items-start gap-2"
                            >
                                <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-[10px] font-bold text-emerald-300">
                                    {idx + 1}
                                </span>
                                <span>{highlight}</span>
                            </li>
                        ))}
                    </ul>
                </article>
            ))}
        </section>
    );
}
