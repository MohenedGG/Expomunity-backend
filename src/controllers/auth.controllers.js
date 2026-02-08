import asyncHandler from "express-async-handler";
import GGToolsKit from "gg-tools-kit";
import jwt from "jsonwebtoken";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import User from "../models/User.js";
import Exhibition from "../models/Exhibition.js";
import Project from "../models/Project.js";
import PlatformOwnerPassword from "../models/PlatformOwnerPassword.js";
import env from "../config/env.js";
import {
    generateAccessToken,
    generateRefreshToken,
    generateEmailConfirmationToken,
} from "../utils/jwt.js";
import {
    sendConfirmationEmail,
    sendPasswordResetEmail,
    sendPlatformOwnerPassword,
} from "../utils/sendEmail.utils.js";
import { verifyToken } from "../utils/jwt.js";
import { generateRandomPassword } from "../utils/passwordGenerator.js";
import * as CONSTANTS from "../utils/constants.js";
import { error } from "console";
import redis from "../config/redis.js";

/**
 * @desc    Register a new user
 * @route   POST /api/auth/register
 * @access  Public
 * @returns {Object} Success message with user info
 */
export const registerUser = asyncHandler(async (req, res) => {
    const {
        firstName,
        lastName,
        userName,
        email,
        password,
        confirmPassword,
        phoneNumber,
    } = req.body;

    // Validate required fields
    if (
        !firstName ||
        !lastName ||
        !userName ||
        !email ||
        !password ||
        !confirmPassword
    ) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "All required fields must be provided",
            messageAr: "جميع الحقول المطلوبة يجب توفيرها",
        });
    }

    // Validate password match
    if (password !== confirmPassword) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Passwords do not match",
            messageAr: "كلمات المرور غير متطابقة",
        });
    }

    // Validate password strength
    if (password.length < CONSTANTS.PASSWORD_CONFIG.MIN_LENGTH) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: `Password must be at least ${CONSTANTS.PASSWORD_CONFIG.MIN_LENGTH} characters long`,
            messageAr: `كلمة المرور يجب أن تحتوي على ${CONSTANTS.PASSWORD_CONFIG.MIN_LENGTH} أحرف على الأقل`,
        });
    }

    // Check if user already exists by email
    const userExistsByEmail = await User.findOne({
        email: email.toLowerCase(),
    });
    if (userExistsByEmail) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Email is already registered",
            messageAr: "البريد الإلكتروني مسجل مسبقاً",
        });
    }

    // Check if username is taken
    const userExistsByUsername = await User.findOne({
        userName: userName.toLowerCase(),
    });
    if (userExistsByUsername) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Username is already taken",
            messageAr: "اسم المستخدم محجوز مسبقاً",
        });
    }

    // Check if this is the first user in the database
    const userCount = await User.countDocuments();
    const isFirstUser = userCount === 0;

    // If this is the first user, generate a random password for platform owner and send to email
    let platformOwnerPassword = null;
    if (isFirstUser) {
        // Generate a strong random password
        platformOwnerPassword = generateRandomPassword(16);

        // Save platform owner password to database
        const platformOwnerPasswordDoc = new PlatformOwnerPassword({
            password: platformOwnerPassword,
        });
        await platformOwnerPasswordDoc.save();

        // Send password to owner's email
        try {
            await sendPlatformOwnerPassword(
                email,
                firstName,
                platformOwnerPassword,
            );
            console.log("Platform owner password sent successfully");
        } catch (error) {
            console.error(
                "Failed to send platform owner password email:",
                error,
            );
        }
    }

    // Create new user instance
    const newUser = new User({
        firstName,
        lastName,
        userName: userName.toLowerCase(),
        email: email.toLowerCase(),
        password,
        phoneNumber,
        role: isFirstUser
            ? CONSTANTS.USER_ROLES.PLATFORM_OWNER
            : CONSTANTS.USER_ROLES.USER, // First user becomes owner
        emailConfirmed: isFirstUser, // First user auto-confirmed
    });

    // Generate confirmation code (numeric)
    const confirmCode = newUser.generateConfirmCode();

    // Save user to database
    await newUser.save();

    // Generate email confirmation token (JWT for user identification)
    const emailConfirmationToken = generateEmailConfirmationToken(
        newUser._id.toString(),
        newUser.email,
    );

    // Send confirmation email with code
    try {
        await sendConfirmationEmail(
            newUser.email,
            newUser.firstName,
            confirmCode,
        );
    } catch (emailError) {
        console.error("Email sending failed:", emailError);
        // User is created but email failed - consider this scenario
    }

    res.status(CONSTANTS.HTTP_STATUS.CREATED).json({
        success: true,
        message:
            "Account created successfully. Please check your email for confirmation code.",
        messageAr:
            "تم إنشاء الحساب بنجاح. يرجى التحقق من بريدك الإلكتروني للحصول على رمز التأكيد.",
        data: {
            userId: newUser._id,
            email: newUser.email,
            firstName: newUser.firstName,
            lastName: newUser.lastName,
            userName: newUser.userName,
            isFirstUser,
            emailConfirmationToken, // JWT token for email confirmation
        },
    });
});

