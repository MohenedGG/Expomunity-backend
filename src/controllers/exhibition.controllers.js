import asyncHandler from "express-async-handler";
import mongoose from "mongoose";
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
import env from "../config/env.js";

/**
 * @desc    Create a new exhibition
 * @route   POST /api/exhibitions
 * @access  Private (Authenticated users)
 * @returns {Object} Created exhibition with PENDING status
 */
export const createExhibition = asyncHandler(async (req, res) => {
    const {
        Name,
        Description,
        StartDate,
        EndDate,
        RegistrationStartDate,
        RegistrationEndDate,
        IsPrivate,
        AccessCode,
    } = req.body;

    // Check required fields
    if (
        !Name ||
        !Description ||
        !StartDate ||
        !EndDate ||
        !RegistrationStartDate ||
        !RegistrationEndDate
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
    const startDate = new Date(StartDate);
    const endDate = new Date(EndDate);
    const regStartDate = new Date(RegistrationStartDate);
    const regEndDate = new Date(RegistrationEndDate);
    const now = new Date();

    // Check if exhibition start date is in the future
    if (startDate < now) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Exhibition start date cannot be in the past",
            messageAr: "لا يمكن أن يكون تاريخ بداية المعرض في الماضي",
        });
    }

    // Check if exhibition end date is after start date
    if (endDate <= startDate) {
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
    if (regEndDate > startDate) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message:
                "Registration period must end before or when exhibition starts",
            messageAr: "يجب أن تنتهي فترة التسجيل قبل أو عند بداية المعرض",
        });
    }

    // Validate access code for private exhibitions
    if (IsPrivate === "true" && !AccessCode) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Access code is required for private exhibitions",
            messageAr: "رمز الوصول مطلوب للمعارض الخاصة",
        });
    }

    // Create new exhibition
    const exhibition = new Exhibition({
        Name,
        Description,
        StartDate: startDate,
        EndDate: endDate,
        RegistrationStartDate: regStartDate,
        RegistrationEndDate: regEndDate,
        IsPrivate: IsPrivate === "true" || false,
        AccessCode: IsPrivate === "true" ? AccessCode : null,
        Owner: userId,
        Status: CONSTANTS.EXHIBITION_STATUS.PENDING,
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
                exhibition.CoverImage = coverPath;
            }
        }

        // Save multiple images if exist
        if (req.files.images && req.files.images.length > 0) {
            const imagePaths = await saveExhibitionImages(
                req.files.images,
                exhibition._id.toString(),
            );
            if (imagePaths.length > 0) {
                exhibition.Images = imagePaths;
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
    await exhibition.populate("Owner", "FirstName LastName UserName Email");

    return res.status(CONSTANTS.HTTP_STATUS.CREATED).json({
        success: true,
        message:
            "Exhibition created successfully. Waiting for platform admin approval.",
        messageAr: "تم إنشاء المعرض بنجاح. في انتظار موافقة مدير المنصة.",
        data: {
            exhibition: {
                id: exhibition._id,
                name: exhibition.Name,
                description: exhibition.Description,
                coverImage: exhibition.CoverImage,
                images: exhibition.Images,
                startDate: exhibition.StartDate,
                endDate: exhibition.EndDate,
                registrationStartDate: exhibition.RegistrationStartDate,
                registrationEndDate: exhibition.RegistrationEndDate,
                isPrivate: exhibition.IsPrivate,
                status: exhibition.Status,
                owner: {
                    id: exhibition.Owner._id,
                    name: `${exhibition.Owner.FirstName} ${exhibition.Owner.LastName}`,
                    userName: exhibition.Owner.UserName,
                    email: exhibition.Owner.Email,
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
    const {
        page = CONSTANTS.PAGINATION.DEFAULT_PAGE,
        limit = CONSTANTS.PAGINATION.DEFAULT_LIMIT,
        search,
        isActive,
    } = req.query;

    // Build query
    const query = {};

    // Only show APPROVED and PUBLIC exhibitions
    query.Status = CONSTANTS.EXHIBITION_STATUS.APPROVED;
    query.IsPrivate = false;

    // Filter by active status
    if (isActive !== undefined) {
        query.IsActive = isActive === "true";
    }

    // Search by name or description
    if (search) {
        query.$or = [
            { Name: { $regex: search, $options: "i" } },
            { Description: { $regex: search, $options: "i" } },
        ];
    }

    // Calculate pagination
    const pageNum = parseInt(page);
    const limitNum = Math.min(parseInt(limit), CONSTANTS.PAGINATION.MAX_LIMIT);
    const skip = (pageNum - 1) * limitNum;

    // Get exhibitions with pagination
    const exhibitions = await Exhibition.find(query)
        .populate("Owner", "FirstName LastName UserName")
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
                name: ex.Name,
                description: ex.Description,
                coverImage: ex.CoverImage,
                startDate: ex.StartDate,
                endDate: ex.EndDate,
                registrationStartDate: ex.RegistrationStartDate,
                registrationEndDate: ex.RegistrationEndDate,
                isPrivate: ex.IsPrivate,
                status: ex.Status,
                owner: {
                    id: ex.Owner._id,
                    name: `${ex.Owner.FirstName} ${ex.Owner.LastName}`,
                    userName: ex.Owner.UserName,
                },
                viewCount: ex.ViewCount,
                isExhibitionActive: ex.isExhibitionActive(),
                isRegistrationOpen: ex.isRegistrationOpen(),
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
 * @desc    Get single exhibition by ID
 * @route   GET /api/exhibitions/:id
 * @access  Public (with restrictions for private exhibitions)
 * @returns {Object} Exhibition details
 */
export const getExhibitionById = asyncHandler(async (req, res) => {
    const { id } = req.params;

    // Find exhibition and populate owner
    const exhibition = await Exhibition.findById(id).populate(
        "Owner",
        "FirstName LastName UserName Email ProfilePicture",
    );

    if (!exhibition) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "المعرض غير موجود",
        });
    }

    // Check if exhibition is approved
    if (exhibition.Status !== CONSTANTS.EXHIBITION_STATUS.APPROVED) {
        // Get user ID if authenticated
        if (req.headers.authorization) {
            const userId = jwt.verify(
                req.headers.authorization.split(" ")[1],
                env.ACCESS_SECRET_KEY,
            ).userId;

            // Only owner can see pending/rejected exhibitions
            if (!exhibition.isOwner(userId)) {
                return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
                    success: false,
                    message: "Exhibition not found",
                    messageAr: "المعرض غير موجود",
                });
            }
        }
    }

    // Check if exhibition is private
    if (exhibition.IsPrivate) {
        // Get user ID if authenticated
        const userId = req.user?.userId || req.user?._id;

        // Check if user is owner, admin, or member
        if (
            !exhibition.isOwner(userId) &&
            !exhibition.isAdmin(userId) &&
            !exhibition.isMember(userId)
        ) {
            return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
                success: false,
                message:
                    "This is a private exhibition. Access code required to join.",
                messageAr: "هذا معرض خاص. يلزم رمز الوصول للانضمام.",
            });
        }
    }

    // Increment view count
    exhibition.ViewCount += 1;
    await exhibition.save();

    return res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: {
            exhibition: {
                id: exhibition._id,
                name: exhibition.Name,
                description: exhibition.Description,
                coverImage: exhibition.CoverImage,
                images: exhibition.Images,
                startDate: exhibition.StartDate,
                endDate: exhibition.EndDate,
                registrationStartDate: exhibition.RegistrationStartDate,
                registrationEndDate: exhibition.RegistrationEndDate,
                isPrivate: exhibition.IsPrivate,
                owner: {
                    id: exhibition.Owner._id,
                    name: `${exhibition.Owner.FirstName} ${exhibition.Owner.LastName}`,
                    userName: exhibition.Owner.UserName,
                    email: exhibition.Owner.Email,
                    profilePicture: exhibition.Owner.ProfilePicture,
                },
                viewCount: exhibition.ViewCount,
                memberCount: exhibition.Members.length,
                adminCount: exhibition.Admins.length,
                isExhibitionActive: exhibition.isExhibitionActive(),
                isRegistrationOpen: exhibition.isRegistrationOpen(),
                createdAt: exhibition.createdAt,
                updatedAt: exhibition.updatedAt,
            },
        },
    });
});

