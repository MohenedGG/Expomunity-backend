/**
 * Request helper utilities to replace GGToolsKit functions
 */

/**
 * Get client IP address from request
 * Checks x-forwarded-for header first, then falls back to req.ip
 * @param {Object} req - Express request object
 * @returns {string} Client IP address
 */
export const getRequestIp = (req) => {
    const forwarded = req.headers["x-forwarded-for"];
    if (forwarded) {
        return forwarded.split(",")[0].trim();
    }
    return req.ip || req.connection?.remoteAddress || "unknown";
};

/**
 * Get user agent from request headers
 * @param {Object} req - Express request object
 * @returns {string} User agent string
 */
export const getRequestUserAgent = (req) => {
    return req.headers["user-agent"] || "unknown";
};

/**
 * Get request API path
 * @param {Object} req - Express request object
 * @returns {string} Original URL path
 */
export const getRequestApi = (req) => {
    return req.originalUrl || req.path || "/";
};

/**
 * Get current date in ISO format
 * @returns {string} ISO date string
 */
export const today = () => {
    return new Date().toISOString();
};
