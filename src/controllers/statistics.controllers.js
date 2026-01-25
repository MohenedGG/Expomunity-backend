import asyncHandler from "express-async-handler";
import Exhibition from "../models/Exhibition.js";
import Project from "../models/Project.js";
import Vote from "../models/Vote.js";
import User from "../models/User.js";
import * as CONSTANTS from "../utils/constants.js";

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
        return res.status(404).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "المعرض غير موجود",
        });
    }

    // Check if user is owner or admin of the exhibition
    if (
        exhibition.owner.toString() !== userId.toString() &&
        !exhibition.isAdmin(userId)
    ) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Access denied to this exhibition",
            messageAr: "تم رفض الوصول إلى هذا المعرض",
        });
    }

    // Get projects statistics
    const totalProjects = await Project.countDocuments({
        exhibition: exhibitionId,
    });

    const approvedProjects = await Project.countDocuments({
        exhibition: exhibitionId,
        status: CONSTANTS.PROJECT_STATUS.APPROVED,
    });

    const pendingProjects = await Project.countDocuments({
        exhibition: exhibitionId,
        status: CONSTANTS.PROJECT_STATUS.PENDING,
    });

    const rejectedProjects = await Project.countDocuments({
        exhibition: exhibitionId,
        status: CONSTANTS.PROJECT_STATUS.REJECTED,
    });

    // Get total votes in exhibition
    const totalVotes = await Vote.countDocuments({
        exhibition: exhibitionId,
    });

    // Get members count
    const totalMembers = exhibition.members.length;
    const totalAdmins = exhibition.admins.length;

    // Get top voted projects
    const topProjects = await Project.find({
        exhibition: exhibitionId,
        status: CONSTANTS.PROJECT_STATUS.APPROVED,
    })
        .select("title coverImage voteCount viewCount owner")
        .populate("owner", "firstName lastName userName profilePicture")
        .sort({ voteCount: -1 })
        .limit(5);

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: {
            exhibition: {
                id: exhibition._id,
                name: exhibition.name,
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

/**
 * @desc    Get project statistics
 * @route   GET /api/exhibitions/:exhibitionId/projects/:projectId/statistics
 * @access  Private (Exhibition Owner/Admins or Project Owner/Team)
 */
export const getProjectStats = asyncHandler(async (req, res) => {
    const { exhibitionId, projectId } = req.params;
    const userId = req.user._id;

    // Check if exhibition exists
    const exhibition = await Exhibition.findById(exhibitionId);
    if (!exhibition) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "المعرض غير موجود",
        });
    }

    // Get project
    const project = await Project.findOne({
        _id: projectId,
        exhibition: exhibitionId,
    })
        .populate("owner", "firstName lastName userName profilePicture")
        .populate("teamMembers", "firstName lastName userName profilePicture");

    if (!project) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Project not found in this exhibition",
            messageAr: "المشروع غير موجود في هذا المعرض",
        });
    }

    // Check if user has access to view statistics
    const isOwner = project.owner._id.toString() === userId.toString();
    const isTeamMember = project.teamMembers.some(
        (member) => member._id.toString() === userId.toString(),
    );
    const isExhibitionAdmin =
        exhibition.owner.toString() === userId.toString() ||
        exhibition.isAdmin(userId);

    if (!isOwner && !isTeamMember && !isExhibitionAdmin) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message:
                "Access denied: Only exhibition admins or project team can view statistics",
            messageAr:
                "تم رفض الوصول: فقط مسؤولو المعرض أو فريق المشروع يمكنهم عرض الإحصائيات",
        });
    }

    // Get vote count
    const voteCount = await Vote.getVoteCount(projectId);

    // Get project rank in exhibition (by votes)
    const higherRankedProjects = await Project.countDocuments({
        exhibition: exhibitionId,
        status: CONSTANTS.PROJECT_STATUS.APPROVED,
        voteCount: { $gt: project.voteCount },
    });
    const rank = higherRankedProjects + 1;

    // Get total approved projects in exhibition
    const totalApprovedProjects = await Project.countDocuments({
        exhibition: exhibitionId,
        status: CONSTANTS.PROJECT_STATUS.APPROVED,
    });

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: {
            project: {
                id: project._id,
                title: project.title,
                status: project.status,
                owner: project.owner,
                teamMembers: project.teamMembers,
            },
            stats: {
                voteCount,
                viewCount: project.viewCount,
                rank,
                totalApprovedProjects,
            },
        },
    });
});

