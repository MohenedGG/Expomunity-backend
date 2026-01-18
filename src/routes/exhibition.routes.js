import express from "express";
import { protect } from "../middlewares/auth.middleware.js";
import { reqLimits } from "../middlewares/reqLimites.js";
import {
    uploadExhibitionMedia,
    handleUploadError,
} from "../middlewares/upload.middleware.js";
import { validateCreateExhibition, validateUpdateExhibition } from "../middlewares/exhibition.validation.js";
import { sanitizeInput } from "../middlewares/validation.middleware.js";
import {
    createExhibition,
    getExhibitions,
    getExhibitionById,
    updateExhibition,
    deleteExhibitionImage,
    deleteExhibition,
} from "../controllers/exhibition.controllers.js";

const router = express.Router();

// Apply input sanitization to all routes
router.use(sanitizeInput);

/**
 * @route   GET /api/exhibitions
 * @desc    Get all exhibitions with filters
 * @access  Public
 */
router.get("/", getExhibitions);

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
router.delete(
    "/:id",
    protect,
    reqLimits({ max: 10 }),
    deleteExhibition,
);

export default router;