/**
 * @desc    Update exhibition (Owner or Admin only)
 * @route   PUT /api/exhibitions/:id
 * @access  Private (Owner only)
 * @returns {Object} Updated exhibition
 */
export const updateExhibition = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const {
        Name,
        Description,
        StartDate,
        EndDate,
        RegistrationStartDate,
        RegistrationEndDate,
        IsPrivate,
        AccessCode,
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
    if (StartDate || EndDate || RegistrationStartDate || RegistrationEndDate) {
        const startDate = StartDate
            ? new Date(StartDate)
            : exhibition.StartDate;
        const endDate = EndDate ? new Date(EndDate) : exhibition.EndDate;
        const regStartDate = RegistrationStartDate
            ? new Date(RegistrationStartDate)
            : exhibition.RegistrationStartDate;
        const regEndDate = RegistrationEndDate
            ? new Date(RegistrationEndDate)
            : exhibition.RegistrationEndDate;

        // Validate exhibition dates
        if (endDate <= startDate) {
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
        if (regEndDate > startDate) {
            return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                success: false,
                message:
                    "Registration period must end before or when exhibition starts",
                messageAr: "يجب أن تنتهي فترة التسجيل قبل أو عند بداية المعرض",
            });
        }

        // Update dates
        if (StartDate) exhibition.StartDate = startDate;
        if (EndDate) exhibition.EndDate = endDate;
        if (RegistrationStartDate)
            exhibition.RegistrationStartDate = regStartDate;
        if (RegistrationEndDate) exhibition.RegistrationEndDate = regEndDate;
    }

    // Update basic fields
    if (Name) exhibition.Name = Name;
    if (Description) exhibition.Description = Description;

    // Update privacy settings
    if (IsPrivate !== undefined) {
        exhibition.IsPrivate = IsPrivate;
        if (IsPrivate && !AccessCode && !exhibition.AccessCode) {
            return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                success: false,
                message: "Access code is required for private exhibitions",
                messageAr: "رمز الوصول مطلوب للمعارض الخاصة",
            });
        }
        if (AccessCode) exhibition.AccessCode = AccessCode;
        if (!IsPrivate) exhibition.AccessCode = null;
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
                exhibition.CoverImage = coverPath;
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
                exhibition.Images = [...exhibition.Images, ...imagePaths];
            }
        }
    }

    await exhibition.save();

    // Populate owner information
    await exhibition.populate(
        "Owner",
        "FirstName LastName UserName ProfilePicture",
    );

    return res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Exhibition updated successfully",
        messageAr: "تم تحديث المعرض بنجاح",
        data: {
            exhibition: {
                id: exhibition._id,
                name: exhibition.Name,
                description: exhibition.Description,
                coverImage: exhibition.CoverImage,
                images: exhibition.Images,
                startDate: exhibition.StartDate,
                endDate: exhibition.EndDate,
                registrationStartDate: exhibition.RegistrationStartDate,
                registrationEndDate: exhibition.RegistrationEndDate,
                isPrivate: exhibition.IsPrivate,
                status: exhibition.Status,
                owner: {
                    id: exhibition.Owner._id,
                    name: `${exhibition.Owner.FirstName} ${exhibition.Owner.LastName}`,
                    userName: exhibition.Owner.UserName,
                    profilePicture: exhibition.Owner.ProfilePicture,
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
    if (!exhibition.Images.includes(decodedImageUrl)) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Image not found in exhibition gallery",
            messageAr: "الصورة غير موجودة في معرض المعرض",
        });
    }

    // Cannot delete if it's the last image and no cover image
    if (exhibition.Images.length === 1 && !exhibition.CoverImage) {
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
    exhibition.Images = exhibition.Images.filter(
        (img) => img !== decodedImageUrl,
    );

    await exhibition.save();

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Image deleted successfully",
        messageAr: "تم حذف الصورة بنجاح",
        data: {
            exhibition: {
                id: exhibition._id,
                images: exhibition.Images,
                totalImages: exhibition.Images.length,
            },
        },
    });
});

