// import libraries and frameworks
import express from "express";
import cors from "cors";
// ========== COOKIES CODE (COMMENTED OUT) ==========
// import cookieParser from "cookie-parser";
// ========== END COOKIES CODE ==========
import compression from "compression";
import helmet from "helmet";
import { filterXSS } from "xss";
import morgan from "morgan";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

// import configurations
import env from "./config/env.js";
import connectDB from "./config/db.js";
import "./config/redis.js"; // Initialize Redis connection

// import job schedulers
import "./jobs/DeleteExpiredExhibitions.job.js";

// import routes
import authRoutes from "./routes/auth.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import exhibitionRoutes from "./routes/exhibition.routes.js";
import platformStatisticsRoutes from "./routes/platformStatistics.routes.js";

// import middlewares
import { globalLimit } from "./middlewares/reqLimites.js";

// import utilities and constants
import * as CONSTANTS from "./utils/constants.js";

// Path helpers for ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Create Express app
const app = express();

// Create required directories for file uploads
const createUploadDirectories = () => {
    const directories = [
        path.join(__dirname, "../public/assets/images/profiles"),
        path.join(__dirname, "../public/assets/images/exhibitions"),
        path.join(__dirname, "../public/assets/images/projects"),
        path.join(__dirname, "../public/assets/images/defaults"),
    ];

    directories.forEach((dir) => {
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
            console.log(`✓ Created directory: ${dir}`);
        }
    });
};

// Initialize upload directories
createUploadDirectories();

// Trust proxy
app.set("trust proxy", 1);

// Body parsers
app.use(express.json({ limit: "500mb" })); // Parse incoming JSON request bodies
app.use(express.urlencoded({ extended: true, limit: "500mb" })); // Parse urlencoded form data (x-www-form-urlencoded)
// ========== COOKIES CODE (COMMENTED OUT) ==========
// app.use(cookieParser()); // Parse cookies
// ========== END COOKIES CODE ==========

// Connect to MongoDB database
connectDB();

// Allow frontend to access backend APIs and static files
const allowedOrigins = [
    env.FRONTEND_URL,
    "https://expomunity.itvteam.com",
    "http://expomunity.itvteam.com",
    "https://expomunity.sayyidabbas.com",
    "http://expomunity.sayyidabbas.com",
    "http://localhost:5173",
    "http://localhost:4173",
    "http://localhost:3000",
].filter(Boolean);

app.use(
    cors({
        origin: function (origin, callback) {
            // Allow requests with no origin (like mobile apps or curl requests)
            if (!origin) return callback(null, true);

            if (allowedOrigins.indexOf(origin) !== -1) {
                callback(null, true);
            } else {
                callback(new Error("Not allowed by CORS"));
            }
        },
        methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
        credentials: true,
        allowedHeaders: ["Content-Type", "Authorization", "x-password"],
    }),
);

// Apply global rate limiting middleware
app.use(globalLimit);

// Static file serving
app.use(
    "/assets",
    cors({
        origin: allowedOrigins,
        credentials: true,
    }),
    express.static(path.join(__dirname, "../public/assets"), { maxAge: "3d" }),
);

// Parse JSON request bodies
app.use(express.json());

// Apply security middlewares
// Compression: Response compression with configurable options
app.use(compression());

// Helmet: Security headers protection
app.use(helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
}));

// XSS Protection: Cross-site scripting prevention
app.use((req, res, next) => {
    if (req.body) {
        Object.keys(req.body).forEach((key) => {
            if (typeof req.body[key] === 'string') {
                req.body[key] = filterXSS(req.body[key]);
            }
        });
    }
    next();
});

// Logger: Request logging with Morgan
if (env.NODE_ENV === CONSTANTS.ENVIRONMENT.DEVELOPMENT) {
    app.use(morgan("dev"));
} else {
    app.use(morgan("combined"));
}

// Parse URL-encoded request bodies
app.use(express.urlencoded({ extended: true }));

// Trust proxy - important for getting correct client IP
app.set("trust proxy", 1);

// Serve static files (images from public/assets folder)
app.use("/assets", express.static(path.join(__dirname, "../public/assets")));

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/admins", adminRoutes);
app.use("/api/exhibitions", exhibitionRoutes);
app.use("/api/statistics", platformStatisticsRoutes);

// Health check endpoint
app.get("/health", (req, res) => {
    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Server is running",
        messageAr: "الخادم يعمل",
        timestamp: new Date().toISOString(),
    });
});
// 404 Handler - Route not found
app.use((req, res) => {
    res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
        success: false,
        message: `Route ${req.originalUrl} not found`,
        messageAr: `المسار ${req.originalUrl} غير موجود`,
    });
});

// Global Error Handler:
// Catches all errors thrown in async routes
app.use((err, req, res, next) => {
    const statusCode =
        res.statusCode === CONSTANTS.HTTP_STATUS.OK
            ? CONSTANTS.HTTP_STATUS.INTERNAL_SERVER_ERROR
            : res.statusCode;

    res.status(statusCode).json({
        success: false,
        message: err.message,
        messageAr: err.messageAr || "حدث خطأ في الخادم",
        // Only show stack trace in development
        ...(env.NODE_ENV === CONSTANTS.ENVIRONMENT.DEVELOPMENT && {
            stack: err.stack,
        }),
    });
});

// Start server
const PORT = env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`✓ Server running on port ${PORT}`);
    console.log(`✓ Environment: ${env.NODE_ENV || "development"}`);
});

export default app;
