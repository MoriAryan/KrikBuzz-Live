import { Router } from "express";
import {
    getMatchBalls,
    getMatchById,
    getMatches,
    simulateBall,
} from "../controllers/match.controller.js";
import { requireRole, verifyJWT } from "../middlewares/auth.middleware.js";
import { simulateRateLimit } from "../middlewares/rateLimit.middleware.js";
import { USER_ROLES } from "../constants.js";

const router = Router();

router.route("/").get(getMatches);
router.route("/:id").get(getMatchById);
router.route("/:id/balls").get(getMatchBalls);
router
    .route("/:id/simulate")
    .post(
        verifyJWT,
        requireRole(USER_ROLES.ADMIN),
        simulateRateLimit,
        simulateBall
    );

export default router;
