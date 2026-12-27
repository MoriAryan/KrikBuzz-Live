export function getBallLabel(ball) {
    if (ball.isWicket) return "W";
    if (ball.extraType === "WIDE") {
        return ball.extraRuns > 1 ? `${ball.extraRuns}Wd` : "Wd";
    }
    if (ball.extraType === "NO_BALL") {
        const total = (ball.batterRuns || 0) + (ball.extraRuns || 0);
        return total > 1 ? `${total}Nb` : "Nb";
    }
    if (ball.extraType === "BYE") return `${ball.extraRuns}B`;
    if (ball.extraType === "LEG_BYE") return `${ball.extraRuns}Lb`;
    return String(ball.batterRuns ?? 0);
}

export function getBallTooltip(ball) {
    if (ball.isWicket) return "Wicket";
    if (ball.extraType === "WIDE") return "Wide ball (+1 extra, re-bowled)";
    if (ball.extraType === "NO_BALL") return "No ball (+1 extra, free hit next)";
    if (ball.extraType === "BYE") return `Bye (${ball.extraRuns || 1})`;
    if (ball.extraType === "LEG_BYE") return `Leg bye (${ball.extraRuns || 1})`;
    const runs = ball.batterRuns ?? 0;
    if (runs === 6) return "Six runs";
    if (runs === 4) return "Four runs";
    if (runs === 0) return "Dot ball";
    return `${runs} run${runs === 1 ? "" : "s"}`;
}

export function getBallBadgeClass(ball) {
    if (ball.isWicket) {
        return "bg-kb-cherry-solid text-white border-kb-cherry-solid";
    }
    if (ball.batterRuns === 6) {
        return "bg-[var(--kb-six-bg)] text-[var(--kb-six-ink)] border-[var(--kb-six-bg)]";
    }
    if (ball.batterRuns === 4) {
        return "bg-[var(--kb-four-bg)] text-[var(--kb-four-ink)] border-[var(--kb-four-bg)]";
    }
    if (ball.extraType && ball.extraType !== "NONE") {
        return "bg-kb-turf-soft text-kb-turf border-dashed border-kb-turf/60";
    }
    if ((ball.totalRuns ?? 0) === 0) {
        return "bg-kb-elevated text-kb-muted border-kb-border";
    }
    return "bg-kb-elevated text-kb-ink border-kb-border-strong";
}

export function formatTossText(match, firstInnings = null) {
    if (match?.toss?.winner) {
        const decision =
            String(match.toss.decision || "BAT").toUpperCase() === "BOWL"
                ? "bowl"
                : "bat";
        return `${match.toss.winner} won the toss and elected to ${decision}`;
    }
    if (firstInnings?.battingTeam) {
        return `${firstInnings.battingTeam} batted first`;
    }
    return null;
}

const TEAM_PALETTES = {
    IND: {
        primary: "#1D5BA8",
        alt: "#E07A22", // Saffron accent when needed
        soft: "rgba(29, 91, 168, 0.16)",
        label: "India",
    },
    AUS: {
        primary: "#C89512",
        alt: "#1B6B44", // Baggy green fallback
        soft: "rgba(200, 149, 18, 0.17)",
        label: "Australia",
    },
    ENG: {
        primary: "#C0253A",
        alt: "#1B365D", // Navy accent
        soft: "rgba(192, 37, 58, 0.16)",
        label: "England",
    },
    NZ: {
        primary: "#435561",
        alt: "#7F93A1", // Silver fern accent
        soft: "rgba(67, 85, 97, 0.18)",
        label: "New Zealand",
    },
    SA: {
        primary: "#147A4C",
        alt: "#E0A519", // Protea gold — keeps SA vs PAK unmistakable!
        soft: "rgba(20, 122, 76, 0.16)",
        label: "South Africa",
    },
    PAK: {
        primary: "#0E5A35",
        alt: "#43A876",
        soft: "rgba(14, 90, 53, 0.18)",
        label: "Pakistan",
    },
};

export function getTeamPalette(shortName = "") {
    const key = String(shortName || "").toUpperCase().trim();
    return (
        TEAM_PALETTES[key] || {
            primary: "var(--kb-turf)",
            alt: "var(--kb-amber)",
            soft: "var(--kb-turf-soft)",
            label: key || "Team",
        }
    );
}

/**
 * Prevents similar-colored matchups (like SA green vs PAK green or
 * IND green vs SA) from blending together on split strips and winner badges.
 */
export function getMatchupColors(teamAShort = "", teamBShort = "") {
    const a = String(teamAShort || "").toUpperCase().trim();
    const b = String(teamBShort || "").toUpperCase().trim();
    const pA = getTeamPalette(a);
    const pB = getTeamPalette(b);

    const sameGreenPair =
        (a === "SA" && b === "PAK") || (a === "PAK" && b === "SA");
    const sameBluePair =
        (a === "AUS" && b === "IND") || (a === "IND" && b === "AUS");

    if (sameGreenPair) {
        return {
            teamA: a === "SA" ? { ...pA, primary: pA.alt } : pA,
            teamB: b === "SA" ? { ...pB, primary: pB.alt } : pB,
        };
    }

    if (sameBluePair) {
        return { teamA: pA, teamB: pB };
    }

    // If IND plays SA, give IND crisp royal blue & SA protea gold/green
    return { teamA: pA, teamB: pB };
}

export function getTeamPaletteByName(teamName = "", teams = null) {
    if (!teamName) return getTeamPalette("");
    if (teams?.teamA?.name === teamName) {
        return getTeamPalette(teams.teamA.shortName);
    }
    if (teams?.teamB?.name === teamName) {
        return getTeamPalette(teams.teamB.shortName);
    }
    const lower = teamName.toLowerCase();
    for (const [code, val] of Object.entries(TEAM_PALETTES)) {
        if (val.label.toLowerCase() === lower) return getTeamPalette(code);
    }
    return getTeamPalette("");
}

export function formatScheduledTime(isoString) {
    if (!isoString) return "TBD";
    try {
        return new Date(isoString).toLocaleString(undefined, {
            weekday: "short",
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
        });
    } catch {
        return "TBD";
    }
}
