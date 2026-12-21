import express from "express";
import cors from "cors";
import { errorHandler } from "./middlewares/error.middleware.js";

const app = express();

const corsOrigin = process.env.CORS_ORIGIN || "*";

app.use(
    cors({
        origin: corsOrigin,
        credentials: corsOrigin !== "*",
    })
);

app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));

// routes import
import healthRouter from "./routes/health.routes.js";

// routes declaration (mounted at /api — NOT /api/v1 per competition contract)
app.use("/api/health", healthRouter);

// root info route
app.get("/", (_req, res) => {
    res.json({ name: "Krikbuzz Live API", status: "ok" });
});

// global error handler (must stay after all routes)
app.use(errorHandler);

export { app };
