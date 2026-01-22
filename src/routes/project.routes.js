import express from "express";
import {
    createProject,
    getProjects,
    getProjectById,
    updateProject,
    deleteProject,
    approveProject,
    rejectProject,
    addTeamMember,
    removeTeamMember,
    addProjectImages,
    getPendingProjects,
} from "../controllers/project.controllers.js";
import { protect } from "../middlewares/auth.middleware.js";
import {
    uploadProjectMedia,
    handleUploadError,
} from "../middlewares/upload.middleware.js";
import voteRoutes from "./vote.routes.js";
import { getProjectStats } from "../controllers/statistics.controllers.js";

// Nested router for projects under exhibitions routes with merged params
const router = express.Router({ mergeParams: true });

/**
 * @route   /api/exhibitions/:exhibitionId/projects
 * @desc    Get all approved projects | Create new project
 * @access  Public (GET) | Private (POST)
 */
router
    .route("/")
    .get(getProjects)
    .post(protect, uploadProjectMedia, handleUploadError, createProject);

/**
 * @route   /api/exhibitions/:exhibitionId/projects/:projectId
 * @desc    Get project | Update project | Delete project
 * @access  Public (GET - approved) | Private (PUT - owner/team, DELETE - owner)
 */
router
    .route("/:projectId")
    .get(getProjectById)
    .put(protect, uploadProjectMedia, handleUploadError, updateProject)
    .delete(protect, deleteProject);

/**
 * @route   /api/exhibitions/:exhibitionId/projects/pending
 * @desc    Get pending projects in exhibition
 * @access  Private (Exhibition Owner/Admins only)
 */
router.get("/pending", protect, getPendingProjects);

/**
 * @route   /api/exhibitions/:exhibitionId/projects/:projectId/approve
 * @desc    Approve project
 * @access  Private (Exhibition admin)
 */
router.put("/:projectId/approve", protect, approveProject);

/**
 * @route   /api/exhibitions/:exhibitionId/projects/:projectId/reject
 * @desc    Reject project
 * @access  Private (Exhibition admin)
 */
router.put("/:projectId/reject", protect, rejectProject);

/**
 * @route   /api/exhibitions/:exhibitionId/projects/:projectId/images
 * @desc    Add images to project
 * @access  Private (Owner or Team members)
 */
router.post(
    "/:projectId/images",
    protect,
    uploadProjectMedia,
    handleUploadError,
    addProjectImages,
);

/**
 * @route   /api/exhibitions/:exhibitionId/projects/:projectId/team
 * @desc    Add team member
 * @access  Private (Owner only)
 */
router.post("/:projectId/team", protect, addTeamMember);

/**
 * @route   /api/exhibitions/:exhibitionId/projects/:projectId/team/:username
 * @desc    Remove team member
 * @access  Private (Owner only)
 */
router.delete("/:projectId/team/:username", protect, removeTeamMember);

/**
 * Vote routes for projects
 * @route   /api/exhibitions/:exhibitionId/projects/:projectId/vote
 * @route   /api/exhibitions/:exhibitionId/projects/:projectId/votes
 */
router.use("/:projectId/votes", voteRoutes);

/**
 * @route   /api/exhibitions/:exhibitionId/projects/:projectId/statistics
 * @desc    Get project statistics
 * @access  Private (Exhibition Owner/Admins or Project Owner/Team)
 */
router.get("/:projectId/statistics", protect, getProjectStats);

export default router;
