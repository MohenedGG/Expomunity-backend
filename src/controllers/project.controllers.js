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
