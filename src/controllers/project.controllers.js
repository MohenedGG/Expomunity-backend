import Project from "../models/Project.js";
import Exhibition from "../models/Exhibition.js";
import User from "../models/User.js";
import Vote from "../models/Vote.js";
import * as CONSTANTS from "../utils/constants.js";
import asyncHandler from "express-async-handler";
import { getRequestIp } from "../utils/requestHelpers.js";
import {
    saveProjectCover,
    saveProjectImages,
    deleteFile,
} from "../utils/fileUpload.js";
import { generateQRCode } from "../utils/qr.js";
import { sendProjectDeletionEmail } from "../utils/sendEmail.utils.js";
import redis from "../config/redis.js";

/**
 * @desc    Create new project in exhibition
 * @route   POST /api/exhibitions/:exhibitionId/projects
 * @access  Private (Registered members only)
 */
export const createProject = asyncHandler(async (req, res) => {
    const { exhibitionId } = req.params;
    const { title, description, category, tags, externalLinks, teamMembers } =
        req.body;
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
    if (exhibition.status !== CONSTANTS.EXHIBITION_STATUS.APPROVED) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Cannot add projects to non-approved exhibition",
            messageAr: "لا يمكن إضافة مشاريع إلى معرض غير معتمد",
        });
    }

    // Check if user is a member of the private exhibition
    if (exhibition.isPrivate) {
        const members = exhibition.members || [];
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
        now < new Date(exhibition.registrationStartDate) ||
        now > new Date(exhibition.registrationEndDate)
    ) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Registration period has ended or not started yet",
            messageAr: "فترة التسجيل انتهت أو لم تبدأ بعد",
        });
    }

    // Parse JSON strings if needed
    let parsedTags = tags || [];
    let parsedExternalLinks = externalLinks || [];
    let parsedTeamMembers = teamMembers || [];

    if (typeof tags === "string") {
        try {
            parsedTags = JSON.parse(tags);
            // Trim each tag to remove extra whitespace
            if (Array.isArray(parsedTags)) {
                parsedTags = parsedTags.map((tag) =>
                    typeof tag === "string" ? tag.trim() : tag,
                );
            }
        } catch (error) {
            return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                success: false,
                message: "Invalid Tags format",
                messageAr: "تنسيق الوسوم غير صحيح",
            });
        }
    }

    if (typeof externalLinks === "string") {
        try {
            parsedExternalLinks = JSON.parse(externalLinks);
        } catch (error) {
            return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                success: false,
                message: "Invalid ExternalLinks format",
                messageAr: "تنسيق الروابط الخارجية غير صحيح",
            });
        }
    }

    if (typeof teamMembers === "string") {
        try {
            parsedTeamMembers = JSON.parse(teamMembers);
        } catch (error) {
            return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                success: false,
                message: "Invalid TeamMembers format",
                messageAr: "تنسيق أعضاء الفريق غير صحيح",
            });
        }
    }

    // Create project document
    const project = await Project.create({
        title,
        description,
        exhibition: exhibitionId,
        owner: userId,
        category,
        tags: parsedTags,
        externalLinks: parsedExternalLinks,
        teamMembers: parsedTeamMembers,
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
                project.coverImage = coverPath;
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
                project.images = imagePaths;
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
    await project.populate("owner", "userName email phoneNumber");

    // Return success response
    return res.status(CONSTANTS.HTTP_STATUS.CREATED).json({
        success: true,
        message: "Project created successfully - pending approval",
        messageAr: "تم إنشاء المشروع بنجاح - في انتظار الموافقة",
        data: {
            id: project._id,
            ...project.toObject(),
        },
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

    // Build query - only approved and active projects for this exhibition
    const query = {
        exhibition: exhibitionId,
        status: CONSTANTS.PROJECT_STATUS.APPROVED,
        isActive: true,
    };

    // Filter by category
    if (category) {
        query.category = category;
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
        .populate("owner", "userName email firstName lastName")
        .sort(sortOptions)
        .limit(parseInt(limit))
        .skip(skip)
        .lean();

    // Get total count
    const total = await Project.countDocuments(query);

    return res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: projects.map((project) => ({ id: project._id, ...project })),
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

    // Try to get from Redis cache
    let cachedData = null;
    try {
        const cached = await redis.get(`project:${projectId}`);
        if (cached) {
            cachedData = JSON.parse(cached);
            return res.status(CONSTANTS.HTTP_STATUS.OK).json({
                success: true,
                data: cachedData,
            });
        }
    } catch (error) {
        console.error("Redis get error:", error);
    }

    const project = await Project.findById(projectId)
        .populate("owner", "userName email firstName lastName")
        .populate("teamMembers", "userName email firstName lastName")
        .populate("exhibition", "name status");

    if (!project) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Project not found",
            messageAr: "المشروع غير موجود",
        });
    }

    // Check access permissions
    const isApproved = project.status === CONSTANTS.PROJECT_STATUS.APPROVED;
    const isOwner = userId && project.isOwner(userId);

    // Get exhibition to check if user is admin
    const exhibition = await Exhibition.findById(project.exhibition);
    const isExhibitionAdmin =
        userId && (exhibition.isOwner(userId) || exhibition.isAdmin(userId));

    // Allow access if:
    // 1. Project is approved, OR
    // 2. User is owner, OR
    // 3. User is exhibition admin
    if (!isApproved && !isOwner && !isExhibitionAdmin) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "You do not have permission to view this project",
            messageAr: "ليس لديك صلاحية لعرض هذا المشروع",
        });
    }

    // Increment view count for approved projects with Redis tracking
    if (isApproved) {
        const ip = getRequestIp(req);
        let hasViewed = false;

        // Check if user is authenticated
        if (userId) {
            // For authenticated users, track by userId
            hasViewed = await redis.get(`project:${projectId}:views:${userId}`);
            if (!hasViewed) {
                project.viewCount += 1;
                await project.save();
                await redis.setEx(
                    `project:${projectId}:views:${userId}`,
                    24 * 60 * 60,
                    "true",
                );
                await redis.setEx(
                    `project:${projectId}:views:${ip}`,
                    24 * 60 * 60,
                    "true",
                );
            }
        } else {
            // For guests, track by IP address
            hasViewed = await redis.get(`project:${projectId}:views:${ip}`);
            if (!hasViewed) {
                project.viewCount += 1;
                await project.save();
                await redis.setEx(
                    `project:${projectId}:views:${ip}`,
                    24 * 60 * 60,
                    "true",
                );
            }
        }
    }

    const projectData = {
        id: project._id,
        ...project.toObject(),
    };

    // Cache the data only for 166.67 minutes (10000 seconds)
    try {
        await redis.setEx(
            `project:${projectId}`,
            10000,
            JSON.stringify(projectData),
        );
    } catch (error) {
        console.error("Redis set error:", error);
    }

    return res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: projectData,
    });
});

