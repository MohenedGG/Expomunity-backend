/**
 * User Roles Configuration
 * This file is now deprecated. Use constants.js instead for all role definitions.
 * Kept for backward compatibility.
 */

import * as CONSTANTS from "../utils/constants.js";

// Export roles from constants
export const USER_ROLES = CONSTANTS.USER_ROLES;

// Role hierarchy for authorization checks
export const ROLE_HIERARCHY = {
    [CONSTANTS.USER_ROLES.OWNER]: 3, // Highest level
    [CONSTANTS.USER_ROLES.ADMIN]: 2,
    [CONSTANTS.USER_ROLES.USER]: 1, // Lowest level
};

/**
 * Check if a role has higher or equal privilege than required role
 * @param {string} userRole - The user's current role
 * @param {string} requiredRole - The required role for access
 * @returns {boolean} - True if user has sufficient privileges
 */
export const hasRequiredRole = (userRole, requiredRole) => {
    return ROLE_HIERARCHY[userRole] >= ROLE_HIERARCHY[requiredRole];
};

export default {
    USER_ROLES,
    ROLE_HIERARCHY,
    hasRequiredRole,
};
