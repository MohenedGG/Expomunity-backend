import Project from "../models/Project.js";
import Exhibition from "../models/Exhibition.js";
import User from "../models/User.js";
import * as CONSTANTS from "../utils/constants.js";
import asyncHandler from "express-async-handler";
import { saveProjectCover, saveProjectImages } from "../utils/fileUpload.js";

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
            messageAr: "المعرض غير موجود",
        });
    }

    // Check if exhibition is approved
    if (exhibition.Status !== CONSTANTS.EXHIBITION_STATUS.APPROVED) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Cannot add projects to non-approved exhibition",
            messageAr: "لا يمكن إضافة مشاريع إلى معرض غير معتمد",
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
                messageAr: "يجب أن تكون مسجلاً في المعرض لإضافة مشروع",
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
            messageAr: "فترة التسجيل انتهت أو لم تبدأ بعد",
        });
    }

    // Parse JSON strings if needed
    let parsedTags = Tags || [];
    let parsedExternalLinks = ExternalLinks || [];

    if (typeof Tags === "string") {
        try {
            parsedTags = JSON.parse(Tags);
        } catch (error) {
            return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                success: false,
                message: "Invalid Tags format",
                messageAr: "تنسيق الوسوم غير صحيح",
            });
        }
    }

    if (typeof ExternalLinks === "string") {
        try {
            parsedExternalLinks = JSON.parse(ExternalLinks);
        } catch (error) {
            return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                success: false,
                message: "Invalid ExternalLinks format",
                messageAr: "تنسيق الروابط الخارجية غير صحيح",
            });
        }
    }

    // Create project document
    const project = await Project.create({
        Title,
        Description,
        Exhibition: exhibitionId,
        Owner: userId,
        Category,
        Tags: parsedTags,
        ExternalLinks: parsedExternalLinks,
    });

    // Save uploaded images to project-specific folder
    if (req.files) {
        // Save cover image if exists
        if (req.files.coverImage && req.files.coverImage[0]) {
            const coverPath = await saveProjectCover(
                req.files.coverImage[0],
                exhibitionId,
                project._id.toString(),
            );
            if (coverPath) {
                project.CoverImage = coverPath;
            }
        }

        // Save multiple images if exist
        if (req.files.images && req.files.images.length > 0) {
            const imagePaths = await saveProjectImages(
                req.files.images,
                exhibitionId,
                project._id.toString(),
            );
            if (imagePaths.length > 0) {
                project.Images = imagePaths;
            }
        }

        // Save if any images were uploaded
        if (
            (req.files.coverImage && req.files.coverImage[0]) ||
            (req.files.images && req.files.images.length > 0)
        ) {
            await project.save();
        }
    }

    // Populate owner details for response
    await project.populate("Owner", "Username Email PhoneNumber");

    // Return success response
    return res.status(CONSTANTS.HTTP_STATUS.CREATED).json({
        success: true,
        message: "Project created successfully - pending approval",
        messageAr: "تم إنشاء المشروع بنجاح - في انتظار الموافقة",
        data: project,
    });
});

/**
 * @desc    Get all approved projects in exhibition
 * @route   GET /api/exhibitions/:exhibitionId/projects
 * @access  Public
 */
