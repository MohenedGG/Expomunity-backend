import "dotenv/config";

export default {
    // Server Configuration
    PORT: process.env.PORT || 5000,
    NODE_ENV: process.env.NODE_ENV || "development",

    // Database Configuration
    MONGO_URI: process.env.MONGO_URI,
    REDIS_URL: process.env.REDIS_URL || "redis://localhost:6379",

    // JWT Configuration
    ACCESS_SECRET_KEY: process.env.ACCESS_SECRET_KEY,
    REFRESH_SECRET_KEY: process.env.REFRESH_SECRET_KEY,
    RESET_PASSWORD_KEY: process.env.RESET_PASSWORD_KEY,

    // Email Configuration
    EMAIL_HOST: process.env.EMAIL_HOST,
    EMAIL_PORT: process.env.EMAIL_PORT,
    EMAIL_USER: process.env.EMAIL_USER,
    EMAIL_PASSWORD: process.env.EMAIL_PASSWORD,
    EMAIL_FROM: process.env.EMAIL_FROM || process.env.EMAIL_USER,

    // Application Configuration
    APP_NAME: process.env.APP_NAME || "Expomunity",
    FRONTEND_URL: process.env.FRONTEND_URL || "http://localhost:4173",
    
    // Cookie Configuration
    COOKIE_DOMAIN: process.env.COOKIE_DOMAIN || "https://expomunity.itvteam.com", // e.g., ".expomunity.com" for cross-subdomain cookies
};
