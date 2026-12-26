import { Router } from "express";
import {
    createPrediction,
    getLeaderboard,
    getMyPredictions,
} from "../controllers/prediction.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

router.route("/:id/predictions").post(verifyJWT, createPrediction);
router.route("/:id/predictions/me").get(verifyJWT, getMyPredictions);
router.route("/:id/leaderboard").get(getLeaderboard);

export default router;
