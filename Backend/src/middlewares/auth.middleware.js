import jwt from "jsonwebtoken";
import { ApiError } from "../utils/apiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ACCESS_TOKEN_COOKIE } from "../utils/authCookie.js";
import { User } from "../models/user.model.js";

// Shared token extractor: checks Authorization Bearer first (contract), falls back to cookie
function extractToken(req) {
    const authHeader = req.header("Authorization");
    if (authHeader && authHeader.startsWith("Bearer ")) {
        const bearerToken = authHeader.slice(7).trim();
        if (bearerToken) return bearerToken;
    }

    return req.cookies?.[ACCESS_TOKEN_COOKIE] || null;
}

const verifyJWT = asyncHandler(async (req, _res, next) => {
    const token = extractToken(req);

    if (!token) {
        throw new ApiError(401, "Unauthorized request");
    }

    try {
        const decodedToken = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET, {
            algorithms: ["HS256"],
        });
        const user = await User.findById(decodedToken?._id).select("-password");

        if (!user) {
            throw new ApiError(401, "Invalid access token");
        }

        req.user = user;
        next();
    } catch (error) {
        throw new ApiError(401, error?.message || "Invalid access token");
    }
});

// Attaches req.user when a valid token is present, otherwise lets guests continue
const optionalJWT = asyncHandler(async (req, _res, next) => {
    const token = extractToken(req);
    if (!token) return next();

    try {
        const decodedToken = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET, {
            algorithms: ["HS256"],
        });
        const user = await User.findById(decodedToken?._id).select("-password");
        if (user) {
            req.user = user;
        }
    } catch {
        // Ignore expired/invalid tokens on public endpoints
    }

    next();
});

const requireRole = (...allowedRoles) => {
    return (req, _res, next) => {
        if (!req.user) {
            return next(new ApiError(401, "Unauthorized request"));
        }

        if (!allowedRoles.includes(req.user.role)) {
            return next(
                new ApiError(403, "Forbidden: insufficient permissions")
            );
        }

        next();
    };
};

export { verifyJWT, optionalJWT, requireRole };
