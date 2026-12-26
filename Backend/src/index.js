import "dotenv/config";
import http from "http";
import connectDB from "./db/index.js";
import { app } from "./app.js";
import {
    registerSimulatorHooks,
    startDemoLoop,
    stopDemoLoop,
} from "./services/simulator.service.js";
import {
    broadcast,
    broadcastBall,
    closeWebSocketHub,
    initWebSocketHub,
    warmMatchBuffer,
} from "./ws/hub.js";
import { formatInningsSummary } from "./utils/ballFormatter.js";
import { settleOverPredictions } from "./services/prediction.service.js";
import { generateBallCommentary } from "./services/ai.service.js";
import { Delivery } from "./models/delivery.model.js";

const port = process.env.PORT || 5000;

connectDB()
    .then(() => {
        // Share one HTTP server/port between Express REST (/api) and WebSocket hub (/ws)
        const server = http.createServer(app);
        initWebSocketHub(server);

        // Wire simulator events straight into WebSocket broadcast (non-blocking)
        registerSimulatorHooks({
            onBall: ({ matchId, ball, delivery, innings }) => {
                // 1. Broadcast immediately (< 1s SLA) — NEVER wait for AI commentary
                broadcastBall(matchId, ball, formatInningsSummary(innings));

                // 2. Fire-and-forget async commentary enrichment
                void (async () => {
                    try {
                        const result = await generateBallCommentary(ball);
                        if (
                            !result?.commentary ||
                            result.status === "FALLBACK"
                        ) {
                            return;
                        }
                        await Delivery.findByIdAndUpdate(delivery._id, {
                            $set: {
                                commentary: result.commentary,
                                commentaryStatus: result.status,
                            },
                        });
                        broadcast(matchId, {
                            type: "commentary",
                            matchId,
                            seq: ball.seq,
                            commentary: result.commentary,
                            commentaryStatus: result.status,
                        });
                    } catch (err) {
                        console.warn(
                            `Async commentary update skipped for seq=${ball.seq}:`,
                            err.message
                        );
                    }
                })();
            },
            onOverEnd: async ({ matchId, cycle, innings, overNumber }) => {
                const settled = await settleOverPredictions(
                    matchId,
                    innings._id,
                    overNumber
                );
                broadcast(matchId, {
                    type: "leaderboard",
                    matchId,
                    cycle,
                    innings: innings.inningsNumber,
                    over: overNumber,
                    actualRuns: settled.actualRuns,
                    actualBucket: settled.actualBucket,
                    settledCount: settled.settledCount,
                    leaderboard: settled.leaderboard,
                });
            },
            onCycleReset: ({ matchId, cycle, innings }) => {
                broadcast(matchId, {
                    type: "match_cycle",
                    matchId,
                    cycle,
                    innings: formatInningsSummary(innings),
                });
            },
        });

        server.listen(port, async () => {
            console.log(`Server is running at port ${port}`);
            await warmMatchBuffer("demo");
            await startDemoLoop();
        });

        const shutdown = () => {
            stopDemoLoop();
            closeWebSocketHub();
            server.close(() => process.exit(0));
        };

        process.on("SIGINT", shutdown);
        process.on("SIGTERM", shutdown);
    })
    .catch((err) => {
        console.log("MongoDB connection Failed !!", err);
    });
