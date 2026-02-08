import asyncHandler from "express-async-handler";
import mongoose from "mongoose";
import { getRequestIp } from "../utils/requestHelpers.js";
import Exhibition from "../models/Exhibition.js";
import User from "../models/User.js";
import jwt from "jsonwebtoken";
import * as CONSTANTS from "../utils/constants.js";
import { isPlatformManager } from "../config/roles.js";
import {
    saveExhibitionCover,
    saveExhibitionImages,
    deleteFile,
    deleteFiles,
} from "../utils/fileUpload.js";
import { sendExhibitionDeletionEmail } from "../utils/sendEmail.utils.js";
import env from "../config/env.js";
import redis from "../config/redis.js";

/**
 * @desc    Create a new exhibition
 * @route   POST /api/exhibitions
 * @access  Private (Authenticated users)
 * @returns {Object} Created exhibition with PENDING status
 */
export const createExhibition = asyncHandler(async (req, res) => {
    const {
        name,
        description,
        startDate,
        endDate,
        registrationStartDate,
        registrationEndDate,
        isPrivate,
    } = req.body;

    // Check required fields
    if (
        !name ||
        !description ||
        !startDate ||
        !endDate ||
        !registrationStartDate ||
        !registrationEndDate
    ) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "All required fields must be provided",
            messageAr: "يجب تقديم جميع الحقول المطلوبة",
        });
    }

    // Get authenticated user ID
    const userId = req.user?.userId || req.user?._id;

    // Validate dates
    const startDateParsed = new Date(startDate);
    const endDateParsed = new Date(endDate);
    const regStartDate = new Date(registrationStartDate);
    const regEndDate = new Date(registrationEndDate);
    const now = new Date();

    // Check if exhibition start date is in the future
    if (startDateParsed < now) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Exhibition start date cannot be in the past",
            messageAr: "لا يمكن أن يكون تاريخ بداية المعرض في الماضي",
        });
    }

    // Check if exhibition end date is after start date
    if (endDateParsed <= startDateParsed) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Exhibition end date must be after start date",
            messageAr: "يجب أن يكون تاريخ نهاية المعرض بعد تاريخ البداية",
        });
    }

    // Check if registration end date is after start date
    if (regEndDate <= regStartDate) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message:
                "Registration end date must be after registration start date",
            messageAr:
                "يجب أن يكون تاريخ نهاية التسجيل بعد تاريخ بداية التسجيل",
        });
    }

    // Check if registration ends before or at exhibition start
    if (regEndDate > startDateParsed) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message:
                "Registration period must end before or when exhibition starts",
            messageAr: "يجب أن تنتهي فترة التسجيل قبل أو عند بداية المعرض",
        });
    }

    // Create new exhibition
    const exhibition = new Exhibition({
        name,
        description,
        startDate: startDateParsed,
        endDate: endDateParsed,
        registrationStartDate: regStartDate,
        registrationEndDate: regEndDate,
        isPrivate: isPrivate === "true" || false,
        owner: userId,
        status: CONSTANTS.EXHIBITION_STATUS.PENDING,
    });

    await exhibition.save();

    // Save uploaded images to exhibition-specific folder
    if (req.files) {
        // Save cover image if exists
        if (req.files.coverImage && req.files.coverImage[0]) {
            const coverPath = await saveExhibitionCover(
                req.files.coverImage[0],
                exhibition._id.toString(),
            );
            if (coverPath) {
                exhibition.coverImage = coverPath;
            }
        }

        // Save multiple images if exist
        if (req.files.images && req.files.images.length > 0) {
            const imagePaths = await saveExhibitionImages(
                req.files.images,
                exhibition._id.toString(),
            );
            if (imagePaths.length > 0) {
                exhibition.images = imagePaths;
            }
        }

        // Save if any images were uploaded
        if (
            (req.files.coverImage && req.files.coverImage[0]) ||
            (req.files.images && req.files.images.length > 0)
        ) {
            await exhibition.save();
        }
    }

    // Populate owner information
    await exhibition.populate("owner", "firstName lastName userName email");

    return res.status(CONSTANTS.HTTP_STATUS.CREATED).json({
        success: true,
        message:
            "Exhibition created successfully. Waiting for platform admin approval.",
        messageAr: "تم إنشاء المعرض بنجاح. في انتظار موافقة مدير المنصة.",
        data: {
            exhibition: {
                id: exhibition._id,
                name: exhibition.name,
                description: exhibition.description,
                coverImage: exhibition.coverImage,
                images: exhibition.images,
                startDate: exhibition.startDate,
                endDate: exhibition.endDate,
                registrationStartDate: exhibition.registrationStartDate,
                registrationEndDate: exhibition.registrationEndDate,
                isPrivate: exhibition.isPrivate,
                status: exhibition.status,
                owner: {
                    id: exhibition.owner._id,
                    name: `${exhibition.owner.firstName} ${exhibition.owner.lastName}`,
                    userName: exhibition.owner.userName,
                    email: exhibition.owner.email,
                },
                createdAt: exhibition.createdAt,
            },
        },
    });
});

/**
 * @desc    Get all exhibitions with filters and pagination
 * @route   GET /api/exhibitions
 * @access  Public
 * @returns {Object} List of exhibitions with pagination info
 */
