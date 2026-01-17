import express from "express";
import { reqLimits } from "../middlewares/reqLimites.js";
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
router.post(
    "/register",
    reqLimits({ max: 20 }),
    validateRegister,
    registerUser
);

// api/auth/login
router.post("/login", reqLimits({ max: 18 }), validateLogin, login);

// api/auth/forgot-password
router.post(
    "/forgot-password",
    reqLimits({ max: 10 }),
    validateForgotPassword,
    forgotPassword
);

// api/auth/verify-reset-code
router.post(
    "/verify-reset-code",
    reqLimits({ max: 20 }),
    validateVerifyResetCode,
    verifyResetCode
);

// api/auth/reset-password
router.put(
    "/reset-password",
    reqLimits({ max: 10 }),
    validateResetPassword,
    resetPassword
);

// api/auth/has-token-expired
router.get("/has-token-expired", reqLimits({ max: 200 }), hasTokenExpired);

// api/auth/refresh-token
router.post("/refresh-token", reqLimits({ max: 3 }), refreshAccessToken);

// api/auth/email-confirm
router.post(
    "/email-confirm",
    reqLimits({ max: 10 }),
    protect,
    validateEmailConfirm,
    confirmEmail
);

// api/auth/change-password
router.put(
    "/change-password",
    reqLimits({ max: 10 }),
    protect,
    validateChangePassword,
    changePassword
);

// api/auth/me
router.get("/me", reqLimits({ max: 300 }), protect, getMe);

// Export the router
export default router;
