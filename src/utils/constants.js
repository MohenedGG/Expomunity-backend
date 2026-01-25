/**
 * Application Constants
 * Centralized place for all constant values used throughout the application
 */

// Token expiration times
export const TOKEN_EXPIRY = {
    ACCESS_TOKEN: "1h", // 1 hour
    REFRESH_TOKEN: "36h", // 36 hours
    RESET_TOKEN: "30m", // 30 minutes
};

// Code expiration times (in milliseconds)
export const CODE_EXPIRY = {
    CONFIRMATION_CODE: 15 * 60 * 1000, // 15 minutes
    RESET_CODE: 15 * 60 * 1000, // 15 minutes
    RESET_TOKEN: 30 * 60 * 1000, // 30 minutes
};

// Password configuration
export const PASSWORD_CONFIG = {
    MIN_LENGTH: 8,
    SALT_ROUNDS: 10,
};

// Code length configuration
export const CODE_LENGTH = {
    CONFIRMATION: 6,
    RESET: 6,
};

// User roles (Global platform roles only)
export const USER_ROLES = {
    USER: "user", // Regular user (default)
    PLATFORM_ADMIN: "platform_admin", // Platform administrator
    PLATFORM_OWNER: "platform_owner", // Platform owner
    DEFAULT: "user",
};

// User status
export const USER_STATUS = {
    ACTIVE: true,
    INACTIVE: false,
};

// Token types
export const TOKEN_TYPES = {
    ACCESS: "access",
    REFRESH: "refresh",
    RESET: "reset",
    EMAIL_CONFIRMATION: "email_confirmation",
};

// Validation patterns
export const VALIDATION_PATTERNS = {
    EMAIL: /^\S+@\S+\.\S+$/,
    USERNAME: /^[a-z0-9_]+$/,
    PHONE: /^[\d\s\-\+\(\)]+$/,
    NAME: /^[a-zA-Z\u0600-\u06FF\s]+$/, // Supports English and Arabic letters
};

// Field length limits
export const FIELD_LIMITS = {
    FIRST_NAME: { MIN: 2, MAX: 50 },
    LAST_NAME: { MIN: 2, MAX: 50 },
    USERNAME: { MIN: 3, MAX: 30 },
    PASSWORD: { MIN: 8, MAX: 100 },
};

// HTTP Status Codes
export const HTTP_STATUS = {
    OK: 200,
    CREATED: 201,
    NO_CONTENT: 204,
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    CONFLICT: 409,
    UNPROCESSABLE_ENTITY: 422,
    INTERNAL_SERVER_ERROR: 500,
    SERVICE_UNAVAILABLE: 503,
};

// Email templates
export const EMAIL_TEMPLATES = {
    CONFIRMATION: "confirmation",
    RESET_PASSWORD: "reset_password",
    WELCOME: "welcome",
    PASSWORD_CHANGED: "password_changed",
};

// Rate limiting configuration
export const RATE_LIMIT = {
    WINDOW_MS: 15 * 60 * 1000, // 15 minutes
    MAX_REQUESTS: 100, // Max requests per window
    AUTH_MAX_REQUESTS: 5, // Max auth attempts per window
};

// Pagination defaults
export const PAGINATION = {
    DEFAULT_PAGE: 1,
    DEFAULT_LIMIT: 5,
    MAX_LIMIT: 100,
};
// Default images
export const DEFAULT_IMAGES = {
    USER_PROFILE: "/assets/images/defaults/default-user.avif",
    EXHIBITION_COVER: "/assets/images/defaults/default-exhibition.jpg",
    PROJECT_COVER: "/assets/images/defaults/default-project.jpg",
};

// File upload limits
export const FILE_UPLOAD = {
    MAX_FILE_SIZE: 5 * 1024 * 1024, // 5MB
    ALLOWED_IMAGE_TYPES: ["image/jpeg", "image/jpg", "image/png", "image/webp"],
    MAX_IMAGES_PER_EXHIBITION: 10,
    MAX_IMAGES_PER_PROJECT: 15,
};
// Exhibition constants
export const EXHIBITION_STATUS = {
    PENDING: "PENDING",
    APPROVED: "APPROVED",
    REJECTED: "REJECTED",
    ARCHIVED: "ARCHIVED",
};

export const EXHIBITION_FIELD_LIMITS = {
    NAME: {
        MIN: 3,
        MAX: 100,
    },
    DESCRIPTION: {
        MIN: 10,
        MAX: 1500,
    },
    ACCESS_CODE: {
        MIN: 4,
        MAX: 50,
    },
};

// Project constants
export const PROJECT_STATUS = {
    PENDING: "PENDING",
    APPROVED: "APPROVED",
    REJECTED: "REJECTED",
};

export const PROJECT_FIELD_LIMITS = {
    TITLE: {
        MIN: 5,
        MAX: 150,
    },
    DESCRIPTION: {
        MIN: 20,
        MAX: 5000,
    },
    CATEGORY: {
        MAX: 50,
    },
    TAG: {
        MAX: 50,
    },
    LINK_TITLE: {
        MAX: 50,
    },
    LINK_URL: {
        MAX: 500,
    },
    REJECTION_REASON: {
        MAX: 500,
    },
};

export const PROJECT_LIMITS = {
    MAX_TEAM_MEMBERS: 10,
    MAX_TAGS: 5,
    MAX_IMAGES: 15,
    MAX_EXTERNAL_LINKS: 10,
};
// Database configuration
export const DB_CONFIG = {
    MAX_POOL_SIZE: 10,
    MIN_POOL_SIZE: 5,
    CONNECTION_TIMEOUT: 30000, // 30 seconds
};

// CORS configuration
export const CORS_CONFIG = {
    CREDENTIALS: true,
    OPTIONS_SUCCESS_STATUS: 200,
};

// Environment modes
export const ENVIRONMENT = {
    DEVELOPMENT: "development",
    PRODUCTION: "production",
    TEST: "test",
};

// Log levels
export const LOG_LEVELS = {
    ERROR: "error",
    WARN: "warn",
    INFO: "info",
    DEBUG: "debug",
};

export default {
    TOKEN_EXPIRY,
    CODE_EXPIRY,
    PASSWORD_CONFIG,
    CODE_LENGTH,
    USER_ROLES,
    USER_STATUS,
    TOKEN_TYPES,
    VALIDATION_PATTERNS,
    FIELD_LIMITS,
    HTTP_STATUS,
    EMAIL_TEMPLATES,
    RATE_LIMIT,
    PAGINATION,
    DB_CONFIG,
    CORS_CONFIG,
    ENVIRONMENT,
    LOG_LEVELS,
    DEFAULT_IMAGES,
    FILE_UPLOAD,
    EXHIBITION_STATUS,
    EXHIBITION_FIELD_LIMITS,
    PROJECT_STATUS,
    PROJECT_FIELD_LIMITS,
    PROJECT_LIMITS,
};
