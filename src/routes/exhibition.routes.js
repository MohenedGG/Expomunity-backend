import express from "express";
import { protect } from "../middlewares/auth.middleware.js";
import { reqLimits } from "../middlewares/reqLimites.js";
import {
    uploadExhibitionMedia,
    handleUploadError,
} from "../middlewares/upload.middleware.js";
import { validateCreateExhibition } from "../middlewares/exhibition.validation.js";
import { sanitizeInput } from "../middlewares/validation.middleware.js";
import {
    createExhibition,
    getExhibitions,
    getExhibitionById,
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

export default router;
