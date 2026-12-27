import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/apiError.js";
import { Match } from "../models/match.model.js";
import { Message } from "../models/message.model.js";
import { moderateMessage } from "../services/ai.service.js";
import { broadcast } from "../ws/hub.js";

const MAX_CHAT_HISTORY = 50;
const MAX_MESSAGE_LENGTH = 500;

function formatChatMessage(doc, fallbackUser = null) {
    const isPopulatedUser =
        doc.user && typeof doc.user === "object" && typeof doc.user.name === "string";
    const userObj = isPopulatedUser ? doc.user : fallbackUser;

    return {
        _id: doc._id,
        id: doc._id,
        matchId: doc.match,
        userId: userObj?._id || doc.user,
        userName: userObj?.name || "Fan",
        userAvatar: userObj?.avatar || null,
        text: doc.text,
        createdAt: doc.createdAt,
    };
}

const getMessages = asyncHandler(async (req, res) => {
    const matchId = req.params.id;

    const matchExists = await Match.exists({ _id: matchId });
    if (!matchExists) {
        throw new ApiError(404, `Match "${matchId}" not found`);
    }

    // Fetch newest 50, then reverse so UI receives chronological oldest -> newest
    const docs = await Message.find({ match: matchId })
        .sort({ createdAt: -1 })
        .limit(MAX_CHAT_HISTORY)
        .populate("user", "name avatar")
        .lean();

    const messages = docs.reverse().map((doc) => formatChatMessage(doc));

    return res.status(200).json({ messages });
});

const postMessage = asyncHandler(async (req, res) => {
    const matchId = req.params.id;

    // 1. Validate message text
    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
    if (!text) {
        throw new ApiError(400, "Message text is required");
    }

    if (text.length > MAX_MESSAGE_LENGTH) {
        throw new ApiError(
            400,
            `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer`
        );
    }

    // 2. Verify match exists
    const matchExists = await Match.exists({ _id: matchId });
    if (!matchExists) {
        throw new ApiError(404, `Match "${matchId}" not found`);
    }

    // 3. Moderate BEFORE saving or broadcasting (blocked abuse -> HTTP 422)
    const moderation = await moderateMessage(text);
    if (!moderation.allowed) {
        throw new ApiError(
            422,
            moderation.reason || "Message blocked by moderation policy"
        );
    }

    // 4. Persist approved message & broadcast live over WebSocket
    const messageDoc = await Message.create({
        match: matchId,
        user: req.user._id,
        text,
        moderationStatus: "APPROVED",
    });

    const formatted = formatChatMessage(messageDoc, req.user);

    broadcast(matchId, {
        type: "chat",
        matchId,
        message: formatted,
    });

    return res.status(201).json(formatted);
});

export { getMessages, postMessage };
