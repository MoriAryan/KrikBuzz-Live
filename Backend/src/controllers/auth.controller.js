import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/apiError.js";
import {
    ACCESS_TOKEN_COOKIE,
    getAuthCookieOptions,
    getClearAuthCookieOptions,
} from "../utils/authCookie.js";
import { USER_ROLES } from "../constants.js";
import { User } from "../models/user.model.js";

// Single safe user serializer so signup, login, and /me always return the same shape
function formatPublicUser(user) {
    return {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
    };
}

const signupUser = asyncHandler(async (req, res) => {
    // 1. read required fields only (contract sends { email, password, name })
    const name = req.body?.name?.trim();
    const email = req.body?.email?.trim().toLowerCase();
    const password = req.body?.password;

    // 2. validate inputs
    if (!name || !email || !password) {
        throw new ApiError(400, "Name, email, and password are required");
    }

    if (!email.includes("@")) {
        throw new ApiError(400, "Please provide a valid email address");
    }

    if (String(password).length < 6) {
        throw new ApiError(400, "Password must be at least 6 characters");
    }

    // 3. check duplicate email
    const existingUser = await User.findOne({ email });
    if (existingUser) {
        throw new ApiError(409, "An account with this email already exists");
    }

    // 4. create user — ALWAYS force role: "fan" (never trust role from client body)
    const user = await User.create({
        name,
        email,
        password,
        role: USER_ROLES.FAN,
    });

    // 5. generate JWT and set httpOnly cookie alongside exact contract JSON
    const token = user.generateAccessToken();

    return res
        .status(201)
        .cookie(ACCESS_TOKEN_COOKIE, token, getAuthCookieOptions())
        .json({
            token,
            user: formatPublicUser(user),
        });
});

const loginUser = asyncHandler(async (req, res) => {
    // 1. read & validate credentials
    const email = req.body?.email?.trim().toLowerCase();
    const password = req.body?.password;

    if (!email || !password) {
        throw new ApiError(400, "Email and password are required");
    }

    // 2. find user by email
    const user = await User.findOne({ email });
    if (!user) {
        throw new ApiError(401, "Invalid email or password");
    }

    // 3. verify password using bcrypt method on User model
    const isPasswordValid = await user.isPasswordCorrect(password);
    if (!isPasswordValid) {
        throw new ApiError(401, "Invalid email or password");
    }

    // 4. generate JWT and set httpOnly cookie alongside exact contract JSON
    const token = user.generateAccessToken();

    return res
        .status(200)
        .cookie(ACCESS_TOKEN_COOKIE, token, getAuthCookieOptions())
        .json({
            token,
            user: formatPublicUser(user),
        });
});

const logoutUser = asyncHandler(async (_req, res) => {
    return res
        .status(200)
        .clearCookie(ACCESS_TOKEN_COOKIE, getClearAuthCookieOptions())
        .json({ status: "ok", message: "Logged out successfully" });
});

const getCurrentUser = asyncHandler(async (req, res) => {
    return res.status(200).json({
        user: formatPublicUser(req.user),
    });
});

export { signupUser, loginUser, logoutUser, getCurrentUser };
