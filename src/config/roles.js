/**
 * User Roles Configuration
 * Defines role hierarchy and authorization utilities
 */

import * as CONSTANTS from "../utils/constants.js";

// Export roles from constants
export const USER_ROLES = CONSTANTS.USER_ROLES;

// Role hierarchy for authorization checks (higher number = more privileges)
// Note: Exhibition and Project roles are context-specific and handled separately
export const ROLE_HIERARCHY = {
    [CONSTANTS.USER_ROLES.PLATFORM_OWNER]: 3, // Highest level - Full system access
    [CONSTANTS.USER_ROLES.PLATFORM_ADMIN]: 2, // Platform administration
    [CONSTANTS.USER_ROLES.USER]: 1, // Regular user
};

/**
 * Check if a role has higher or equal privilege than required role
 * @param {string} userRole - The user's current role
 * @param {string} requiredRole - The required role for access
 * @returns {boolean} - True if user has sufficient privileges
 */
export const hasRequiredRole = (userRole, requiredRole) => {
    const userLevel = ROLE_HIERARCHY[userRole] || 0;
    const requiredLevel = ROLE_HIERARCHY[requiredRole] || 0;
    return userLevel >= requiredLevel;
};

/**
 * Check if user is platform admin or owner
 * @param {string} userRole - The user's current role
 * @returns {boolean} - True if user is platform admin or owner
 */
export const isPlatformManager = (userRole) => {
    return (
        userRole === CONSTANTS.USER_ROLES.PLATFORM_ADMIN ||
        userRole === CONSTANTS.USER_ROLES.PLATFORM_OWNER
    );
};

/**
 * Check if user can create exhibitions (all authenticated users can)
 * @param {string} userRole - The user's current role
 * @returns {boolean} - True if user can create exhibitions
 */
export const canCreateExhibition = (userRole) => {
    return hasRequiredRole(userRole, CONSTANTS.USER_ROLES.USER);
};

/**
 * Check if user can approve exhibitions (platform management)
 * @param {string} userRole - The user's current role
 * @returns {boolean} - True if user can approve exhibitions
 */
export const canApproveExhibition = (userRole) => {
    return isPlatformManager(userRole);
};

export default {
    USER_ROLES,
    ROLE_HIERARCHY,
    hasRequiredRole,
    isPlatformManager,
    canCreateExhibition,
    canApproveExhibition,
};
