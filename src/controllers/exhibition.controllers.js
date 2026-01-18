import asyncHandler from "express-async-handler";
import Exhibition from "../models/Exhibition.js";
import * as CONSTANTS from "../utils/constants.js";
import {
    saveExhibitionCover,
    saveExhibitionImages,
} from "../utils/fileUpload.js";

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
        });
    }

    // Check if exhibition end date is after start date
    if (endDate <= startDate) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Exhibition end date must be after start date",
        });
    }

    // Check if registration end date is after start date
    if (regEndDate <= regStartDate) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message:
                "Registration end date must be after registration start date",
        });
    }

    // Check if registration ends before or at exhibition start
    if (regEndDate > startDate) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message:
                "Registration period must end before or when exhibition starts",
        });
    }

    // Validate access code for private exhibitions
    if (IsPrivate && !AccessCode) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Access code is required for private exhibitions",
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
        IsPrivate: Boolean(IsPrivate) || false,
        AccessCode: Boolean(IsPrivate) ? AccessCode : null,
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
                exhibition._id.toString()
            );
            if (coverPath) {
                exhibition.CoverImage = coverPath;
            }
        }

        // Save multiple images if exist
        if (req.files.images && req.files.images.length > 0) {
            const imagePaths = await saveExhibitionImages(
                req.files.images,
                exhibition._id.toString()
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
