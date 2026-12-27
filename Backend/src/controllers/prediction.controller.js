import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/apiError.js";
import {
    INNINGS_STATUS,
    MATCH_STATUS,
    PREDICTION_BUCKETS,
} from "../constants.js";
import { Match } from "../models/match.model.js";
import { Innings } from "../models/innings.model.js";
import { Delivery } from "../models/delivery.model.js";
import { Prediction } from "../models/prediction.model.js";
import {
    formatPrediction,
    getLeaderboardData,
} from "../services/prediction.service.js";

const createPrediction = asyncHandler(async (req, res) => {
    const matchId = req.params.id;

    // 1. Read & validate input ({ innings, over, bucket })
    const inningsNumber = Number(req.body?.innings);
    const overNumber = Number(req.body?.over);
    const bucket =
        typeof req.body?.bucket === "string" ? req.body.bucket.trim() : "";

    if (!Number.isInteger(inningsNumber) || inningsNumber < 1) {
        throw new ApiError(400, "'innings' must be a positive integer");
    }

    if (!Number.isInteger(overNumber) || overNumber < 1) {
        throw new ApiError(400, "'over' must be a positive integer");
    }

    if (!PREDICTION_BUCKETS.includes(bucket)) {
        throw new ApiError(
            400,
            `'bucket' must be one of: ${PREDICTION_BUCKETS.join(", ")}`
        );
    }

    // 2. Verify match exists and is currently live
    const match = await Match.findById(matchId).lean();
    if (!match) {
        throw new ApiError(404, `Match "${matchId}" not found`);
    }

    if (match.status !== MATCH_STATUS.LIVE) {
        throw new ApiError(409, "Predictions are only open for live matches");
    }

    if (overNumber > match.oversPerInnings) {
        throw new ApiError(
            400,
            `Over ${overNumber} exceeds match format (${match.oversPerInnings} overs)`
        );
    }

    // 3. Load target innings doc for the current cycle
    const inningsDoc = await Innings.findOne({
        match: match._id,
        cycle: match.cycle,
        inningsNumber,
    }).lean();

    if (!inningsDoc) {
        throw new ApiError(
            400,
            `Innings ${inningsNumber} has not started yet`
        );
    }

    // 4. Enforce over-start lock (completed innings, past over, OR any ball already bowled in target over)
    if (inningsDoc.status === INNINGS_STATUS.COMPLETED) {
        throw new ApiError(
            409,
            `Innings ${inningsNumber} is already completed`
        );
    }

    const currentOverNumber = Math.floor(inningsDoc.legalBalls / 6) + 1;
    if (overNumber < currentOverNumber) {
        throw new ApiError(
            409,
            `Over ${overNumber} has already finished and predictions are locked`
        );
    }

    const overStarted = await Delivery.exists({
        match: match._id,
        innings: inningsDoc._id,
        overNumber,
    });

    if (overStarted) {
        throw new ApiError(
            409,
            `Over ${overNumber} has already started and predictions are locked`
        );
    }

    // 5. Save prediction (unique index { innings, user, overNumber } catches concurrent duplicates -> 409)
    try {
        const prediction = await Prediction.create({
            match: match._id,
            innings: inningsDoc._id,
            cycle: match.cycle,
            inningsNumber,
            overNumber,
            user: req.user._id,
            bucket,
            status: "LOCKED",
            points: 0,
        });

        return res.status(201).json(formatPrediction(prediction));
    } catch (err) {
        if (err?.code === 11000) {
            throw new ApiError(
                409,
                `You already predicted over ${overNumber} of innings ${inningsNumber}`
            );
        }
        throw err;
    }
});

const getMyPredictions = asyncHandler(async (req, res) => {
    const matchId = req.params.id;

    const match = await Match.findById(matchId).lean();
    if (!match) {
        throw new ApiError(404, `Match "${matchId}" not found`);
    }

    const predictions = await Prediction.find({
        match: matchId,
        user: req.user._id,
    })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean();

    const totalPoints = predictions
        .filter((p) => p.status === "SETTLED")
        .reduce((sum, p) => sum + (Number(p.points) || 0), 0);

    return res.status(200).json({
        predictions: predictions.map(formatPrediction),
        totalPoints,
    });
});

const getLeaderboard = asyncHandler(async (req, res) => {
    const matchId = req.params.id;

    const matchExists = await Match.exists({ _id: matchId });
    if (!matchExists) {
        throw new ApiError(404, `Match "${matchId}" not found`);
    }

    const leaderboard = await getLeaderboardData(matchId);

    return res.status(200).json({ leaderboard });
});

export { createPrediction, getMyPredictions, getLeaderboard };
