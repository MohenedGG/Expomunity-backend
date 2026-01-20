import express from "express";
import { createProject } from "../controllers/project.controllers.js";
import { protect } from "../middlewares/auth.middleware.js";

// Nested router for projects under exhibitions routes with merged params
const router = express.Router({ mergeParams: true });

/**
 * @route   POST /api/exhibitions/:exhibitionId/projects
 * @desc    Create new project in exhibition
 * @access  Private
 */
router.post("/", protect, createProject);

export default router;