export const getProjects = asyncHandler(async (req, res) => {
    const {
        page = 1,
        limit = CONSTANTS.PAGINATION.DEFAULT_LIMIT,
        category,
        search,
        sortBy = "createdAt",
        order = "desc",
    } = req.query;

    // Build query - only approved and active projects
    const query = {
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
            messageAr: "المشروع غير موجود",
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
            messageAr: "ليس لديك صلاحية لعرض هذا المشروع",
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
            messageAr: "المشروع غير موجود",
        });
    }

    // Check if user can edit (owner or team member)
    if (!project.canEdit(userId)) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "You do not have permission to edit this project",
            messageAr: "ليس لديك صلاحية لتعديل هذا المشروع",
        });
    }

    // Update allowed fields
    if (Title) project.Title = Title;
    if (Description) project.Description = Description;
    if (Category) project.Category = Category;
    if (Tags) project.Tags = Tags;
    if (ExternalLinks) project.ExternalLinks = ExternalLinks;

    // Handle uploaded images
    if (req.files) {
        // Update cover image if uploaded
        if (req.files.coverImage && req.files.coverImage[0]) {
            const coverPath = await saveProjectCover(
                req.files.coverImage[0],
                project.Exhibition.toString(),
                projectId,
            );
            if (coverPath) {
                project.CoverImage = coverPath;
            }
        }

        // Add new images if uploaded
        if (req.files.images && req.files.images.length > 0) {
            const imagePaths = await saveProjectImages(
                req.files.images,
                project.Exhibition.toString(),
                projectId,
            );
            if (imagePaths.length > 0) {
                // Add new images to existing ones (up to limit)
                const totalImages = project.Images.length + imagePaths.length;
                if (totalImages <= CONSTANTS.PROJECT_LIMITS.MAX_IMAGES) {
                    project.Images = [...project.Images, ...imagePaths];
                } else {
                    return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                        success: false,
                        message: `Cannot exceed ${CONSTANTS.PROJECT_LIMITS.MAX_IMAGES} images`,
                        messageAr: `لا يمكن تجاوز ${CONSTANTS.PROJECT_LIMITS.MAX_IMAGES} صورة`,
                    });
                }
            }
        }
    }

    await project.save();
    await project.populate("Owner", "Username Email");
    await project.populate("TeamMembers", "Username Email");

    return res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Project updated successfully",
        messageAr: "تم تحديث المشروع بنجاح",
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
            messageAr: "المشروع غير موجود",
        });
    }

    // Only owner can delete
    if (!project.isOwner(userId)) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Only project owner can delete the project",
            messageAr: "فقط مالك المشروع يمكنه حذف المشروع",
        });
    }

    // Delete project
    await project.deleteOne();

    return res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Project deleted successfully",
        messageAr: "تم حذف المشروع بنجاح",
    });
});

/**
 * @desc    Approve project
 * @route   PUT /api/exhibitions/:exhibitionId/projects/:projectId/approve
 * @access  Private (Exhibition admin only)
 */
export const approveProject = asyncHandler(async (req, res) => {
    const { projectId, exhibitionId } = req.params;
    const userId = req.user._id;

    const project = await Project.findById(projectId);

    if (!project) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Project not found",
            messageAr: "المشروع غير موجود",
        });
    }

    // Check if project belongs to the exhibition
    if (project.Exhibition.toString() !== exhibitionId) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Project does not belong to this exhibition",
            messageAr: "المشروع لا ينتمي إلى هذا المعرض",
        });
    }

    // Get exhibition to check permissions
    const exhibition = await Exhibition.findById(exhibitionId);
    if (!exhibition) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "المعرض غير موجود",
        });
    }

    // Check if user is exhibition admin
    if (!exhibition.isOwner(userId) && !exhibition.isAdmin(userId)) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Only exhibition admins can approve projects",
            messageAr: "فقط مسؤولو المعرض يمكنهم الموافقة على المشاريع",
        });
    }

    // Approve project
    project.Status = CONSTANTS.PROJECT_STATUS.APPROVED;
    project.RejectionReason = undefined;
    await project.save();

    await project.populate("Owner", "Username Email");

    return res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Project approved successfully",
        messageAr: "تمت الموافقة على المشروع بنجاح",
        data: project,
    });
});

/**
 * @desc    Reject project
 * @route   PUT /api/exhibitions/:exhibitionId/projects/:projectId/reject
 * @access  Private (Exhibition admin only)
 */
export const rejectProject = asyncHandler(async (req, res) => {
    const { projectId, exhibitionId } = req.params;
    const { rejectionReason } = req.body;
    const userId = req.user._id;

    if (!rejectionReason) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Rejection reason is required",
            messageAr: "سبب الرفض مطلوب",
        });
    }

    const project = await Project.findById(projectId);

    if (!project) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Project not found",
            messageAr: "المشروع غير موجود",
        });
    }

    // Check if project belongs to the exhibition
    if (project.Exhibition.toString() !== exhibitionId) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Project does not belong to this exhibition",
            messageAr: "المشروع لا ينتمي إلى هذا المعرض",
        });
    }

    // Get exhibition to check permissions
    const exhibition = await Exhibition.findById(exhibitionId);
    if (!exhibition) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "المعرض غير موجود",
        });
    }

    // Check if user is exhibition admin
    if (!exhibition.isOwner(userId) && !exhibition.isAdmin(userId)) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Only exhibition admins can reject projects",
            messageAr: "فقط مسؤولو المعرض يمكنهم رفض المشاريع",
        });
    }

    // Reject project
    project.Status = CONSTANTS.PROJECT_STATUS.REJECTED;
    project.RejectionReason = rejectionReason;
    await project.save();

    await project.populate("Owner", "Username Email");

    return res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Project rejected",
        messageAr: "تم رفض المشروع",
        data: project,
    });
});