export const getExhibitions = asyncHandler(async (req, res) => {
    let {
        page = CONSTANTS.PAGINATION.DEFAULT_PAGE,
        limit = CONSTANTS.PAGINATION.DEFAULT_LIMIT,
        search,
        isActive,
    } = req.query;

    // Build query
    let query = {};

    // Only show APPROVED and PUBLIC exhibitions
    query.status = CONSTANTS.EXHIBITION_STATUS.APPROVED;
    query.isPrivate = false;

    // Filter by active status
    if (isActive !== undefined) {
        query.isActive = isActive === "true";
    }

    // Search by name or description
    if (search) {
        query.$or = [
            { name: { $regex: search, $options: "i" } },
            { description: { $regex: search, $options: "i" } },
        ];
    }

    // Calculate pagination
    page = parseInt(page);
    limit = parseInt(limit);
    const limitNum = Math.min(limit, CONSTANTS.PAGINATION.MAX_LIMIT);
    const skip = (page - 1) * limitNum;

    // Get exhibitions with pagination
    const exhibitions = await Exhibition.find(query)
        .populate("owner", "firstName lastName userName")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum);

    // Get total count for pagination
    const total = await Exhibition.countDocuments(query);

    return res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: {
            exhibitions: exhibitions.map((ex) => ({
                id: ex._id,
                name: ex.name,
                description: ex.description,
                coverImage: ex.coverImage,
                startDate: ex.startDate,
                endDate: ex.endDate,
                registrationStartDate: ex.registrationStartDate,
                registrationEndDate: ex.registrationEndDate,
                isPrivate: ex.isPrivate,
                status: ex.status,
                owner: {
                    id: ex.owner._id,
                    name: `${ex.owner.firstName} ${ex.owner.lastName}`,
                    userName: ex.owner.userName,
                },
                viewCount: ex.viewCount,
                isExhibitionActive: ex.isExhibitionActive(),
                isRegistrationOpen: ex.isRegistrationOpen(),
                createdAt: ex.createdAt,
            })),
            pagination: {
                currentPage: page,
                totalPages: Math.ceil(total / limitNum),
                totalItems: total,
                itemsPerPage: limitNum,
                hasNextPage: page < Math.ceil(total / limitNum),
                hasPreviousPage: page > 1,
            },
        },
    });
});

/**
 * @desc    Get single exhibition by ID
 * @route   GET /api/exhibitions/:id
 * @access  Public (with restrictions for private exhibitions)
 * @returns {Object} Exhibition details
 */
export const getExhibitionById = asyncHandler(async (req, res) => {
    const { id } = req.params;

    // Try to get from Redis cache
    try {
        const cached = await redis.get(`exhibition:${id}`);
        if (cached) {
            return res.status(CONSTANTS.HTTP_STATUS.OK).json({
                success: true,
                data: JSON.parse(cached),
            });
        }
    } catch (error) {
        console.error("Redis get error:", error);
    }

    // Find exhibition and populate owner
    const exhibition = await Exhibition.findById(id).populate(
        "owner",
        "firstName lastName userName email profilePicture",
    );

    if (!exhibition) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "المعرض غير موجود",
        });
    }

    // Get user ID if authenticated
    const token = req.headers.authorization?.split(" ")[1];
    let userId = null;
    let userRole = null;

    if (token) {
        try {
            const decoded = jwt.verify(token, env.ACCESS_SECRET_KEY);
            userId = decoded.userId;

            // Get user role from database
            const user = await User.findById(userId).select("role");
            userRole = user?.role;
        } catch (error) {
            // Token invalid, continue as guest
        }
    }

    // Check if exhibition is approved
    if (exhibition.status !== CONSTANTS.EXHIBITION_STATUS.APPROVED) {
        // Only owner can see pending/rejected exhibitions
        if (!userId || !exhibition.isOwner(userId)) {
            return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
                success: false,
                message: "Exhibition not found",
                messageAr: "المعرض غير موجود",
            });
        }
    }

    // Check if exhibition is private
    if (exhibition.isPrivate) {
        // Platform admins can access any private exhibition
        const isPlatformAdmin = userRole && isPlatformManager(userRole);

        // Check if user has access (owner, admin, member, or platform admin)
        const hasAccess =
            isPlatformAdmin ||
            exhibition.isOwner(userId) ||
            exhibition.isAdmin(userId) ||
            exhibition.isMember(userId);

        if (!hasAccess) {
            return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
                success: false,
                message:
                    "This is a private exhibition. You must be added as a member to access it.",
                messageAr: "هذا معرض خاص. يجب إضافتك كعضو للوصول إليه.",
            });
        }
    }

    // Increment view count
    const ip = getRequestIp(req);
    let hasViewed = false;

    // Check if user is authenticated
    if (userId) {
        // For authenticated users, track by userId
        hasViewed = await redis.get(`exhibition:${id}:views:${userId}`);
        if (!hasViewed) {
            exhibition.viewCount += 1;
            await exhibition.save();
            await redis.setEx(
                `exhibition:${id}:views:${userId}`,
                24 * 60 * 60,
                "true",
            );
            await redis.setEx(
                `exhibition:${id}:views:${ip}`,
                24 * 60 * 60,
                "true",
            );
        }
    } else {
        // For guests, track by IP address
        hasViewed = await redis.get(`exhibition:${id}:views:${ip}`);
        if (!hasViewed) {
            exhibition.viewCount += 1;
            await exhibition.save();
            await redis.setEx(
                `exhibition:${id}:views:${ip}`,
                24 * 60 * 60,
                "true",
            );
        }
    }

    const exhibitionData = {
        exhibition: {
            id: exhibition._id,
            name: exhibition.name,
            description: exhibition.description,
            coverImage: exhibition.coverImage,
            images: exhibition.images,
            startDate: exhibition.startDate,
            endDate: exhibition.endDate,
            registrationStartDate: exhibition.registrationStartDate,
            registrationEndDate: exhibition.registrationEndDate,
            isPrivate: exhibition.isPrivate,
            owner: {
                id: exhibition.owner._id,
                name: `${exhibition.owner.firstName} ${exhibition.owner.lastName}`,
                userName: exhibition.owner.userName,
                email: exhibition.owner.email,
                profilePicture: exhibition.owner.profilePicture,
            },
            viewCount: exhibition.viewCount,
            memberCount: exhibition.members.length,
            adminCount: exhibition.admins.length,
            isExhibitionActive: exhibition.isExhibitionActive(),
            isRegistrationOpen: exhibition.isRegistrationOpen(),
            status: exhibition.status,
            createdAt: exhibition.createdAt,
            updatedAt: exhibition.updatedAt,
        },
    };

    // Cache the data only for 166.67 minutes (10000 seconds)
    try {
        await redis.setEx(
            `exhibition:${id}`,
            10000,
            JSON.stringify(exhibitionData),
        );
    } catch (error) {
        console.error("Redis set error:", error);
    }

    return res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: exhibitionData,
    });
});