/**
 * @desc    Delete exhibition (Owner only)
 * @route   DELETE /api/exhibitions/:id
 * @access  Private (Owner only)
 */
export const deleteExhibition = asyncHandler(async (req, res) => {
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
    const exhibition = await Exhibition.findById(id);
    if (!exhibition) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "لم يتم العثور على المعرض",
        });
    }

    // Only owner can delete exhibition
    if (!exhibition.isOwner(userId)) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message: "Only exhibition owner can delete the exhibition",
            messageAr: "فقط مالك المعرض يمكنه حذف المعرض",
        });
    }

    // Collect all images to delete (cover + gallery images)
    const imagesToDelete = [];

    if (
        exhibition.CoverImage &&
        exhibition.CoverImage !== CONSTANTS.DEFAULT_IMAGES.EXHIBITION_COVER
    ) {
        imagesToDelete.push(exhibition.CoverImage);
    }

    if (exhibition.Images && exhibition.Images.length > 0) {
        imagesToDelete.push(...exhibition.Images);
    }

    // Delete all physical files
    if (imagesToDelete.length > 0) {
        await deleteFiles(imagesToDelete);
    }

    // Delete exhibition from database
    await exhibition.deleteOne();

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Exhibition deleted successfully",
        messageAr: "تم حذف المعرض بنجاح",
        data: {
            deletedExhibition: {
                id: exhibition._id,
                name: exhibition.Name,
            },
        },
    });
});

