/**
 * Crisp inline 3:2 SVG flags for all rotating teams.
 * Avoids OS emoji flags (which render as plain letters like "IN" on Windows Chrome)
 * and avoids external CDN fetches so flags render instantly offline too.
 */
export function TeamFlag({ shortName = "", size = 22, className = "" }) {
    const code = String(shortName || "").toUpperCase().trim();
    const width = Math.round(size * 1.45);
    const height = size;

    return (
        <svg
            width={width}
            height={height}
            viewBox="0 0 30 20"
            className={`shrink-0 overflow-hidden rounded-[3px] border border-black/15 shadow-xs ${className}`}
            role="img"
            aria-label={`${code} flag`}
        >
            {code === "IND" && (
                <>
                    <rect width="30" height="6.67" y="0" fill="#FF9933" />
                    <rect width="30" height="6.67" y="6.67" fill="#FFFFFF" />
                    <rect width="30" height="6.67" y="13.33" fill="#138808" />
                    <circle cx="15" cy="10" r="2.4" fill="none" stroke="#000080" strokeWidth="0.7" />
                    <circle cx="15" cy="10" r="0.6" fill="#000080" />
                </>
            )}

            {code === "AUS" && (
                <>
                    <rect width="30" height="20" fill="#012169" />
                    {/* Union Jack canton */}
                    <path d="M0 0L14 10M14 0L0 10" stroke="#FFFFFF" strokeWidth="2.4" />
                    <path d="M0 0L14 10M14 0L0 10" stroke="#C8102E" strokeWidth="1" />
                    <path d="M7 0V10M0 5H14" stroke="#FFFFFF" strokeWidth="3.2" />
                    <path d="M7 0V10M0 5H14" stroke="#C8102E" strokeWidth="1.6" />
                    {/* Commonwealth & Southern Cross stars */}
                    <circle cx="7" cy="15" r="1.8" fill="#FFFFFF" />
                    <circle cx="22.5" cy="4.5" r="1.2" fill="#FFFFFF" />
                    <circle cx="26" cy="8.5" r="1.1" fill="#FFFFFF" />
                    <circle cx="22.5" cy="15.5" r="1.2" fill="#FFFFFF" />
                    <circle cx="19.5" cy="9.5" r="1.1" fill="#FFFFFF" />
                    <circle cx="24" cy="11.5" r="0.7" fill="#FFFFFF" />
                </>
            )}

            {code === "ENG" && (
                <>
                    <rect width="30" height="20" fill="#FFFFFF" />
                    <rect x="12.5" y="0" width="5" height="20" fill="#CE1124" />
                    <rect x="0" y="7.5" width="30" height="5" fill="#CE1124" />
                </>
            )}

            {code === "NZ" && (
                <>
                    <rect width="30" height="20" fill="#012169" />
                    <path d="M0 0L14 10M14 0L0 10" stroke="#FFFFFF" strokeWidth="2.4" />
                    <path d="M0 0L14 10M14 0L0 10" stroke="#C8102E" strokeWidth="1" />
                    <path d="M7 0V10M0 5H14" stroke="#FFFFFF" strokeWidth="3.2" />
                    <path d="M7 0V10M0 5H14" stroke="#C8102E" strokeWidth="1.6" />
                    <circle cx="22.5" cy="4.5" r="1.35" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.5" />
                    <circle cx="26.2" cy="8.8" r="1.25" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.5" />
                    <circle cx="22.5" cy="15.4" r="1.35" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.5" />
                    <circle cx="19.2" cy="9.6" r="1.2" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.5" />
                </>
            )}

            {code === "SA" && (
                <>
                    <rect width="30" height="10" y="0" fill="#E03C31" />
                    <rect width="30" height="10" y="10" fill="#001489" />
                    <path d="M0 0L12 10L0 20V0Z" fill="#000000" />
                    <path d="M0 0L12 10H30" fill="none" stroke="#FFFFFF" strokeWidth="4.2" />
                    <path d="M0 20L12 10H30" fill="none" stroke="#FFFFFF" strokeWidth="4.2" />
                    <path d="M0 0L12 10H30" fill="none" stroke="#007749" strokeWidth="2.6" />
                    <path d="M0 20L12 10H30" fill="none" stroke="#007749" strokeWidth="2.6" />
                    <path d="M0 2.5L9 10L0 17.5" fill="none" stroke="#FFB81C" strokeWidth="1.6" />
                </>
            )}

            {code === "PAK" && (
                <>
                    <rect width="30" height="20" fill="#01411C" />
                    <rect width="7.5" height="20" fill="#FFFFFF" />
                    <circle cx="19.5" cy="10" r="5" fill="#FFFFFF" />
                    <circle cx="21" cy="9.2" r="4.3" fill="#01411C" />
                    <polygon
                        points="22.8,5.8 23.4,7.4 25,7.4 23.7,8.4 24.2,10 22.8,9 21.4,10 21.9,8.4 20.6,7.4 22.2,7.4"
                        fill="#FFFFFF"
                    />
                </>
            )}

            {!["IND", "AUS", "ENG", "NZ", "SA", "PAK"].includes(code) && (
                <>
                    <rect width="30" height="20" fill="var(--kb-turf)" />
                    <text
                        x="15"
                        y="13.5"
                        textAnchor="middle"
                        fill="#F5EFE3"
                        fontSize="8"
                        fontWeight="800"
                        fontFamily="var(--font-display)"
                    >
                        {code.slice(0, 3)}
                    </text>
                </>
            )}
        </svg>
    );
}