/**
 * @desc    Get QR code for project or generate if not exists
 * @route   GET /api/exhibitions/:exhibitionId/projects/:projectId/qrcode
 * @access  Public
 */
export const getProjectQRCode = asyncHandler(async (req, res) => {
    const { exhibitionId, projectId } = req.params;

    // Try to get from Redis cache
    const cacheKey = `qr:${exhibitionId}:${projectId}`;
    try {
        const cached = await redis.get(cacheKey);
        if (cached) {
            return res.status(CONSTANTS.HTTP_STATUS.OK).json({
                success: true,
                data: JSON.parse(cached),
            });
        }
    } catch (error) {
        console.error("Redis get error:", error);
    }

    // Check if project exists
    const project = await Project.findById(projectId);
    if (!project) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Project not found",
            messageAr: "المشروع غير موجود",
        });
    }

    // Generate and return QR code
    const qr = await generateQRCode(exhibitionId, projectId);

    // Cache the QR data only for 166.67 minutes (10000 seconds)
    try {
        await redis.setEx(cacheKey, 10000, JSON.stringify(qr));
    } catch (error) {
        console.error("Redis set error:", error);
    }

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: qr,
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
    const { title, description, category, tags, externalLinks, teamMembers } =
        req.body;

    const project = await Project.findById(projectId);

    if (!project) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Project not found",
            messageAr: "المشروع غير موجود",
        });
    }

    // Check if user can edit (owner only)
    if (!project.canEdit(userId)) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "You do not have permission to edit this project",
            messageAr: "ليس لديك صلاحية لتعديل هذا المشروع",
        });
    }

    // Parse JSON strings if needed
    let parsedTags = tags;
    let parsedExternalLinks = externalLinks;
    let parsedTeamMembers = teamMembers;

    if (tags !== undefined && typeof tags === "string") {
        try {
            parsedTags = JSON.parse(tags);
        } catch (error) {
            return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                success: false,
                message: "Invalid Tags format",
                messageAr: "تنسيق الوسوم غير صحيح",
            });
        }
    }

    if (externalLinks !== undefined && typeof externalLinks === "string") {
        try {
            parsedExternalLinks = JSON.parse(externalLinks);
        } catch (error) {
            return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                success: false,
                message: "Invalid ExternalLinks format",
                messageAr: "تنسيق الروابط الخارجية غير صحيح",
            });
        }
    }

    if (teamMembers !== undefined && typeof teamMembers === "string") {
        try {
            parsedTeamMembers = JSON.parse(teamMembers);
        } catch (error) {
            return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                success: false,
                message: "Invalid TeamMembers format",
                messageAr: "تنسيق أعضاء الفريق غير صحيح",
            });
        }
    }

    // Update allowed fields
    if (title) project.title = title;
    if (description) project.description = description;
    if (category) project.category = category;

    // Process tags operations (add, edit, remove)
    if (
        parsedTags &&
        typeof parsedTags === "object" &&
        !Array.isArray(parsedTags)
    ) {
        const { add = [], edit = [], remove = [] } = parsedTags;

        // Validate structure
        if (
            !Array.isArray(add) ||
            !Array.isArray(edit) ||
            !Array.isArray(remove)
        ) {
            return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                success: false,
                message:
                    "Invalid tags structure. Expected {add: [], edit: [], remove: []}",
                messageAr:
                    "بنية الوسوم غير صحيحة. المتوقع {add: [], edit: [], remove: []}",
            });
        }

        // Remove tags
        if (remove.length > 0) {
            // Clean and convert tags to be removed to lowercase for comparison
            const tagsToRemove = remove
                .filter((tag) => typeof tag === "string" && tag.trim())
                .map((tag) => tag.trim().toLowerCase());

            // Remove tags from current array
            project.tags = project.tags.filter(
                (existingTag) =>
                    !tagsToRemove.includes(existingTag.toLowerCase()),
            );
        }

        // Edit tags
        if (edit.length > 0) {
            // Validate edit items structure
            const isValidEditStructure = edit.every(
                (item) =>
                    item &&
                    typeof item === "object" &&
                    typeof item.old === "string" &&
                    typeof item.new === "string" &&
                    item.old.trim() &&
                    item.new.trim(),
            );

            if (!isValidEditStructure) {
                return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                    success: false,
                    message:
                        "Invalid edit structure. Each edit item must have 'old' and 'new' string properties",
                    messageAr:
                        "بنية التعديل غير صحيحة. كل عنصر يجب أن يحتوي على خصائص 'old' و 'new'",
                });
            }

            // Validate tag length constraints
            const invalidTags = edit.filter(
                ({ new: newTag }) =>
                    newTag.trim().length >
                    CONSTANTS.PROJECT_FIELD_LIMITS.TAG.MAX,
            );

            if (invalidTags.length > 0) {
                return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                    success: false,
                    message: `Tag cannot exceed ${CONSTANTS.PROJECT_FIELD_LIMITS.TAG.MAX} characters`,
                    messageAr: `الوسم لا يمكن أن يتجاوز ${CONSTANTS.PROJECT_FIELD_LIMITS.TAG.MAX} حرف`,
                });
            }

            // Apply edits
            edit.forEach(({ old, new: newTag }) => {
                const oldTrimmed = old.trim().toLowerCase();
                const newTrimmed = newTag.trim();

                // Find old tag and replace it
                const index = project.tags.findIndex(
                    (tag) => tag.toLowerCase() === oldTrimmed,
                );

                if (index !== -1) {
                    project.tags[index] = newTrimmed;
                }
            });
        }

        // Add new tags
        if (add.length > 0) {
            // Clean and prepare new tags
            let tagsToAdd = add
                .filter((tag) => typeof tag === "string" && tag.trim())
                .map((tag) => tag.trim());

            // Remove duplicates within the new tags array (case-insensitive)
            const seenTags = new Set();
            tagsToAdd = tagsToAdd.filter((tag) => {
                const lowerTag = tag.toLowerCase();
                if (seenTags.has(lowerTag)) {
                    return false;
                }
                seenTags.add(lowerTag);
                return true;
            });

            // Validate tag length constraints
            const invalidTags = tagsToAdd.filter(
                (tag) => tag.length > CONSTANTS.PROJECT_FIELD_LIMITS.TAG.MAX,
            );

            if (invalidTags.length > 0) {
                return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                    success: false,
                    message: `Tag cannot exceed ${CONSTANTS.PROJECT_FIELD_LIMITS.TAG.MAX} characters`,
                    messageAr: `الوسم لا يمكن أن يتجاوز ${CONSTANTS.PROJECT_FIELD_LIMITS.TAG.MAX} حرف`,
                });
            }

            // Check for duplicates with existing tags (case-insensitive)
            const existingTagsLower = project.tags.map((tag) =>
                tag.toLowerCase(),
            );
            const uniqueNewTags = tagsToAdd.filter(
                (tag) => !existingTagsLower.includes(tag.toLowerCase()),
            );

            // Check if adding new tags exceeds the limit
            if (
                project.tags.length + uniqueNewTags.length >
                CONSTANTS.PROJECT_LIMITS.MAX_TAGS
            ) {
                return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                    success: false,
                    message: `Project cannot have more than ${CONSTANTS.PROJECT_LIMITS.MAX_TAGS} tags`,
                    messageAr: `المشروع لا يمكن أن يحتوي على أكثر من ${CONSTANTS.PROJECT_LIMITS.MAX_TAGS} وسوم`,
                });
            }

            // Add new tags
            project.tags = [...project.tags, ...uniqueNewTags];
        }
    }

    // Process externalLinks operations (add, edit, remove)
    if (
        parsedExternalLinks &&
        typeof parsedExternalLinks === "object" &&
        !Array.isArray(parsedExternalLinks)
    ) {
        const { add = [], edit = [], remove = [] } = parsedExternalLinks;

        // Validate structure
        if (
            !Array.isArray(add) ||
            !Array.isArray(edit) ||
            !Array.isArray(remove)
        ) {
            return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                success: false,
                message:
                    "Invalid externalLinks structure. Expected {add: [], edit: [], remove: []}",
                messageAr:
                    "بنية الروابط الخارجية غير صحيحة. المتوقع {add: [], edit: [], remove: []}",
            });
        }

        // Remove external links
        if (remove.length > 0) {
            // Clean URLs to be removed
            const urlsToRemove = remove
                .filter((url) => typeof url === "string" && url.trim())
                .map((url) => url.trim().toLowerCase());

            // Remove links from current array
            project.externalLinks = project.externalLinks.filter(
                (link) => !urlsToRemove.includes(link.url.toLowerCase()),
            );
        }

        // Edit external links
        if (edit.length > 0) {
            // Validate edit items structure
            const isValidEditStructure = edit.every(
                (item) =>
                    item &&
                    typeof item === "object" &&
                    typeof item.old === "string" &&
                    typeof item.new === "object" &&
                    item.old.trim() &&
                    typeof item.new.title === "string" &&
                    typeof item.new.url === "string" &&
                    item.new.title.trim() &&
                    item.new.url.trim(),
            );

            if (!isValidEditStructure) {
                return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                    success: false,
                    message:
                        "Invalid edit structure. Each edit item must have 'old' (string) and 'new' (object with title and url)",
                    messageAr:
                        "بنية التعديل غير صحيحة. كل عنصر يجب أن يحتوي على 'old' و 'new' بصيغة صحيحة",
                });
            }

            // Validate field length constraints
            const invalidLinks = edit.filter(
                ({ new: newLink }) =>
                    newLink.title.trim().length >
                        CONSTANTS.PROJECT_FIELD_LIMITS.LINK_TITLE.MAX ||
                    newLink.url.trim().length >
                        CONSTANTS.PROJECT_FIELD_LIMITS.LINK_URL.MAX,
            );

            if (invalidLinks.length > 0) {
                return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                    success: false,
                    message: `Link title cannot exceed ${CONSTANTS.PROJECT_FIELD_LIMITS.LINK_TITLE.MAX} characters and URL cannot exceed ${CONSTANTS.PROJECT_FIELD_LIMITS.LINK_URL.MAX} characters`,
                    messageAr: `عنوان الرابط لا يمكن أن يتجاوز ${CONSTANTS.PROJECT_FIELD_LIMITS.LINK_TITLE.MAX} حرف والرابط لا يمكن أن يتجاوز ${CONSTANTS.PROJECT_FIELD_LIMITS.LINK_URL.MAX} حرف`,
                });
            }

            // Apply edits
            edit.forEach(({ old, new: newLink }) => {
                const oldUrlTrimmed = old.trim().toLowerCase();

                // Find old link and replace it
                const index = project.externalLinks.findIndex(
                    (link) => link.url.toLowerCase() === oldUrlTrimmed,
                );

                if (index !== -1) {
                    project.externalLinks[index] = {
                        title: newLink.title.trim(),
                        url: newLink.url.trim(),
                    };
                }
            });
        }

        // Add new external links
        if (add.length > 0) {
            // Validate new items structure
            const isValidAddStructure = add.every(
                (item) =>
                    item &&
                    typeof item === "object" &&
                    typeof item.title === "string" &&
                    typeof item.url === "string" &&
                    item.title.trim() &&
                    item.url.trim(),
            );

            if (!isValidAddStructure) {
                return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                    success: false,
                    message:
                        "Invalid add structure. Each link must have 'title' and 'url' properties",
                    messageAr:
                        "بنية الإضافة غير صحيحة. كل رابط يجب أن يحتوي على 'title' و 'url'",
                });
            }

            // Validate field length constraints
            const invalidLinks = add.filter(
                (link) =>
                    link.title.trim().length >
                        CONSTANTS.PROJECT_FIELD_LIMITS.LINK_TITLE.MAX ||
                    link.url.trim().length >
                        CONSTANTS.PROJECT_FIELD_LIMITS.LINK_URL.MAX,
            );

            if (invalidLinks.length > 0) {
                return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                    success: false,
                    message: `Link title cannot exceed ${CONSTANTS.PROJECT_FIELD_LIMITS.LINK_TITLE.MAX} characters and URL cannot exceed ${CONSTANTS.PROJECT_FIELD_LIMITS.LINK_URL.MAX} characters`,
                    messageAr: `عنوان الرابط لا يمكن أن يتجاوز ${CONSTANTS.PROJECT_FIELD_LIMITS.LINK_TITLE.MAX} حرف والرابط لا يمكن أن يتجاوز ${CONSTANTS.PROJECT_FIELD_LIMITS.LINK_URL.MAX} حرف`,
                });
            }

            // Clean and prepare new links
            let linksToAdd = add.map((link) => ({
                title: link.title.trim(),
                url: link.url.trim(),
            }));

            // Remove duplicates within the new links array (case-insensitive on URL)
            const seenUrls = new Set();
            linksToAdd = linksToAdd.filter((link) => {
                const lowerUrl = link.url.toLowerCase();
                if (seenUrls.has(lowerUrl)) {
                    return false;
                }
                seenUrls.add(lowerUrl);
                return true;
            });

            // Check for duplicates with existing links (case-insensitive on URL)
            const existingUrlsLower = project.externalLinks.map((link) =>
                link.url.toLowerCase(),
            );
            const uniqueNewLinks = linksToAdd.filter(
                (link) => !existingUrlsLower.includes(link.url.toLowerCase()),
            );

            // Check if adding new links exceeds the limit
            if (
                project.externalLinks.length + uniqueNewLinks.length >
                CONSTANTS.PROJECT_LIMITS.MAX_EXTERNAL_LINKS
            ) {
                return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                    success: false,
                    message: `Project cannot have more than ${CONSTANTS.PROJECT_LIMITS.MAX_EXTERNAL_LINKS} external links`,
                    messageAr: `المشروع لا يمكن أن يحتوي على أكثر من ${CONSTANTS.PROJECT_LIMITS.MAX_EXTERNAL_LINKS} روابط خارجية`,
                });
            }

            // Add new links
            project.externalLinks = [
                ...project.externalLinks,
                ...uniqueNewLinks,
            ];
        }
    }

    // Process teamMembers operations (add, edit, remove)
    if (
        parsedTeamMembers &&
        typeof parsedTeamMembers === "object" &&
        !Array.isArray(parsedTeamMembers)
    ) {
        const { add = [], edit = [], remove = [] } = parsedTeamMembers;

        // Validate structure
        if (
            !Array.isArray(add) ||
            !Array.isArray(edit) ||
            !Array.isArray(remove)
        ) {
            return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                success: false,
                message:
                    "Invalid teamMembers structure. Expected {add: [], edit: [], remove: []}",
                messageAr:
                    "بنية أعضاء الفريق غير صحيحة. المتوقع {add: [], edit: [], remove: []}",
            });
        }

        // Remove team members
        if (remove.length > 0) {
            // Clean and convert names to be removed to lowercase for comparison
            const namesToRemove = remove
                .filter((name) => typeof name === "string" && name.trim())
                .map((name) => name.trim().toLowerCase());

            // Remove members from current array
            project.teamMembers = project.teamMembers.filter(
                (member) => !namesToRemove.includes(member.toLowerCase()),
            );
        }

        // Edit team members
        if (edit.length > 0) {
            // Validate edit items structure
            const isValidEditStructure = edit.every(
                (item) =>
                    item &&
                    typeof item === "object" &&
                    typeof item.old === "string" &&
                    typeof item.new === "string" &&
                    item.old.trim() &&
                    item.new.trim(),
            );

            if (!isValidEditStructure) {
                return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                    success: false,
                    message:
                        "Invalid edit structure. Each edit item must have 'old' and 'new' string properties",
                    messageAr:
                        "بنية التعديل غير صحيحة. كل عنصر يجب أن يحتوي على خصائص 'old' و 'new'",
                });
            }

            // Apply edits
            edit.forEach(({ old, new: newName }) => {
                const oldTrimmed = old.trim().toLowerCase();
                const newTrimmed = newName.trim();

                // Find old member name and replace it
                const index = project.teamMembers.findIndex(
                    (member) => member.toLowerCase() === oldTrimmed,
                );

                if (index !== -1) {
                    project.teamMembers[index] = newTrimmed;
                }
            });
        }

        // Add new team members
        if (add.length > 0) {
            // Clean and prepare new members
            let membersToAdd = add
                .filter((name) => typeof name === "string" && name.trim())
                .map((name) => name.trim());

            // Remove duplicates within the new members array (case-insensitive)
            const seenNames = new Set();
            membersToAdd = membersToAdd.filter((name) => {
                const lowerName = name.toLowerCase();
                if (seenNames.has(lowerName)) {
                    return false;
                }
                seenNames.add(lowerName);
                return true;
            });

            // Check for duplicates with existing members (case-insensitive)
            const existingMembersLower = project.teamMembers.map((member) =>
                member.toLowerCase(),
            );
            const uniqueNewMembers = membersToAdd.filter(
                (name) => !existingMembersLower.includes(name.toLowerCase()),
            );

            // Check if adding new members exceeds the limit
            if (
                project.teamMembers.length + uniqueNewMembers.length >
                CONSTANTS.PROJECT_LIMITS.MAX_TEAM_MEMBERS
            ) {
                return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                    success: false,
                    message: `Project cannot have more than ${CONSTANTS.PROJECT_LIMITS.MAX_TEAM_MEMBERS} team members`,
                    messageAr: `المشروع لا يمكن أن يحتوي على أكثر من ${CONSTANTS.PROJECT_LIMITS.MAX_TEAM_MEMBERS} عضو في الفريق`,
                });
            }

            // Add new members
            project.teamMembers = [...project.teamMembers, ...uniqueNewMembers];
        }
    }

    // Handle uploaded images
    if (req.files) {
        // Update cover image if uploaded
        if (req.files.coverImage && req.files.coverImage[0]) {
            const coverPath = await saveProjectCover(
                req.files.coverImage[0],
                project.exhibition.toString(),
                projectId,
            );
            if (coverPath) {
                project.coverImage = coverPath;
            }
        }

        // Add new images if uploaded
        if (req.files.images && req.files.images.length > 0) {
            const imagePaths = await saveProjectImages(
                req.files.images,
                project.exhibition.toString(),
                projectId,
            );
            if (imagePaths.length > 0) {
                // Add new images to existing ones (up to limit)
                const totalImages = project.images.length + imagePaths.length;
                if (totalImages <= CONSTANTS.PROJECT_LIMITS.MAX_IMAGES) {
                    project.images = [...project.images, ...imagePaths];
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
    await project.populate("owner", "userName email firstName lastName");
    await project.populate("teamMembers", "userName email firstName lastName");

    // Update cache
    try {
        await redis.del(`project:${projectId}`);
    } catch (error) {
        console.error("Redis delete error:", error);
    }

    const data = {
        id: project._id,
        ...project.toObject(),
    };
    try {
        await redis.setEx(`project:${projectId}`, 10000, JSON.stringify(data));
    } catch (error) {
        console.error("Redis set error:", error);
    }

    return res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Project updated successfully",
        messageAr: "تم تحديث المشروع بنجاح",
        data: data,
    });
});