/**
 * @desc    Get user's projects across all exhibitions
 * @route   GET /api/projects/my-projects
 * @access  Private
 */
export const getMyProjects = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const {
        page = 1,
        limit = CONSTANTS.PAGINATION.DEFAULT_LIMIT,
        status,
    } = req.query;

    // Build query
    const query = {
        $or: [{ Owner: userId }, { TeamMembers: userId }],
    };

    // Filter by status if provided
    if (status) {
        query.Status = status.toUpperCase();
    }

    // Calculate pagination
    const skip = (page - 1) * limit;

    // Execute query
    const projects = await Project.find(query)
        .populate("Owner", "Username Email")
        .populate("TeamMembers", "Username Email")
        .populate("Exhibition", "Title Status")
        .sort({ createdAt: -1 })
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
 * @desc    Add team member to project
 * @route   POST /api/exhibitions/:exhibitionId/projects/:projectId/team
 * @access  Private (Owner only)
 */
export const addTeamMember = asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const { username } = req.body;
    const userId = req.user._id;

    if (!username) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Username is required",
            messageAr: "اسم المستخدم مطلوب",
        });
    }

    const project = await Project.findById(projectId);

    if (!project) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Project not found",
            messageAr: "المشروع غير موجود",
        });
    }

    // Only owner can add team members
    if (!project.isOwner(userId)) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Only project owner can add team members",
            messageAr: "فقط مالك المشروع يمكنه إضافة أعضاء الفريق",
        });
    }

    // Find user by username
    const userToAdd = await User.findOne({ UserName: username });

    if (!userToAdd) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "User not found",
            messageAr: "المستخدم غير موجود",
        });
    }

    // Check if user is already owner
    if (project.isOwner(userToAdd._id)) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "User is already the project owner",
            messageAr: "المستخدم هو بالفعل مالك المشروع",
        });
    }

    // Check if user is already a team member
    if (project.isTeamMember(userToAdd._id)) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "User is already a team member",
            messageAr: "المستخدم هو بالفعل عضو في الفريق",
        });
    }

    // Check max team members limit
    if (
        project.TeamMembers.length >= CONSTANTS.PROJECT_LIMITS.MAX_TEAM_MEMBERS
    ) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: `Cannot add more than ${CONSTANTS.PROJECT_LIMITS.MAX_TEAM_MEMBERS} team members`,
            messageAr: `لا يمكن إضافة أكثر من ${CONSTANTS.PROJECT_LIMITS.MAX_TEAM_MEMBERS} عضو في الفريق`,
        });
    }

    // Add team member
    project.addTeamMember(userToAdd._id);
    await project.save();

    await project.populate("TeamMembers", "Username Email");

    return res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Team member added successfully",
        messageAr: "تمت إضافة عضو الفريق بنجاح",
        data: project,
    });
});

/**
 * @desc    Remove team member from project
 * @route   DELETE /api/exhibitions/:exhibitionId/projects/:projectId/team/:username
 * @access  Private (Owner only)
 */
export const removeTeamMember = asyncHandler(async (req, res) => {
    const { projectId, username } = req.params;
    const userId = req.user._id;

    // Validate username
    if (!username) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Username is required",
            messageAr: "اسم المستخدم مطلوب",
        });
    }

    const project = await Project.findById(projectId);

    if (!project) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Project not found",
            messageAr: "المشروع غير موجود",
        });
    }

    // Only owner can remove team members
    if (!project.isOwner(userId)) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Only project owner can remove team members",
            messageAr: "فقط مالك المشروع يمكنه إزالة أعضاء الفريق",
        });
    }

    // Find user by username
    const userToRemove = await User.findOne({ UserName: username });

    if (!userToRemove) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "User not found",
            messageAr: "المستخدم غير موجود",
        });
    }

    // Check if user is a team member
    if (!project.isTeamMember(userToRemove._id)) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "User is not a team member",
            messageAr: "المستخدم ليس عضواً في الفريق",
        });
    }

    // Remove team member
    project.removeTeamMember(userToRemove._id);
    await project.save();

    await project.populate("TeamMembers", "UserName Email");

    return res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Team member removed successfully",
        messageAr: "تمت إزالة عضو الفريق بنجاح",
        data: project,
    });
});

/**
 * @desc    Add images to project
 * @route   POST /api/exhibitions/:exhibitionId/projects/:projectId/images
 * @access  Private (Owner/Team members only)
 */