/**
 * @desc    Check access to private exhibition with access code
 * @route   POST /api/exhibitions/check-access
 * @access  Private (Authenticated users)
 */
export const checkExhibitionAccess = asyncHandler(async (req, res) => {
    const { accessCode } = req.body;
    const userId = req.user._id;

    // Validate access code
    if (!accessCode) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Access code is required",
            messageAr: "رمز الوصول مطلوب",
        });
    }

    // Find exhibition by access code
    const exhibition = await Exhibition.findOne({
        AccessCode: accessCode,
        IsPrivate: true,
    }).populate("Owner", "FirstName LastName UserName ProfilePicture");

    if (!exhibition) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Invalid access code or exhibition not found",
            messageAr: "رمز الوصول غير صالح أو المعرض غير موجود",
        });
    }

    // Check if exhibition is approved
    if (exhibition.Status !== CONSTANTS.EXHIBITION_STATUS.APPROVED) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "This exhibition is not available yet",
            messageAr: "هذا المعرض غير متاح بعد",
        });
    }

    // Check user's role in exhibition
    let userRole = "visitor";
    let canAccess = false;

    if (exhibition.isOwner(userId)) {
        userRole = "owner";
        canAccess = true;
    } else if (exhibition.isAdmin(userId)) {
        userRole = "admin";
        canAccess = true;
    } else if (exhibition.isMember(userId)) {
        userRole = "member";
        canAccess = true;
    }

    if (!canAccess) {
        return res.status(CONSTANTS.HTTP_STATUS.FORBIDDEN).json({
            success: false,
            message:
                "You must be added as a member by an admin to access this exhibition",
            messageAr:
                "يجب أن تتم إضافتك كعضو من قبل المسؤول للوصول إلى هذا المعرض",
        });
    }

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Access granted",
        messageAr: "تم منح الوصول",
        data: {
            exhibition: {
                id: exhibition._id,
                name: exhibition.Name,
                description: exhibition.Description,
                coverImage: exhibition.CoverImage,
                startDate: exhibition.StartDate,
                endDate: exhibition.EndDate,
                owner: {
                    id: exhibition.Owner._id,
                    name: `${exhibition.Owner.FirstName} ${exhibition.Owner.LastName}`,
                    userName: exhibition.Owner.UserName,
                    profilePicture: exhibition.Owner.ProfilePicture,
                },
                userRole,
                memberCount: exhibition.Members.length,
                adminCount: exhibition.Admins.length,
                isExhibitionActive: exhibition.isExhibitionActive(),
                isRegistrationOpen: exhibition.isRegistrationOpen(),
            },
        },
    });
});

/**
 * @desc    Add member to exhibition by username
 * @route   POST /api/exhibitions/:id/members
 * @access  Private (Owner or Admin)
 */
