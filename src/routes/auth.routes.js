import express from "express";
import { reqLimits } from "../middlewares/reqLimites.js";
import {
    registerUser,
    confirmEmail,
    resendConfirmationCode,
    checkUsernameAvailability,
    login,
    logout,
    changePassword,
    forgotPassword,
    verifyResetCode,
    resetPassword,
    getMe,
    updateProfile,
    updateProfilePicture,
    hasTokenExpired,
    refreshAccessToken,
} from "../controllers/auth.controllers.js";
import { protect } from "../middlewares/auth.middleware.js";
import { uploadProfilePicture as uploadMiddleware } from "../middlewares/upload.middleware.js";
import {
    validateRegister,
    validateLogin,
    validateEmailConfirm,
    validateChangePassword,
    validateForgotPassword,
    validateVerifyResetCode,
    validateResetPassword,
    sanitizeInput,
} from "../middlewares/validation.middleware.js";

const router = express.Router();

// Apply input sanitization to all routes
router.use(sanitizeInput);

/**
 * @route   /api/auth/register
 * @desc    Register new user account
 * @access  Public
 */
router.post(
    "/register",
    reqLimits({ max: 20 }),
    validateRegister,
    registerUser,
);
/**
 * @route   /api/auth/check-username
 * @desc    Check if username is available
 * @access  Public
 */
router.post(
    "/check-username",
    reqLimits({ max: 100 }),
    checkUsernameAvailability,
);
/**
 * @route   /api/auth/login
 * @desc    Login user and get tokens
 * @access  Public
 */
router.post("/login", reqLimits({ max: 18 }), validateLogin, login);

/**
 * @route   /api/auth/logout
 * @desc    Logout user and clear refresh token cookie
 * @access  Public
 */
router.post("/logout", reqLimits({ max: 50 }), logout);

/**
 * @route   /api/auth/email-confirm
 * @desc    Confirm email with JWT token and confirmation code
 * @access  Public
 */
router.post(
    "/email-confirm",
    reqLimits({ max: 20 }),
    validateEmailConfirm,
    confirmEmail,
);

/**
 * @route   /api/auth/resend-confirmation
 * @desc    Resend confirmation code with new token
 * @access  Public
 */
router.post(
    "/resend-confirmation",
    reqLimits({ max: 50 }),
    resendConfirmationCode,
);

/**
 * @route   /api/auth/forgot-password
 * @desc    Request password reset code
 * @access  Public
 */
router.post(
    "/forgot-password",
    reqLimits({ max: 20 }),
    validateForgotPassword,
    forgotPassword,
);

/**
 * @route   /api/auth/verify-reset-code
 * @desc    Verify password reset code
 * @access  Public
 */
router.post(
    "/verify-reset-code",
    reqLimits({ max: 30 }),
    validateVerifyResetCode,
    verifyResetCode,
);

/**
 * @route   /api/auth/reset-password
 * @desc    Reset password with verified code
 * @access  Public
 */
router.put(
    "/reset-password",
    reqLimits({ max: 20 }),
    validateResetPassword,
    resetPassword,
);

/**
 * @route   /api/auth/change-password
 * @desc    Change password for authenticated user
 * @access  Private
 */
router.put(
    "/change-password",
    reqLimits({ max: 25 }),
    protect,
    validateChangePassword,
    changePassword,
);

/**
 * @route   /api/auth/refresh-token
 * @desc    Refresh access token using refresh token
 * @access  Public
 */
router.post("/refresh-token", reqLimits({ max: 15 }), refreshAccessToken);

/**
 * @route   /api/auth/has-token-expired
 * @desc    Check if token is expired
 * @access  Public
 */
router.get("/has-token-expired", reqLimits({ max: 300 }), hasTokenExpired);

/**
 * @route   /api/auth/me
 * @desc    Get current user profile | Update profile information
 * @access  Private
 */
router
    .route("/me")
    .get(reqLimits({ max: 300 }), protect, getMe)
    .put(reqLimits({ max: 20 }), protect, updateProfile);

/**
 * @route   /api/auth/me/picture
 * @desc    Update user profile picture
 * @access  Private
 */
router.patch(
    "/me/picture",
    reqLimits({ max: 15 }),
    protect,
    uploadMiddleware,
    updateProfilePicture,
);

// Export the router
export default router;
