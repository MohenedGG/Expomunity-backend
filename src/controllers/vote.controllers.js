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
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "المعرض غير موجود",
        });
    }

    // Check if project exists and belongs to this exhibition
    const project = await Project.findOne({
        _id: projectId,
        exhibition: exhibitionId,
    });

    if (!project) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Project not found in this exhibition",
            messageAr: "المشروع غير موجود في هذا المعرض",
        });
    }

    // Only approved projects can receive votes
    if (project.status !== CONSTANTS.PROJECT_STATUS.APPROVED) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Only approved projects can receive votes",
            messageAr: "يمكن فقط للمشاريع المعتمدة تلقي الأصوات",
        });
    }

    // Check if user is a member of the private exhibition
    if (exhibition.isPrivate) {
        const isMember = exhibition.isMember(userId);
        const isAdmin = exhibition.isAdmin(userId);
        const isOwner = exhibition.owner.toString() === userId.toString();

        if (!isMember && !isAdmin && !isOwner) {
            return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
                success: false,
                message: "Only exhibition members can vote",
                messageAr: "يمكن فقط لأعضاء المعرض التصويت",
            });
        }
    }

    // Check if user already voted in this exhibition
    const existingVote = await Vote.hasUserVotedInExhibition(
        exhibitionId,
        userId,
    );

    if (existingVote) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: `You have already voted for another project in this exhibition`,
            messageAr: "لقد قمت بالفعل بالتصويت لمشروع آخر في هذا المعرض",
        });
    }

    // Create vote
    const vote = await Vote.create({
        user: userId,
        project: projectId,
        exhibition: exhibitionId,
    });

    // Get updated vote count
    const voteCount = await Vote.getVoteCount(projectId);

    // Update project's vote count (denormalization for performance)
    project.voteCount = voteCount;
    await project.save();

    res.status(CONSTANTS.HTTP_STATUS.CREATED).json({
        success: true,
        message: "Vote cast successfully",
        messageAr: "تم التصويت بنجاح",
        data: {
            vote: {
                _id: vote._id,
                votedAt: vote.votedAt,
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
        return res.status(404).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "المعرض غير موجود",
        });
    }

    // Check if project exists and belongs to this exhibition
    const project = await Project.findOne({
        _id: projectId,
        exhibition: exhibitionId,
    });

    if (!project) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Project not found in this exhibition",
            messageAr: "المشروع غير موجود في هذا المعرض",
        });
    }

    // Find user's vote
    const vote = await Vote.findOne({
        project: projectId,
        user: userId,
    });

    if (!vote) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "You have not voted for this project",
            messageAr: "لم تقم بالتصويت لهذا المشروع",
        });
    }

    // Remove vote
    await vote.deleteOne();

    // Get updated vote count
    const voteCount = await Vote.getVoteCount(projectId);

    // Update project's vote count (denormalization for performance)
    project.voteCount = voteCount;
    await project.save();

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Vote removed successfully",
        messageAr: "تم إزالة التصويت بنجاح",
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
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "المعرض غير موجود",
        });
    }

    // Check if project exists and belongs to this exhibition
    const project = await Project.findOne({
        _id: projectId,
        exhibition: exhibitionId,
    });

    if (!project) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Project not found in this exhibition",
            messageAr: "المشروع غير موجود في هذا المعرض",
        });
    }

    // Check access for private exhibitions
    if (exhibition.isPrivate) {
        if (!userId) {
            return res.status(CONSTANTS.HTTP_STATUS.UNAUTHORIZED).json({
                success: false,
                message: "Authentication required for private exhibitions",
                messageAr: "مطلوب المصادقة للمعارض الخاصة",
            });
        }

        if (
            !exhibition.isMember(userId) &&
            !exhibition.isAdmin(userId) &&
            exhibition.owner.toString() !== userId.toString()
        ) {
            return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
                success: false,
                message: "Access denied to this private exhibition",
                messageAr: "تم رفض الوصول إلى هذا المعرض الخاص",
            });
        }
    }

    // Get vote count
    const voteCount = await Vote.getVoteCount(projectId);

    // Check if current user has voted (if authenticated)
    let hasVotedForThisProject = false;
    let hasVotedInExhibition = false;
    if (userId) {
        hasVotedForThisProject = await Vote.hasUserVoted(projectId, userId);
        hasVotedInExhibition = await Vote.hasUserVotedInExhibition(
            exhibitionId,
            userId,
        );
    }

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: {
            projectId,
            voteCount,
            hasVotedForThisProject,
            hasVotedInExhibition,
        },
    });
});
