import { Router } from "express";
import {
    getCurrentUser,
    loginUser,
    logoutUser,
    signupUser,
    updateCurrentUser,
} from "../controllers/auth.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { authRateLimit } from "../middlewares/rateLimit.middleware.js";

const router = Router();

router.route("/signup").post(authRateLimit, signupUser);
router.route("/login").post(authRateLimit, loginUser);
router.route("/logout").post(logoutUser);
router
    .route("/me")
    .get(verifyJWT, getCurrentUser)
    .patch(verifyJWT, authRateLimit, updateCurrentUser);

export default router;
