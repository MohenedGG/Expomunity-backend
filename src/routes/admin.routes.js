import express from "express";
import {
    getAllAdmins,
    getAdminByUsername,
    addAdmin,
    deleteAdmin,
    changePlatformOwner,
} from "../controllers/admin.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { reqLimits } from "../middlewares/reqLimites.js";
import { sanitizeInput } from "../middlewares/validation.middleware.js";

const router = express.Router();

// Apply input sanitization to all routes
router.use(sanitizeInput);

// Protect all admin routes
router.use(protect);

/**
 * @route   /api/admins
 * @desc    Get all admins
 * @access  Private (Platform Owner/Admin only for GET)
 */
router
    .route("/")
    .get(reqLimits({ max: 150 }), getAllAdmins)
    .post(reqLimits({ max: 50 }), addAdmin)
    .delete(reqLimits({ max: 50 }), deleteAdmin);

/**
 * @route   /api/admins/:username
 * @desc    Get, Add or Delete an admin user
 * @access  Private (Platform Owner/Admin only for GET, Platform Owner only for ADD/DELETE)
 */
router.get("/:username", reqLimits({ max: 150 }), getAdminByUsername);

/**
 * @route   /api/admins/owner
 * @desc    Change platform owner
 * @access  Private (Platform Owner only)
 */
router.put("/owner", reqLimits({ max: 50 }), changePlatformOwner);

export default router;