/**
 * @desc    Delete project
 * @route   DELETE /api/exhibitions/:exhibitionId/projects/:projectId
 * @access  Private (Owner, Exhibition Owner, or Exhibition Admin)
 */
export const deleteProject = asyncHandler(async (req, res) => {
    const { projectId, exhibitionId } = req.params;
    const { deletionReason } = req.body;
    const userId = req.user._id;

    const project = await Project.findById(projectId).populate(
        "owner",
        "firstName lastName email",
    );

    if (!project) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Project not found",
            messageAr: "المشروع غير موجود",
        });
    }

    // Check if project belongs to the exhibition
    if (project.exhibition.toString() !== exhibitionId) {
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

    // Check if user can delete:
    // 1. Owner of the project, OR
    // 2. Owner of the exhibition, OR
    // 3. Admin of the exhibition
    const isProjectOwner = project.isOwner(userId);
    const isExhibitionOwner = exhibition.isOwner(userId);
    const isExhibitionAdmin = exhibition.isAdmin(userId);

    if (!isProjectOwner && !isExhibitionOwner && !isExhibitionAdmin) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message:
                "Only project owner or exhibition admins can delete the project",
            messageAr: "فقط مالك المشروع أو مسؤولو المعرض يمكنهم حذف المشروع",
        });
    }

    // If deleted by exhibition owner or admin, send notification email if deletion reason is provided
    if ((isExhibitionOwner || isExhibitionAdmin) && !isProjectOwner) {
        // Send deletion notification email to project owner (only if reason is provided)
        if (deletionReason && deletionReason.trim()) {
            try {
                const deleterName = `${req.user.firstName} ${req.user.lastName}`;
                await sendProjectDeletionEmail(
                    project.owner.email,
                    project.owner.firstName,
                    project.title,
                    deletionReason.trim(),
                    exhibition.name,
                    deleterName,
                );
            } catch (emailError) {
                console.error(
                    "Failed to send deletion notification email:",
                    emailError,
                );
                // Continue with deletion even if email fails
            }
        }
    }

    // Delete votes associated with the project
    await Vote.deleteMany({ project: project._id });

    // Delete project
    await project.deleteOne();

    // Delete cache
    try {
        await redis.del(`project:${projectId}`);
        await redis.del(`qr:${project.exhibition}:${projectId}`);
    } catch (error) {
        console.error("Redis delete error:", error);
    }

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
    if (project.exhibition.toString() !== exhibitionId) {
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
    project.status = CONSTANTS.PROJECT_STATUS.APPROVED;
    project.rejectionReason = undefined;
    await project.save();

    await project.populate("owner", "userName email");

    // Delete cache
    try {
        await redis.del(`project:${projectId}`);
        await redis.del(`qr:${project.exhibition}:${projectId}`);
    } catch (error) {
        console.error("Redis delete error:", error);
    }

    return res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Project approved successfully",
        messageAr: "تمت الموافقة على المشروع بنجاح",
        data: {
            id: project._id,
            ...project.toObject(),
        },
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
    if (project.exhibition.toString() !== exhibitionId) {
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
    project.status = CONSTANTS.PROJECT_STATUS.REJECTED;
    project.rejectionReason = rejectionReason;
    await project.save();

    await project.populate("owner", "userName email");

    // Delete cache
    try {
        await redis.del(`project:${projectId}`);
        await redis.del(`qr:${project.exhibition}:${projectId}`);
    } catch (error) {
        console.error("Redis delete error:", error);
    }

    return res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Project rejected",
        messageAr: "تم رفض المشروع",
        data: {
            id: project._id,
            ...project.toObject(),
        },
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
        $or: [{ owner: userId }],
    };

    // Filter by status if provided
    if (status) {
        query.status = status.toUpperCase();
    }

    // Calculate pagination
    const skip = (page - 1) * limit;

    // Execute query
    const projects = await Project.find(query)
        .populate("owner", "userName email firstName lastName")
        .populate("exhibition", "name status")
        .sort({ createdAt: -1 })
        .limit(parseInt(limit))
        .skip(skip)
        .lean();

    // Get total count
    const total = await Project.countDocuments(query);

    return res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: projects.map((project) => ({ id: project._id, ...project })),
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
    const { name } = req.body;
    const userId = req.user._id;

    if (!name) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Name is required",
            messageAr: "الاسم مطلوب",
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

    // Check if name is already a team member
    if (project.teamMembers.includes(name)) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "This name is already in the team",
            messageAr: "هذا الاسم موجود بالفعل في الفريق",
        });
    }

    // Check max team members limit
    if (
        project.teamMembers.length >= CONSTANTS.PROJECT_LIMITS.MAX_TEAM_MEMBERS
    ) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: `Cannot add more than ${CONSTANTS.PROJECT_LIMITS.MAX_TEAM_MEMBERS} team members`,
            messageAr: `لا يمكن إضافة أكثر من ${CONSTANTS.PROJECT_LIMITS.MAX_TEAM_MEMBERS} عضو في الفريق`,
        });
    }

    // Add team member
    project.teamMembers.push(name);
    await project.save();

    // Delete cache
    try {
        await redis.del(`project:${projectId}`);
        await redis.del(`qr:${project.exhibition.toString()}:${projectId}`);
    } catch (error) {
        console.error("Redis delete error:", error);
    }

    return res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Team member added successfully",
        messageAr: "تمت إضافة عضو الفريق بنجاح",
        data: {
            id: project._id,
            ...project.toObject(),
        },
    });
});

