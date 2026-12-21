import { ApiError } from "../utils/apiError.js";

const errorHandler = (err, _req, res, _next) => {
    // Handle Mongoose duplicate key error cleanly (e.g. duplicate email or prediction)
    if (err?.code === 11000) {
        return res.status(409).json({
            success: false,
            message: "Duplicate record already exists",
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
    const message = err?.message || "Internal server error";

    return res.status(statusCode).json({
        success: false,
        message,
    });
};

export { errorHandler };
