import jwt from "jsonwebtoken";
import env from "../config/env.js";
import * as CONSTANTS from "./constants.js";

/**
 * Generate JWT access token for user authentication
 * @param {Object} user - User data to encode in token
 * @param {string} ip - Client IP address for token binding
 * @param {string} userAgent - Client user agent for token binding
 * @returns {string} Signed JWT access token
 */
export const generateAccessToken = (user, ip, userAgent) => {
    return jwt.sign(
        {
            ...user,
            ip,
            userAgent,
            type: CONSTANTS.TOKEN_TYPES.ACCESS,
        },
        env.ACCESS_SECRET_KEY,
        {
            expiresIn: CONSTANTS.TOKEN_EXPIRY.ACCESS_TOKEN,
        }
    );
};

/**
 * Generate JWT refresh token for renewing access tokens
 * @param {Object} user - User data to encode in token
 * @param {string} ip - Client IP address for token binding
 * @param {string} userAgent - Client user agent for token binding
 * @returns {string} Signed JWT refresh token
 */
export const generateRefreshToken = (user, ip, userAgent) => {
    return jwt.sign(
        {
            ...user,
            ip,
            userAgent,
            type: CONSTANTS.TOKEN_TYPES.REFRESH,
        },
        env.REFRESH_SECRET_KEY,
        {
            expiresIn: CONSTANTS.TOKEN_EXPIRY.REFRESH_TOKEN,
        }
    );
};

/**
 * Verify and decode JWT token
 * @param {string} token - JWT token to verify
 * @param {string} type - Token type ('access' or 'refresh')
 * @returns {Object} Decoded token payload
 * @throws {Error} If token is invalid or expired
 */
export const verifyToken = (token, type = "access") => {
    try {
        const secret =
            type === "access" ? env.ACCESS_SECRET_KEY : env.REFRESH_SECRET_KEY;
        const decoded = jwt.verify(token, secret);

        // Verify token type matches expected type
        if (decoded.type !== type) {
            throw new Error("Invalid token type");
        }

        return decoded;
    } catch (error) {
        throw error;
    }
};
