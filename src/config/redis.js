import { createClient } from "redis";
import env from "./env.js";

const redisClient = createClient({ url: env.REDIS_URL });

redisClient.on("connect", () => {
    console.log("✓ Connected to Redis");
});

redisClient.on("error", (err) => {
    console.error("Redis error:", err);
});

await redisClient.connect();

export default redisClient;
