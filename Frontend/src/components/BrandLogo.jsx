/**
 * Original KrikBuzz Live wordmark & stitched-ball monogram.
 * Structural idea: condensed italic lowercase wordmark interrupted by
 * a circular stitched cricket ball holding the core "kb" monogram.
 */
export function BrandMark({ size = 34, className = "" }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 64 64"
            fill="none"
            aria-hidden="true"
            className={className}
        >
            <circle cx="32" cy="32" r="29" fill="var(--kb-ball-bg)" />
            <path
                d="M14 19C22 10 42 7 52 16"
                stroke="var(--kb-ball-seam)"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeDasharray="4 3.5"
            />
            <path
                d="M12 45C22 54 42 54 51 44"
                stroke="var(--kb-cherry)"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeDasharray="4 3.5"
            />
            <text
                x="32"
                y="40"
                textAnchor="middle"
                fill="var(--kb-ball-seam)"
                fontFamily="var(--font-display)"
                fontWeight="800"
                fontStyle="italic"
                fontSize="29"
                letterSpacing="-1"
            >
                kb
            </text>
        </svg>
    );
}

export function BrandLogo({ size = "md", showTag = false, className = "" }) {
    const config = {
        sm: { mark: 26, text: "text-[22px]", tag: "text-[9px]" },
        md: { mark: 32, text: "text-[26px]", tag: "text-[10px]" },
        lg: { mark: 44, text: "text-[38px]", tag: "text-[11px]" },
    }[size] || { mark: 32, text: "text-[26px]", tag: "text-[10px]" };

    return (
        <span
            className={`inline-flex items-center gap-0.5 select-none leading-none ${className}`}
        >
            <span
                className={`font-display font-extrabold italic tracking-tight text-kb-ink ${config.text}`}
            >
                krik
            </span>
            <BrandMark size={config.mark} className="mx-0.5 shrink-0" />
            <span
                className={`font-display font-extrabold italic tracking-tight text-kb-turf ${config.text}`}
            >
                buzz
            </span>
            {showTag && (
                <span
                    className={`ml-1.5 self-center border border-kb-border-strong px-1 py-0.5 font-mono font-semibold uppercase tracking-widest text-kb-muted ${config.tag}`}
                >
                    LIVE
                </span>
            )}
        </span>
    );
}
