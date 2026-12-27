import { Delivery } from "../models/delivery.model.js";
import { Prediction } from "../models/prediction.model.js";
import {
    calculatePredictionPoints,
    getBucketForRuns,
} from "./scoring.service.js";
import { PREDICTION_POINTS } from "../constants.js";

// Reusable MongoDB aggregation for both GET /leaderboard and live WS push
export async function getLeaderboardData(matchId) {
    const rows = await Prediction.aggregate([
        {
            $match: {
                match: matchId,
                status: "SETTLED",
            },
        },
        {
            $group: {
                _id: "$user",
                points: { $sum: "$points" },
                total: { $sum: 1 },
                correct: {
                    $sum: {
                        $cond: [{ $eq: ["$points", PREDICTION_POINTS.EXACT] }, 1, 0],
                    },
                },
                adjacent: {
                    $sum: {
                        $cond: [
                            { $eq: ["$points", PREDICTION_POINTS.ADJACENT] },
                            1,
                            0,
                        ],
                    },
                },
            },
        },
        {
            $lookup: {
                from: "users",
                localField: "_id",
                foreignField: "_id",
                as: "userDoc",
            },
        },
        {
            $unwind: {
                path: "$userDoc",
                preserveNullAndEmptyArrays: true,
            },
        },
        {
            $project: {
                _id: 0,
                userId: "$_id",
                name: { $ifNull: ["$userDoc.name", "Fan"] },
                points: 1,
                correct: 1,
                adjacent: 1,
                total: 1,
            },
        },
        {
            $sort: {
                points: -1,
                correct: -1,
                name: 1,
            },
        },
    ]);

    return rows.map((row, index) => ({
        rank: index + 1,
        ...row,
    }));
}

// Settles all LOCKED predictions for a completed over (idempotent)
export async function settleOverPredictions(matchId, inningsId, overNumber) {
    // 1. Sum total runs (bat + all extras) in this over from persisted deliveries
    const overDeliveries = await Delivery.find({
        match: matchId,
        innings: inningsId,
        overNumber,
    })
        .select("totalRuns")
        .lean();

    const actualRuns = overDeliveries.reduce(
        (sum, d) => sum + (Number(d.totalRuns) || 0),
        0
    );
    const actualBucket = getBucketForRuns(actualRuns);

    // 2. Load unsettled predictions for this exact over
    const pendingPredictions = await Prediction.find({
        match: matchId,
        innings: inningsId,
        overNumber,
        status: "LOCKED",
    })
        .select("_id bucket")
        .lean();

    // 3. Batch-update predictions with points & actual outcome
    if (pendingPredictions.length > 0) {
        const ops = pendingPredictions.map((pred) => ({
            updateOne: {
                filter: { _id: pred._id, status: "LOCKED" },
                update: {
                    $set: {
                        status: "SETTLED",
                        actualRuns,
                        actualBucket,
                        points: calculatePredictionPoints(
                            pred.bucket,
                            actualBucket
                        ),
                    },
                },
            },
        }));

        await Prediction.bulkWrite(ops);
    }

    // 4. Return updated leaderboard snapshot for immediate WS broadcast
    const leaderboard = await getLeaderboardData(matchId);

    return {
        settledCount: pendingPredictions.length,
        actualRuns,
        actualBucket,
        leaderboard,
    };
}

// Voids LOCKED predictions for overs that will never be bowled (e.g. all-out or chase finished early)
export async function voidUnplayedOverPredictions(inningsId, lastPlayedOver) {
    const res = await Prediction.updateMany(
        {
            innings: inningsId,
            overNumber: { $gt: lastPlayedOver },
            status: "LOCKED",
        },
        {
            $set: {
                status: "VOID",
                points: 0,
            },
        }
    );
    return res.modifiedCount || 0;
}

// Computes exact all-time user points for a match (never limited to the latest 50 rows)
export async function getUserTotalPoints(matchId, userId) {
    const rows = await Prediction.aggregate([
        {
            $match: {
                match: matchId,
                user: userId,
                status: "SETTLED",
            },
        },
        {
            $group: {
                _id: null,
                totalPoints: { $sum: "$points" },
            },
        },
    ]);
    return rows[0]?.totalPoints || 0;
}

export function formatPrediction(pred) {
    return {
        _id: pred._id,
        id: pred._id,
        matchId: pred.match,
        cycle: pred.cycle,
        innings: pred.inningsNumber,
        over: pred.overNumber,
        userId: pred.user,
        bucket: pred.bucket,
        status: pred.status,
        actualRuns: pred.actualRuns,
        actualBucket: pred.actualBucket,
        points: pred.points,
        createdAt: pred.createdAt,
    };
}
