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

const port = process.env.PORT || 5000;

connectDB()
    .then(() => {
        // Share one HTTP server/port between Express REST (/api) and WebSocket hub (/ws)
        const server = http.createServer(app);
        initWebSocketHub(server);

        // Wire simulator events straight into WebSocket broadcast (non-blocking)
        registerSimulatorHooks({
            onBall: ({ matchId, ball, innings }) => {
                broadcastBall(matchId, ball, formatInningsSummary(innings));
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
