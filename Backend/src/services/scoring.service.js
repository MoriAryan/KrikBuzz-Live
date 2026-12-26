import { PREDICTION_BUCKETS, PREDICTION_POINTS } from "../constants.js";

// Single source of truth for cricket math & stats — reused by simulator, REST, WS, Ask the Match, and tests

export function formatOvers(legalBalls) {
    const safeBalls = Math.max(0, Number(legalBalls) || 0);
    const completedOvers = Math.floor(safeBalls / 6);
    const ballsInCurrentOver = safeBalls % 6;
    return `${completedOvers}.${ballsInCurrentOver}`;
}

export function calcRunRate(runs, legalBalls) {
    const safeRuns = Number(runs) || 0;
    const safeBalls = Number(legalBalls) || 0;
    if (safeBalls <= 0) return 0;

    return Number(((safeRuns * 6) / safeBalls).toFixed(2));
}

export function calcRequiredRunRate(target, runs, legalBalls, oversPerInnings) {
    if (!target || target <= 0) return null;

    const runsNeeded = Math.max(0, target - (Number(runs) || 0));
    const totalBalls = (Number(oversPerInnings) || 20) * 6;
    const ballsRemaining = Math.max(0, totalBalls - (Number(legalBalls) || 0));

    if (ballsRemaining === 0) return runsNeeded > 0 ? null : 0;
    return Number(((runsNeeded * 6) / ballsRemaining).toFixed(2));
}

export function buildScoreSnapshot(innings) {
    const runs = Number(innings?.runs) || 0;
    const wickets = Number(innings?.wickets) || 0;
    const legalBalls = Number(innings?.legalBalls) || 0;

    return {
        runs,
        wickets,
        overs: formatOvers(legalBalls),
        legalBalls,
        runRate: calcRunRate(runs, legalBalls),
    };
}

// Computes batting & bowling tables directly from persisted Delivery records
export function computePlayerStats(deliveries = []) {
    const battersMap = new Map();
    const bowlersMap = new Map();

    function getBatter(name) {
        if (!battersMap.has(name)) {
            battersMap.set(name, {
                name,
                runs: 0,
                balls: 0,
                fours: 0,
                sixes: 0,
                isOut: false,
                dismissal: null,
            });
        }
        return battersMap.get(name);
    }

    function getBowler(name) {
        if (!bowlersMap.has(name)) {
            bowlersMap.set(name, {
                name,
                legalBalls: 0,
                runsConceded: 0,
                wickets: 0,
            });
        }
        return bowlersMap.get(name);
    }

    for (const ball of deliveries) {
        const batter = getBatter(ball.batter);
        const bowler = getBowler(ball.bowler);
        const extraType = ball.extras?.type || "NONE";
        const extraRuns = Number(ball.extras?.runs) || 0;
        const batterRuns = Number(ball.batterRuns) || 0;

        batter.runs += batterRuns;
        // Wides do not count as a ball faced by the batter
        if (extraType !== "WIDE") {
            batter.balls += 1;
        }
        if (batterRuns === 4) batter.fours += 1;
        if (batterRuns === 6) batter.sixes += 1;

        if (ball.isLegalDelivery) {
            bowler.legalBalls += 1;
        }

        // Byes and leg-byes are not charged against the bowler
        if (extraType === "BYE" || extraType === "LEG_BYE" || extraType === "PENALTY") {
            // Do not add to bowler's runs conceded
        } else {
            bowler.runsConceded += batterRuns + extraRuns;
        }

        if (ball.wicket?.isWicket) {
            const outName = ball.wicket.playerOut || ball.batter;
            const outBatter = getBatter(outName);
            outBatter.isOut = true;
            outBatter.dismissal = ball.wicket.dismissalType || "OUT";

            // Run-outs are not credited to the bowler
            if (ball.wicket.dismissalType !== "RUN_OUT") {
                bowler.wickets += 1;
            }
        }
    }

    const batting = Array.from(battersMap.values()).map((b) => ({
        ...b,
        strikeRate: b.balls > 0 ? Number(((b.runs * 100) / b.balls).toFixed(1)) : 0,
    }));

    const bowling = Array.from(bowlersMap.values()).map((bw) => ({
        ...bw,
        overs: formatOvers(bw.legalBalls),
        economy: calcRunRate(bw.runsConceded, bw.legalBalls),
    }));

    return { batting, bowling };
}

export function formatBallBadge(ball) {
    if (ball.wicket?.isWicket || ball.isWicket) return "W";

    const extraType = ball.extras?.type || ball.extraType || "NONE";
    const extraRuns = Number(ball.extras?.runs ?? ball.extraRuns) || 0;
    const batterRuns = Number(ball.batterRuns) || 0;

    if (extraType === "WIDE") return extraRuns > 1 ? `${extraRuns}Wd` : "Wd";
    if (extraType === "NO_BALL") {
        const total = batterRuns + extraRuns;
        return total > 1 ? `${total}Nb` : "Nb";
    }
    if (extraType === "BYE") return `${extraRuns}B`;
    if (extraType === "LEG_BYE") return `${extraRuns}Lb`;

    return String(batterRuns);
}

// Prediction bucket & scoring helpers (pure functions — easy to unit test)
export function getBucketForRuns(totalRuns) {
    const runs = Number(totalRuns) || 0;
    if (runs <= 5) return "0-5";
    if (runs <= 10) return "6-10";
    return "11+";
}

export function calculatePredictionPoints(predictedBucket, actualBucket) {
    const predictedIdx = PREDICTION_BUCKETS.indexOf(predictedBucket);
    const actualIdx = PREDICTION_BUCKETS.indexOf(actualBucket);

    if (predictedIdx === -1 || actualIdx === -1) return PREDICTION_POINTS.MISS;

    const distance = Math.abs(predictedIdx - actualIdx);
    if (distance === 0) return PREDICTION_POINTS.EXACT;
    if (distance === 1) return PREDICTION_POINTS.ADJACENT;
    return PREDICTION_POINTS.MISS;
}
