import User from "../models/User.js";
import PlatformOwnerPassword from "../models/PlatformOwnerPassword.js";
import asyncHandler from "express-async-handler";
import * as CONSTANTS from "../utils/constants.js";
import { generateRandomPassword } from "../utils/passwordGenerator.js";
import { sendPlatformOwnerPassword } from "../utils/sendEmail.utils.js";
import redis from "../config/redis.js";

/**
 * @desc    Get all admins
 * @route   GET /api/admins
 * @access  Private (Admin only)
 * @returns {Object} List of admin users
 */
export const getAllAdmins = asyncHandler(async (req, res) => {
    const user = req.user;

    // Check if user is platform owner
    if (
        user.role !== CONSTANTS.USER_ROLES.PLATFORM_OWNER &&
        user.role !== CONSTANTS.USER_ROLES.PLATFORM_ADMIN
    ) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message:
                "Access denied - only platform owner and platform admin can view admins",
            messageAr:
                "تم رفض الوصول - فقط مالك المنصة ومسؤول المنصة يمكنهم عرض المسؤولين",
        });
    }

    const cache = await redis.get("admins");

    if (cache) {
        return res.status(CONSTANTS.HTTP_STATUS.OK).json({
            success: true,
            data: JSON.parse(cache),
        });
    }

    const admins = await User.find({
        role: CONSTANTS.USER_ROLES.PLATFORM_ADMIN,
    }).select("-password -resetCode -emailConfirmationCode");
    await redis.set("admins", JSON.stringify(admins));

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: admins,
    });
});

/**
 * @desc    Get admin by username
 * @route   GET /api/admins/:username
 * @access  Private (Admin only)
 * @returns {Object} Admin user
 */
export const getAdminByUsername = asyncHandler(async (req, res) => {
    const user = req.user;
    const { userName } = req.params;

    // Check if user is platform owner
    if (
        user.role !== CONSTANTS.USER_ROLES.PLATFORM_OWNER &&
        user.role !== CONSTANTS.USER_ROLES.PLATFORM_ADMIN
    ) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message:
                "Access denied - only platform owner and platform admin can view admins",
            messageAr:
                "تم رفض الوصول - فقط مالك المنصة ومسؤول المنصة يمكنهم عرض المسؤولين",
        });
    }

    const cache = await redis.get(`admin:${userName}`);

    if (cache) {
        return res.status(CONSTANTS.HTTP_STATUS.OK).json({
            success: true,
            data: JSON.parse(cache),
        });
    }

    const adminUser = await User.findOne({
        userName,
        role: CONSTANTS.USER_ROLES.PLATFORM_ADMIN,
    }).select("-password -resetCode -emailConfirmationCode");

    await redis.set(`admin:${userName}`, JSON.stringify(adminUser));

    if (!adminUser) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Admin not found",
            messageAr: "المسؤول غير موجود",
        });
    }

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: adminUser,
    });
});

/**
 * @desc    Add a new admin user
 * @route   POST /api/admins
 * @access  Private (Platform Owner only)
 * @returns {Object} New admin user
 */
export const addAdmin = asyncHandler(async (req, res) => {
    const user = req.user;
    const { userName } = req.body;

    // Check if user is platform owner
    if (user.role !== CONSTANTS.USER_ROLES.PLATFORM_OWNER) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Access denied - only platform owner can add admins",
            messageAr: "تم رفض الوصول - فقط مالك المنصة يمكنه إضافة المسؤولين",
        });
    }

    // Find user by username
    const adminUser = await User.findOne({ userName });

    // Check if user exists
    if (!adminUser) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "User not found",
            messageAr: "المستخدم غير موجود",
        });
    }

    // Check if user is platform owner
    if (adminUser.role === CONSTANTS.USER_ROLES.PLATFORM_OWNER) {
        return res.status(CONSTANTS.HTTP_STATUS.CONFLICT).json({
            success: false,
            message: "Cannot promote platform owner to admin",
            messageAr: "لا يمكن ترقية مالك المنصة إلى مسؤول",
        });
    }

    // Check if user is already an admin
    if (adminUser.role === CONSTANTS.USER_ROLES.PLATFORM_ADMIN) {
        return res.status(CONSTANTS.HTTP_STATUS.CONFLICT).json({
            success: false,
            message: "User is already an admin",
            messageAr: "المستخدم هو بالفعل مسؤول",
        });
    }

    // Promote user to admin and delete cache
    adminUser.role = CONSTANTS.USER_ROLES.PLATFORM_ADMIN;
    await adminUser.save();
    await redis.del("admins");
    await redis.del(`admin:${userName}`);

    res.status(CONSTANTS.HTTP_STATUS.CREATED).json({
        success: true,
        data: adminUser,
    });
});

