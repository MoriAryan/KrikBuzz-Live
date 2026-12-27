import { Router } from "express";
import { getMessages, postMessage } from "../controllers/chat.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { chatRateLimit } from "../middlewares/rateLimit.middleware.js";

const router = Router();

// Validate message shape BEFORE consuming the user's 5/10s rate-limit slot
function validateChatInput(req, res, next) {
    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
    if (!text) {
        return res.status(400).json({
            success: false,
            message: "Message text is required",
        });
    }
    if (text.length > 500) {
        return res.status(400).json({
            success: false,
            message: "Message must be 500 characters or fewer",
        });
    }
    req.body.text = text;
    return next();
}

router
    .route("/:id/chat")
    .get(getMessages)
    .post(verifyJWT, validateChatInput, chatRateLimit, postMessage);

export default router;