export const addMemberByUsername = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { username } = req.body;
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
    if (!username) {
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
            message: "Only exhibition owner or admins can add members",
            messageAr: "فقط مالك المعرض أو المسؤولون يمكنهم إضافة أعضاء",
        });
    }

    // Find user by username
    const memberUser = await User.findOne({ UserName: username }).select(
        "_id FirstName LastName UserName Email ProfilePicture",
    );

    if (!memberUser) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: `User with username '${username}' not found`,
            messageAr: `المستخدم بالاسم '${username}' غير موجود`,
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
                name: `${memberUser.FirstName} ${memberUser.LastName}`,
                userName: memberUser.UserName,
                email: memberUser.Email,
                profilePicture: memberUser.ProfilePicture,
            },
            exhibition: {
                id: exhibition._id,
                name: exhibition.Name,
                memberCount: exhibition.Members.length,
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
    const { id, username } = req.params;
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
    if (!username) {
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
    const memberToRemove = await User.findOne({ UserName: username });

    if (!memberToRemove) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: `User with username '${username}' not found`,
            messageAr: `المستخدم بالاسم '${username}' غير موجود`,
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
                name: exhibition.Name,
                memberCount: exhibition.Members.length,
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
    const { username } = req.body;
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
    if (!username) {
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
    const adminUser = await User.findOne({ UserName: username }).select(
        "_id FirstName LastName UserName Email ProfilePicture",
    );

    if (!adminUser) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: `User with username '${username}' not found`,
            messageAr: `المستخدم بالاسم '${username}' غير موجود`,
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
                name: `${adminUser.FirstName} ${adminUser.LastName}`,
                userName: adminUser.UserName,
                email: adminUser.Email,
                profilePicture: adminUser.ProfilePicture,
            },
            exhibition: {
                id: exhibition._id,
                name: exhibition.Name,
                adminCount: exhibition.Admins.length,
                memberCount: exhibition.Members.length,
            },
        },
    });
});

/**
 * @desc    Remove admin from exhibition
 * @route   DELETE /api/exhibitions/:id/admins/:username
 * @access  Private (Owner only)
 */
