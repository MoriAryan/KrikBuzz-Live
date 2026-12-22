import mongoose, { Schema } from "mongoose";

const deliveryExtrasSchema = new Schema(
    {
        type: {
            type: String,
            enum: ["NONE", "WIDE", "NO_BALL", "BYE", "LEG_BYE", "PENALTY"],
            default: "NONE",
        },
        runs: {
            type: Number,
            default: 0,
        },
    },
    { _id: false }
);

const wicketSchema = new Schema(
    {
        isWicket: {
            type: Boolean,
            default: false,
        },
        dismissalType: {
            type: String,
            enum: [
                null,
                "BOWLED",
                "CAUGHT",
                "LBW",
                "RUN_OUT",
                "STUMPED",
                "HIT_WICKET",
            ],
            default: null,
        },
        playerOut: {
            type: String,
            default: null,
            trim: true,
        },
        fielder: {
            type: String,
            default: null,
            trim: true,
        },
    },
    { _id: false }
);

const scoreSnapshotSchema = new Schema(
    {
        runs: {
            type: Number,
            required: true,
        },
        wickets: {
            type: Number,
            required: true,
        },
        overs: {
            type: String,
            required: true,
        },
        legalBalls: {
            type: Number,
            required: true,
        },
        runRate: {
            type: Number,
            required: true,
        },
    },
    { _id: false }
);

const deliverySchema = new Schema(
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
            index: true,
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
        // Strictly increasing match-wide sequence number used by WS replay & ?since=
        seq: {
            type: Number,
            required: true,
        },
        overNumber: {
            type: Number,
            required: true,
            min: 1,
        },
        ballInOver: {
            type: Number,
            required: true,
            min: 1,
            max: 6,
        },
        batter: {
            type: String,
            required: true,
            trim: true,
        },
        nonStriker: {
            type: String,
            default: "",
            trim: true,
        },
        bowler: {
            type: String,
            required: true,
            trim: true,
        },
        batterRuns: {
            type: Number,
            required: true,
            default: 0,
        },
        extras: {
            type: deliveryExtrasSchema,
            default: () => ({}),
        },
        totalRuns: {
            type: Number,
            required: true,
            default: 0,
        },
        // False for wides and no-balls
        isLegalDelivery: {
            type: Boolean,
            required: true,
            default: true,
        },
        wicket: {
            type: wicketSchema,
            default: () => ({}),
        },
        scoreSnapshot: {
            type: scoreSnapshotSchema,
            required: true,
        },
        commentary: {
            type: String,
            default: "",
            trim: true,
        },
        commentaryStatus: {
            type: String,
            enum: ["PENDING", "GENERATED", "CACHED", "FALLBACK", "FAILED"],
            default: "PENDING",
        },
    },
    { timestamps: true }
);

// Guarantees strictly ordered, deduplicated replay across the match
deliverySchema.index({ match: 1, seq: 1 }, { unique: true });
// Fast over-end run totals & pruning old cycles
deliverySchema.index({ match: 1, cycle: 1, inningsNumber: 1, overNumber: 1 });
// Fast innings-scoped queries for player stats / Ask the Match
deliverySchema.index({ innings: 1, seq: 1 });

export const Delivery = mongoose.model("Delivery", deliverySchema);