export const addProjectImages = asyncHandler(async (req, res) => {
    const { projectId, exhibitionId } = req.params;
    const userId = req.user?.userId || req.user?._id;

    // Find project
    const project = await Project.findById(projectId);

    if (!project) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Project not found",
            messageAr: "المشروع غير موجود",
        });
    }

    // Check if project belongs to exhibition
    if (project.Exhibition.toString() !== exhibitionId) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Project does not belong to this exhibition",
            messageAr: "المشروع لا ينتمي إلى هذا المعرض",
        });
    }

    // Check permissions (Owner or Team member)
    if (!project.canEdit(userId)) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Only project owner or team members can add images",
            messageAr: "فقط مالك المشروع أو أعضاء الفريق يمكنهم إضافة الصور",
        });
    }

    // Check if images were uploaded
    if (!req.files || !req.files.images || req.files.images.length === 0) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "No images uploaded",
            messageAr: "لم يتم رفع أي صور",
        });
    }

    // Check max images limit
    if (
        (project.Images?.length || 0) + req.files.images.length >
        CONSTANTS.FILE_UPLOAD.MAX_IMAGES_PER_PROJECT
    ) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: `Cannot exceed ${CONSTANTS.FILE_UPLOAD.MAX_IMAGES_PER_PROJECT} images per project`,
            messageAr: `لا يمكن تجاوز ${CONSTANTS.FILE_UPLOAD.MAX_IMAGES_PER_PROJECT} صورة لكل مشروع`,
        });
    }

    // Save images
    const imagePaths = await saveProjectImages(
        req.files.images,
        exhibitionId,
        projectId,
    );

    if (imagePaths.length === 0) {
        return res.status(CONSTANTS.HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Failed to save images",
            messageAr: "فشل حفظ الصور",
        });
    }

    // Add images to project
    project.Images = [...(project.Images || []), ...imagePaths];
    await project.save();

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: `${imagePaths.length} image(s) added successfully`,
        messageAr: `تمت إضافة ${imagePaths.length} صورة بنجاح`,
        data: {
            images: project.Images,
            totalImages: project.Images.length,
        },
    });
});

/**
 * @desc    Get pending projects in exhibition
 * @route   GET /api/exhibitions/:exhibitionId/projects/pending
 * @access  Private (Exhibition Owner/Admins only)
 */
export const getPendingProjects = asyncHandler(async (req, res) => {
    const { exhibitionId } = req.params;
    const userId = req.user?.userId || req.user?._id;
    const {
        page = CONSTANTS.PAGINATION.DEFAULT_PAGE,
        limit = CONSTANTS.PAGINATION.DEFAULT_LIMIT,
    } = req.query;

    // Find exhibition
    const exhibition = await Exhibition.findById(exhibitionId);

    if (!exhibition) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "المعرض غير موجود",
        });
    }

    // Check permissions (Owner or Admin)
    if (!exhibition.isOwner(userId) && !exhibition.isAdmin(userId)) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message:
                "Only exhibition owner or admins can view pending projects",
            messageAr:
                "فقط مالك المعرض أو المسؤولون يمكنهم عرض المشاريع المعلقة",
        });
    }

    // Calculate pagination
    const pageNum = parseInt(page);
    const limitNum = Math.min(parseInt(limit), CONSTANTS.PAGINATION.MAX_LIMIT);
    const skip = (pageNum - 1) * limitNum;

    // Find pending projects
    const projects = await Project.find({
        Exhibition: exhibitionId,
        Status: CONSTANTS.PROJECT_STATUS.PENDING,
    })
        .populate("Owner", "FirstName LastName UserName Email ProfilePicture")
        .populate("TeamMembers", "FirstName LastName UserName Email")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum);

    // Get total count
    const total = await Project.countDocuments({
        Exhibition: exhibitionId,
        Status: CONSTANTS.PROJECT_STATUS.PENDING,
    });

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: {
            projects: projects.map((project) => ({
                id: project._id,
                title: project.Title,
                description: project.Description,
                category: project.Category,
                coverImage: project.CoverImage,
                tags: project.Tags,
                owner: {
                    id: project.Owner._id,
                    name: `${project.Owner.FirstName} ${project.Owner.LastName}`,
                    userName: project.Owner.UserName,
                    email: project.Owner.Email,
                },
                teamMembers: project.TeamMembers.map((member) => ({
                    id: member._id,
                    name: `${member.FirstName} ${member.LastName}`,
                    userName: member.UserName,
                })),
                createdAt: project.createdAt,
            })),
            pagination: {
                current: pageNum,
                limit: limitNum,
                total: Math.ceil(total / limitNum),
                count: projects.length,
                totalProjects: total,
            },
        },
    });
});