/**
 * @desc    Check if username is available
 * @route   POST /api/auth/check-username
 * @access  Public
 * @returns {Object} Username availability status
 */
export const checkUsernameAvailability = asyncHandler(async (req, res) => {
    const { userName } = req.body;

    // Validate username
    if (!userName) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Username is required",
            messageAr: "اسم المستخدم مطلوب",
        });
    }

    // Check if username contains only lowercase letters and numbers
    const usernameRegex = /^[a-z0-9_]+$/;
    if (!usernameRegex.test(userName)) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message:
                "Username must contain only lowercase letters, numbers, and underscores",
            messageAr:
                "اسم المستخدم يجب أن يحتوي على أحرف صغيرة وأرقام وشرطة سفلية فقط",
        });
    }

    // Check if username is taken
    const existingUser = await User.findOne({
        userName: userName.toLowerCase(),
    });

    if (existingUser) {
        return res.status(CONSTANTS.HTTP_STATUS.OK).json({
            success: true,
            data: {
                available: false,
                message: "Username is already taken",
                messageAr: "اسم المستخدم محجوز مسبقاً",
            },
        });
    }

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: {
            available: true,
            message: "Username is available",
            messageAr: "اسم المستخدم متاح",
        },
    });
});

/**
 * @desc    Confirm user email with JWT token and confirmation code
 * @route   POST /api/auth/email-confirm
 * @access  Public (requires confirmation token and code)
 * @returns {Object} Success message
 */
export const confirmEmail = asyncHandler(async (req, res) => {
    // Get confirmation token from Authorization header
    const confirmationToken = req.headers.authorization?.split(" ")[1];

    // Get confirmation code from request body and parse to integer
    let { confirmCode } = req.body;
    confirmCode = parseInt(confirmCode, 10);

    // Validate confirmation token
    if (!confirmationToken) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Confirmation token is required",
            messageAr: "رمز التأكيد مطلوب",
        });
    }

    // Validate confirmation code
    if (!confirmCode) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Confirmation code is required",
            messageAr: "رمز التأكيد مطلوب",
        });
    }

    // Verify JWT token
    let decoded;
    try {
        decoded = verifyToken(
            confirmationToken,
            CONSTANTS.TOKEN_TYPES.EMAIL_CONFIRMATION,
        );
    } catch (error) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Invalid or expired confirmation token",
            messageAr: "رمز التأكيد غير صالح أو منتهي الصلاحية",
            error: error.message,
        });
    }

    // Find user by ID from token
    const user = await User.findById(decoded.userId);

    if (!user) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "User not found",
            messageAr: "لم يتم العثور على المستخدم",
        });
    }

    // Verify email matches
    if (user.email !== decoded.email) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Token email does not match user email",
            messageAr: "البريد الإلكتروني في الرمز لا يتطابق مع بريد المستخدم",
        });
    }

    // Check if already confirmed
    if (user.emailConfirmed) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Email is already confirmed",
            messageAr: "البريد الإلكتروني مؤكد مسبقاً",
        });
    }

    // Validate confirmation code
    if (user.confirmCode !== confirmCode) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Invalid confirmation code",
            messageAr: "رمز التأكيد غير صحيح",
        });
    }

    // Check if code has expired
    if (user.confirmCodeExpires < new Date()) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Confirmation code has expired. Please request a new one.",
            messageAr: "رمز التأكيد منتهي الصلاحية. يرجى طلب رمز جديد.",
        });
    }

    // Update user status
    user.emailConfirmed = true;
    user.confirmCode = null;
    user.confirmCodeExpires = null;
    await user.save();

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Email confirmed successfully. You can now log in.",
        messageAr: "تم تأكيد البريد الإلكتروني بنجاح. يمكنك الآن تسجيل الدخول.",
    });
});

/**
 * @desc    Resend confirmation code
 * @route   POST /api/auth/resend-confirmation
 * @access  Public (requires email)
 * @returns {Object} New confirmation token
 */
