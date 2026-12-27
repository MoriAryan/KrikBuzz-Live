import { Router } from "express";
import { askMatch } from "../controllers/ask.controller.js";
import { optionalJWT } from "../middlewares/auth.middleware.js";
import { askRateLimit } from "../middlewares/rateLimit.middleware.js";

const router = Router();

// optionalJWT allows both authenticated users and contract test scripts to call /ask
router.route("/:id/ask").post(optionalJWT, askRateLimit, askMatch);

export default router;
