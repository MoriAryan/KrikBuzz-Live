import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/apiError.js";
import {
    ACCESS_TOKEN_COOKIE,
    getAuthCookieOptions,
    getClearAuthCookieOptions,
} from "../utils/authCookie.js";
import { USER_ROLES } from "../constants.js";
import { User } from "../models/user.model.js";

const ALLOWED_AVATARS = new Set([
    "turf-crease",
    "cherry-seam",
    "amber-stump",
    "slate-chevron",
    "cream-stripes",
    "floodlight",
]);

// Single safe user serializer so signup, login, and /me always return the same shape
function formatPublicUser(user) {
    return {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar || "turf-crease",
    };
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const signupUser = asyncHandler(async (req, res) => {
    // 1. read required fields strictly as strings (blocks NoSQL operator objects like { $ne: "" })
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const email =
        typeof req.body?.email === "string"
            ? req.body.email.trim().toLowerCase()
            : "";
    const password =
        typeof req.body?.password === "string" ? req.body.password : "";

    // 2. validate inputs & bounds
    if (!name || !email || !password) {
        throw new ApiError(400, "Name, email, and password are required");
    }

    if (name.length > 80) {
        throw new ApiError(400, "Name must be 80 characters or fewer");
    }

    if (email.length > 120 || !EMAIL_REGEX.test(email)) {
        throw new ApiError(400, "Please provide a valid email address");
    }

    if (password.length < 6 || Buffer.byteLength(password, "utf8") > 72) {
        throw new ApiError(
            400,
            "Password must be at least 6 characters and at most 72 bytes"
        );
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
    // 1. read & validate credentials strictly as strings
    const email =
        typeof req.body?.email === "string"
            ? req.body.email.trim().toLowerCase()
            : "";
    const password =
        typeof req.body?.password === "string" ? req.body.password : "";

    if (!email || !password) {
        throw new ApiError(400, "Email and password are required");
    }

    if (email.length > 120 || password.length > 128) {
        throw new ApiError(401, "Invalid email or password");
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

const updateCurrentUser = asyncHandler(async (req, res) => {
    const updates = {};

    if (req.body?.name !== undefined) {
        const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
        if (!name || name.length > 80) {
            throw new ApiError(400, "Name must be between 1 and 80 characters");
        }
        updates.name = name;
    }

    if (req.body?.avatar !== undefined) {
        const avatar =
            typeof req.body.avatar === "string" ? req.body.avatar.trim() : "";
        if (!ALLOWED_AVATARS.has(avatar)) {
            throw new ApiError(400, "Invalid avatar selection");
        }
        updates.avatar = avatar;
    }

    if (Object.keys(updates).length === 0) {
        throw new ApiError(400, "Provide a name or avatar to update");
    }

    const updated = await User.findByIdAndUpdate(
        req.user._id,
        { $set: updates },
        { returnDocument: "after", runValidators: true }
    );
    if (!updated) {
        throw new ApiError(404, "User not found");
    }

    return res.status(200).json({
        user: formatPublicUser(updated),
    });
});

export { signupUser, loginUser, logoutUser, getCurrentUser, updateCurrentUser };
