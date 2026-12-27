/**
 * Lightweight, theme-aware editorial cricket illustrations.
 * Drawn in pure inline SVG — zero external assets, zero lag,
 * and team colors adapt automatically to the active matchup.
 */

export function StadiumPitchIllustration({
    teamAColor = "var(--kb-turf)",
    teamBColor = "var(--kb-amber)",
    className = "",
}) {
    return (
        <svg
            viewBox="0 0 360 190"
            fill="none"
            aria-hidden="true"
            className={className}
        >
            {/* Outer stadium oval & inner 30-yard circle */}
            <ellipse
                cx="188"
                cy="98"
                rx="162"
                ry="82"
                fill="var(--kb-turf-soft)"
                stroke="var(--kb-turf)"
                strokeOpacity="0.32"
                strokeWidth="1.4"
            />
            <ellipse
                cx="188"
                cy="98"
                rx="108"
                ry="54"
                stroke="var(--kb-ink)"
                strokeOpacity="0.16"
                strokeWidth="1.2"
                strokeDasharray="5 5"
            />

            {/* Subtle team-color territory halves */}
            <path
                d="M26 98A162 82 0 0 1 188 16L188 180A162 82 0 0 1 26 98Z"
                fill={teamAColor}
                fillOpacity="0.09"
            />
            <path
                d="M350 98A162 82 0 0 0 188 16L188 180A162 82 0 0 0 350 98Z"
                fill={teamBColor}
                fillOpacity="0.09"
            />

            {/* 22-yard pitch strip */}
            <rect
                x="116"
                y="80"
                width="144"
                height="36"
                rx="3"
                fill="var(--kb-amber-soft)"
                stroke="var(--kb-amber)"
                strokeOpacity="0.48"
                strokeWidth="1.2"
            />
            {/* Popping & bowling creases */}
            <line x1="132" y1="74" x2="132" y2="122" stroke="var(--kb-ink)" strokeOpacity="0.38" strokeWidth="1.2" />
            <line x1="244" y1="74" x2="244" y2="122" stroke="var(--kb-ink)" strokeOpacity="0.38" strokeWidth="1.2" />

            {/* Left & Right Wooden Stumps */}
            <g stroke="var(--kb-amber)" strokeWidth="2.2" strokeLinecap="round">
                <line x1="126" y1="88" x2="126" y2="108" />
                <line x1="250" y1="88" x2="250" y2="108" />
            </g>

            {/* Live delivery arc + stitched crimson ball */}
            <path
                d="M128 96 Q 192 50, 248 94"
                stroke="var(--kb-cherry)"
                strokeWidth="2"
                strokeDasharray="4 4"
                strokeLinecap="round"
            />
            <circle cx="204" cy="70" r="6.5" fill="var(--kb-cherry-solid)" />
            <path
                d="M199 67C202 64 207 64 209 67"
                stroke="#F5EFE3"
                strokeWidth="1.4"
                strokeDasharray="2 1.6"
                strokeLinecap="round"
            />

            {/* Field placement marker dots */}
            <circle cx="152" cy="54" r="3" fill={teamBColor} fillOpacity="0.7" />
            <circle cx="236" cy="56" r="3" fill={teamBColor} fillOpacity="0.7" />
            <circle cx="268" cy="128" r="3" fill={teamBColor} fillOpacity="0.7" />
            <circle cx="136" cy="136" r="3" fill={teamBColor} fillOpacity="0.7" />
            <circle cx="298" cy="96" r="3" fill={teamAColor} fillOpacity="0.8" />
        </svg>
    );
}

export function MatchOvalMini({
    teamAColor = "var(--kb-turf)",
    teamBColor = "var(--kb-amber)",
    className = "",
}) {
    return (
        <svg
            width="42"
            height="28"
            viewBox="0 0 42 28"
            fill="none"
            aria-hidden="true"
            className={className}
        >
            <ellipse
                cx="21"
                cy="14"
                rx="19"
                ry="12"
                fill="var(--kb-turf-soft)"
                stroke="var(--kb-border-strong)"
                strokeWidth="1"
            />
            <path
                d="M2 14A19 12 0 0 1 21 2V26A19 12 0 0 1 2 14Z"
                fill={teamAColor}
                fillOpacity="0.24"
            />
            <path
                d="M40 14A19 12 0 0 0 21 2V26A19 12 0 0 0 40 14Z"
                fill={teamBColor}
                fillOpacity="0.24"
            />
            <rect
                x="14"
                y="11"
                width="14"
                height="6"
                rx="1"
                fill="var(--kb-surface)"
                stroke="var(--kb-amber)"
                strokeWidth="0.9"
            />
        </svg>
    );
}

export function BatBallEmblem({ size = 28, className = "" }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 36 36"
            fill="none"
            aria-hidden="true"
            className={className}
        >
            {/* Crossed cricket bat silhouette */}
            <g transform="rotate(-38 18 18)">
                <rect x="14.5" y="13" width="7" height="17" rx="1.6" fill="var(--kb-amber-soft)" stroke="var(--kb-amber)" strokeWidth="1.6" />
                <rect x="16.8" y="4" width="2.4" height="9" rx="1" fill="var(--kb-ink)" fillOpacity="0.65" />
            </g>
            {/* Stitched cherry cricket ball */}
            <circle cx="24" cy="24" r="6" fill="var(--kb-cherry-solid)" stroke="var(--kb-surface)" strokeWidth="1.5" />
            <path d="M19.5 22.5C21.5 20.5 26 20.5 28 22.5" stroke="#F5EFE3" strokeWidth="1.1" strokeDasharray="1.8 1.5" />
        </svg>
    );
}

export function StumpsIcon({ size = 18, className = "" }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden="true"
            className={className}
        >
            <line x1="7" y1="6" x2="7" y2="20" />
            <line x1="12" y1="5" x2="12" y2="20" />
            <line x1="17" y1="6" x2="17" y2="20" />
            <line x1="6" y1="5" x2="11" y2="5" />
            <line x1="13" y1="5" x2="18" y2="5" />
        </svg>
    );
}
