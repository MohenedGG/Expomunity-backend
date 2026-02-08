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
    deleteProjectImage,
    updateProjectCover,
    getPendingProjects,
    getProjectQRCode,
    getProjectTags,
    getProjectExternalLinks,
    getProjectMembers,
    getProjectArraysData,
} from "../controllers/project.controllers.js";
import { protect } from "../middlewares/auth.middleware.js";
import { reqLimits } from "../middlewares/reqLimites.js";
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
    .get(reqLimits({ max: 200 }), getProjects)
    .post(
        protect,
        reqLimits({ max: 30 }),
        uploadProjectMedia,
        handleUploadError,
        createProject,
    );

/**
 * @route   /api/exhibitions/:exhibitionId/projects/pending
 * @desc    Get pending projects in exhibition
 * @access  Private (Exhibition Owner/Admins only)
 */
router.get("/pending", protect, reqLimits({ max: 50 }), getPendingProjects);

/**
 * @route   /api/exhibitions/:exhibitionId/projects/:projectId
 * @desc    Get project | Update project | Delete project
 * @access  Public (GET - approved) | Private (PUT - owner/team, DELETE - owner)
 */
router
    .route("/:projectId")
    .get(reqLimits({ max: 120 }), getProjectById)
    .put(
        protect,
        reqLimits({ max: 30 }),
        uploadProjectMedia,
        handleUploadError,
        updateProject,
    )
    .delete(protect, reqLimits({ max: 30 }), deleteProject);

/**
 * @route   /api/exhibitions/:exhibitionId/projects/:projectId/qrcode
 * @desc    Get project QR code
 * @access  Public
 */
router.get("/:projectId/qrcode", reqLimits({ max: 50 }), getProjectQRCode);

/**
 * @route   /api/exhibitions/:exhibitionId/projects/:projectId/approve
 * @desc    Approve project
 * @access  Private (Exhibition admin)
 */
router.put(
    "/:projectId/approve",
    protect,
    reqLimits({ max: 150 }),
    approveProject,
);

/**
 * @route   /api/exhibitions/:exhibitionId/projects/:projectId/reject
 * @desc    Reject project
 * @access  Private (Exhibition admin)
 */
router.put(
    "/:projectId/reject",
    protect,
    reqLimits({ max: 150 }),
    rejectProject,
);

/**
 * @route   /api/exhibitions/:exhibitionId/projects/:projectId/cover
 * @desc    Update project cover image
 * @access  Private (Owner only)
 */
router.put(
    "/:projectId/cover",
    protect,
    reqLimits({ max: 25 }),
    uploadProjectMedia,
    handleUploadError,
    updateProjectCover,
);

/**
 * @route   /api/exhibitions/:exhibitionId/projects/:projectId/images
 * @desc    Add images to project | Delete image from project
 * @access  Private (Owner only)
 */
router
    .route("/:projectId/images")
    .post(
        protect,
        reqLimits({ max: 30 }),
        uploadProjectMedia,
        handleUploadError,
        addProjectImages,
    )
    .delete(protect, reqLimits({ max: 30 }), deleteProjectImage);

/**
 * @route   /api/exhibitions/:exhibitionId/projects/:projectId/team
 * @desc    Add team member | Remove team member
 * @access  Private (Owner only)
 */
router
    .route("/:projectId/team")
    .post(protect, reqLimits({ max: 75 }), addTeamMember)
    .delete(protect, reqLimits({ max: 50 }), removeTeamMember);

/**
 * Vote routes for projects
 * @route   /api/exhibitions/:exhibitionId/projects/:projectId/vote
 * @route   /api/exhibitions/:exhibitionId/projects/:projectId/votes
 */
router.use("/:projectId/votes", voteRoutes);

/**
 * @route   /api/exhibitions/:exhibitionId/projects/:projectId/tags
 * @desc    Get project tags
 * @access  Public
 */
router.get("/:projectId/tags", reqLimits({ max: 100 }), getProjectTags);

/**
 * @route   /api/exhibitions/:exhibitionId/projects/:projectId/external-links
 * @desc    Get project external links
 * @access  Public
 */
router.get(
    "/:projectId/external-links",
    reqLimits({ max: 100 }),
    getProjectExternalLinks,
);

/**
 * @route   /api/exhibitions/:exhibitionId/projects/:projectId/members
 * @desc    Get project team members
 * @access  Public
 */
router.get("/:projectId/members", reqLimits({ max: 100 }), getProjectMembers);

/**
 * @route   /api/exhibitions/:exhibitionId/projects/:projectId/arrays-data
 * @desc    Get all project arrays data (tags, external links, team members)
 * @access  Public
 */
router.get(
    "/:projectId/arrays-data",
    reqLimits({ max: 100 }),
    getProjectArraysData,
);

/**
 * @route   /api/exhibitions/:exhibitionId/projects/:projectId/statistics
 * @desc    Get project statistics
 * @access  Private (Exhibition Owner/Admins or Project Owner/Team)
 */
router.get(
    "/:projectId/statistics",
    protect,
    reqLimits({ max: 60 }),
    getProjectStats,
);

export default router;