/**
 * @desc    Update exhibition (Owner or Admin only)
 * @route   PUT /api/exhibitions/:id
 * @access  Private (Owner or Admin only)
 * @returns {Object} Updated exhibition
 */
export const updateExhibition = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const {
        name,
        description,
        startDate,
        endDate,
        registrationStartDate,
        registrationEndDate,
        isPrivate,
    } = req.body;

    // Get authenticated user ID
    const userId = req.user?.userId || req.user?._id;

    // Find exhibition
    const exhibition = await Exhibition.findById(id);

    if (!exhibition) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "لم يتم العثور على المعرض",
        });
    }

    // Check if user is owner
    if (!exhibition.isOwner(userId) && !exhibition.isAdmin(userId)) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message:
                "Only exhibition owner or admin can update this exhibition",
            messageAr: "فقط مالك المعرض أو المسؤول يمكنه تحديث هذا المعرض",
        });
    }

    // Validate dates if provided
    if (startDate || endDate || registrationStartDate || registrationEndDate) {
        const startDateValue = startDate
            ? new Date(startDate)
            : exhibition.startDate;
        const endDateValue = endDate ? new Date(endDate) : exhibition.endDate;
        const regStartDate = registrationStartDate
            ? new Date(registrationStartDate)
            : exhibition.registrationStartDate;
        const regEndDate = registrationEndDate
            ? new Date(registrationEndDate)
            : exhibition.registrationEndDate;

        // Validate exhibition dates
        if (endDateValue <= startDateValue) {
            return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                success: false,
                message: "Exhibition end date must be after start date",
                messageAr: "يجب أن يكون تاريخ نهاية المعرض بعد تاريخ البداية",
            });
        }

        // Validate registration dates
        if (regEndDate <= regStartDate) {
            return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                success: false,
                message:
                    "Registration end date must be after registration start date",
                messageAr:
                    "يجب أن يكون تاريخ نهاية التسجيل بعد تاريخ بداية التسجيل",
            });
        }

        // Validate registration ends before exhibition starts
        if (regEndDate > startDateValue) {
            return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                success: false,
                message:
                    "Registration period must end before or when exhibition starts",
                messageAr: "يجب أن تنتهي فترة التسجيل قبل أو عند بداية المعرض",
            });
        }

        // Update dates
        if (startDate) exhibition.startDate = startDateValue;
        if (endDate) exhibition.endDate = endDateValue;
        if (registrationStartDate)
            exhibition.registrationStartDate = regStartDate;
        if (registrationEndDate) exhibition.registrationEndDate = regEndDate;
    }

    // Update basic fields
    if (name) exhibition.name = name;
    if (description) exhibition.description = description;

    // Update privacy settings
    if (isPrivate !== undefined) {
        exhibition.isPrivate = isPrivate;
    }

    // Handle uploaded images
    if (req.files) {
        // Update cover image if uploaded
        if (req.files.coverImage && req.files.coverImage[0]) {
            const coverPath = await saveExhibitionCover(
                req.files.coverImage[0],
                exhibition._id.toString(),
            );
            if (coverPath) {
                exhibition.coverImage = coverPath;
            }
        }

        // Add new images if uploaded
        if (req.files.images && req.files.images.length > 0) {
            const imagePaths = await saveExhibitionImages(
                req.files.images,
                exhibition._id.toString(),
            );
            if (imagePaths.length > 0) {
                // Add new images to existing ones
                exhibition.images = [...exhibition.images, ...imagePaths];
            }
        }
    }

    await exhibition.save();

    // Update cache
    try {
        await redis.del(`exhibition:${id}`);
    } catch (error) {
        console.error("Redis delete error:", error);
    }

    try {
        const data = {
            id: exhibition._id,
            ...exhibition.toObject(),
        };
        await redis.setEx(`exhibition:${id}`, 10000, JSON.stringify(data));
    } catch (error) {
        console.error("Redis set error:", error);
    }

    // Populate owner information
    await exhibition.populate(
        "owner",
        "firstName lastName userName profilePicture",
    );

    return res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Exhibition updated successfully",
        messageAr: "تم تحديث المعرض بنجاح",
        data: {
            exhibition: {
                id: exhibition._id,
                name: exhibition.name,
                description: exhibition.description,
                coverImage: exhibition.coverImage,
                images: exhibition.images,
                startDate: exhibition.startDate,
                endDate: exhibition.endDate,
                registrationStartDate: exhibition.registrationStartDate,
                registrationEndDate: exhibition.registrationEndDate,
                isPrivate: exhibition.isPrivate,
                status: exhibition.status,
                owner: {
                    id: exhibition.owner._id,
                    name: `${exhibition.owner.firstName} ${exhibition.owner.lastName}`,
                    userName: exhibition.owner.userName,
                    profilePicture: exhibition.owner.profilePicture,
                },
                updatedAt: exhibition.updatedAt,
            },
        },
    });
});

/**
 * @desc    Delete specific image from exhibition gallery
 * @route   DELETE /api/exhibitions/:id/images/:imageUrl
 * @access  Private (Owner or Admin)
 */
