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
        return "bg-kb-cherry text-white border-kb-cherry";
    }
    if (ball.batterRuns === 6) {
        return "bg-kb-turf text-kb-turf-ink border-kb-turf";
    }
    if (ball.batterRuns === 4) {
        return "bg-kb-amber-soft text-kb-amber border-kb-amber";
    }
    if (ball.extraType && ball.extraType !== "NONE") {
        return "bg-kb-amber-soft text-kb-amber border-dashed border-kb-amber/70";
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
    IND: { primary: "#1D5BA8", soft: "rgba(29, 91, 168, 0.16)", label: "India" },
    AUS: { primary: "#C89512", soft: "rgba(200, 149, 18, 0.17)", label: "Australia" },
    ENG: { primary: "#B8293D", soft: "rgba(184, 41, 61, 0.16)", label: "England" },
    NZ: { primary: "#52636D", soft: "rgba(82, 99, 109, 0.18)", label: "New Zealand" },
    SA: { primary: "#1E7246", soft: "rgba(30, 114, 70, 0.16)", label: "South Africa" },
    PAK: { primary: "#145A38", soft: "rgba(20, 90, 56, 0.17)", label: "Pakistan" },
};

export function getTeamPalette(shortName = "") {
    const key = String(shortName || "").toUpperCase().trim();
    return (
        TEAM_PALETTES[key] || {
            primary: "var(--kb-turf)",
            soft: "var(--kb-turf-soft)",
            label: key || "Team",
        }
    );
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
