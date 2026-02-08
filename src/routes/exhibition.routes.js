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
    updateExhibitionCover,
    deleteExhibition,
    // checkExhibitionAccess,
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
    addExhibitionImages,
} from "../controllers/exhibition.controllers.js";
import { getMyProjects } from "../controllers/project.controllers.js";
import projectRouter from "./project.routes.js";
import { getExhibitionStats } from "../controllers/statistics.controllers.js";

const router = express.Router();

/**
 * @description Nested routes for projects under exhibitions
 * @route   /api/exhibitions/:exhibitionId/projects
 * @desc    Nested routes for projects under exhibitions
 */
router.use("/:exhibitionId/projects", projectRouter);

// Apply input sanitization to all routes
router.use(sanitizeInput);

/**
 * @route   /api/exhibitions/pending
 * @desc    Get pending exhibitions (Platform Admin only)
 * @access  Private (Platform Admin/Owner)
 */
router.get("/pending", protect, reqLimits({ max: 50 }), getPendingExhibitions);

/**
 * @route   /api/exhibitions/my-exhibitions
 * @desc    Get user's exhibitions (Owner/Admin/Member)
 * @access  Private (Authenticated users)
 */
router.get(
    "/my-exhibitions",
    protect,
    reqLimits({ max: 50 }),
    getUserExhibitions,
);

/**
 * @route   /api/exhibitions
 * @desc    Get all exhibitions | Create new exhibition
 * @access  Public (GET) | Private (POST)
 */
router
    .route("/")
    .get(getExhibitions)
    .post(
        protect,
        reqLimits({ max: 35 }),
        uploadExhibitionMedia,
        handleUploadError,
        validateCreateExhibition,
        createExhibition,
    );

/**
 * @route   /api/exhibitions/:id
 * @desc    Get exhibition | Update exhibition | Delete exhibition
 * @access  Public (GET) | Private Owner (PUT/DELETE)
 */
router
    .route("/:id")
    .get(getExhibitionById)
    .put(
        protect,
        reqLimits({ max: 25 }),
        uploadExhibitionMedia,
        handleUploadError,
        validateUpdateExhibition,
        updateExhibition,
    )
    .delete(protect, reqLimits({ max: 50 }), deleteExhibition);

/**
 * @route   /api/exhibitions/:exhibitionId/images
 * @desc    Add images to exhibition gallery
 * @access  Private (Owner or Admin)
 */
router.post(
    "/:exhibitionId/images",
    protect,
    reqLimits({ max: 50 }),
    uploadExhibitionMedia,
    handleUploadError,
    addExhibitionImages,
);

/**
 * @route   /api/exhibitions/:id/cover
 * @desc    Update exhibition cover image
 * @access  Private (Owner or Admin)
 */
router.put(
    "/:id/cover",
    protect,
    reqLimits({ max: 25 }),
    uploadExhibitionMedia,
    handleUploadError,
    updateExhibitionCover,
);

/**
 * @route   /api/exhibitions/:id/images/:imageUrl
 * @desc    Delete specific image from exhibition gallery
 * @access  Private (Owner or Admin)
 */
router.delete(
    "/:id/images/:imageUrl",
    protect,
    reqLimits({ max: 50 }),
    deleteExhibitionImage,
);

// /**
//  * @route   POST /api/exhibitions/check-access
//  * @desc    Check access to private exhibition with access code
//  * @access  Private (Authenticated users)
//  */
// router.post(
//     "/check-access",
//     protect,
//     reqLimits({ max: 50 }),
//     checkExhibitionAccess,
// );

/**
 * @route   /api/exhibitions/:id/members
 * @desc    Get members list | Add member | Remove member
 * @access  Private (Owner or Admin)
 */
router
    .route("/:id/members")
    .get(protect, reqLimits({ max: 300 }), getExhibitionMembers)
    .post(protect, reqLimits({ max: 300 }), addMemberByUsername)
    .delete(protect, reqLimits({ max: 300 }), removeMember);

/**
 * @route   /api/exhibitions/:id/admins
 * @desc    Get admins list | Add admin | Remove admin
 * @access  Private (Owner only)
 */

router
    .route("/:id/admins")
    .get(protect, reqLimits({ max: 300 }), getExhibitionAdmins)
    .post(protect, reqLimits({ max: 100 }), addAdmin)
    .delete(protect, reqLimits({ max: 100 }), removeAdmin);
/**
 * @route   /api/exhibitions/:id/approve
 * @desc    Approve exhibition (Platform Admin only)
 * @access  Private (Platform Admin/Owner)
 */

router.put("/:id/approve", protect, reqLimits({ max: 150 }), approveExhibition);

/**
 * @route   /api/exhibitions/:id/reject
 * @desc    Reject exhibition (Platform Admin only)
 * @access  Private (Platform Admin/Owner)
 */
router.put("/:id/reject", protect, reqLimits({ max: 150 }), rejectExhibition);

/**
 * @route   GET /api/exhibitions/projects/my-projects
 * @desc    Get user's projects across all exhibitions
 * @access  Private
 */
router.get("/projects/my-projects", protect, getMyProjects);

/**
 * @route   /api/exhibitions/:exhibitionId/statistics
 * @desc    Get exhibition statistics
 * @access  Private (Exhibition Owner or Admins)
 */
router.get("/:exhibitionId/statistics", protect, getExhibitionStats);

export default router;
