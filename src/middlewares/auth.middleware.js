import jwt from "jsonwebtoken";
import asyncHandler from "express-async-handler";
import GGToolsKit from "gg-tools-kit";
import env from "../config/env.js";
import User from "../models/User.js";
import * as CONSTANTS from "../utils/constants.js";

/**
 * Middleware to protect routes - verifies JWT access token
 * Extracts user information from token and attaches to req.user
 * @access Private routes
 */
export const protect = asyncHandler(async (req, res, next) => {
    let token;

    // Check if authorization header exists and starts with 'Bearer'
    if (
        req.headers.authorization &&
        req.headers.authorization.startsWith("Bearer")
    ) {
        try {
            // Extract token from header
            token = req.headers.authorization.split(" ")[1];

            // Verify token
            const decoded = jwt.verify(token, env.ACCESS_SECRET_KEY);

            // Check if token type is correct
            if (decoded.type !== CONSTANTS.TOKEN_TYPES.ACCESS) {
                return res.status(CONSTANTS.HTTP_STATUS.UNAUTHORIZED).json({
                    success: false,
                    message: "Invalid token type",
                    messageAr: "نوع الرمز غير صالح",
                });
            }

            // Optional: Verify IP and User Agent for enhanced security
            const currentIp = GGToolsKit.Utils.getRequestIp(req);
            const currentUserAgent = GGToolsKit.Utils.getRequestUserAgent(req);

            if (
                decoded.ip !== currentIp ||
                decoded.userAgent !== currentUserAgent
            ) {
                return res.status(CONSTANTS.HTTP_STATUS.UNAUTHORIZED).json({
                    success: false,
                    message:
                        "Token is not valid for this IP address or user agent",
                    messageAr:
                        "الرمز غير صالح لهذا العنوان IP أو وكيل المستخدم",
                });
            }

            // Fetch user from database (excluding sensitive fields)
            const user = await User.findById(decoded.userId).select(
                "-Password -ConfirmCode -ResetCode",
            );

            if (!user) {
                return res.status(CONSTANTS.HTTP_STATUS.UNAUTHORIZED).json({
                    success: false,
                    message: "User not found - token is invalid",
                    messageAr: "المستخدم غير موجود - الرمز غير صالح",
                });
            }

            // Check if user is active
            if (!user.IsActive) {
                return res.status(CONSTANTS.HTTP_STATUS.UNAUTHORIZED).json({
                    success: false,
                    message: "Account is deactivated",
                    messageAr: "تم تعطيل الحساب",
                });
            }

            // Attach user to request object
            req.user = {
                userId: user._id,
                _id: user._id,
                email: user.Email,
                userName: user.UserName,
                role: user.Role,
                Role: user.Role,
                firstName: user.FirstName,
                lastName: user.LastName,
            };

            next();
        } catch (error) {
            if (error.name === "TokenExpiredError") {
                return res.status(CONSTANTS.HTTP_STATUS.UNAUTHORIZED).json({
                    success: false,
                    message:
                        "Token has expired - please refresh or login again",
                    messageAr:
                        "انتهت صلاحية الرمز - يرجى التحديث أو تسجيل الدخول مرة أخرى",
                });
            }
            if (error.name === "JsonWebTokenError") {
                return res.status(CONSTANTS.HTTP_STATUS.UNAUTHORIZED).json({
                    success: false,
                    message: "Invalid token",
                    messageAr: "رمز غير صالح",
                });
            }
            return res
                .status(CONSTANTS.HTTP_STATUS.INTERNAL_SERVER_ERROR)
                .json({
                    success: false,
                    message: error.message || "An error occurred",
                    messageAr: error.messageAr || "حدث خطأ ما",
                });
        }
    } else {
        return res.status(CONSTANTS.HTTP_STATUS.UNAUTHORIZED).json({
            success: false,
            message: "Not authorized - no token provided",
            messageAr: "غير مصرح - لم يتم تقديم رمز",
        });
    }
});

/**
 * Middleware to check if user has admin role
 * Must be used after protect middleware
 * @access Admin only routes
 */
export const adminOnly = asyncHandler(async (req, res, next) => {
    if (req.user && req.user.role === CONSTANTS.USER_ROLES.ADMIN) {
        next();
    } else {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Access denied - admin privileges required",
            messageAr: "تم رفض الوصول - مطلوب امتيازات المسؤول",
        });
    }
});

/**
 * Middleware to check if user's email is confirmed
 * Must be used after protect middleware
 * @access Confirmed users only
 */
export const emailConfirmedOnly = asyncHandler(async (req, res, next) => {
    const user = await User.findById(req.user.userId);

    if (!user) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "User not found",
            messageAr: "المستخدم غير موجود",
        });
    }

    if (user.EmailConfirmed) {
        next();
    } else {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Email confirmation required",
            messageAr: "مطلوب تأكيد البريد الإلكتروني",
        });
    }
});
