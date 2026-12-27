import mongoose, { Schema } from "mongoose";
import { MATCH_STATUS } from "../constants.js";

const teamSideSchema = new Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },
        shortName: {
            type: String,
            required: true,
            uppercase: true,
            trim: true,
        },
        playingXI: [
            {
                type: String,
                trim: true,
            },
        ],
    },
    { _id: false }
);

const simulationSchema = new Schema(
    {
        enabled: {
            type: Boolean,
            default: false,
        },
        intervalMs: {
            type: Number,
            default: 3000,
        },
        loopForever: {
            type: Boolean,
            default: false,
        },
        lastGeneratedAt: {
            type: Date,
            default: null,
        },
    },
    { _id: false }
);

const matchSchema = new Schema(
    {
        // String _id so the required "demo" match never triggers a Mongoose ObjectId CastError
        _id: {
            type: String,
            required: true,
            trim: true,
        },
        title: {
            type: String,
            required: true,
            trim: true,
        },
        seriesName: {
            type: String,
            default: "Krikbuzz Demo Series",
            trim: true,
        },
        format: {
            type: String,
            enum: ["T20", "ODI", "CUSTOM"],
            default: "T20",
        },
        oversPerInnings: {
            type: Number,
            default: 20,
            min: 1,
        },
        status: {
            type: String,
            enum: Object.values(MATCH_STATUS),
            default: MATCH_STATUS.UPCOMING,
            index: true,
        },
        teams: {
            teamA: {
                type: teamSideSchema,
                required: true,
            },
            teamB: {
                type: teamSideSchema,
                required: true,
            },
        },
        // Increments every time the looping demo restarts; never collides old innings/predictions
        cycle: {
            type: Number,
            default: 1,
        },
        // Strictly increasing match-wide sequence number across all cycles; NEVER reset
        lastSeq: {
            type: Number,
            default: 0,
        },
        currentInningsNumber: {
            type: Number,
            default: 1,
        },
        currentInnings: {
            type: Schema.Types.ObjectId,
            ref: "Innings",
            default: null,
        },
        scheduledAt: {
            type: Date,
            default: null,
        },
        startedAt: {
            type: Date,
            default: null,
        },
        completedAt: {
            type: Date,
            default: null,
        },
        toss: {
            winner: {
                type: String,
                default: null,
                trim: true,
            },
            decision: {
                type: String,
                enum: ["BAT", "BOWL", null],
                default: null,
            },
        },
        winner: {
            type: String,
            default: null,
            trim: true,
        },
        resultDescription: {
            type: String,
            default: "",
            trim: true,
        },
        simulation: {
            type: simulationSchema,
            default: () => ({}),
        },
    },
    { timestamps: true }
);

export const Match = mongoose.model("Match", matchSchema);