export const deleteExhibitionImage = asyncHandler(async (req, res) => {
    const { id, imageUrl } = req.params;
    const userId = req.user?._id || req.user?.userId;

    // Validate exhibition ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Invalid exhibition ID",
            messageAr: "معرف المعرض غير صالح",
        });
    }

    // Find exhibition
    const exhibition = await Exhibition.findById(id);
    if (!exhibition) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "لم يتم العثور على المعرض",
        });
    }

    // Check if user is owner or admin
    if (!exhibition.isOwner(userId) && !exhibition.isAdmin(userId)) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Only exhibition owner or admins can delete images",
            messageAr: "فقط مالك المعرض أو المسؤولون يمكنهم حذف الصور",
        });
    }

    // Decode the image URL (in case it was URL encoded)
    const decodedImageUrl = decodeURIComponent(imageUrl);

    // Check if image exists in gallery
    if (!exhibition.images.includes(decodedImageUrl)) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Image not found in exhibition gallery",
            messageAr: "الصورة غير موجودة في معرض المعرض",
        });
    }

    // Cannot delete if it's the last image and no cover image
    if (exhibition.images.length === 1 && !exhibition.coverImage) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message:
                "Cannot delete the last image. Exhibition must have at least one image or a cover image",
            messageAr:
                "لا يمكن حذف الصورة الأخيرة. يجب أن يحتوي المعرض على صورة واحدة على الأقل أو صورة غلاف",
        });
    }

    // Delete the physical file
    await deleteFile(decodedImageUrl);

    // Remove image from array
    exhibition.images = exhibition.images.filter(
        (img) => img !== decodedImageUrl,
    );

    await exhibition.save();

    // Delete cache
    try {
        await redis.del(`exhibition:${id}`);
    } catch (error) {
        console.error("Redis delete error:", error);
    }

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Image deleted successfully",
        messageAr: "تم حذف الصورة بنجاح",
        data: {
            exhibition: {
                id: exhibition._id,
                images: exhibition.images,
                totalImages: exhibition.images.length,
            },
        },
    });
});

/**
 * @desc    Update exhibition cover image
 * @route   PUT /api/exhibitions/:id/cover
 * @access  Private (Owner or Admin)
 */
export const updateExhibitionCover = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const userId = req.user?._id || req.user?.userId;

    // Validate exhibition ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Invalid exhibition ID",
            messageAr: "معرف المعرض غير صالح",
        });
    }

    // Find exhibition
    const exhibition = await Exhibition.findById(id);
    if (!exhibition) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "لم يتم العثور على المعرض",
        });
    }

    // Check if user is owner or admin
    if (!exhibition.isOwner(userId) && !exhibition.isAdmin(userId)) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Only exhibition owner or admins can update cover image",
            messageAr: "فقط مالك المعرض أو المسؤولون يمكنهم تحديث صورة الغلاف",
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
        exhibition.coverImage &&
        exhibition.coverImage !== CONSTANTS.DEFAULT_IMAGES.EXHIBITION_COVER
    ) {
        await deleteFile(exhibition.coverImage);
    }

    // Save new cover image
    const coverPath = await saveExhibitionCover(
        req.files.coverImage[0],
        exhibition._id.toString(),
    );

    if (coverPath) {
        exhibition.coverImage = coverPath;
        await exhibition.save();

        // Delete cache
        try {
            await redis.del(`exhibition:${id}`);
        } catch (error) {
            console.error("Redis delete error:", error);
        }

        return res.status(CONSTANTS.HTTP_STATUS.OK).json({
            success: true,
            message: "Cover image updated successfully",
            messageAr: "تم تحديث صورة الغلاف بنجاح",
            data: {
                exhibition: {
                    id: exhibition._id,
                    name: exhibition.name,
                    coverImage: exhibition.coverImage,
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
 * @desc    Delete exhibition (Owner only)
 * @route   DELETE /api/exhibitions/:id
 * @access  Private (Owner only)
 */
export const deleteExhibition = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { deletionReason } = req.body;
    const userId = req.user._id || req.user.userId;

    // Validate exhibition ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Invalid exhibition ID",
            messageAr: "معرف المعرض غير صالح",
        });
    }

    // Find exhibition and populate owner details
    const exhibition = await Exhibition.findById(id).populate(
        "owner",
        "firstName lastName email",
    );
    if (!exhibition) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "لم يتم العثور على المعرض",
        });
    }

    // Check if user can delete:
    // 1. Owner of the exhibition, OR
    // 2. Platform manager (admin or owner)
    const isExhibitionOwner = exhibition.isOwner(userId);
    const isPlatformMgr = isPlatformManager(req.user.role);

    if (!isExhibitionOwner && !isPlatformMgr) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message:
                "Only exhibition owner or platform managers can delete the exhibition",
            messageAr: "فقط مالك المعرض أو مسؤولو المنصة يمكنهم حذف المعرض",
        });
    }

    // If deleted by platform manager (not exhibition owner), send notification email if reason provided
    if (isPlatformMgr && !isExhibitionOwner) {
        if (deletionReason && deletionReason.trim()) {
            try {
                const deleterName = `${req.user.firstName} ${req.user.lastName}`;
                await sendExhibitionDeletionEmail(
                    exhibition.owner.email,
                    exhibition.owner.firstName,
                    exhibition.name,
                    deletionReason.trim(),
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

    // Collect all images to delete (cover + gallery images)
    const imagesToDelete = [];

    if (
        exhibition.coverImage &&
        exhibition.coverImage !== CONSTANTS.DEFAULT_IMAGES.EXHIBITION_COVER
    ) {
        imagesToDelete.push(exhibition.coverImage);
    }

    if (exhibition.images && exhibition.images.length > 0) {
        imagesToDelete.push(...exhibition.images);
    }

    // Delete all physical files
    if (imagesToDelete.length > 0) {
        await deleteFiles(imagesToDelete);
    }

    // Delete exhibition from database
    await exhibition.deleteOne();

    // Delete cache
    try {
        await redis.del(`exhibition:${id}`);
    } catch (error) {
        console.error("Redis delete error:", error);
    }

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Exhibition deleted successfully",
        messageAr: "تم حذف المعرض بنجاح",
        data: {
            deletedExhibition: {
                id: exhibition._id,
                name: exhibition.name,
            },
        },
    });
});

// /**
//  * @desc    Check access to private exhibition with access code
//  * @route   POST /api/exhibitions/check-access
//  * @access  Private (Authenticated users)
//  * @deprecated Use GET /api/exhibitions/:id?accessCode=code instead
//  */
// export const checkExhibitionAccess = asyncHandler(async (req, res) => {
//     const { accessCode } = req.body;
//     const userId = req.user._id || req.user.userId;

//     // Validate access code
//     if (!accessCode) {
//         return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
//             success: false,
//             message: "Access code is required",
//             messageAr: "رمز الوصول مطلوب",
//         });
//     }