/**
 * @desc    Remove team member from project
 * @route   DELETE /api/exhibitions/:exhibitionId/projects/:projectId/team/:username
 * @access  Private (Owner only)
 */
export const removeTeamMember = asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const { name } = req.body;
    const userId = req.user._id;

    // Validate name
    if (!name) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Name is required",
            messageAr: "الاسم مطلوب",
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

    // Check if name is a team member
    if (!project.teamMembers.includes(name)) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "This name is not in the team",
            messageAr: "هذا الاسم ليس في الفريق",
        });
    }

    // Remove team member
    project.teamMembers = project.teamMembers.filter(
        (member) => member !== name,
    );
    await project.save();

    // Delete cache
    try {
        await redis.del(`project:${projectId}`);
        await redis.del(`qr:${project.exhibition.toString()}:${projectId}`);
    } catch (error) {
        console.error("Redis delete error:", error);
    }

    return res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Team member removed successfully",
        messageAr: "تمت إزالة عضو الفريق بنجاح",
        data: {
            id: project._id,
            ...project.toObject(),
        },
    });
});

/**
 * @desc    Update project cover image
 * @route   PUT /api/exhibitions/:exhibitionId/projects/:projectId/cover
 * @access  Private (Owner only)
 */
export const updateProjectCover = asyncHandler(async (req, res) => {
    const { projectId, exhibitionId } = req.params;
    const userId = req.user?._id || req.user?.userId;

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
    if (project.exhibition.toString() !== exhibitionId) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Project does not belong to this exhibition",
            messageAr: "المشروع لا ينتمي إلى هذا المعرض",
        });
    }

    // Check permissions (Owner only)
    if (!project.isOwner(userId)) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Only project owner can update cover image",
            messageAr: "فقط مالك المشروع يمكنه تحديث صورة الغلاف",
        });
    }

    // Check if cover image is uploaded
    if (!req.files || !req.files.coverImage || !req.files.coverImage[0]) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Cover image is required",
            messageAr: "صورة الغلاف مطلوبة",
        });
    }

    // Delete old cover image if exists and not default
    if (
        project.coverImage &&
        project.coverImage !== CONSTANTS.DEFAULT_IMAGES.PROJECT_COVER
    ) {
        await deleteFile(project.coverImage);
    }

    // Save new cover image
    const coverPath = await saveProjectCover(
        req.files.coverImage[0],
        exhibitionId,
        project._id.toString(),
    );

    if (coverPath) {
        project.coverImage = coverPath;
        await project.save();

        // Delete cache
        try {
            await redis.del(`project:${projectId}`);
            await redis.del(`qr:${exhibitionId}:${projectId}`);
        } catch (error) {
            console.error("Redis delete error:", error);
        }

        return res.status(CONSTANTS.HTTP_STATUS.OK).json({
            success: true,
            message: "Cover image updated successfully",
            messageAr: "تم تحديث صورة الغلاف بنجاح",
            data: {
                project: {
                    id: project._id,
                    title: project.title,
                    coverImage: project.coverImage,
                },
            },
        });
    } else {
        return res.status(CONSTANTS.HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Failed to save cover image",
            messageAr: "فشل حفظ صورة الغلاف",
        });
    }
});

