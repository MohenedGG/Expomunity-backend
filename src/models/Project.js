import mongoose from "mongoose";
import * as CONSTANTS from "../utils/constants.js";

/**
 * Project Schema Definition
 * Defines the structure and validation rules for project documents in MongoDB
 */
const projectSchema = new mongoose.Schema(
    {
        // Project basic information
        Title: {
            type: String,
            required: [true, "Project title is required"],
            trim: true,
            minlength: [
                CONSTANTS.PROJECT_FIELD_LIMITS.TITLE.MIN,
                "Project title must be at least 5 characters",
            ],
            maxlength: [
                CONSTANTS.PROJECT_FIELD_LIMITS.TITLE.MAX,
                "Project title cannot exceed 150 characters",
            ],
        },
        Description: {
            type: String,
            required: [true, "Project description is required"],
            trim: true,
            minlength: [
                CONSTANTS.PROJECT_FIELD_LIMITS.DESCRIPTION.MIN,
                "Description must be at least 20 characters",
            ],
            maxlength: [
                CONSTANTS.PROJECT_FIELD_LIMITS.DESCRIPTION.MAX,
                "Description cannot exceed 5000 characters",
            ],
        },

        // Project images
        CoverImage: {
            type: String,
            default: CONSTANTS.DEFAULT_IMAGES.PROJECT_COVER,
            trim: true,
        },
        Images: [
            {
                type: String,
                trim: true,
            },
        ],

        // Exhibition reference
        Exhibition: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Exhibition",
            required: [true, "Project must belong to an exhibition"],
            index: true,
        },

        // Owner and team
        Owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: [true, "Project must have an owner"],
            index: true,
        },
        TeamMembers: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
            },
        ],

        // Project status
        Status: {
            type: String,
            enum: {
                values: [
                    CONSTANTS.PROJECT_STATUS.PENDING,
                    CONSTANTS.PROJECT_STATUS.APPROVED,
                    CONSTANTS.PROJECT_STATUS.REJECTED,
                ],
                message: "{VALUE} is not a valid project status",
            },
            default: CONSTANTS.PROJECT_STATUS.PENDING,
            index: true,
        },

        // Optional categorization
        Category: {
            type: String,
            trim: true,
            maxlength: [
                CONSTANTS.PROJECT_FIELD_LIMITS.CATEGORY.MAX,
                "Category cannot exceed 50 characters",
            ],
        },
        Tags: [
            {
                type: String,
                trim: true,
                maxlength: [
                    CONSTANTS.PROJECT_FIELD_LIMITS.TAG.MAX,
                    "Tag cannot exceed 50 characters",
                ],
            },
        ],

        // Engagement metrics
        ViewCount: {
            type: Number,
            default: 0,
            min: [0, "View count cannot be negative"],
        },
        VoteCount: {
            type: Number,
            default: 0,
            min: [0, "Vote count cannot be negative"],
        },

        // Project links (optional)
        ExternalLinks: [
            {
                title: {
                    type: String,
                    trim: true,
                    maxlength: [
                        CONSTANTS.PROJECT_FIELD_LIMITS.LINK_TITLE.MAX,
                        `Link title cannot exceed ${CONSTANTS.PROJECT_FIELD_LIMITS.LINK_TITLE.MAX} characters`,
                    ],
                },
                url: {
                    type: String,
                    trim: true,
                    maxlength: [
                        CONSTANTS.PROJECT_FIELD_LIMITS.LINK_URL.MAX,
                        `URL cannot exceed ${CONSTANTS.PROJECT_FIELD_LIMITS.LINK_URL.MAX} characters`,
                    ],
                },
            },
        ],

        // Rejection reason (if rejected)
        RejectionReason: {
            type: String,
            trim: true,
            maxlength: [
                CONSTANTS.PROJECT_FIELD_LIMITS.REJECTION_REASON.MAX,
                `Rejection reason cannot exceed ${CONSTANTS.PROJECT_FIELD_LIMITS.REJECTION_REASON.MAX} characters`,
            ],
        },

        // Active status
        IsActive: {
            type: Boolean,
            default: true,
        },
    },
    {
        timestamps: true,
        toJSON: { virtuals: true },
        toObject: { virtuals: true },
    },
);

// Indexes for better query performance
projectSchema.index({ Exhibition: 1, Status: 1 }); // Get projects by exhibition and status
projectSchema.index({ Owner: 1, Status: 1 }); // Get user's projects
projectSchema.index({ Status: 1, createdAt: -1 }); // Get projects sorted by date
projectSchema.index({ Exhibition: 1, VoteCount: -1 }); // Get top voted projects in exhibition

// Compound text index for search
projectSchema.index({ Title: "text", Description: "text", Category: "text" });

/**
 * Check if a user is the project owner
 * @param {ObjectId} userId - User ID to check
 * @returns {boolean} - True if user is owner
 */
projectSchema.methods.isOwner = function (userId) {
    return this.Owner.toString() === userId.toString();
};

/**
 * Check if a user is a team member
 * @param {ObjectId} userId - User ID to check
 * @returns {boolean} - True if user is team member
 */
projectSchema.methods.isTeamMember = function (userId) {
    return this.TeamMembers.some(
        (member) => member.toString() === userId.toString(),
    );
};

/**
 * Check if user can edit project (owner or team member)
 * @param {ObjectId} userId - User ID to check
 * @returns {boolean} - True if user can edit
 */
projectSchema.methods.canEdit = function (userId) {
    return this.isOwner(userId) || this.isTeamMember(userId);
};

/**
 * Add team member
 * @param {ObjectId} userId - User ID to add
 */
projectSchema.methods.addTeamMember = function (userId) {
    if (!this.isTeamMember(userId) && !this.isOwner(userId)) {
        this.TeamMembers.push(userId);
    }
};

/**
 * Remove team member
 * @param {ObjectId} userId - User ID to remove
 */
projectSchema.methods.removeTeamMember = function (userId) {
    this.TeamMembers = this.TeamMembers.filter(
        (member) => member.toString() !== userId.toString(),
    );
};

/**
 * Pre-save middleware to limit team members
 */
projectSchema.pre("save", function (next) {
    // Limit team members
    if (this.TeamMembers.length > CONSTANTS.PROJECT_LIMITS.MAX_TEAM_MEMBERS) {
        next(
            new Error(
                `Project cannot have more than ${CONSTANTS.PROJECT_LIMITS.MAX_TEAM_MEMBERS} team members`,
            ),
        );
    }

    // Limit tags
    if (this.Tags.length > CONSTANTS.PROJECT_LIMITS.MAX_TAGS) {
        next(
            new Error(
                `Project cannot have more than ${CONSTANTS.PROJECT_LIMITS.MAX_TAGS} tags`,
            ),
        );
    }

    // Limit images
    if (this.Images.length > CONSTANTS.PROJECT_LIMITS.MAX_IMAGES) {
        next(
            new Error(
                `Project cannot have more than ${CONSTANTS.PROJECT_LIMITS.MAX_IMAGES} images`,
            ),
        );
    }

    // Limit external links
    if (
        this.ExternalLinks.length > CONSTANTS.PROJECT_LIMITS.MAX_EXTERNAL_LINKS
    ) {
        next(
            new Error(
                `Project cannot have more than ${CONSTANTS.PROJECT_LIMITS.MAX_EXTERNAL_LINKS} external links`,
            ),
        );
    }

    next();
});

const Project = mongoose.model("Project", projectSchema);

export default Project;