export const resendConfirmationCode = asyncHandler(async (req, res) => {
    const { email } = req.body;

    // Validate email
    if (!email) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Email is required",
            messageAr: "البريد الإلكتروني مطلوب",
        });
    }

    // Find user by email
    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "No account found with this email address",
            messageAr: "لم يتم العثور على حساب بهذا البريد الإلكتروني",
        });
    }

    // Check if already confirmed
    if (user.emailConfirmed) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Email is already confirmed",
            messageAr: "البريد الإلكتروني مؤكد مسبقاً",
        });
    }

    // Generate new confirmation code
    const confirmCode = user.generateConfirmCode();
    await user.save();

    // Generate new email confirmation token
    const emailConfirmationToken = generateEmailConfirmationToken(
        user._id.toString(),
        user.email,
    );

    // Send new confirmation email
    try {
        await sendConfirmationEmail(user.email, user.firstName, confirmCode);
    } catch (emailError) {
        console.error("Email sending failed:", emailError);
        return res.status(CONSTANTS.HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Failed to send confirmation email",
            messageAr: "فشل إرسال بريد التأكيد",
        });
    }

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message:
            "Confirmation code resent successfully. Please check your email.",
        messageAr:
            "تم إعادة إرسال رمز التأكيد بنجاح. يرجى التحقق من بريدك الإلكتروني.",
        data: {
            emailConfirmationToken, // New JWT token
        },
    });
});

/**
 * @desc    User login with email and password
 * @route   POST /api/auth/login
 * @access  Public
 * @returns {Object} Access token, refresh token, and user info
 */
export const login = asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    // Validate required fields
    if (!email || !password) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Email and password are required",
            messageAr: "البريد الإلكتروني وكلمة المرور مطلوبان",
        });
    }

    // Find user by email
    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
        return res.status(CONSTANTS.HTTP_STATUS.UNAUTHORIZED).json({
            success: false,
            message: "Invalid email or password",
            messageAr: "البريد الإلكتروني أو كلمة المرور غير صحيحة",
        });
    }

    // Check if email is confirmed
    if (!user.emailConfirmed) {
        return res.status(CONSTANTS.HTTP_STATUS.UNAUTHORIZED).json({
            success: false,
            message: "Please confirm your email before logging in",
            messageAr: "يرجى تأكيد بريدك الإلكتروني قبل تسجيل الدخول",
        });
    }

    // Check if user is active
    if (!user.isActive) {
        return res.status(CONSTANTS.HTTP_STATUS.UNAUTHORIZED).json({
            success: false,
            message: "Account is deactivated. Please contact support.",
            messageAr: "الحساب معطل. يرجى التواصل مع الدعم الفني.",
        });
    }

    // Verify password
    const isPasswordMatch = await user.comparePassword(password);

    if (!isPasswordMatch) {
        return res.status(CONSTANTS.HTTP_STATUS.UNAUTHORIZED).json({
            success: false,
            message: "Invalid email or password",
            messageAr: "البريد الإلكتروني أو كلمة المرور غير صحيحة",
        });
    }

    // Get client IP and user agent for token binding
    const ip = GGToolsKit.Utils.getRequestIp(req);
    const userAgent = GGToolsKit.Utils.getRequestUserAgent(req);

    // Prepare user data for token
    const userData = {
        userId: user._id,
        email: user.email,
        userName: user.userName,
        role: user.role,
    };

    // Generate tokens
    const accessToken = generateAccessToken(userData, ip, userAgent);
    const refreshToken = generateRefreshToken(userData, ip, userAgent);

    // Get exhibitions where user is owner or admin
    const ownedOrAdminExhibitions = await Exhibition.find({
        $or: [{ owner: user._id }, { admins: user._id }],
        isActive: true,
    }).select("_id");

    // Get private exhibitions where user is member
    const joinedPrivateExhibitions = await Exhibition.find({
        isPrivate: true,
        members: user._id,
        isActive: true,
    }).select("_id");

    // Get projects where user is owner
    const projects = await Project.find({
        owner: user._id,
        isActive: true,
    }).select("_id");

    // Prepare user data object
    const userDataObject = {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        userName: user.userName,
        email: user.email,
        phoneNumber: user.phoneNumber,
        role: user.role,
        emailConfirmed: user.emailConfirmed,
        isActive: user.isActive,
        profilePicture: user.profilePicture,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
    };

    const ownedOrAdminExhibitionIds = ownedOrAdminExhibitions.map(
        (ex) => ex._id,
    );
    const joinedPrivateExhibitionIds = joinedPrivateExhibitions.map(
        (ex) => ex._id,
    );
    const projectIds = projects.map((pr) => pr._id);

    // Cache user data in Redis (100 minutes) - same format as getMe
    try {
        await redis.setEx(
            `user:${user._id}`,
            6000,
            JSON.stringify({
                user: userDataObject,
                ownedOrAdminExhibitions: ownedOrAdminExhibitionIds,
                joinedPrivateExhibitions: joinedPrivateExhibitionIds,
                projects: projectIds,
            }),
        );
    } catch (error) {
        console.error("Redis cache error in login:", error);
    }

    // ========== COOKIES CODE (COMMENTED OUT) ==========
    // Set refresh token as HTTP-only cookie
    // const isDevelopment = env.NODE_ENV === CONSTANTS.ENVIRONMENT.DEVELOPMENT;

    // const cookieOptions = {
    //     httpOnly: true, // Prevents JavaScript access
    //     secure: !isDevelopment, // HTTPS only in production, HTTP allowed in development
    //     sameSite: isDevelopment ? "lax" : "none", // 'lax' for localhost, 'none' for cross-site
    //     maxAge: 36 * 60 * 60 * 1000, // 36 hours (same as token expiry)
    //     path: "/", // Available on all paths
    // };

    // // Add domain if specified in environment (for cross-subdomain cookies)
    // if (env.COOKIE_DOMAIN) {
    //     cookieOptions.domain = env.COOKIE_DOMAIN;
    // }

    // res.cookie("refreshToken", refreshToken, cookieOptions);

    // // Log for debugging (remove in production)
    // console.log("🍪 Login successful - Cookie settings:", {
    //     userId: user._id,
    //     environment: env.NODE_ENV || 'development',
    //     domain: cookieOptions.domain || 'not set',
    //     secure: cookieOptions.secure,
    //     sameSite: cookieOptions.sameSite,
    //     maxAge: cookieOptions.maxAge / 1000 / 60 / 60 + ' hours'
    // });
    // ========== END COOKIES CODE ==========

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Login successful",
        messageAr: "تم تسجيل الدخول بنجاح",
        data: {
            user: userDataObject,
            ownedOrAdminExhibitions: ownedOrAdminExhibitionIds,
            joinedPrivateExhibitions: joinedPrivateExhibitionIds,
            projects: projectIds,
            tokens: {
                accessToken,
                refreshToken,
            },
        },
    });
});

