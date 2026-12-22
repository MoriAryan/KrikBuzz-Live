import { asyncHandler } from "../utils/asyncHandler.js";

const healthcheck = asyncHandler(async (_req, res) => {
    // Exact contract shape: { "status": "ok" } (no ApiResponse wrapper)
    return res.status(200).json({ status: "ok" });
});

export { healthcheck };