//     // Get user and check if platform admin
//     const user = await User.findById(userId).select("role");
//     const isPlatformAdmin = user && isPlatformManager(user.role);

//     // Find exhibition by access code
//     const exhibition = await Exhibition.findOne({
//         accessCode: accessCode,
//         isPrivate: true,
//     }).populate("owner", "firstName lastName userName profilePicture");

//     if (!exhibition) {
//         return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
//             success: false,
//             message: "Invalid access code or exhibition not found",
//             messageAr: "رمز الوصول غير صالح أو المعرض غير موجود",
//         });
//     }

//     // Check if exhibition is approved
//     if (exhibition.status !== CONSTANTS.EXHIBITION_STATUS.APPROVED) {
//         return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
//             success: false,
//             message: "This exhibition is not available yet",
//             messageAr: "هذا المعرض غير متاح بعد",
//         });
//     }

//     // Check user's role in exhibition
//     let userRole = "visitor";
//     let canAccess = false;

//     // Platform admins always have access
//     if (isPlatformAdmin) {
//         userRole = "platform_admin";
//         canAccess = true;
//     } else if (exhibition.isOwner(userId)) {
//         userRole = "owner";
//         canAccess = true;
//     } else if (exhibition.isAdmin(userId)) {
//         userRole = "admin";
//         canAccess = true;
//     } else if (exhibition.isMember(userId)) {
//         userRole = "member";
//         canAccess = true;
//     }

//     if (!canAccess) {
//         return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
//             success: false,
//             message:
//                 "You must be added as a member by an admin to access this exhibition",
//             messageAr:
//                 "يجب أن تتم إضافتك كعضو من قبل المسؤول للوصول إلى هذا المعرض",
//         });
//     }

//     res.status(CONSTANTS.HTTP_STATUS.OK).json({
//         success: true,
//         message: "Access granted",
//         messageAr: "تم منح الوصول",
//         data: {
//             exhibition: {
//                 id: exhibition._id,
//                 name: exhibition.name,
//                 description: exhibition.description,
//                 coverImage: exhibition.coverImage,
//                 startDate: exhibition.startDate,
//                 endDate: exhibition.endDate,
//                 owner: {
//                     id: exhibition.owner._id,
//                     name: `${exhibition.owner.firstName} ${exhibition.owner.lastName}`,
//                     userName: exhibition.owner.userName,
//                     profilePicture: exhibition.owner.profilePicture,
//                 },
//                 userRole,
//                 memberCount: exhibition.members.length,
//                 adminCount: exhibition.admins.length,
//                 isExhibitionActive: exhibition.isExhibitionActive(),
//                 isRegistrationOpen: exhibition.isRegistrationOpen(),
//             },
//         },
//     });
// });

/**
 * @desc    Add member to exhibition by username
 * @route   POST /api/exhibitions/:id/members
 * @access  Private (Owner or Admin)
 */
export const addMemberByUsername = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { userName } = req.body;
    const userId = req.user?.userId || req.user?._id;

    // Validate exhibition ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Invalid exhibition ID",
            messageAr: "معرف المعرض غير صالح",
        });
    }

    // Validate username
    if (!userName) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Username is required",
            messageAr: "اسم المستخدم مطلوب",
        });
    }

    // Find exhibition
    const exhibition = await Exhibition.findById(id);
    if (!exhibition) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "المعرض غير موجود",
        });
    }

    // Check if exhibition is approved
    if (exhibition.status !== CONSTANTS.EXHIBITION_STATUS.APPROVED) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Exhibition is not approved",
            messageAr: "المعرض غير معتمد",
        });
    }

    // Check if user is owner or admin
    if (!exhibition.isOwner(userId) && !exhibition.isAdmin(userId)) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Only exhibition owner or admins can add members",
            messageAr: "فقط مالك المعرض أو المسؤولون يمكنهم إضافة أعضاء",
        });
    }

    if (!exhibition.isPrivate) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Cannot add members to a public exhibition",
            messageAr: "لا يمكن إضافة أعضاء إلى معرض عام",
        });
    }

    // Find user by username
    const memberUser = await User.findOne({ userName: userName }).select(
        "_id firstName lastName userName email profilePicture",
    );

    if (!memberUser) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: `User with username '${userName}' not found`,
            messageAr: `المستخدم بالاسم '${userName}' غير موجود`,
        });
    }

    // Check if user is already owner
    if (exhibition.isOwner(memberUser._id)) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Cannot add exhibition owner as member",
            messageAr: "لا يمكن إضافة مالك المعرض كعضو",
        });
    }

    // Check if user is already admin
    if (exhibition.isAdmin(memberUser._id)) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "User is already an admin of this exhibition",
            messageAr: "المستخدم هو بالفعل مسؤول في هذا المعرض",
        });
    }

    // Check if user is already a member
    if (exhibition.isMember(memberUser._id)) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "User is already a member of this exhibition",
            messageAr: "المستخدم هو بالفعل عضو في هذا المعرض",
        });
    }

    // Add member
    exhibition.addMember(memberUser._id);
    await exhibition.save();

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Member added successfully",
        messageAr: "تمت إضافة العضو بنجاح",
        data: {
            member: {
                id: memberUser._id,
                name: `${memberUser.firstName} ${memberUser.lastName}`,
                userName: memberUser.userName,
                email: memberUser.email,
                profilePicture: memberUser.profilePicture,
            },
            exhibition: {
                id: exhibition._id,
                name: exhibition.name,
                memberCount: exhibition.members.length,
            },
        },
    });
});

/**
 * @desc    Remove member from exhibition
 * @route   DELETE /api/exhibitions/:id/members/:username
 * @access  Private (Owner or Admin)
 */