/**
 * @desc    Change user password (user must be logged in)
 * @route   PUT /api/auth/change-password
 * @access  Private
 * @returns {Object} Success message
 */
export const changePassword = asyncHandler(async (req, res) => {
    const { oldPassword, newPassword } = req.body;

    // Validate required fields
    if (!oldPassword || !newPassword) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Old password and new password are required",
            messageAr: "كلمة المرور القديمة والجديدة مطلوبتان",
        });
    }

    // Validate new password strength
    if (newPassword.length < CONSTANTS.PASSWORD_CONFIG.MIN_LENGTH) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: `New password must be at least ${CONSTANTS.PASSWORD_CONFIG.MIN_LENGTH} characters long`,
            messageAr: `كلمة المرور الجديدة يجب أن تحتوي على ${CONSTANTS.PASSWORD_CONFIG.MIN_LENGTH} أحرف على الأقل`,
        });
    }

    // Get user ID from authenticated request
    const userId = req.user?.userId || req.user?._id;

    // Find user
    const user = await User.findById(userId);

    if (!user) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "User not found",
            messageAr: "لم يتم العثور على المستخدم",
        });
    }

    // Verify old password
    const isOldPasswordCorrect = await user.comparePassword(oldPassword);

    if (!isOldPasswordCorrect) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Old password is incorrect",
            messageAr: "كلمة المرور القديمة غير صحيحة",
        });
    }

    // Check if new password is same as old password
    if (oldPassword === newPassword) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "New password must be different from old password",
            messageAr:
                "كلمة المرور الجديدة يجب أن تختلف عن كلمة المرور القديمة",
        });
    }

    // Update password
    user.password = newPassword;
    await user.save();

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Password changed successfully",
        messageAr: "تم تغيير كلمة المرور بنجاح",
    });
});

/**
 * @desc    Request password reset (send reset code to email)
 * @route   POST /api/auth/forgot-password
 * @access  Public
 * @returns {Object} Token to be used in next steps
 */
