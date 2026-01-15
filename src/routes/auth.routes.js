import express from "express";
import {
    registerUser,
    confirmEmail,
    login,
    changePassword,
    forgotPassword,
    verifyResetCode,
    resetPassword,
    getMe,
    hasTokenExpired,
    refreshAccessToken,
} from "../controllers/auth.controllers.js";
import { protect } from "../middlewares/auth.middleware.js";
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

// api/auth/register
router.post("/register", validateRegister, registerUser);

// api/auth/login
router.post("/login", validateLogin, login);

// api/auth/forgot-password
router.post("/forgot-password", validateForgotPassword, forgotPassword);

// api/auth/verify-reset-code
router.post("/verify-reset-code", validateVerifyResetCode, verifyResetCode);

// api/auth/reset-password
router.put("/reset-password", validateResetPassword, resetPassword);

// api/auth/has-token-expired
router.get("/has-token-expired", hasTokenExpired);

// api/auth/refresh-token
router.post("/refresh-token", refreshAccessToken);

// api/auth/email-confirm
router.post("/email-confirm", protect, validateEmailConfirm, confirmEmail);

// api/auth/change-password
router.put("/change-password", protect, validateChangePassword, changePassword);

// api/auth/me
router.get("/me", protect, getMe);

// Export the router
export default router;
