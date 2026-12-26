import { Router } from "express";
import { getMessages, postMessage } from "../controllers/chat.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { chatRateLimit } from "../middlewares/rateLimit.middleware.js";

const router = Router();

router.route("/:id/chat").get(getMessages).post(verifyJWT, chatRateLimit, postMessage);

export default router;
