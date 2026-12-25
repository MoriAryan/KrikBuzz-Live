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

export function getBallBadgeClass(ball) {
    if (ball.isWicket) {
        return "bg-red-500/20 text-red-300 border-red-500/40";
    }
    if (ball.batterRuns === 6) {
        return "bg-purple-500/20 text-purple-200 border-purple-500/40";
    }
    if (ball.batterRuns === 4) {
        return "bg-emerald-500/20 text-emerald-300 border-emerald-500/40";
    }
    if (ball.extraType && ball.extraType !== "NONE") {
        return "bg-amber-500/20 text-amber-200 border-amber-500/40";
    }
    if ((ball.totalRuns ?? 0) === 0) {
        return "bg-zinc-800 text-zinc-400 border-zinc-700";
    }
    return "bg-zinc-800 text-zinc-100 border-zinc-600";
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
