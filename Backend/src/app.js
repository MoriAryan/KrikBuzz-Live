import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { errorHandler } from "./middlewares/error.middleware.js";
import { securityHeaders } from "./middlewares/security.middleware.js";
import { globalApiLimit } from "./middlewares/rateLimit.middleware.js";

const app = express();

// Trust first reverse proxy (Render) so req.ip reflects the real client IP for rate limiting
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(securityHeaders);

const rawCorsOrigin = (process.env.CORS_ORIGIN || "*").trim();
const allowedOrigins =
    rawCorsOrigin === "*"
        ? []
        : rawCorsOrigin
              .split(",")
              .map((o) => o.trim())
              .filter(Boolean);

app.use(
    cors({
        origin:
            rawCorsOrigin === "*"
                ? "*"
                : (origin, callback) => {
                      // Allow non-browser clients (curl, contract tests) and configured web origins
                      if (!origin || allowedOrigins.includes(origin)) {
                          callback(null, true);
                      } else {
                          callback(new Error(`Origin ${origin} not allowed by CORS`));
                      }
                  },
        credentials: rawCorsOrigin !== "*",
    })
);

app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(cookieParser());

// routes import
import healthRouter from "./routes/health.routes.js";
import authRouter from "./routes/auth.routes.js";
import matchRouter from "./routes/match.routes.js";
import predictionRouter from "./routes/prediction.routes.js";
import chatRouter from "./routes/chat.routes.js";
import askRouter from "./routes/ask.routes.js";

// routes declaration (mounted at /api — NOT /api/v1 per competition contract)
app.use("/api", globalApiLimit);
app.use("/api/health", healthRouter);
app.use("/api/auth", authRouter);
app.use("/api/matches", matchRouter);
app.use("/api/matches", predictionRouter);
app.use("/api/matches", chatRouter);
app.use("/api/matches", askRouter);

// root info route
app.get("/", (_req, res) => {
    res.json({ name: "Krikbuzz Live API", status: "ok" });
});

// global error handler (must stay after all routes)
app.use(errorHandler);

export { app };
