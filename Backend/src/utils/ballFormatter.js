// Single delivery serializer reused by both REST (/balls) and WebSocket (/ws)
export function formatBall(delivery) {
    return {
        seq: delivery.seq,
        matchId: delivery.match,
        cycle: delivery.cycle,
        innings: delivery.inningsNumber,
        over: delivery.overNumber,
        ballInOver: delivery.ballInOver,
        batter: delivery.batter,
        nonStriker: delivery.nonStriker || "",
        bowler: delivery.bowler,
        batterRuns: delivery.batterRuns,
        extraRuns: delivery.extras?.runs || 0,
        extraType: delivery.extras?.type || "NONE",
        totalRuns: delivery.totalRuns,
        isLegalDelivery: delivery.isLegalDelivery,
        isWicket: Boolean(delivery.wicket?.isWicket),
        wicketType: delivery.wicket?.dismissalType || null,
        playerOut: delivery.wicket?.playerOut || null,
        commentary: delivery.commentary || "",
        commentaryStatus: delivery.commentaryStatus || "PENDING",
        score: {
            runs: delivery.scoreSnapshot.runs,
            wickets: delivery.scoreSnapshot.wickets,
            overs: delivery.scoreSnapshot.overs,
            legalBalls: delivery.scoreSnapshot.legalBalls,
            runRate: delivery.scoreSnapshot.runRate,
        },
        createdAt: delivery.createdAt,
    };
}

export function formatInningsSummary(innings, oversPerInnings = 20) {
    if (!innings) return null;

    const runs = Number(innings.runs) || 0;
    const legalBalls = Number(innings.legalBalls) || 0;
    const completedOvers = Math.floor(legalBalls / 6);
    const ballsInOver = legalBalls % 6;
    const target = innings.target || null;

    const runsNeeded = target ? Math.max(0, target - runs) : null;
    const totalBalls = oversPerInnings * 6;
    const ballsRemaining = Math.max(0, totalBalls - legalBalls);
    const requiredRunRate =
        target && ballsRemaining > 0
            ? Number(((runsNeeded * 6) / ballsRemaining).toFixed(2))
            : null;

    return {
        _id: innings._id,
        cycle: innings.cycle,
        inningsNumber: innings.inningsNumber,
        battingTeam: innings.battingTeam,
        bowlingTeam: innings.bowlingTeam,
        status: innings.status,
        runs,
        wickets: innings.wickets,
        legalBalls,
        overs: `${completedOvers}.${ballsInOver}`,
        runRate: legalBalls > 0 ? Number(((runs * 6) / legalBalls).toFixed(2)) : 0,
        target,
        requiredRunRate,
        striker: innings.striker || "",
        nonStriker: innings.nonStriker || "",
        currentBowler: innings.currentBowler || "",
        extras: innings.extras || {
            wides: 0,
            noBalls: 0,
            byes: 0,
            legByes: 0,
            penalty: 0,
        },
        summary: innings.summary || null,
    };
}