export const forgotPassword = asyncHandler(async (req, res) => {
    const { email } = req.body;

    // Validate email
    if (!email) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Email is required",
            messageAr: "البريد الإلكتروني مطلوب",
        });
    }

    // Find user by email
    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "No account found with this email address",
            messageAr: "لم يتم العثور على حساب بهذا البريد الإلكتروني",
        });
    }

    // Generate reset code and token
    const resetCode = user.generateResetCode();

    // Save user with reset data
    await user.save();

    // Generate JWT token with user ID
    const resetToken = jwt.sign({ userId: user._id }, env.RESET_PASSWORD_KEY, {
        expiresIn: CONSTANTS.TOKEN_EXPIRY.RESET_TOKEN,
    });

    // Send password reset email
    try {
        await sendPasswordResetEmail(user.email, user.firstName, resetCode);
    } catch (emailError) {
        console.error("Email sending failed:", emailError);
        // Clear reset fields if email fails
        user.clearResetFields();
        await user.save();
        return res.status(CONSTANTS.HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Failed to send reset email. Please try again later.",
            messageAr: "فشل إرسال بريد إعادة التعيين. يرجى المحاولة لاحقاً.",
        });
    }

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Password reset code sent to your email",
        messageAr: "تم إرسال رمز إعادة تعيين كلمة المرور إلى بريدك",
        data: {
            token: resetToken, // Send token to be used in next step
        },
    });
});

/**
 * @desc    Verify password reset code
 * @route   POST /api/auth/verify-reset-code
 * @access  Public
 * @returns {Object} Reset token for final password reset step
 */
export const verifyResetCode = asyncHandler(async (req, res) => {
    const token = req.headers.authorization?.split(" ")[1];

    let { resetCode } = req.body;
    resetCode = parseInt(resetCode, 10);

    // Validate required fields
    if (!token || !resetCode) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Token and reset code are required",
            messageAr: "الرمز ورمز إعادة التعيين مطلوبان",
        });
    }

    // Find user by reset token
    const userId = jwt.decode(token)?.userId;

    const user = await User.findOne({
        _id: userId,
    });

    if (!user) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Token is invalid or has expired",
            messageAr: "الرمز غير صالح أو منتهي الصلاحية",
        });
    }

    // Verify reset code
    if (user.resetCode !== resetCode) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Invalid reset code",
            messageAr: "رمز إعادة التعيين غير صحيح",
        });
    }

    // Check if code has expired
    if (user.resetCodeExpires < new Date()) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Reset code has expired",
            messageAr: "رمز إعادة التعيين منتهي الصلاحية",
        });
    }

    const resetToken = jwt.sign(
        { userId: user._id, type: CONSTANTS.TOKEN_TYPES.RESET },
        env.RESET_PASSWORD_KEY,
        {
            expiresIn: CONSTANTS.TOKEN_EXPIRY.RESET_TOKEN,
        },
    );

    // Code is valid - return token for password reset
    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Reset code verified successfully",
        messageAr: "تم التحقق من رمز إعادة التعيين بنجاح",
        data: {
            token: resetToken, // Send token to be used in next step
        },
    });
});

/**
 * @desc    Reset password using verified token
 * @route   PUT /api/auth/reset-password
 * @access  Public (but requires valid reset token)
 * @returns {Object} Success message
 */
export const resetPassword = asyncHandler(async (req, res) => {
    const resetToken = req.headers.authorization?.split(" ")[1];

    const { newPassword, confirmNewPassword } = req.body;

    // Validate required fields
    if (!resetToken || !newPassword) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Token and new password are required",
            messageAr: "الرمز وكلمة المرور الجديدة مطلوبان",
        });
    }

    // Verify reset token
    try {
        jwt.verify(resetToken, env.RESET_PASSWORD_KEY);
    } catch (error) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Invalid or expired reset token",
            messageAr: "رمز إعادة التعيين غير صالح أو منتهي الصلاحية",
        });
    }

    if (newPassword !== confirmNewPassword) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Passwords do not match",
            messageAr: "كلمات المرور غير متطابقة",
        });
    }

    // Validate new password strength
    if (newPassword.length < CONSTANTS.PASSWORD_CONFIG.MIN_LENGTH) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: `Password must be at least ${CONSTANTS.PASSWORD_CONFIG.MIN_LENGTH} characters long`,
            messageAr: `كلمة المرور يجب أن تحتوي على ${CONSTANTS.PASSWORD_CONFIG.MIN_LENGTH} أحرف على الأقل`,
        });
    }

    // Decode token to get data
    const userId = jwt.decode(resetToken)?.userId;

    // validate token type
    const tokenType = jwt.decode(resetToken)?.type;
    if (tokenType !== CONSTANTS.TOKEN_TYPES.RESET) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Invalid token type",
            messageAr: "نوع الرمز غير صحيح",
        });
    }

    // Find user by reset token
    const user = await User.findOne({
        _id: userId,
    });

    if (!user) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Invalid or expired reset token",
            messageAr: "رمز إعادة التعيين غير صالح أو منتهي الصلاحية",
        });
    }

    // Update password
    user.password = newPassword;

    // Clear all reset fields
    user.clearResetFields();

    await user.save();

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message:
            "Password reset successfully. You can now log in with your new password.",
        messageAr:
            "تم إعادة تعيين كلمة المرور بنجاح. يمكنك الآن تسجيل الدخول بكلمة المرور الجديدة.",
    });
});