export const removeMember = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { userName } = req.body;
    const userId = req.user?.userId || req.user?._id;

    // Validate exhibition ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Invalid exhibition ID",
            messageAr: "معرف المعرض غير صالح",
        });
    }

    // Validate username
    if (!userName) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Username is required",
            messageAr: "اسم المستخدم مطلوب",
        });
    }

    // Find exhibition
    const exhibition = await Exhibition.findById(id);
    if (!exhibition) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "المعرض غير موجود",
        });
    }

    // Check if user is owner or admin
    if (!exhibition.isOwner(userId) && !exhibition.isAdmin(userId)) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Only exhibition owner or admins can remove members",
            messageAr: "فقط مالك المعرض أو المسؤولون يمكنهم إزالة الأعضاء",
        });
    }

    // Find user by username
    const memberToRemove = await User.findOne({ userName: userName });

    if (!memberToRemove) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: `User with username '${userName}' not found`,
            messageAr: `المستخدم بالاسم '${userName}' غير موجود`,
        });
    }

    // Check if target user is a member
    if (!exhibition.isMember(memberToRemove._id)) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "User is not a member of this exhibition",
            messageAr: "المستخدم ليس عضواً في هذا المعرض",
        });
    }

    // Remove member
    exhibition.removeMember(memberToRemove._id);
    await exhibition.save();

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Member removed successfully",
        messageAr: "تمت إزالة العضو بنجاح",
        data: {
            exhibition: {
                id: exhibition._id,
                name: exhibition.name,
                memberCount: exhibition.members.length,
            },
        },
    });
});

/**
 * @desc    Add admin to exhibition by username
 * @route   POST /api/exhibitions/:id/admins
 * @access  Private (Owner only)
 */
export const addAdmin = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { userName } = req.body;
    const userId = req.user._id;

    // Validate exhibition ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Invalid exhibition ID",
            messageAr: "معرف المعرض غير صالح",
        });
    }

    // Validate username
    if (!userName) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Username is required",
            messageAr: "اسم المستخدم مطلوب",
        });
    }

    // Find exhibition
    const exhibition = await Exhibition.findById(id);
    if (!exhibition) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "المعرض غير موجود",
        });
    }

    // Only owner can add admins
    if (!exhibition.isOwner(userId)) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Only exhibition owner can add admins",
            messageAr: "فقط مالك المعرض يمكنه إضافة مسؤولين",
        });
    }

    // Find user by username
    const adminUser = await User.findOne({ userName: userName }).select(
        "_id firstName lastName userName email profilePicture",
    );

    if (!adminUser) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: `User with username '${userName}' not found`,
            messageAr: `المستخدم بالاسم '${userName}' غير موجود`,
        });
    }

    // Check if user is the owner
    if (exhibition.isOwner(adminUser._id)) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Exhibition owner is already an admin by default",
            messageAr: "مالك المعرض هو مسؤول افتراضياً",
        });
    }

    // Check if user is already an admin
    if (exhibition.isAdmin(adminUser._id)) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "User is already an admin of this exhibition",
            messageAr: "المستخدم هو بالفعل مسؤول في هذا المعرض",
        });
    }

    // Add admin (also removes from members if exists)
    exhibition.addAdmin(adminUser._id);
    await exhibition.save();

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Admin added successfully",
        messageAr: "تمت إضافة المسؤول بنجاح",
        data: {
            admin: {
                id: adminUser._id,
                name: `${adminUser.firstName} ${adminUser.lastName}`,
                userName: adminUser.userName,
                email: adminUser.email,
                profilePicture: adminUser.profilePicture,
            },
            exhibition: {
                id: exhibition._id,
                name: exhibition.name,
                adminCount: exhibition.admins.length,
                memberCount: exhibition.members.length,
            },
        },
    });
});

/**
 * @desc    Remove admin from exhibition
 * @route   DELETE /api/exhibitions/:id/admins/
 * @access  Private (Owner only)
 */
export const removeAdmin = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { userName } = req.body;
    const userId = req.user._id;

    // Validate exhibition ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Invalid exhibition ID",
            messageAr: "معرف المعرض غير صالح",
        });
    }

    // Validate username
    if (!userName) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Username is required",
            messageAr: "اسم المستخدم مطلوب",
        });
    }

    // Find exhibition
    const exhibition = await Exhibition.findById(id);
    if (!exhibition) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "المعرض غير موجود",
        });
    }

    // Only owner can remove admins
    if (!exhibition.isOwner(userId)) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Only exhibition owner can remove admins",
            messageAr: "فقط مالك المعرض يمكنه إزالة المسؤولين",
        });
    }

    // Find user by username
    const adminToRemove = await User.findOne({ userName: userName });

    if (!adminToRemove) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: `User with username '${userName}' not found`,
            messageAr: `المستخدم بالاسم '${userName}' غير موجود`,
        });
    }

    // Check if target user is an admin
    if (!exhibition.isAdmin(adminToRemove._id)) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "User is not an admin of this exhibition",
            messageAr: "المستخدم ليس مسؤولاً في هذا المعرض",
        });
    }

    // Remove admin
    exhibition.removeAdmin(adminToRemove._id);
    await exhibition.save();

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Admin removed successfully",
        messageAr: "تمت إزالة المسؤول بنجاح",
        data: {
            exhibition: {
                id: exhibition._id,
                name: exhibition.name,
                adminCount: exhibition.admins.length,
            },
        },
    });
});

/**
 * @desc    Approve exhibition (Platform Admin only)
 * @route   PUT /api/exhibitions/:id/approve
 * @access  Private (Platform Admin/Owner)
 */
export const approveExhibition = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const user = req.user;

    // Check if user is platform admin or owner
    if (!isPlatformManager(user.role)) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Only platform admins can approve exhibitions",
            messageAr: "فقط مسؤولو المنصة يمكنهم الموافقة على المعارض",
        });
    }

    // Validate exhibition ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Invalid exhibition ID",
            messageAr: "معرف المعرض غير صالح",
        });
    }

    // Find exhibition
    const exhibition = await Exhibition.findById(id).populate(
        "owner",
        "firstName lastName userName email",
    );

    if (!exhibition) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "المعرض غير موجود",
        });
    }

    // Check if already approved
    if (exhibition.status === CONSTANTS.EXHIBITION_STATUS.APPROVED) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Exhibition is already approved",
            messageAr: "المعرض تمت الموافقة عليه بالفعل",
        });
    }

    // Approve exhibition
    exhibition.status = CONSTANTS.EXHIBITION_STATUS.APPROVED;
    await exhibition.save();

    // Delete cache
    try {
        await redis.del(`exhibition:${id}`);
    } catch (error) {
        console.error("Redis delete error:", error);
    }

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Exhibition approved successfully",
        messageAr: "تمت الموافقة على المعرض بنجاح",
        data: {
            exhibition: {
                id: exhibition._id,
                name: exhibition.name,
                status: exhibition.status,
                owner: {
                    id: exhibition.owner._id,
                    name: `${exhibition.owner.firstName} ${exhibition.owner.lastName}`,
                    userName: exhibition.owner.userName,
                    email: exhibition.owner.email,
                },
            },
        },
    });
});

