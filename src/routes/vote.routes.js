import express from "express";
import { protect } from "../middlewares/auth.middleware.js";
import { reqLimits } from "../middlewares/reqLimites.js";
import {
    castVote,
    removeVote,
    getProjectVotes,
} from "../controllers/vote.controllers.js";

// Nested router for votes under project routes with merged params
const router = express.Router({ mergeParams: true });

/**
 * @description Nested routes for votes
 * @route   /api/exhibitions/:exhibitionId/projects/:projectId/votes
 * @desc    Get project votes | Cast vote | Remove vote
 * @access  Public (GET - if exhibition is public) / Private (POST, DELETE)
 */
router
    .route("/")
    .get(protect, reqLimits({ max: 250 }), getProjectVotes)
    .post(protect, reqLimits({ max: 50 }), castVote)
    .delete(protect, reqLimits({ max: 50 }), removeVote);

export default router;
