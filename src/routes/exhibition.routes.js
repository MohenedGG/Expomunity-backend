import express from "express";
import { protect } from "../middlewares/auth.middleware.js";
import { reqLimits } from "../middlewares/reqLimites.js";
import {
    uploadExhibitionMedia,
    handleUploadError,
} from "../middlewares/upload.middleware.js";
import {
    validateCreateExhibition,
    validateUpdateExhibition,
} from "../middlewares/exhibition.validation.js";
import { sanitizeInput } from "../middlewares/validation.middleware.js";
import {
    createExhibition,
    getExhibitions,
    getExhibitionById,
    updateExhibition,
    deleteExhibitionImage,
    deleteExhibition,
    checkExhibitionAccess,
    addMemberByUsername,
    removeMember,
    addAdmin,
    removeAdmin,
    approveExhibition,
    rejectExhibition,
    getPendingExhibitions,
    getUserExhibitions,
    getExhibitionMembers,
    getExhibitionAdmins,
} from "../controllers/exhibition.controllers.js";
import projectRouter from "./project.routes.js";

const router = express.Router();

// Nested routes - Projects belong to exhibitions
router.use("/:exhibitionId/projects", projectRouter);

// Apply input sanitization to all routes
router.use(sanitizeInput);

/**
 * @route   GET /api/exhibitions
 * @desc    Get all exhibitions with filters
 * @access  Public
 */
router.get("/", getExhibitions);

/**
 * @route   GET /api/exhibitions/pending
 * @desc    Get pending exhibitions (Platform Admin only)
 * @access  Private (Platform Admin/Owner)
 */
router.get("/pending", protect, reqLimits({ max: 10 }), getPendingExhibitions);

/**
 * @route   GET /api/exhibitions/my-exhibitions
 * @desc    Get user's exhibitions (Owner/Admin/Member)
 * @access  Private (Authenticated users)
 */
router.get(
    "/my-exhibitions",
    protect,
    reqLimits({ max: 10 }),
    getUserExhibitions,
);

/**
 * @route   GET /api/exhibitions/:id
 * @desc    Get single exhibition by ID
 * @access  Public (with restrictions)
 */
router.get("/:id", getExhibitionById);

/**
 * @route   POST /api/exhibitions
 * @desc    Create a new exhibition
 * @access  Private (Authenticated users)
 */
router.post(
    "/",
    protect,
    reqLimits({ max: 10 }),
    uploadExhibitionMedia,
    handleUploadError,
    validateCreateExhibition,
    createExhibition,
);

/**
 * @route   PUT /api/exhibitions/:id
 * @desc    Update exhibition (Owner only)
 * @access  Private (Exhibition Owner)
 */
router.put(
    "/:id",
    protect,
    reqLimits({ max: 10 }),
    uploadExhibitionMedia,
    handleUploadError,
    validateUpdateExhibition,
    updateExhibition,
);

/**
 * @route   DELETE /api/exhibitions/:id/images/:imageUrl
 * @desc    Delete specific image from exhibition gallery
 * @access  Private (Owner or Admin)
 */
router.delete(
    "/:id/images/:imageUrl",
    protect,
    reqLimits({ max: 10 }),
    deleteExhibitionImage,
);

/**
 * @route   DELETE /api/exhibitions/:id
 * @desc    Delete exhibition (Owner only)
 * @access  Private (Owner only)
 */
router.delete("/:id", protect, reqLimits({ max: 10 }), deleteExhibition);

/**
 * @route   POST /api/exhibitions/check-access
 * @desc    Check access to private exhibition with access code
 * @access  Private (Authenticated users)
 */
router.post(
    "/check-access",
    protect,
    reqLimits({ max: 10 }),
    checkExhibitionAccess,
);

/**
 * @route   POST /api/exhibitions/:id/members
 * @desc    Add member to exhibition by username
 * @access  Private (Owner or Admin)
 */
router.post(
    "/:id/members",
    protect,
    reqLimits({ max: 10 }),
    addMemberByUsername,
);

/**
 * @route   DELETE /api/exhibitions/:id/members/:memberId
 * @desc    Remove member from exhibition
 * @access  Private (Owner or Admin)
 */
router.delete(
    "/:id/members/:memberId",
    protect,
    reqLimits({ max: 10 }),
    removeMember,
);

/**
 * @route   POST /api/exhibitions/:id/admins
 * @desc    Add admin to exhibition by username
 * @access  Private (Owner only)
 */
router.post("/:id/admins", protect, reqLimits({ max: 25 }), addAdmin);

/**
 * @route   DELETE /api/exhibitions/:id/admins/:adminId
 * @desc    Remove admin from exhibition
 * @access  Private (Owner only)
 */
router.delete(
    "/:id/admins/:adminId",
    protect,
    reqLimits({ max: 25 }),
    removeAdmin,
);
/**
 * @route   PUT /api/exhibitions/:id/approve
 * @desc    Approve exhibition (Platform Admin only)
 * @access  Private (Platform Admin/Owner)
 */
router.put("/:id/approve", protect, reqLimits({ max: 10 }), approveExhibition);

/**
 * @route   PUT /api/exhibitions/:id/reject
 * @desc    Reject exhibition (Platform Admin only)
 * @access  Private (Platform Admin/Owner)
 */
router.put("/:id/reject", protect, reqLimits({ max: 10 }), rejectExhibition);

/**
 * @route   GET /api/exhibitions/:id/members
 * @desc    Get exhibition members list
 * @access  Private (Owner/Admin/Member)
 */
router.get(
    "/:id/members",
    protect,
    reqLimits({ max: 10 }),
    getExhibitionMembers,
);

/**
 * @route   GET /api/exhibitions/:id/admins
 * @desc    Get exhibition admins list
 * @access  Private (Owner/Admin/Member)
 */
router.get("/:id/admins", protect, reqLimits({ max: 10 }), getExhibitionAdmins);
export default router;