/**
 * @desc    Get logged-in user information
 * @route   GET /api/auth/me
 * @access  Private
 * @returns {Object} User information
 */
export const getMe = asyncHandler(async (req, res) => {
    // Get user ID from authenticated request
    const userId = req.user?.userId || req.user?._id;

    // Try to get from Redis cache
    try {
        const cached = await redis.get(`user:${userId}`);
        if (cached) {
            return res.status(CONSTANTS.HTTP_STATUS.OK).json({
                success: true,
                data: JSON.parse(cached),
            });
        }
    } catch (error) {
        console.error("Redis get error:", error);
    }

    // Find user by ID
    const user = await User.findById(userId).select(
        "-password -confirmCode -resetCode -resetToken",
    );

    if (!user) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "User not found",
            messageAr: "لم يتم العثور على المستخدم",
        });
    }

    // Get exhibitions where user is owner or admin
    const ownedOrAdminExhibitions = await Exhibition.find({
        $or: [{ owner: userId }, { admins: userId }],
        isActive: true,
    }).select("_id");

    // Get private exhibitions where user is member
    const joinedPrivateExhibitions = await Exhibition.find({
        isPrivate: true,
        members: userId,
        isActive: true,
    }).select("_id");

    // Get projects where user is owner
    const projects = await Project.find({
        owner: userId,
        isActive: true,
    }).select("_id");

    const userData = {
        user: {
            id: user._id,
            firstName: user.firstName,
            lastName: user.lastName,
            userName: user.userName,
            email: user.email,
            phoneNumber: user.phoneNumber,
            role: user.role,
            emailConfirmed: user.emailConfirmed,
            isActive: user.isActive,
            profilePicture: user.profilePicture,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt,
        },
        ownedOrAdminExhibitions: ownedOrAdminExhibitions.map((ex) => ex._id),
        joinedPrivateExhibitions: joinedPrivateExhibitions.map((ex) => ex._id),
        projects: projects.map((pr) => pr._id),
    };

    // Cache the data only for 100 minutes (6000 seconds)
    try {
        await redis.setEx(`user:${userId}`, 6000, JSON.stringify(userData));
    } catch (error) {
        console.error("Redis set error:", error);
    }

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: userData,
    });
});

/**
 * @desc    Update user profile information
 * @route   PUT /api/auth/me
 * @access  Private
 */
export const updateProfile = asyncHandler(async (req, res) => {
    const userId = req.user.userId || req.user._id;
    const { firstName, lastName, userName, phoneNumber } = req.body;

    // Find user without sensitive fields
    const user = await User.findById(userId).select(
        "-password -confirmCode -confirmCodeExpires -resetCode -resetCodeExpires",
    );

    if (!user) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "User not found",
            messageAr: "لم يتم العثور على المستخدم",
        });
    }

    // Check if username is being changed and if it's already taken
    if (userName && userName !== user.userName) {
        const existingUser = await User.findOne({ userName });
        if (existingUser) {
            return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                success: false,
                message: "Username already taken",
                messageAr: "اسم المستخدم محجوز مسبقاً",
            });
        }

        if (userName.toLowerCase() !== userName) {
            return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                success: false,
                message: "Username must be in lowercase",
                messageAr: "اسم المستخدم يجب أن يكون بأحرف صغيرة",
            });
        }

        // Rename profile picture file if user has a custom profile picture
        if (
            user.profilePicture &&
            user.profilePicture !== CONSTANTS.DEFAULT_IMAGES.USER_PROFILE
        ) {
            const oldFileName = path.basename(user.profilePicture);
            const fileExtension = path.extname(oldFileName);
            const newFileName = `${userName}${fileExtension}`;

            const oldPath = path.join(
                process.cwd(),
                "public",
                "assets",
                "images",
                "profiles",
                oldFileName,
            );

            const newPath = path.join(
                process.cwd(),
                "public",
                "assets",
                "images",
                "profiles",
                newFileName,
            );

            try {
                await fs.rename(oldPath, newPath);
                user.profilePicture = `/assets/images/profiles/${newFileName}`;
            } catch (error) {
                console.error("Error renaming profile picture:", error);
                // Continue even if rename fails
            }
        }

        user.userName = userName;
    }

    // Update allowed fields
    if (firstName) user.firstName = firstName;
    if (lastName) user.lastName = lastName;
    if (phoneNumber !== undefined) user.phoneNumber = phoneNumber;

    await user.save();

    // Delete cache
    try {
        await redis.del(`user:${userId}`);
    } catch (error) {
        console.error("Redis delete error:", error);
    }

    return res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Profile updated successfully",
        messageAr: "تم تحديث الملف الشخصي بنجاح",
        data: user,
    });
});

