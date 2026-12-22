import "dotenv/config";
import http from "http";
import connectDB from "./db/index.js";
import { app } from "./app.js";

const port = process.env.PORT || 5000;

connectDB()
    .then(() => {
        // Using http.createServer(app) so the `ws` hub shares the same port later
        const server = http.createServer(app);

        server.listen(port, () => {
            console.log(`Server is running at port ${port}`);
        });
    })
    .catch((err) => {
        console.log("MongoDB connection Failed !!", err);
    });
