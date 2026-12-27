import { ApiError } from "../utils/apiError.js";

const errorHandler = (err, _req, res, _next) => {
    // Handle malformed JSON request bodies cleanly
    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
        return res.status(400).json({
            success: false,
            message: "Invalid JSON payload",
        });
    }

    // Handle Mongoose duplicate key error cleanly (e.g. duplicate email or prediction)
    if (err?.code === 11000) {
        return res.status(409).json({
            success: false,
            message: "Duplicate record already exists",
        });
    }

    // Handle Mongoose invalid ObjectId / type cast errors
    if (err?.name === "CastError") {
        return res.status(400).json({
            success: false,
            message: "Invalid identifier format",
        });
    }

    // Handle Mongoose validation errors
    if (err?.name === "ValidationError") {
        return res.status(400).json({
            success: false,
            message: err.message || "Validation failed",
        });
    }

    const statusCode =
        err instanceof ApiError ? err.statusCode : err?.statusCode || 500;

    // Never leak internal stack/DB details on unexpected 500 errors
    if (statusCode >= 500) {
        console.error("Unhandled server error:", err?.message || err);
        return res.status(statusCode).json({
            success: false,
            message: "Internal server error",
        });
    }

    return res.status(statusCode).json({
        success: false,
        message: err?.message || "Request failed",
    });
};

export { errorHandler };