/**
 * @desc    Delete image from project
 * @route   DELETE /api/exhibitions/:exhibitionId/projects/:projectId/images/:imagePath
 * @access  Private (Owner only)
 */
export const deleteProjectImage = asyncHandler(async (req, res) => {
    const { projectId, exhibitionId } = req.params;
    const { imagePath } = req.body;
    const userId = req.user?._id;

    if (!imagePath) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Image path is required",
            messageAr: "مسار الصورة مطلوب",
        });
    }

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
    if (project.exhibition.toString() !== exhibitionId) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Project does not belong to this exhibition",
            messageAr: "المشروع لا ينتمي إلى هذا المعرض",
        });
    }

    // Check permissions (Owner only)
    if (!project.isOwner(userId)) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Only project owner can delete images",
            messageAr: "فقط مالك المشروع يمكنه حذف الصور",
        });
    }

    // Check if image exists in project
    if (!project.images.includes(imagePath)) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Image not found in project",
            messageAr: "الصورة غير موجودة في المشروع",
        });
    }

    // Remove image from array
    project.images = project.images.filter((img) => img !== imagePath);
    await project.save();

    // Delete physical file from disk
    await deleteFile(imagePath);

    // Delete cache
    try {
        await redis.del(`project:${projectId}`);
        await redis.del(`qr:${exhibitionId}:${projectId}`);
    } catch (error) {
        console.error("Redis delete error:", error);
    }

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Image deleted successfully",
        messageAr: "تم حذف الصورة بنجاح",
        data: {
            images: project.images,
            totalImages: project.images.length,
        },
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
    if (project.exhibition.toString() !== exhibitionId) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Project does not belong to this exhibition",
            messageAr: "المشروع لا ينتمي إلى هذا المعرض",
        });
    }

    // Check permissions (Owner only)
    if (!project.canEdit(userId)) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Only project owner can add images",
            messageAr: "فقط مالك المشروع يمكنه إضافة الصور",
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
        (project.images?.length || 0) + req.files.images.length >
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
    project.images = [...(project.images || []), ...imagePaths];
    await project.save();

    // Delete cache
    try {
        await redis.del(`project:${projectId}`);
        await redis.del(`qr:${exhibitionId}:${projectId}`);
    } catch (error) {
        console.error("Redis delete error:", error);
    }

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: `${imagePaths.length} image(s) added successfully`,
        messageAr: `تمت إضافة ${imagePaths.length} صورة بنجاح`,
        data: {
            images: project.images,
            totalImages: project.images.length,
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
        exhibition: exhibitionId,
        status: CONSTANTS.PROJECT_STATUS.PENDING,
    })
        .populate("owner", "firstName lastName userName email profilePicture")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum);

    // Get total count
    const total = await Project.countDocuments({
        exhibition: exhibitionId,
        status: CONSTANTS.PROJECT_STATUS.PENDING,
    });

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: {
            projects: projects.map((project) => ({
                id: project._id,
                title: project.title,
                description: project.description,
                category: project.category,
                coverImage: project.coverImage,
                tags: project.tags,
                owner: {
                    id: project.owner._id,
                    name: `${project.owner.firstName} ${project.owner.lastName}`,
                    userName: project.owner.userName,
                    email: project.owner.email,
                },
                teamMembers: project.teamMembers,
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

/**
 * @desc    Get project tags
 * @route   GET /api/exhibitions/:exhibitionId/projects/:projectId/tags
 * @access  Public
 */
export const getProjectTags = asyncHandler(async (req, res) => {
    const { projectId } = req.params;

    try {
        const cache = await redis.get(`project:${projectId}`);
        if (cache) {
            const projectData = JSON.parse(cache);
            return res.status(CONSTANTS.HTTP_STATUS.OK).json({
                success: true,
                data: {
                    tags: projectData.tags || [],
                },
            });
        }
    } catch (error) {
        console.error("Redis get error:", error);
    }

    const project = await Project.findById(projectId).select("tags");

    if (!project) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Project not found",
            messageAr: "المشروع غير موجود",
        });
    }

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: {
            tags: project.tags || [],
        },
    });
});

