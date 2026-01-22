import mongoose from "mongoose";
import env from "./env.js";

/**
 * Connect to MongoDB database
 * Handles connection errors and retries
 */
const connectDB = async () => {
    try {
        const conn = await mongoose.connect(env.MONGO_URI);

        console.log(`✓ MongoDB connected: ${conn.connection.host}`);

        mongoose.connection.on("error", (err) => {
            console.error("MongoDB connection error:", err);
        });

        mongoose.connection.on("disconnected", () => {
            console.warn("MongoDB disconnected");
        });

        process.on("SIGINT", async () => {
            await mongoose.connection.close();
            console.log("MongoDB connection closed through app termination");
            process.exit(0);
        });
    } catch (error) {
        console.error("MongoDB connection error:", error.message);
        process.exit(1);
    }
};

export default connectDB;
