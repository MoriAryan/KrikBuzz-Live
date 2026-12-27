import mongoose, { Schema } from "mongoose";
import { PREDICTION_BUCKETS } from "../constants.js";

const predictionSchema = new Schema(
    {
        match: {
            type: String,
            ref: "Match",
            required: true,
            index: true,
        },
        innings: {
            type: Schema.Types.ObjectId,
            ref: "Innings",
            required: true,
        },
        cycle: {
            type: Number,
            required: true,
            default: 1,
        },
        inningsNumber: {
            type: Number,
            required: true,
            min: 1,
        },
        overNumber: {
            type: Number,
            required: true,
            min: 1,
        },
        user: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        bucket: {
            type: String,
            enum: PREDICTION_BUCKETS,
            required: true,
        },
        status: {
            type: String,
            enum: ["LOCKED", "SETTLED", "VOID"],
            default: "LOCKED",
        },
        actualRuns: {
            type: Number,
            default: null,
        },
        actualBucket: {
            type: String,
            enum: [...PREDICTION_BUCKETS, null],
            default: null,
        },
        points: {
            type: Number,
            default: 0,
        },
    },
    { timestamps: true }
);

// Enforces 1 prediction per fan per over (per innings cycle) at the database level
predictionSchema.index(
    { innings: 1, user: 1, overNumber: 1 },
    { unique: true }
);
// Supports leaderboard aggregation queries
predictionSchema.index({ match: 1, points: -1 });

export const Prediction = mongoose.model("Prediction", predictionSchema);