/**
 * @desc    Reject exhibition (Platform Admin only)
 * @route   PUT /api/exhibitions/:id/reject
 * @access  Private (Platform Admin/Owner)
 */
export const rejectExhibition = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { reason } = req.body;
    const user = req.user;

    // Check if user is platform admin or owner
    if (!isPlatformManager(user.role)) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Only platform admins can reject exhibitions",
            messageAr: "فقط مسؤولو المنصة يمكنهم رفض المعارض",
        });
    }

    // Validate exhibition ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Invalid exhibition ID",
            messageAr: "معرف المعرض غير صالح",
        });
    }

    // Find exhibition
    const exhibition = await Exhibition.findById(id).populate(
        "owner",
        "firstName lastName userName email",
    );

    if (!exhibition) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "المعرض غير موجود",
        });
    }

    // Check if already rejected
    if (exhibition.status === CONSTANTS.EXHIBITION_STATUS.REJECTED) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Exhibition is already rejected",
            messageAr: "المعرض تم رفضه بالفعل",
        });
    }

    // Reject exhibition
    exhibition.status = CONSTANTS.EXHIBITION_STATUS.REJECTED;
    await exhibition.save();

    // Delete cache
    try {
        await redis.del(`exhibition:${id}`);
    } catch (error) {
        console.error("Redis delete error:", error);
    }

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Exhibition rejected successfully",
        messageAr: "تم رفض المعرض بنجاح",
        data: {
            exhibition: {
                id: exhibition._id,
                name: exhibition.name,
                status: exhibition.status,
                rejectionReason: reason || "No reason provided",
                owner: {
                    id: exhibition.owner._id,
                    name: `${exhibition.owner.firstName} ${exhibition.owner.lastName}`,
                    userName: exhibition.owner.userName,
                    email: exhibition.owner.email,
                },
            },
        },
    });
});

/**
 * @desc    Get pending exhibitions (Platform Admin only)
 * @route   GET /api/exhibitions/pending
 * @access  Private (Platform Admin/Owner)
 */
export const getPendingExhibitions = asyncHandler(async (req, res) => {
    const user = req.user;
    const {
        page = CONSTANTS.PAGINATION.DEFAULT_PAGE,
        limit = CONSTANTS.PAGINATION.DEFAULT_LIMIT,
    } = req.query;

    // Check if user is platform admin or owner
    if (!isPlatformManager(user.role)) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Only platform admins can view pending exhibitions",
            messageAr: "فقط مسؤولو المنصة يمكنهم عرض المعارض المعلقة",
        });
    }

    // Calculate pagination
    const pageNum = parseInt(page);
    const limitNum = Math.min(parseInt(limit), CONSTANTS.PAGINATION.MAX_LIMIT);
    const skip = (pageNum - 1) * limitNum;

    // Find pending exhibitions
    const exhibitions = await Exhibition.find({
        status: CONSTANTS.EXHIBITION_STATUS.PENDING,
    })
        .populate("owner", "firstName lastName userName email")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum);

    // Get total count
    const total = await Exhibition.countDocuments({
        status: CONSTANTS.EXHIBITION_STATUS.PENDING,
    });

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: {
            exhibitions: exhibitions
                .filter((ex) => ex.owner)
                .map((ex) => ({
                    id: ex._id,
                    name: ex.name,
                    description: ex.description,
                    coverImage: ex.coverImage,
                    startDate: ex.startDate,
                    endDate: ex.endDate,
                    isPrivate: ex.isPrivate,
                    owner: {
                        id: ex.owner._id,
                        name: `${ex.owner.firstName} ${ex.owner.lastName}`,
                        userName: ex.owner.userName,
                        email: ex.owner.email,
                    },
                    createdAt: ex.createdAt,
                })),
            pagination: {
                currentPage: pageNum,
                totalPages: Math.ceil(total / limitNum),
                totalItems: total,
                itemsPerPage: limitNum,
                hasNextPage: pageNum < Math.ceil(total / limitNum),
                hasPreviousPage: pageNum > 1,
            },
        },
    });
});

/**
 * @desc    Get user's exhibitions (Owner/Admin/Member)
 * @route   GET /api/exhibitions/my-exhibitions
 * @access  Private (Authenticated users)
 */
export const getUserExhibitions = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const {
        page = CONSTANTS.PAGINATION.DEFAULT_PAGE,
        limit = CONSTANTS.PAGINATION.DEFAULT_LIMIT,
        role,
    } = req.query;

    // Build query based on role filter
    let query = {
        $or: [{ owner: userId }, { admins: userId }, { members: userId }],
    };

    // Filter by specific role if provided
    if (role) {
        if (role === "owner") {
            query = { owner: userId };
        } else if (role === "admin") {
            query = { admins: userId };
        } else if (role === "member") {
            query = { members: userId };
        }
    }

    // Calculate pagination
    const pageNum = parseInt(page);
    const limitNum = Math.min(parseInt(limit), CONSTANTS.PAGINATION.MAX_LIMIT);
    const skip = (pageNum - 1) * limitNum;

    // Find exhibitions
    const exhibitions = await Exhibition.find(query)
        .populate("owner", "firstName lastName userName")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum);

    // Get total count
    const total = await Exhibition.countDocuments(query);

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: {
            exhibitions: exhibitions.map((ex) => {
                // Determine user's role in exhibition
                let userRole = "member";
                if (ex.isOwner(userId)) userRole = "owner";
                else if (ex.isAdmin(userId)) userRole = "admin";

                return {
                    id: ex._id,
                    name: ex.name,
                    description: ex.description,
                    coverImage: ex.coverImage,
                    startDate: ex.startDate,
                    endDate: ex.endDate,
                    isPrivate: ex.isPrivate,
                    status: ex.status,
                    userRole,
                    owner: {
                        id: ex.owner._id,
                        name: `${ex.owner.firstName} ${ex.owner.lastName}`,
                        userName: ex.owner.userName,
                    },
                    memberCount: ex.members.length,
                    adminCount: ex.admins.length,
                    isExhibitionActive: ex.isExhibitionActive(),
                    isRegistrationOpen: ex.isRegistrationOpen(),
                    createdAt: ex.createdAt,
                };
            }),
            pagination: {
                currentPage: pageNum,
                totalPages: Math.ceil(total / limitNum),
                totalItems: total,
                itemsPerPage: limitNum,
                hasNextPage: pageNum < Math.ceil(total / limitNum),
                hasPreviousPage: pageNum > 1,
            },
        },
    });
});

