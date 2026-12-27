export function InningsSummaryCard({ summaries = [] }) {
    const visible = summaries.filter(
        (inn) => inn?.summary?.highlights?.length > 0
    );

    if (visible.length === 0) return null;

    return (
        <section aria-label="Innings review highlights" className="space-y-3">
            {visible.map((inn) => (
                <article
                    key={`${inn.cycle}-${inn.inningsNumber}`}
                    className="rounded-lg border border-kb-turf/35 bg-kb-surface p-4"
                >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-kb-border pb-2">
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-kb-turf">
                            Innings {inn.inningsNumber} Review · {inn.battingTeam}
                        </span>
                        <span className="kb-tabular font-mono text-xs font-semibold text-kb-ink">
                            {inn.runs}/{inn.wickets}
                        </span>
                    </div>
                    {inn.summary.text && (
                        <p className="mt-2.5 text-sm font-semibold text-kb-ink">
                            {inn.summary.text}
                        </p>
                    )}
                    <ul className="mt-2.5 space-y-1.5 text-xs text-kb-ink-soft">
                        {inn.summary.highlights.map((highlight, idx) => (
                            <li key={idx} className="flex items-start gap-2.5">
                                <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border border-kb-turf/35 bg-kb-turf-soft font-mono text-[10px] font-bold text-kb-turf">
                                    {idx + 1}
                                </span>
                                <span className="leading-relaxed">{highlight}</span>
                            </li>
                        ))}
                    </ul>
                </article>
            ))}
        </section>
    );
}
