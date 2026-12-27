import "dotenv/config";
import http from "http";
import connectDB from "./db/index.js";
import { app } from "./app.js";
import {
    reconcileMatchCursor,
    registerSimulatorHooks,
    startDemoLoop,
    stopDemoLoop,
} from "./services/simulator.service.js";
import {
    broadcast,
    broadcastBall,
    closeWebSocketHub,
    getRoomClientCount,
    initWebSocketHub,
    updateBufferedCommentary,
    warmMatchBuffer,
} from "./ws/hub.js";
import { formatInningsSummary } from "./utils/ballFormatter.js";
import {
    settleOverPredictions,
    voidUnplayedOverPredictions,
} from "./services/prediction.service.js";
import {
    generateBallCommentary,
    generateInningsSummary,
} from "./services/ai.service.js";
import { Delivery } from "./models/delivery.model.js";
import { Innings } from "./models/innings.model.js";

const port = process.env.PORT || 5000;

connectDB()
    .then(() => {
        // Share one HTTP server/port between Express REST (/api) and WebSocket hub (/ws)
        const server = http.createServer(app);
        initWebSocketHub(server);

        // Wire simulator events straight into WebSocket broadcast (non-blocking)
        registerSimulatorHooks({
            onBall: ({ matchId, match, ball, delivery, innings }) => {
                // 1. Broadcast immediately (< 1s SLA) — NEVER wait for AI commentary
                broadcastBall(
                    matchId,
                    ball,
                    formatInningsSummary(innings, match?.oversPerInnings || 20)
                );

                // 2. Fire-and-forget async commentary enrichment (only hits Gemini when viewers are watching)
                void (async () => {
                    try {
                        const result = await generateBallCommentary(ball, {
                            viewerCount: getRoomClientCount(matchId),
                        });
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
                        updateBufferedCommentary?.(
                            matchId,
                            ball.seq,
                            result.commentary,
                            result.status
                        );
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
            onOverEnd: async ({
                matchId,
                cycle,
                innings,
                overNumber,
                inningsEnded,
            }) => {
                const settled = await settleOverPredictions(
                    matchId,
                    innings._id,
                    overNumber
                );
                if (inningsEnded) {
                    await voidUnplayedOverPredictions(innings._id, overNumber);
                }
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
            onInningsEnd: ({ match, innings }) => {
                // Fire-and-forget G2 AI innings summary (3 highlights)
                void (async () => {
                    try {
                        const summary = await generateInningsSummary(
                            match,
                            innings
                        );
                        await Innings.findByIdAndUpdate(innings._id, {
                            $set: { summary },
                        });
                        broadcast(match._id, {
                            type: "innings_summary",
                            matchId: match._id,
                            cycle: innings.cycle,
                            inningsNumber: innings.inningsNumber,
                            battingTeam: innings.battingTeam,
                            runs: innings.runs,
                            wickets: innings.wickets,
                            summary,
                        });
                    } catch (err) {
                        console.warn(
                            `Innings summary skipped for I${innings.inningsNumber}:`,
                            err.message
                        );
                    }
                })();
            },
            onCycleReset: ({ matchId, match, cycle, innings, previousMatch }) => {
                broadcast(matchId, {
                    type: "match_cycle",
                    matchId,
                    cycle,
                    title: match?.title,
                    seriesName: match?.seriesName,
                    teams: match?.teams,
                    toss: match?.toss?.winner ? match.toss : null,
                    previousMatch: previousMatch || null,
                    innings: formatInningsSummary(
                        innings,
                        match?.oversPerInnings || 20
                    ),
                });
            },
        });

        server.listen(port, async () => {
            console.log(`Server is running at port ${port}`);
            await reconcileMatchCursor("demo");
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