/**
 * @desc    Get exhibition members list
 * @route   GET /api/exhibitions/:id/members
 * @access  Private (Owner/Admin/Member)
 */
export const getExhibitionMembers = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const userId = req.user._id;

    // Validate exhibition ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Invalid exhibition ID",
            messageAr: "معرف المعرض غير صالح",
        });
    }

    // Find exhibition
    const exhibition = await Exhibition.findById(id).populate(
        "members",
        "firstName lastName userName email profilePicture",
    );

    if (!exhibition) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "المعرض غير موجود",
        });
    }

    // Check if user has access (platform admins can access any exhibition)
    const user = await User.findById(userId).select("role");
    const isPlatformAdmin = user && isPlatformManager(user.role);

    if (
        !isPlatformAdmin &&
        !exhibition.isOwner(userId) &&
        !exhibition.isAdmin(userId) &&
        !exhibition.isMember(userId)
    ) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "You don't have access to view members of this exhibition",
            messageAr: "ليس لديك صلاحية لعرض أعضاء هذا المعرض",
        });
    }

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: {
            exhibition: {
                id: exhibition._id,
                name: exhibition.name,
            },
            members: exhibition.members.map((member) => ({
                id: member._id,
                name: `${member.firstName} ${member.lastName}`,
                userName: member.userName,
                email: member.email,
                profilePicture: member.profilePicture,
            })),
            totalMembers: exhibition.members.length,
        },
    });
});

/**
 * @desc    Get exhibition admins list
 * @route   GET /api/exhibitions/:id/admins
 * @access  Private (Owner/Admin)
 */
export const getExhibitionAdmins = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const userId = req.user._id;

    // Validate exhibition ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Invalid exhibition ID",
            messageAr: "معرف المعرض غير صالح",
        });
    }

    // Find exhibition
    const exhibition = await Exhibition.findById(id)
        .populate("owner", "firstName lastName userName email profilePicture")
        .populate("admins", "firstName lastName userName email profilePicture");

    if (!exhibition) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "المعرض غير موجود",
        });
    }

    // Check if user has access (platform admins can access any exhibition)
    const user = await User.findById(userId).select("role");
    const isPlatformAdmin = user && isPlatformManager(user.role);

    if (
        !isPlatformAdmin &&
        !exhibition.isOwner(userId) &&
        !exhibition.isAdmin(userId)
    ) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "You don't have access to view admins of this exhibition",
            messageAr: "ليس لديك صلاحية لعرض مسؤولي هذا المعرض",
        });
    }

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: {
            exhibition: {
                id: exhibition._id,
                name: exhibition.name,
            },
            owner: {
                id: exhibition.owner._id,
                name: `${exhibition.owner.firstName} ${exhibition.owner.lastName}`,
                userName: exhibition.owner.userName,
                email: exhibition.owner.email,
                profilePicture: exhibition.owner.profilePicture,
            },
            admins: exhibition.admins.map((admin) => ({
                id: admin._id,
                name: `${admin.firstName} ${admin.lastName}`,
                userName: admin.userName,
                email: admin.email,
                profilePicture: admin.profilePicture,
            })),
            totalAdmins: exhibition.admins.length,
        },
    });
});

/**
 * @desc    Add images to exhibition
 * @route   POST /api/exhibitions/:exhibitionId/images
 * @access  Private (Owner/Admins only)
 */
export const addExhibitionImages = asyncHandler(async (req, res) => {
    const { exhibitionId } = req.params;
    const userId = req.user?.userId || req.user?._id;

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
            message: "Only exhibition owner or admins can add images",
            messageAr: "فقط مالك المعرض أو المسؤولون يمكنهم إضافة الصور",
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
        (exhibition.images?.length || 0) + req.files.images.length >
        CONSTANTS.FILE_UPLOAD.MAX_IMAGES_PER_EXHIBITION
    ) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: `Cannot exceed ${CONSTANTS.FILE_UPLOAD.MAX_IMAGES_PER_EXHIBITION} images per exhibition`,
            messageAr: `لا يمكن تجاوز ${CONSTANTS.FILE_UPLOAD.MAX_IMAGES_PER_EXHIBITION} صورة لكل معرض`,
        });
    }

    // Save images
    const imagePaths = await saveExhibitionImages(
        req.files.images,
        exhibitionId,
    );

    if (imagePaths.length === 0) {
        return res.status(CONSTANTS.HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: "Failed to save images",
            messageAr: "فشل حفظ الصور",
        });
    }

    // Add images to exhibition
    exhibition.images = [...(exhibition.images || []), ...imagePaths];
    await exhibition.save();

    // Delete cache
    try {
        await redis.del(`exhibition:${exhibitionId}`);
    } catch (error) {
        console.error("Redis delete error:", error);
    }

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: `${imagePaths.length} image(s) added successfully`,
        messageAr: `تمت إضافة ${imagePaths.length} صورة بنجاح`,
        data: {
            images: exhibition.images,
            totalImages: exhibition.images.length,
        },
    });
});
