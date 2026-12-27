/**
 * Unified KrikBuzz Live wordmark & circular leather-ball monogram.
 * "krik", the inner "kb", and "buzz" all share the EXACT SAME typeface
 * (Bricolage Grotesque 800), optical slant (-8deg), weight, and baseline
 * so the ball reads naturally as part of the wordmark instead of a sticker.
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
            <circle cx="32" cy="32" r="30" fill="var(--kb-cherry-solid)" />
            {/* One continuous sweeping stitched seam along top-left & subtle lower rim */}
            <path
                d="M11 21C20 7 41 4 53 14"
                stroke="#F5EFE3"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeDasharray="4.5 3.8"
            />
            <path
                d="M13 50C25 58 45 55 54 43"
                stroke="#F5EFE3"
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray="3.5 3.5"
                strokeOpacity="0.55"
            />
            <g transform="skewX(-8) translate(4.5 0)">
                <text
                    x="32"
                    y="41.5"
                    textAnchor="middle"
                    fill="#F5EFE3"
                    fontFamily="var(--font-display)"
                    fontWeight="800"
                    fontSize="28"
                    letterSpacing="-1.4"
                >
                    kb
                </text>
            </g>
        </svg>
    );
}

export function BrandLogo({ size = "md", showTag = false, className = "" }) {
    const config = {
        sm: { mark: 28, text: "text-[23px]", gap: "-mx-[1px]", tag: "text-[9px]" },
        md: { mark: 36, text: "text-[30px]", gap: "-mx-[1px]", tag: "text-[10px]" },
        lg: { mark: 50, text: "text-[42px]", gap: "mx-0", tag: "text-[11px]" },
    }[size] || { mark: 36, text: "text-[30px]", gap: "-mx-[1px]", tag: "text-[10px]" };

    return (
        <span
            className={`inline-flex items-center select-none leading-none ${className}`}
        >
            <span
                className={`kb-slant font-display font-extrabold tracking-[-0.04em] text-kb-ink ${config.text}`}
            >
                krik
            </span>
            <BrandMark
                size={config.mark}
                className={`${config.gap} mx-0.5 shrink-0`}
            />
            <span
                className={`kb-slant font-display font-extrabold tracking-[-0.04em] text-kb-turf ${config.text}`}
            >
                buzz
            </span>
            {showTag && (
                <span className="ml-2 hidden self-center rounded-full border border-kb-cherry/45 bg-kb-cherry-soft px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-kb-cherry sm:inline-flex">
                    Live
                </span>
            )}
        </span>
    );
}
