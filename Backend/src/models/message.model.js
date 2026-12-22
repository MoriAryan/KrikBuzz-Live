import mongoose, { Schema } from "mongoose";

const messageSchema = new Schema(
    {
        match: {
            type: String,
            ref: "Match",
            required: true,
            index: true,
        },
        user: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        text: {
            type: String,
            required: [true, "Message text is required"],
            trim: true,
            maxlength: 500,
        },
        moderationStatus: {
            type: String,
            enum: ["APPROVED"],
            default: "APPROVED",
        },
    },
    { timestamps: true }
);

// Fast retrieval of recent chat messages for a match
messageSchema.index({ match: 1, createdAt: -1 });

export const Message = mongoose.model("Message", messageSchema);
