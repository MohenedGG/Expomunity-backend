import asyncHandler from "express-async-handler";
import Exhibition from "../models/Exhibition.js";
import * as CONSTANTS from "../utils/constants.js";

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
        !Name || !Description || !StartDate || !EndDate || !RegistrationStartDate || !RegistrationEndDate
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
    const exhibition = await Exhibition.create({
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
    }).populate("Owner", "FirstName LastName UserName Email"); // Get owner details(FirstName, LastName, UserName, Email)

    return res.status(CONSTANTS.HTTP_STATUS.CREATED).json({
        success: true,
        message:
            "Exhibition created successfully. Waiting for platform admin approval.",
        data: {
            exhibition: {
                id: exhibition._id,
                name: exhibition.Name,
                description: exhibition.Description,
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
