import "dotenv/config";
import http from "http";
import connectDB from "./db/index.js";
import { app } from "./app.js";
import { startDemoLoop, stopDemoLoop } from "./services/simulator.service.js";

const port = process.env.PORT || 5000;

connectDB()
    .then(() => {
        // Using http.createServer(app) so the `ws` hub shares the same port in Phase 3
        const server = http.createServer(app);

        server.listen(port, async () => {
            console.log(`Server is running at port ${port}`);
            await startDemoLoop();
        });

        const shutdown = () => {
            stopDemoLoop();
            server.close(() => process.exit(0));
        };

        process.on("SIGINT", shutdown);
        process.on("SIGTERM", shutdown);
    })
    .catch((err) => {
        console.log("MongoDB connection Failed !!", err);
    });