export const removeAdmin = asyncHandler(async (req, res) => {
    const { id, username } = req.params;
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
    if (!username) {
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
    const adminToRemove = await User.findOne({ UserName: username });

    if (!adminToRemove) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: `User with username '${username}' not found`,
            messageAr: `المستخدم بالاسم '${username}' غير موجود`,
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
                name: exhibition.Name,
                adminCount: exhibition.Admins.length,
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
    if (!isPlatformManager(user.Role)) {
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
        "Owner",
        "FirstName LastName UserName Email",
    );

    if (!exhibition) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "المعرض غير موجود",
        });
    }

    // Check if already approved
    if (exhibition.Status === CONSTANTS.EXHIBITION_STATUS.APPROVED) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Exhibition is already approved",
            messageAr: "المعرض تمت الموافقة عليه بالفعل",
        });
    }

    // Approve exhibition
    exhibition.Status = CONSTANTS.EXHIBITION_STATUS.APPROVED;
    await exhibition.save();

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Exhibition approved successfully",
        messageAr: "تمت الموافقة على المعرض بنجاح",
        data: {
            exhibition: {
                id: exhibition._id,
                name: exhibition.Name,
                status: exhibition.Status,
                owner: {
                    id: exhibition.Owner._id,
                    name: `${exhibition.Owner.FirstName} ${exhibition.Owner.LastName}`,
                    userName: exhibition.Owner.UserName,
                    email: exhibition.Owner.Email,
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
    if (!isPlatformManager(user.Role)) {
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
        "Owner",
        "FirstName LastName UserName Email",
    );

    if (!exhibition) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "المعرض غير موجود",
        });
    }

    // Check if already rejected
    if (exhibition.Status === CONSTANTS.EXHIBITION_STATUS.REJECTED) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Exhibition is already rejected",
            messageAr: "المعرض تم رفضه بالفعل",
        });
    }

    // Reject exhibition
    exhibition.Status = CONSTANTS.EXHIBITION_STATUS.REJECTED;
    await exhibition.save();

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: "Exhibition rejected successfully",
        messageAr: "تم رفض المعرض بنجاح",
        data: {
            exhibition: {
                id: exhibition._id,
                name: exhibition.Name,
                status: exhibition.Status,
                rejectionReason: reason || "No reason provided",
                owner: {
                    id: exhibition.Owner._id,
                    name: `${exhibition.Owner.FirstName} ${exhibition.Owner.LastName}`,
                    userName: exhibition.Owner.UserName,
                    email: exhibition.Owner.Email,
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
    if (!isPlatformManager(user.Role)) {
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
        Status: CONSTANTS.EXHIBITION_STATUS.PENDING,
    })
        .populate("Owner", "FirstName LastName UserName Email")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum);

    // Get total count
    const total = await Exhibition.countDocuments({
        Status: CONSTANTS.EXHIBITION_STATUS.PENDING,
    });

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        data: {
            exhibitions: exhibitions.map((ex) => ({
                id: ex._id,
                name: ex.Name,
                description: ex.Description,
                coverImage: ex.CoverImage,
                startDate: ex.StartDate,
                endDate: ex.EndDate,
                isPrivate: ex.IsPrivate,
                owner: {
                    id: ex.Owner._id,
                    name: `${ex.Owner.FirstName} ${ex.Owner.LastName}`,
                    userName: ex.Owner.UserName,
                    email: ex.Owner.Email,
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
        $or: [{ Owner: userId }, { Admins: userId }, { Members: userId }],
    };

    // Filter by specific role if provided
    if (role) {
        if (role === "owner") {
            query = { Owner: userId };
        } else if (role === "admin") {
            query = { Admins: userId };
        } else if (role === "member") {
            query = { Members: userId };
        }
    }

    // Calculate pagination
    const pageNum = parseInt(page);
    const limitNum = Math.min(parseInt(limit), CONSTANTS.PAGINATION.MAX_LIMIT);
    const skip = (pageNum - 1) * limitNum;

    // Find exhibitions
    const exhibitions = await Exhibition.find(query)
        .populate("Owner", "FirstName LastName UserName")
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
                    name: ex.Name,
                    description: ex.Description,
                    coverImage: ex.CoverImage,
                    startDate: ex.StartDate,
                    endDate: ex.EndDate,
                    isPrivate: ex.IsPrivate,
                    status: ex.Status,
                    userRole,
                    owner: {
                        id: ex.Owner._id,
                        name: `${ex.Owner.FirstName} ${ex.Owner.LastName}`,
                        userName: ex.Owner.UserName,
                    },
                    memberCount: ex.Members.length,
                    adminCount: ex.Admins.length,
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
        "Members",
        "FirstName LastName UserName Email ProfilePicture",
    );

    if (!exhibition) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "المعرض غير موجود",
        });
    }

    // Check if user has access
    if (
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
                name: exhibition.Name,
            },
            members: exhibition.Members.map((member) => ({
                id: member._id,
                name: `${member.FirstName} ${member.LastName}`,
                userName: member.UserName,
                email: member.Email,
                profilePicture: member.ProfilePicture,
            })),
            totalMembers: exhibition.Members.length,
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
        .populate("Owner", "FirstName LastName UserName Email ProfilePicture")
        .populate("Admins", "FirstName LastName UserName Email ProfilePicture");

    if (!exhibition) {
        return res.status(CONSTANTS.HTTP_STATUS.NOT_FOUND).json({
            success: false,
            message: "Exhibition not found",
            messageAr: "المعرض غير موجود",
        });
    }

    // Check if user has access
    if (!exhibition.isOwner(userId) && !exhibition.isAdmin(userId)) {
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
                name: exhibition.Name,
            },
            owner: {
                id: exhibition.Owner._id,
                name: `${exhibition.Owner.FirstName} ${exhibition.Owner.LastName}`,
                userName: exhibition.Owner.UserName,
                email: exhibition.Owner.Email,
                profilePicture: exhibition.Owner.ProfilePicture,
            },
            admins: exhibition.Admins.map((admin) => ({
                id: admin._id,
                name: `${admin.FirstName} ${admin.LastName}`,
                userName: admin.UserName,
                email: admin.Email,
                profilePicture: admin.ProfilePicture,
            })),
            totalAdmins: exhibition.Admins.length,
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
        (exhibition.Images?.length || 0) + req.files.images.length >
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
    exhibition.Images = [...(exhibition.Images || []), ...imagePaths];
    await exhibition.save();

    res.status(CONSTANTS.HTTP_STATUS.OK).json({
        success: true,
        message: `${imagePaths.length} image(s) added successfully`,
        messageAr: `تمت إضافة ${imagePaths.length} صورة بنجاح`,
        data: {
            images: exhibition.Images,
            totalImages: exhibition.Images.length,
        },
    });
});