/**
 * @desc    Update user profile picture
 * @route   PATCH /api/auth/me/picture
 * @access  Private
 */
export const updateProfilePicture = asyncHandler(async (req, res) => {
    const userId = req.user.userId || req.user._id;

    // Check if file was uploaded
    if (!req.file) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "No image file uploaded",
            messageAr: "لم يتم رفع أي صورة",
        });
    }

    // Find user
    const user = await User.findById(userId);

    if (!user) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "User not found",
            messageAr: "لم يتم العثور على المستخدم",
        });
    }

    // Generate filename using username
    const fileExtension = path.extname(req.file.originalname);
    const filename = `${user.userName}${fileExtension}`;
    const newProfilePicture = `/assets/images/profiles/${filename}`;

    // Prepare upload directory
    const uploadDir = path.join(
        process.cwd(),
        "public",
        "assets",
        "images",
        "profiles",
    );
    const newImagePath = path.join(uploadDir, filename);

    // Ensure directory exists
    await fs.mkdir(uploadDir, { recursive: true });

    // Delete old profile picture BEFORE saving new one (if different extension)
    if (
        user.profilePicture &&
        user.profilePicture !== CONSTANTS.DEFAULT_IMAGES.USER_PROFILE &&
        user.profilePicture !== newProfilePicture
    ) {
        const oldImagePath = path.join(
            process.cwd(),
            "public",
            "assets",
            "images",
            "profiles",
            path.basename(user.profilePicture),
        );

        try {
            await fs.unlink(oldImagePath);
        } catch (error) {
            console.error("Error deleting old profile picture:", error);
        }
    }

    // Save new image to disk
    await fs.writeFile(newImagePath, req.file.buffer);

    // Update profile picture path
    user.profilePicture = newProfilePicture;
    await user.save();

    // Delete cache
    try {
        await redis.del(`user:${userId}`);
    } catch (error) {
        console.error("Redis delete error:", error);
    }

    return res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Profile picture updated successfully",
        messageAr: "تم تحديث صورة الملف الشخصي بنجاح",
        data: {
            profilePicture: user.profilePicture,
        },
    });
});

/**
 * @desc    Check if access token has expired
 * @route   GET /api/auth/has-token-expired
 * @access  Public (checks token from header)
 * @returns {Object} Token expiration status
 */
export const hasTokenExpired = asyncHandler(async (req, res) => {
    const token = req.headers.authorization?.split(" ")[1];

    if (!token) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            data: {
                expired: true,
                message: "No token provided",
                messageAr: "لم يتم توفير رمز الوصول",
            },
        });
    }

    try {
        // Verify and decode token
        const decoded = jwt.verify(token, env.ACCESS_SECRET_KEY);

        // Check if token type is correct
        if (decoded.type !== CONSTANTS.TOKEN_TYPES.ACCESS) {
            return res.status(CONSTANTS.HTTP_STATUS.UNAUTHORIZED).json({
                success: false,
                data: {
                    expired: true,
                    message: "Invalid token type",
                    messageAr: "نوع الرمز غير صحيح",
                },
            });
        }

        // Token is valid and not expired
        return res.status(CONSTANTS.HTTP_STATUS.OK).json({
            success: true,
            data: {
                expired: false,
                message: "Token is valid",
                messageAr: "الرمز صالح",
            },
        });
    } catch (error) {
        // Token is expired or invalid
        if (error.name === "TokenExpiredError") {
            return res.status(CONSTANTS.HTTP_STATUS.UNAUTHORIZED).json({
                success: false,
                data: {
                    expired: true,
                    expiredAt: new Date(error.expiredAt),
                    message: "Token has expired",
                    messageAr: "انتهت صلاحية الرمز",
                },
            });
        }

        return res.status(CONSTANTS.HTTP_STATUS.UNAUTHORIZED).json({
            success: false,
            data: {
                expired: true,
                message: "Invalid token",
                messageAr: "رمز غير صالح",
            },
        });
    }
});

