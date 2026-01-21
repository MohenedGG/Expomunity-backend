import GGToolsKit from "gg-tools-kit";
import rateLimit from "express-rate-limit";
import slowDown from "express-slow-down";
import asyncHandler from "express-async-handler";
import { RateLimiterMemory } from "rate-limiter-flexible";

export const reqLimits = (options = {}) => {
    const limiter = rateLimit({
        windowMs: 15 * 60 * 1000, // 15 minutes
        max: options.max || 150, // limit each IP to options.max or 150 requests per windowMs
        message: (req) =>
            `Too many requests from this IP in ${GGToolsKit.Utils.getRequestApi(
                req,
            )}, please try again later`,
        standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
        legacyHeaders: false, // Disable the `X-RateLimit-*` headers
    });

    const speedLimiter = slowDown({
        windowMs: 15 * 60 * 1000, // 15 minutes
        delayAfter: options.delayAfter || 500, // allow options.delayAfter or 500 requests per 15 minutes, then...
        delayMs: () => options.delayMs || 500, // begin adding 500ms of delay per request above options.delayAfter or 500:
    });

    return (req, res, next) => {
        limiter(req, res, (err) => {
            if (err) return next(err);
            speedLimiter(req, res, next);
        });
    };
};

const globalLimiter = new RateLimiterMemory({
    keyPrefix: "global",
    points: 4000, // 4000 requests
    duration: 60, // Per minute
});

let serverStopped = false;

export const globalLimit = asyncHandler(async (req, res, next) => {
    globalLimiter
        .consume("all")
        .then(() => {
            serverStopped = false;
            next();
        })
        .catch(async () => {
            // If the server is not already marked as stopped, send a notification
            if (!serverStopped) {
                serverStopped = true;
                setTimeout(() => {
                    serverStopped = false;
                }, 60000); // Reset after 1 minute
            }
            res.status(429).json({
                message: "Too many requests, please try again later.",
                messageAr: "طلبات كثيرة جدًا، يرجى المحاولة مرة أخرى لاحقًا.",
            });
        });
});