/**
 * @desc    Get platform statistics
 * @route   GET /api/statistics/platform
 * @access  Private (Platform Admin/Owner only)
 */
export const getPlatformStats = asyncHandler(async (req, res) => {
    const userId = req.user._id;

    // Check if user is platform admin or owner
    const user = await User.findById(userId);
    if (
        user.role !== CONSTANTS.USER_ROLES.PLATFORM_ADMIN &&
        user.role !== CONSTANTS.USER_ROLES.PLATFORM_OWNER
    ) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Access denied: Platform admin only",
            messageAr: "تم رفض الوصول: فقط مسؤولو النظام يمكنهم الوصول",
        });
    }

    // Get users statistics
    const totalUsers = await User.countDocuments();
    const activeUsers = await User.countDocuments({ isActive: true });
    const confirmedUsers = await User.countDocuments({
        isEmailConfirmed: true,
    });

    // Get exhibitions statistics
    const totalExhibitions = await Exhibition.countDocuments();
    const approvedExhibitions = await Exhibition.countDocuments({
        status: CONSTANTS.EXHIBITION_STATUS.APPROVED,
    });
    const pendingExhibitions = await Exhibition.countDocuments({
        status: CONSTANTS.EXHIBITION_STATUS.PENDING,
    });
    const rejectedExhibitions = await Exhibition.countDocuments({
        status: CONSTANTS.EXHIBITION_STATUS.REJECTED,
    });
    const publicExhibitions = await Exhibition.countDocuments({
        isPrivate: false,
    });
    const privateExhibitions = await Exhibition.countDocuments({
        isPrivate: true,
    });

    // Get projects statistics
    const totalProjects = await Project.countDocuments();
    const approvedProjects = await Project.countDocuments({
        status: CONSTANTS.PROJECT_STATUS.APPROVED,
    });
    const pendingProjects = await Project.countDocuments({
        status: CONSTANTS.PROJECT_STATUS.PENDING,
    });
    const rejectedProjects = await Project.countDocuments({
        status: CONSTANTS.PROJECT_STATUS.REJECTED,
    });

    // Get votes and views statistics
    const totalVotes = await Vote.countDocuments();
    const totalViews = await Project.aggregate([
        {
            $group: {
                _id: null,
                totalViews: { $sum: "$viewCount" },
            },
        },
    ]);

    // Get top exhibitions by projects count
    const topExhibitionsByProjects = await Exhibition.aggregate([
        {
            $match: { status: CONSTANTS.EXHIBITION_STATUS.APPROVED },
        },
        {
            $lookup: {
                from: "projects",
                localField: "_id",
                foreignField: "exhibition",
                as: "projects",
            },
        },
        {
            $project: {
                name: 1,
                coverImage: 1,
                projectCount: { $size: "$projects" },
            },
        },
        {
            $sort: { projectCount: -1 },
        },
        {
            $limit: 5,
        },
    ]);

    // Get top projects by votes
    const topProjectsByVotes = await Project.find({
        status: CONSTANTS.PROJECT_STATUS.APPROVED,
    })
        .select("title coverImage voteCount exhibition")
        .populate("exhibition", "name")
        .sort({ voteCount: -1 })
        .limit(5);

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: {
            users: {
                total: totalUsers,
                active: activeUsers,
                confirmed: confirmedUsers,
            },
            exhibitions: {
                total: totalExhibitions,
                approved: approvedExhibitions,
                pending: pendingExhibitions,
                rejected: rejectedExhibitions,
                public: publicExhibitions,
                private: privateExhibitions,
            },
            projects: {
                total: totalProjects,
                approved: approvedProjects,
                pending: pendingProjects,
                rejected: rejectedProjects,
            },
            engagement: {
                totalVotes,
                totalViews: totalViews[0] ? totalViews[0].totalViews : 0,
            },
            topExhibitionsByProjects,
            topProjectsByVotes,
        },
    });
});
