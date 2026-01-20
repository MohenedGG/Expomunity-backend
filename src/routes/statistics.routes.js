import express from "express";
import { protect } from "../middlewares/auth.middleware.js";
import { getExhibitionStats } from "../controllers/statistics.controllers.js";

// Nested router for statistics under exhibition routes with merged params
const router = express.Router({ mergeParams: true });

/**
 * @route   /api/exhibitions/:exhibitionId/statistics
 * @desc    Get exhibition statistics
 * @access  Private (Exhibition Owner, Admins, or Members)
 */
router.get("/", protect, getExhibitionStats);

export default router;
