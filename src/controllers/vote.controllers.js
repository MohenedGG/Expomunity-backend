import asyncHandler from "express-async-handler";
import Vote from "../models/Vote.js";
import Project from "../models/Project.js";
import Exhibition from "../models/Exhibition.js";
import * as CONSTANTS from "../utils/constants.js";

/**
 * @desc    Cast vote for a project
 * @route   POST /api/exhibitions/:exhibitionId/projects/:projectId/votes
 * @access  Private (Exhibition Members only)
 */
export const castVote = asyncHandler(async (req, res) => {
    const { exhibitionId, projectId } = req.params;
    const userId = req.user._id;

    // Check if exhibition exists and user has access
    const exhibition = await Exhibition.findById(exhibitionId);
    if (!exhibition) {
        res.status(404);
        throw new Error("Exhibition not found");
    }

    // Check if project exists and belongs to this exhibition
    const project = await Project.findOne({
        _id: projectId,
        Exhibition: exhibitionId,
    });

    if (!project) {
        res.status(404);
        throw new Error("Project not found in this exhibition");
    }

    // Only approved projects can receive votes
    if (project.Status !== CONSTANTS.PROJECT_STATUS.APPROVED) {
        res.status(400);
        throw new Error("Only approved projects can receive votes");
    }

    // Check if user is a member of the private exhibition
    if (exhibition.IsPrivate) {
        const isMember = exhibition.isMember(userId);
        const isAdmin = exhibition.isAdmin(userId);
        const isOwner = exhibition.Owner.toString() === userId.toString();

        if (!isMember && !isAdmin && !isOwner) {
            res.status(403);
            throw new Error("Only exhibition members can vote");
        }
    }

    // Check if user already voted in this exhibition
    const existingVote = await Vote.hasUserVotedInExhibition(
        exhibitionId,
        userId,
    );

    if (existingVote) {
        res.status(400);
        throw new Error(
            `You have already voted for another project in this exhibition`,
        );
    }

    // Create vote
    const vote = await Vote.create({
        User: userId,
        Project: projectId,
        Exhibition: exhibitionId,
    });

    // Get updated vote count
    const voteCount = await Vote.getVoteCount(projectId);

    // Update project's vote count (denormalization for performance)
    project.VoteCount = voteCount;
    await project.save();

    res.status(201).json({
        success: true,
        message: "Vote cast successfully",
        data: {
            vote: {
                _id: vote._id,
                VotedAt: vote.VotedAt,
            },
            voteCount,
        },
    });
});

/**
 * @desc    Remove vote from a project
 * @route   DELETE /api/exhibitions/:exhibitionId/projects/:projectId/vote
 * @access  Private (User who voted)
 */
export const removeVote = asyncHandler(async (req, res) => {
    const { exhibitionId, projectId } = req.params;
    const userId = req.user._id;

    // Check if exhibition exists
    const exhibition = await Exhibition.findById(exhibitionId);
    if (!exhibition) {
        res.status(404);
        throw new Error("Exhibition not found");
    }

    // Check if project exists and belongs to this exhibition
    const project = await Project.findOne({
        _id: projectId,
        Exhibition: exhibitionId,
    });

    if (!project) {
        res.status(404);
        throw new Error("Project not found in this exhibition");
    }

    // Find user's vote
    const vote = await Vote.findOne({
        Project: projectId,
        User: userId,
    });

    if (!vote) {
        res.status(404);
        throw new Error("You have not voted for this project");
    }

    // Remove vote
    await vote.deleteOne();

    // Get updated vote count
    const voteCount = await Vote.getVoteCount(projectId);

    // Update project's vote count (denormalization for performance)
    project.VoteCount = voteCount;
    await project.save();
    
    res.status(200).json({
        success: true,
        message: "Vote removed successfully",
        data: {
            voteCount,
        },
    });
});

/**
 * @desc    Get project votes
 * @route   GET /api/exhibitions/:exhibitionId/projects/:projectId/votes
 * @access  Public (if exhibition is public) / Private (if exhibition is private)
 */
export const getProjectVotes = asyncHandler(async (req, res) => {
    const { exhibitionId, projectId } = req.params;
    const userId = req.user?._id;

    // Check if exhibition exists
    const exhibition = await Exhibition.findById(exhibitionId);
    if (!exhibition) {
        res.status(404);
        throw new Error("Exhibition not found");
    }

    // Check if project exists and belongs to this exhibition
    const project = await Project.findOne({
        _id: projectId,
        Exhibition: exhibitionId,
    });

    if (!project) {
        res.status(404);
        throw new Error("Project not found in this exhibition");
    }

    // Check access for private exhibitions
    if (exhibition.IsPrivate) {
        if (!userId) {
            res.status(401);
            throw new Error("Authentication required for private exhibitions");
        }

        if (!exhibition.isMember(userId) && !exhibition.isAdmin(userId) && exhibition.Owner.toString() !== userId.toString()) {
            res.status(403);
            throw new Error("Access denied to this private exhibition");
        }
    }

    // Get vote count
    const voteCount = await Vote.getVoteCount(projectId);

    // Check if current user has voted (if authenticated)
    let hasVoted = false;
    if (userId) {
        hasVoted = await Vote.hasUserVoted(projectId, userId);
    }

    res.status(200).json({
        success: true,
        data: {
            projectId,
            voteCount,
            hasVoted,
        },
    });
});