/**
 * @desc    Refresh access token using refresh token
 * @route   POST /api/auth/refresh-token
 * @access  Public (requires refresh token in request body)
 * @returns {Object} New access token
 */
export const refreshAccessToken = asyncHandler(async (req, res) => {
    // ========== COOKIES CODE (COMMENTED OUT) ==========
    // Get refresh token from cookie only
    // const refreshToken = req.cookies?.refreshToken;

    // // Log for debugging (remove in production)
    // console.log("🍪 Refresh token request:", {
    //     cookiesReceived: Object.keys(req.cookies || {}).length > 0 ? 'Yes' : 'No',
    //     cookieNames: Object.keys(req.cookies || {}),
    //     refreshTokenFound: refreshToken ? 'Yes' : 'No',
    //     origin: req.headers.origin,
    //     referer: req.headers.referer,
    // });

    // // Validate refresh token presence
    // if (!refreshToken) {
    //     return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
    //         success: false,
    //         message: "Refresh token is required in cookies. Make sure to send credentials with your request.",
    //         messageAr: "رمز التحديث مطلوب في الكوكيز. تأكد من إرسال credentials مع الطلب.",
    //     });
    // }
    // ========== END COOKIES CODE ==========

    // Get refresh token from request body (localStorage)
    const { refreshToken } = req.body;

    // Validate refresh token presence
    if (!refreshToken) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Refresh token is required",
            messageAr: "رمز التحديث مطلوب",
        });
    }

    try {
        // Verify refresh token
        const decoded = jwt.verify(refreshToken, env.REFRESH_SECRET_KEY);

        // Check if token type is correct
        if (decoded.type !== CONSTANTS.TOKEN_TYPES.REFRESH) {
            return res.status(CONSTANTS.HTTP_STATUS.UNAUTHORIZED).json({
                success: false,
                message: "Invalid token type",
                messageAr: "نوع الرمز غير صحيح",
            });
        }

        // Verify user still exists and is active
        const user = await User.findById(decoded.userId);

        if (!user) {
            return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
                success: false,
                message: "User not found",
                messageAr: "لم يتم العثور على المستخدم",
            });
        }

        if (!user.isActive) {
            return res.status(CONSTANTS.HTTP_STATUS.UNAUTHORIZED).json({
                success: false,
                message: "Account is deactivated",
                messageAr: "الحساب معطل",
            });
        }

        // Get client IP and user agent for new token
        const ip = GGToolsKit.Utils.getRequestIp(req);
        const userAgent = GGToolsKit.Utils.getRequestUserAgent(req);

        // Prepare user data for new token
        const userData = {
            userId: user._id,
            email: user.email,
            userName: user.userName,
            role: user.role,
        };

        // Generate new access token
        const newAccessToken = generateAccessToken(userData, ip, userAgent);

        res.status(CONSTANTS.HTTP_STATUS.OK).json({
            success: true,
            message: "Access token refreshed successfully",
            messageAr: "تم تحديث رمز الوصول بنجاح",
            data: {
                accessToken: newAccessToken,
            },
        });
    } catch (error) {
        if (error.name === "TokenExpiredError") {
            return res.status(CONSTANTS.HTTP_STATUS.UNAUTHORIZED).json({
                success: false,
                message: "Refresh token has expired - please login again",
                messageAr:
                    "انتهت صلاحية رمز التحديث - يرجى تسجيل الدخول مرة أخرى",
            });
        }
        if (error.name === "JsonWebTokenError") {
            return res.status(CONSTANTS.HTTP_STATUS.UNAUTHORIZED).json({
                success: false,
                message: "Invalid refresh token",
                messageAr: "رمز التحديث غير صالح",
            });
        }
        return res.status(CONSTANTS.HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: error.message || "An error occurred",
            messageAr: error.message || "حدث خطأ",
        });
    }
});

/**
 * @desc    Logout user (token cleanup happens on client side)
 * @route   POST /api/auth/logout
 * @access  Public
 * @returns {Object} Success message
 */
export const logout = asyncHandler(async (req, res) => {
    // ========== COOKIES CODE (COMMENTED OUT) ==========
    // const isDevelopment = env.NODE_ENV === CONSTANTS.ENVIRONMENT.DEVELOPMENT;

    // // Clear refresh token cookie
    // res.clearCookie("refreshToken", {
    //     httpOnly: true,
    //     secure: !isDevelopment,
    //     sameSite: isDevelopment ? "lax" : "none",
    //     path: "/",
    // });
    // ========== END COOKIES CODE ==========

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Logged out successfully",
        messageAr: "تم تسجيل الخروج بنجاح",
    });
});
