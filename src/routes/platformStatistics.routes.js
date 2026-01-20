import express from "express";
import { protect } from "../middlewares/auth.middleware.js";
import { getPlatformStats } from "../controllers/statistics.controllers.js";

const router = express.Router();

/**
 * @route   /api/statistics/platform
 * @desc    Get platform statistics
 * @access  Private (Platform Admin/Owner only)
 */
router.get("/platform", protect, getPlatformStats);

export default router;