/**
 * @desc    Delete an admin user
 * @route   DELETE /api/admins
 * @access  Private (Platform Owner only)
 * @returns {Object} Success message
 */
export const deleteAdmin = asyncHandler(async (req, res) => {
    const user = req.user;
    const { userName } = req.body;

    // Check if user is platform owner
    if (user.role !== CONSTANTS.USER_ROLES.PLATFORM_OWNER) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Access denied - only platform owner can delete admins",
            messageAr: "تم رفض الوصول - فقط مالك المنصة يمكنه حذف المسؤولين",
        });
    }

    const adminUser = await User.findOne({
        userName,
        role: CONSTANTS.USER_ROLES.PLATFORM_ADMIN,
    });

    if (!adminUser) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Admin not found",
            messageAr: "المسؤول غير موجود",
        });
    }

    // Demote admin to regular user
    adminUser.role = CONSTANTS.USER_ROLES.USER;
    await adminUser.save();
    await redis.del("admins");
    await redis.del(`admin:${userName}`);
    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Admin demoted to user successfully",
        messageAr: "تم تخفيض رتبة المسؤول إلى مستخدم بنجاح",
    });
});

/**
 * @desc    Change platform owner
 * @route   PUT /api/admins/owner
 * @access  Private (Platform Owner only)
 * @returns {Object} New platform owner
 */
export const changePlatformOwner = asyncHandler(async (req, res) => {
    const user = req.user;
    const { newOwnerUsername, password } = req.body;

    // Check if user is platform owner
    if (user.role !== CONSTANTS.USER_ROLES.PLATFORM_OWNER) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Access denied - only platform owner can change owner",
            messageAr: "تم رفض الوصول - فقط مالك المنصة يمكنه تغيير المالك",
        });
    }

    // Verify change platform owner password
    const platformOwnerPasswordDoc = await PlatformOwnerPassword.findOne();
    const isPasswordValid =
        await platformOwnerPasswordDoc.comparePassword(password);

    if (!isPasswordValid) {
        return res.status(CONSTANTS.HTTP_STATUS.UNAUTHORIZED).json({
            success: false,
            message: "Platform owner change password is incorrect",
            messageAr: "كلمة مرور تغيير مالك المنصة غير صحيحة",
        });
    }

    // Find new owner user
    const newOwnerUser = await User.findOne({ userName: newOwnerUsername });

    if (!newOwnerUser) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "New owner user not found",
            messageAr: "المستخدم المالك الجديد غير موجود",
        });
    }

    // find current owner user
    const currentOwnerUser = await User.findOne({
        role: CONSTANTS.USER_ROLES.PLATFORM_OWNER,
    });

    // Swap roles
    currentOwnerUser.role = CONSTANTS.USER_ROLES.PLATFORM_ADMIN;
    newOwnerUser.role = CONSTANTS.USER_ROLES.PLATFORM_OWNER;

    await currentOwnerUser.save();
    await newOwnerUser.save();

    // Change platform owner change password
    const newPlatformOwnerPassword = generateRandomPassword();
    platformOwnerPasswordDoc.password = newPlatformOwnerPassword;
    await platformOwnerPasswordDoc.save();
    redis.del("admins");

    // Optionally, send the new platform owner password to the new owner via email
    try {
        await sendPlatformOwnerPassword(
            newOwnerUser.email,
            newOwnerUser.firstName,
            newPlatformOwnerPassword,
        );
        console.log("New platform owner password sent successfully");
    } catch (error) {
        console.error(
            "Failed to send new platform owner password email:",
            error,
        );
    }

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: newOwnerUser,
    });
});
