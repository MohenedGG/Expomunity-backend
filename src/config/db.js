import mongoose from "mongoose";
import env from "./env.js";

/**
 * Connect to MongoDB database
 * Handles connection errors and retries
 */
const connectDB = async () => {
    try {
        const conn = await mongoose.connect(env.MONGO_URI, {
            useNewUrlParser: true,
            useUnifiedTopology: true,
        });

        console.log(`✓ MongoDB connected: ${conn.connection.host}`);

        // Handle connection errors after initial connection
        mongoose.connection.on("error", (err) => {
            console.error("MongoDB connection error:", err);
        });

        // Handle disconnection
        mongoose.connection.on("disconnected", () => {
            console.warn("MongoDB disconnected");
        });

        // Handle application termination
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
