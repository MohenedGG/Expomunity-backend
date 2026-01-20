import asyncHandler from "express-async-handler";
import Exhibition from "../models/Exhibition.js";
import Project from "../models/Project.js";
import Vote from "../models/Vote.js";
import { CONSTANTS } from "../config/constants.js";

/**
 * @desc    Get exhibition statistics
 * @route   GET /api/exhibitions/:exhibitionId/statistics
 * @access  Private (Exhibition Owner or Admins)
 */
export const getExhibitionStats = asyncHandler(async (req, res) => {
    const { exhibitionId } = req.params;
    const userId = req.user._id;

    // Check if exhibition exists
    const exhibition = await Exhibition.findById(exhibitionId);
    if (!exhibition) {
        res.status(404);
        throw new Error("Exhibition not found");
    }

    // Check if user is owner or admin of the exhibition
    if (
        exhibition.Owner.toString() !== userId.toString() &&
        !exhibition.isAdmin(userId)
    ) {
        res.status(403);
        throw new Error("Access denied to this exhibition");
    }

    // Get projects statistics
    const totalProjects = await Project.countDocuments({
        Exhibition: exhibitionId,
    });

    const approvedProjects = await Project.countDocuments({
        Exhibition: exhibitionId,
        Status: CONSTANTS.PROJECT_STATUS.APPROVED,
    });

    const pendingProjects = await Project.countDocuments({
        Exhibition: exhibitionId,
        Status: CONSTANTS.PROJECT_STATUS.PENDING,
    });

    const rejectedProjects = await Project.countDocuments({
        Exhibition: exhibitionId,
        Status: CONSTANTS.PROJECT_STATUS.REJECTED,
    });

    // Get total votes in exhibition
    const totalVotes = await Vote.countDocuments({
        Exhibition: exhibitionId,
    });

    // Get members count
    const totalMembers = exhibition.Members.length;
    const totalAdmins = exhibition.Admins.length;

    // Get top voted projects
    const topProjects = await Project.find({
        Exhibition: exhibitionId,
        Status: CONSTANTS.PROJECT_STATUS.APPROVED,
    })
        .select("Title CoverImage VoteCount ViewCount Owner")
        .populate("Owner", "FirstName LastName UserName ProfilePicture")
        .sort({ VoteCount: -1 })
        .limit(5);

    res.status(200).json({
        success: true,
        data: {
            exhibition: {
                id: exhibition._id,
                name: exhibition.Name,
            },
            projects: {
                total: totalProjects,
                approved: approvedProjects,
                pending: pendingProjects,
                rejected: rejectedProjects,
            },
            engagement: {
                totalVotes,
                totalMembers,
                totalAdmins,
            },
            topProjects,
        },
    });
});
