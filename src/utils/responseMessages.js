/**
 * Centralized Error Messages and Status Codes
 * Use this file to maintain consistent error responses across the application
 */

export const ErrorMessages = {
    // Authentication Errors
    AUTH: {
        INVALID_CREDENTIALS: {
            code: "AUTH001",
            message: "Invalid email or password",
            status: 401,
        },
        EMAIL_NOT_CONFIRMED: {
            code: "AUTH002",
            message: "Please confirm your email before logging in",
            status: 401,
        },
        ACCOUNT_DEACTIVATED: {
            code: "AUTH003",
            message: "Account is deactivated. Please contact support.",
            status: 401,
        },
        UNAUTHORIZED: {
            code: "AUTH004",
            message: "Not authorized - no token provided",
            status: 401,
        },
        TOKEN_EXPIRED: {
            code: "AUTH005",
            message: "Token has expired - please refresh or login again",
            status: 401,
        },
        INVALID_TOKEN: {
            code: "AUTH006",
            message: "Invalid token",
            status: 401,
        },
        INVALID_TOKEN_TYPE: {
            code: "AUTH007",
            message: "Invalid token type",
            status: 401,
        },
        TOKEN_BINDING_MISMATCH: {
            code: "AUTH008",
            message: "Token binding mismatch - please login again",
            status: 401,
        },
    },

    // Registration Errors
    REGISTER: {
        REQUIRED_FIELDS: {
            code: "REG001",
            message: "All required fields must be provided",
            status: 400,
        },
        PASSWORD_MISMATCH: {
            code: "REG002",
            message: "Passwords do not match",
            status: 400,
        },
        PASSWORD_TOO_SHORT: {
            code: "REG003",
            message: "Password must be at least 6 characters long",
            status: 400,
        },
        EMAIL_EXISTS: {
            code: "REG004",
            message: "Email is already registered",
            status: 400,
        },
        USERNAME_EXISTS: {
            code: "REG005",
            message: "Username is already taken",
            status: 400,
        },
    },

    // Email Confirmation Errors
    CONFIRM: {
        CODE_REQUIRED: {
            code: "CONF001",
            message: "Confirmation code is required",
            status: 400,
        },
        ALREADY_CONFIRMED: {
            code: "CONF002",
            message: "Email is already confirmed",
            status: 400,
        },
        INVALID_CODE: {
            code: "CONF003",
            message: "Invalid confirmation code",
            status: 400,
        },
        CODE_EXPIRED: {
            code: "CONF004",
            message: "Confirmation code has expired",
            status: 400,
        },
    },

    // Password Change Errors
    PASSWORD: {
        REQUIRED_FIELDS: {
            code: "PASS001",
            message: "Old password and new password are required",
            status: 400,
        },
        NEW_PASSWORD_TOO_SHORT: {
            code: "PASS002",
            message: "New password must be at least 6 characters long",
            status: 400,
        },
        INCORRECT_OLD_PASSWORD: {
            code: "PASS003",
            message: "Old password is incorrect",
            status: 400,
        },
        SAME_PASSWORD: {
            code: "PASS004",
            message: "New password must be different from old password",
            status: 400,
        },
    },

    // Password Reset Errors
    RESET: {
        EMAIL_REQUIRED: {
            code: "RESET001",
            message: "Email is required",
            status: 400,
        },
        EMAIL_NOT_FOUND: {
            code: "RESET002",
            message: "No account found with this email address",
            status: 404,
        },
        TOKEN_CODE_REQUIRED: {
            code: "RESET003",
            message: "Token and reset code are required",
            status: 400,
        },
        INVALID_TOKEN: {
            code: "RESET004",
            message: "Invalid or expired token",
            status: 404,
        },
        INVALID_CODE: {
            code: "RESET005",
            message: "Invalid reset code",
            status: 400,
        },
        CODE_EXPIRED: {
            code: "RESET006",
            message: "Reset code has expired",
            status: 400,
        },
        TOKEN_NEW_PASSWORD_REQUIRED: {
            code: "RESET007",
            message: "Token and new password are required",
            status: 400,
        },
        PASSWORD_MISMATCH: {
            code: "RESET008",
            message: "Passwords do not match",
            status: 400,
        },
        PASSWORD_TOO_SHORT: {
            code: "RESET009",
            message: "Password must be at least 6 characters long",
            status: 400,
        },
        INVALID_RESET_TOKEN: {
            code: "RESET010",
            message: "Invalid or expired reset token",
            status: 400,
        },
        EMAIL_SEND_FAILED: {
            code: "RESET011",
            message: "Failed to send reset email. Please try again later.",
            status: 500,
        },
    },

    // User Errors
    USER: {
        NOT_FOUND: {
            code: "USER001",
            message: "User not found",
            status: 404,
        },
        NOT_FOUND_TOKEN_INVALID: {
            code: "USER002",
            message: "User not found - token is invalid",
            status: 401,
        },
    },

    // Refresh Token Errors
    REFRESH: {
        TOKEN_REQUIRED: {
            code: "REFRESH001",
            message: "Refresh token is required",
            status: 400,
        },
        TOKEN_EXPIRED: {
            code: "REFRESH002",
            message: "Refresh token has expired - please login again",
            status: 401,
        },
        INVALID_TOKEN: {
            code: "REFRESH003",
            message: "Invalid refresh token",
            status: 401,
        },
    },

    // Admin Errors
    ADMIN: {
        ACCESS_DENIED: {
            code: "ADMIN001",
            message: "Access denied - admin privileges required",
            status: 403,
        },
    },

    // General Errors
    GENERAL: {
        ROUTE_NOT_FOUND: {
            code: "GEN001",
            message: "Route not found",
            status: 404,
        },
        INTERNAL_ERROR: {
            code: "GEN002",
            message: "Internal server error",
            status: 500,
        },
        EMAIL_CONFIRMATION_REQUIRED: {
            code: "GEN003",
            message: "Email confirmation required",
            status: 403,
        },
    },
};

/**
 * Success Messages
 */
export const SuccessMessages = {
    AUTH: {
        REGISTER:
            "Account created successfully. Please check your email for confirmation code.",
        EMAIL_CONFIRMED: "Email confirmed successfully. You can now log in.",
        LOGIN: "Login successful",
        PASSWORD_CHANGED: "Password changed successfully",
        PASSWORD_RESET_CODE_SENT: "Password reset code sent to your email",
        RESET_CODE_VERIFIED: "Reset code verified successfully",
        PASSWORD_RESET:
            "Password reset successfully. You can now log in with your new password.",
        TOKEN_REFRESHED: "Access token refreshed successfully",
    },
};

/**
 * Helper function to create error response
 * @param {Object} errorObject - Error object from ErrorMessages
 * @param {Object} additionalData - Optional additional data
 * @returns {Object} Formatted error response
 */
export const createErrorResponse = (errorObject, additionalData = {}) => {
    return {
        success: false,
        code: errorObject.code,
        message: errorObject.message,
        ...additionalData,
    };
};

/**
 * Helper function to create success response
 * @param {string} message - Success message
 * @param {Object} data - Response data
 * @returns {Object} Formatted success response
 */
export const createSuccessResponse = (message, data = null) => {
    const response = {
        success: true,
        message,
    };

    if (data) {
        response.data = data;
    }

    return response;
};

export default {
    ErrorMessages,
    SuccessMessages,
    createErrorResponse,
    createSuccessResponse,
};
