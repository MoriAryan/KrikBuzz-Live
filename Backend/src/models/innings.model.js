import mongoose, { Schema } from "mongoose";
import { INNINGS_STATUS } from "../constants.js";

const inningsExtrasSchema = new Schema(
    {
        wides: {
            type: Number,
            default: 0,
        },
        noBalls: {
            type: Number,
            default: 0,
        },
        byes: {
            type: Number,
            default: 0,
        },
        legByes: {
            type: Number,
            default: 0,
        },
        penalty: {
            type: Number,
            default: 0,
        },
    },
    { _id: false }
);

const inningsSummarySchema = new Schema(
    {
        text: {
            type: String,
            default: "",
        },
        highlights: [
            {
                type: String,
            },
        ],
        generatedAt: {
            type: Date,
            default: null,
        },
    },
    { _id: false }
);

const inningsSchema = new Schema(
    {
        match: {
            type: String,
            ref: "Match",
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
        battingTeam: {
            type: String,
            required: true,
            trim: true,
        },
        bowlingTeam: {
            type: String,
            required: true,
            trim: true,
        },
        status: {
            type: String,
            enum: Object.values(INNINGS_STATUS),
            default: INNINGS_STATUS.NOT_STARTED,
        },
        runs: {
            type: Number,
            default: 0,
        },
        wickets: {
            type: Number,
            default: 0,
            max: 10,
        },
        // Legal balls only (excludes wides & no-balls) — source for overs & run rate
        legalBalls: {
            type: Number,
            default: 0,
        },
        target: {
            type: Number,
            default: null,
        },
        striker: {
            type: String,
            default: "",
            trim: true,
        },
        nonStriker: {
            type: String,
            default: "",
            trim: true,
        },
        currentBowler: {
            type: String,
            default: "",
            trim: true,
        },
        extras: {
            type: inningsExtrasSchema,
            default: () => ({}),
        },
        // Optional AI innings summary (G2 — 3 highlights when innings ends)
        summary: {
            type: inningsSummarySchema,
            default: () => ({}),
        },
    },
    { timestamps: true }
);

inningsSchema.index(
    { match: 1, cycle: 1, inningsNumber: 1 },
    { unique: true }
);

export const Innings = mongoose.model("Innings", inningsSchema);
