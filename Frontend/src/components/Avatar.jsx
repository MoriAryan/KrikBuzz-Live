/**
 * 6 clean geometric/jersey-inspired SVG avatar emblems.
 * Zero cartoon faces, zero emojis — crisp matchday identity marks.
 */
export const AVATAR_OPTIONS = [
    { id: "turf-crease", label: "Turf Crease" },
    { id: "cherry-seam", label: "Cherry Seam" },
    { id: "amber-stump", label: "Amber Stumps" },
    { id: "slate-chevron", label: "Night Chevron" },
    { id: "cream-stripes", label: "Test Stripes" },
    { id: "floodlight", label: "Floodlight Arc" },
];

export function getInitials(name = "Fan") {
    const parts = String(name)
        .trim()
        .split(/\s+/)
        .filter(Boolean);
    if (parts.length === 0) return "F";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Avatar({ avatarId = "turf-crease", name = "Fan", size = 32, className = "" }) {
    const initials = getInitials(name);

    const palettes = {
        "turf-crease": { bg: "#1E5C40", fg: "#F4F1EA", accent: "#49A874" },
        "cherry-seam": { bg: "#8F221B", fg: "#F4F1EA", accent: "#E0A030" },
        "amber-stump": { bg: "#7C4D0E", fg: "#F4F1EA", accent: "#F2C879" },
        "slate-chevron": { bg: "#202724", fg: "#F4F1EA", accent: "#49A874" },
        "cream-stripes": { bg: "#EAE5D8", fg: "#141716", accent: "#1E5C40" },
        floodlight: { bg: "#183329", fg: "#F4F1EA", accent: "#E5484D" },
    };

    const p = palettes[avatarId] || palettes["turf-crease"];

    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 40 40"
            className={`shrink-0 border border-kb-border ${className}`}
            style={{ borderRadius: "9999px" }}
            aria-label={`${name} avatar`}
        >
            <rect width="40" height="40" fill={p.bg} />

            {avatarId === "turf-crease" && (
                <>
                    <line x1="0" y1="30" x2="40" y2="30" stroke={p.accent} strokeWidth="2.5" />
                    <line x1="20" y1="0" x2="20" y2="8" stroke={p.accent} strokeWidth="2" opacity="0.6" />
                </>
            )}

            {avatarId === "cherry-seam" && (
                <path
                    d="M4 34C14 14 26 10 38 6"
                    fill="none"
                    stroke={p.accent}
                    strokeWidth="2"
                    strokeDasharray="3.5 3"
                    opacity="0.85"
                />
            )}

            {avatarId === "amber-stump" && (
                <g opacity="0.4" stroke={p.accent} strokeWidth="2.2">
                    <line x1="13" y1="10" x2="13" y2="40" />
                    <line x1="20" y1="8" x2="20" y2="40" />
                    <line x1="27" y1="10" x2="27" y2="40" />
                </g>
            )}

            {avatarId === "slate-chevron" && (
                <path
                    d="M0 32L20 21L40 32V40H0Z"
                    fill={p.accent}
                    opacity="0.28"
                />
            )}

            {avatarId === "cream-stripes" && (
                <g stroke={p.accent} strokeWidth="3" opacity="0.22">
                    <line x1="-4" y1="36" x2="36" y2="-4" />
                    <line x1="10" y1="42" x2="44" y2="8" />
                </g>
            )}

            {avatarId === "floodlight" && (
                <circle
                    cx="20"
                    cy="20"
                    r="16"
                    fill="none"
                    stroke={p.accent}
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                    opacity="0.7"
                />
            )}

            <text
                x="20"
                y="25.5"
                textAnchor="middle"
                fill={p.fg}
                fontFamily="var(--font-display)"
                fontWeight="700"
                fontSize="16"
                letterSpacing="0.5"
            >
                {initials}
            </text>
        </svg>
    );
}
