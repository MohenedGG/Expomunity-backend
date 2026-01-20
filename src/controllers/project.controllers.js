import Project from "../models/Project.js";
import Exhibition from "../models/Exhibition.js";
import User from "../models/User.js";
import * as CONSTANTS from "../utils/constants.js";
import asyncHandler from "express-async-handler";

/**
 * @desc    Create new project in exhibition
 * @route   POST /api/exhibitions/:exhibitionId/projects
 * @access  Private (Registered members only)
 */
export const createProject = asyncHandler(async (req, res) => {
    const { exhibitionId } = req.params;
    const { Title, Description, Category, Tags, ExternalLinks } = req.body;
    const userId = req.user._id;

    // Check if exhibition exists
    const exhibition = await Exhibition.findById(exhibitionId);
    if (!exhibition) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
        });
    }

    // Check if exhibition is approved
    if (exhibition.Status !== CONSTANTS.EXHIBITION_STATUS.APPROVED) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Cannot add projects to non-approved exhibition",
        });
    }

    // Check if user is a member of the private exhibition
    if (exhibition.IsPrivate) {
        const members = exhibition.Members || [];
        const isMember = members.some(
            (member) => member.toString() === userId.toString(),
        );
        if (!isMember) {
            return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
                success: false,
                message:
                    "You must be registered in the exhibition to add a project",
            });
        }
    }

    // Check if registration period is active
    const now = new Date();
    if (
        now < new Date(exhibition.RegistrationStartDate) ||
        now > new Date(exhibition.RegistrationEndDate)
    ) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Registration period has ended or not started yet",
        });
    }

    // Create project document
    const project = await Project.create({
        Title,
        Description,
        Exhibition: exhibitionId,
        Owner: userId,
        Category,
        Tags: Tags || [],
        ExternalLinks: ExternalLinks || [],
    });

    // Populate owner details for response
    await project.populate("Owner", "Username Email PhoneNumber");

    // Return success response
    return res.status(CONSTANTS.HTTP_STATUS.CREATED).json({
        success: true,
        message: "Project created successfully - pending approval",
        data: project,
    });
});

/**
 * @desc    Get all approved projects in exhibition
 * @route   GET /api/exhibitions/:exhibitionId/projects
 * @access  Public
 */
export const getProjects = asyncHandler(async (req, res) => {
    const { exhibitionId } = req.params;
    const {
        page = 1,
        limit = CONSTANTS.PAGINATION.DEFAULT_LIMIT,
        category,
        search,
        sortBy = "createdAt",
        order = "desc",
    } = req.query;

    // Check if exhibition exists
    const exhibition = await Exhibition.findById(exhibitionId);
    if (!exhibition) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
        });
    }

    // Build query - only approved and active projects
    const query = {
        Exhibition: exhibitionId,
        Status: CONSTANTS.PROJECT_STATUS.APPROVED,
        IsActive: true,
    };

    // Filter by category
    if (category) {
        query.Category = category;
    }

    // Search filter (text search on Title, Description, Category)
    if (search) {
        query.$text = { $search: search };
    }

    // Calculate pagination
    const skip = (page - 1) * limit;
    const sortOrder = order === "asc" ? 1 : -1;
    const sortOptions = { [sortBy]: sortOrder };

    // Execute query
    const projects = await Project.find(query)
        .populate("Owner", "Username Email")
        .populate("TeamMembers", "Username Email")
        .sort(sortOptions)
        .limit(parseInt(limit))
        .skip(skip)
        .lean();

    // Get total count
    const total = await Project.countDocuments(query);

    return res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: projects,
        pagination: {
            current: parseInt(page),
            total: Math.ceil(total / limit),
            count: projects.length,
            totalProjects: total,
        },
    });
});

/**
 * @desc    Get project by ID
 * @route   GET /api/exhibitions/:exhibitionId/projects/:projectId
 * @access  Public (approved projects) / Private (own pending/rejected projects)
 */
export const getProjectById = asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const userId = req.user?._id;

    const project = await Project.findById(projectId)
        .populate("Owner", "Username Email")
        .populate("TeamMembers", "Username Email")
        .populate("Exhibition", "Title Status");

    if (!project) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Project not found",
        });
    }

    // Check access permissions
    const isApproved = project.Status === CONSTANTS.PROJECT_STATUS.APPROVED;
    const isOwner = userId && project.isOwner(userId);
    const isTeamMember = userId && project.isTeamMember(userId);

    // Get exhibition to check if user is admin
    const exhibition = await Exhibition.findById(project.Exhibition);
    const isExhibitionAdmin =
        userId && (exhibition.isOwner(userId) || exhibition.isAdmin(userId));

    // Allow access if:
    // 1. Project is approved, OR
    // 2. User is owner/team member, OR
    // 3. User is exhibition admin
    if (!isApproved && !isOwner && !isTeamMember && !isExhibitionAdmin) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "You do not have permission to view this project",
        });
    }

    // Increment view count for approved projects
    if (isApproved) {
        project.ViewCount += 1;
        await project.save();
    }

    return res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: project,
    });
});

/**
 * @desc    Update project
 * @route   PUT /api/exhibitions/:exhibitionId/projects/:projectId
 * @access  Private (Owner and team members only)
 */
export const updateProject = asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const userId = req.user._id;
    const { Title, Description, Category, Tags, ExternalLinks } = req.body;

    const project = await Project.findById(projectId);

    if (!project) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Project not found",
        });
    }

    // Check if user can edit (owner or team member)
    if (!project.canEdit(userId)) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "You do not have permission to edit this project",
        });
    }

    // Update allowed fields
    if (Title) project.Title = Title;
    if (Description) project.Description = Description;
    if (Category) project.Category = Category;
    if (Tags) project.Tags = Tags;
    if (ExternalLinks) project.ExternalLinks = ExternalLinks;

    await project.save();
    await project.populate("Owner", "Username Email");
    await project.populate("TeamMembers", "Username Email");

    return res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Project updated successfully",
        data: project,
    });
});

/**
 * @desc    Delete project
 * @route   DELETE /api/exhibitions/:exhibitionId/projects/:projectId
 * @access  Private (Owner only)
 */
export const deleteProject = asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const userId = req.user._id;

    const project = await Project.findById(projectId);

    if (!project) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Project not found",
        });
    }

    // Only owner can delete
    if (!project.isOwner(userId)) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Only project owner can delete the project",
        });
    }

    // Delete project
    await project.deleteOne();

    return res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Project deleted successfully",
    });
});