/**
 * @desc    Get project external links
 * @route   GET /api/exhibitions/:exhibitionId/projects/:projectId/external-links
 * @access  Public
 */
export const getProjectExternalLinks = asyncHandler(async (req, res) => {
    const { projectId } = req.params;

    try {
        const cache = await redis.get(`project:${projectId}`);
        if (cache) {
            const projectData = JSON.parse(cache);
            return res.status(CONSTANTS.HTTP_STATUS.OK).json({
                success: true,
                data: {
                    externalLinks: projectData.externalLinks || [],
                },
            });
        }
    } catch (error) {
        console.error("Redis get error:", error);
    }

    const project = await Project.findById(projectId).select("externalLinks");

    if (!project) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Project not found",
            messageAr: "المشروع غير موجود",
        });
    }

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: {
            externalLinks: project.externalLinks || [],
        },
    });
});

/**
 * @desc    Get project members
 * @route   GET /api/exhibitions/:exhibitionId/projects/:projectId/members
 * @access  Public
 */
export const getProjectMembers = asyncHandler(async (req, res) => {
    const { projectId } = req.params;

    try {
        const cache = await redis.get(`project:${projectId}`);
        if (cache) {
            const projectData = JSON.parse(cache);
            return res.status(CONSTANTS.HTTP_STATUS.OK).json({
                success: true,
                data: {
                    teamMembers: projectData.teamMembers || [],
                },
            });
        }
    } catch (error) {
        console.error("Redis get error:", error);
    }

    const project = await Project.findById(projectId).select("teamMembers");

    if (!project) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Project not found",
            messageAr: "المشروع غير موجود",
        });
    }

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: {
            teamMembers: project.teamMembers || [],
        },
    });
});

/**
 * @desc    Cast project arrays type data
 * @route   GET /api/exhibitions/:exhibitionId/projects/:projectId/arrays-data
 * @access  Public
 */

export const getProjectArraysData = asyncHandler(async (req, res) => {
    const { projectId } = req.params;

    try {
        const cache = await redis.get(`project:${projectId}`);
        if (cache) {
            const projectData = JSON.parse(cache);
            return res.status(CONSTANTS.HTTP_STATUS.OK).json({
                success: true,
                data: {
                    tags: projectData.tags || [],
                    externalLinks: projectData.externalLinks || [],
                    teamMembers: projectData.teamMembers || [],
                },
            });
        }
    } catch (error) {
        console.error("Redis get error:", error);
    }

    const project = await Project.findById(projectId).select(
        "tags externalLinks teamMembers",
    );

    if (!project) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Project not found",
            messageAr: "المشروع غير موجود",
        });
    }

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: {
            tags: project.tags || [],
            externalLinks: project.externalLinks || [],
            teamMembers: project.teamMembers || [],
        },
    });
});
