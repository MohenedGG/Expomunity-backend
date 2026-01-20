import express from "express";
import {
    createProject,
    getProjects,
    getProjectById,
    updateProject,
    deleteProject,
} from "../controllers/project.controllers.js";
import { protect } from "../middlewares/auth.middleware.js";

// Nested router for projects under exhibitions routes with merged params
const router = express.Router({ mergeParams: true });

/**
 * @route   /api/exhibitions/:exhibitionId/projects
 * @desc    Get all approved projects | Create new project
 * @access  Public (GET) | Private (POST)
 */
router.route("/").get(getProjects).post(protect, createProject);

/**
 * @route   /api/exhibitions/:exhibitionId/projects/:projectId
 * @desc    Get project | Update project | Delete project
 * @access  Public (GET - approved) | Private (PUT - owner/team, DELETE - owner)
 */
router
    .route("/:projectId")
    .get(getProjectById)
    .put(protect, updateProject)
    .delete(protect, deleteProject);

export default router;
