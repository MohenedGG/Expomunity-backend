import User from "../models/User.js";
import asyncHandler from "express-async-handler";
import * as CONSTANTS from "../utils/constants.js";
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

    const admins = await User.find({ role: CONSTANTS.USER_ROLES.ADMIN }).select(
        "-password -resetCode -emailConfirmationCode",
    );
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
    const { username } = req.params;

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

    const cache = await redis.get(`admin:${username}`);

    if (cache) {
        return res.status(CONSTANTS.HTTP_STATUS.OK).json({
            success: true,
            data: JSON.parse(cache),
        });
    }

    const adminUser = await User.findOne({
        username,
        role: CONSTANTS.USER_ROLES.ADMIN,
    }).select("-password -resetCode -emailConfirmationCode");

    await redis.set(`admin:${username}`, JSON.stringify(adminUser));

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
    const { username } = req.body;

    // Check if user is platform owner
    if (user.role !== CONSTANTS.USER_ROLES.PLATFORM_OWNER) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Access denied - only platform owner can add admins",
            messageAr: "تم رفض الوصول - فقط مالك المنصة يمكنه إضافة المسؤولين",
        });
    }

    // Find user by username
    const adminUser = await User.findOne({ username });

    // Check if user exists
    if (!adminUser) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "User not found",
            messageAr: "المستخدم غير موجود",
        });
    }

    // Check if user is already an admin
    if (adminUser.role === CONSTANTS.USER_ROLES.ADMIN) {
        return res.status(CONSTANTS.HTTP_STATUS.CONFLICT).json({
            success: false,
            message: "User is already an admin",
            messageAr: "المستخدم هو بالفعل مسؤول",
        });
    }

    // Promote user to admin and delete cache
    adminUser.role = CONSTANTS.USER_ROLES.ADMIN;
    await adminUser.save();
    await redis.del("admins");
    await redis.del(`admin:${username}`);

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
    const { username } = req.body;

    // Check if user is platform owner
    if (user.role !== CONSTANTS.USER_ROLES.PLATFORM_OWNER) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Access denied - only platform owner can delete admins",
            messageAr: "تم رفض الوصول - فقط مالك المنصة يمكنه حذف المسؤولين",
        });
    }

    const adminUser = await User.findOne({
        username,
        role: CONSTANTS.USER_ROLES.ADMIN,
    });

    if (!adminUser) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Admin not found",
            messageAr: "المسؤول غير موجود",
        });
    }

    await adminUser.remove();
    await redis.del("admins");
    await redis.del(`admin:${username}`);
    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Admin deleted successfully",
        messageAr: "تم حذف المسؤول بنجاح",
    });
});
