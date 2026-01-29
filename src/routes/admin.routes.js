import express from "express";
import { getAllAdmins, getAdminByUsername, addAdmin, deleteAdmin } from "../controllers/admin.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { reqLimits } from "../middlewares/rateLimit.middleware.js";
import { sanitizeInput } from "../middlewares/validation.middleware";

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
router.get("/", reqLimits({ max: 150 }), getAllAdmins);

/**
 * @route   /api/admins/:username
 * @desc    Get, Add or Delete an admin user
 * @access  Private (Platform Owner/Admin only for GET, Platform Owner only for ADD/DELETE)
 */
router.route("/:username")
    .get(reqLimits({ max: 150 }), getAdminByUsername)
    .post(reqLimits({ max: 50 }), addAdmin)
    .delete(reqLimits({ max: 50 }), deleteAdmin);

export default router;