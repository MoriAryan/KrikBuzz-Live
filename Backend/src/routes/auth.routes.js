import { Router } from "express";
import {
    getCurrentUser,
    loginUser,
    logoutUser,
    signupUser,
} from "../controllers/auth.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

router.route("/signup").post(signupUser);
router.route("/login").post(loginUser);
router.route("/logout").post(logoutUser);
router.route("/me").get(verifyJWT, getCurrentUser);

export default router;
