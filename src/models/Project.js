import mongoose from "mongoose";
import * as CONSTANTS from "../utils/constants.js";

/**
 * Project Schema Definition
 * Defines the structure and validation rules for project documents in MongoDB
 */
const projectSchema = new mongoose.Schema(
    {
        // Project basic information
        title: {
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
        description: {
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
        coverImage: {
            type: String,
            default: CONSTANTS.DEFAULT_IMAGES.PROJECT_COVER,
            trim: true,
        },
        images: [
            {
                type: String,
                trim: true,
            },
        ],

        // Exhibition reference
        exhibition: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Exhibition",
            required: [true, "Project must belong to an exhibition"],
            index: true,
        },

        // Owner and team
        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: [true, "Project must have an owner"],
            index: true,
        },
        teamMembers: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
            },
        ],

        // Project status
        status: {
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
        category: {
            type: String,
            trim: true,
            maxlength: [
                CONSTANTS.PROJECT_FIELD_LIMITS.CATEGORY.MAX,
                "Category cannot exceed 50 characters",
            ],
        },
        tags: [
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
        viewCount: {
            type: Number,
            default: 0,
            min: [0, "View count cannot be negative"],
        },
        voteCount: {
            type: Number,
            default: 0,
            min: [0, "Vote count cannot be negative"],
        },

        // Project links (optional)
        externalLinks: [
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
        rejectionReason: {
            type: String,
            trim: true,
            maxlength: [
                CONSTANTS.PROJECT_FIELD_LIMITS.REJECTION_REASON.MAX,
                `Rejection reason cannot exceed ${CONSTANTS.PROJECT_FIELD_LIMITS.REJECTION_REASON.MAX} characters`,
            ],
        },

        // Active status
        isActive: {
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
projectSchema.index({ exhibition: 1, status: 1 }); // Get projects by exhibition and status
projectSchema.index({ owner: 1, status: 1 }); // Get user's projects
projectSchema.index({ status: 1, createdAt: -1 }); // Get projects sorted by date
projectSchema.index({ exhibition: 1, voteCount: -1 }); // Get top voted projects in exhibition

// Compound text index for search
projectSchema.index({ title: "text", description: "text", category: "text" });

/**
 * Check if a user is the project owner
 * @param {ObjectId} userId - User ID to check
 * @returns {boolean} - True if user is owner
 */
projectSchema.methods.isOwner = function (userId) {
    return this.owner.toString() === userId.toString();
};

/**
 * Check if a user is a team member
 * @param {ObjectId} userId - User ID to check
 * @returns {boolean} - True if user is team member
 */
projectSchema.methods.isTeamMember = function (userId) {
    return this.teamMembers.some(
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
        this.teamMembers.push(userId);
    }
};

/**
 * Remove team member
 * @param {ObjectId} userId - User ID to remove
 */
projectSchema.methods.removeTeamMember = function (userId) {
    this.teamMembers = this.teamMembers.filter(
        (member) => member.toString() !== userId.toString(),
    );
};

/**
 * Pre-save middleware to limit team members
 */
projectSchema.pre("save", function () {
    // Limit team members
    if (this.teamMembers.length > CONSTANTS.PROJECT_LIMITS.MAX_TEAM_MEMBERS) {
        throw new Error(
            `Project cannot have more than ${CONSTANTS.PROJECT_LIMITS.MAX_TEAM_MEMBERS} team members`,
        );
    }

    // Limit tags
    if (this.tags.length > CONSTANTS.PROJECT_LIMITS.MAX_TAGS) {
        throw new Error(
            `Project cannot have more than ${CONSTANTS.PROJECT_LIMITS.MAX_TAGS} tags`,
        );
    }

    // Limit images
    if (this.images.length > CONSTANTS.PROJECT_LIMITS.MAX_IMAGES) {
        throw new Error(
            `Project cannot have more than ${CONSTANTS.PROJECT_LIMITS.MAX_IMAGES} images`,
        );
    }

    // Limit external links
    if (
        this.externalLinks.length > CONSTANTS.PROJECT_LIMITS.MAX_EXTERNAL_LINKS
    ) {
        throw new Error(
            `Project cannot have more than ${CONSTANTS.PROJECT_LIMITS.MAX_EXTERNAL_LINKS} external links`,
        );
    }
});

const Project = mongoose.model("Project", projectSchema);

export default Project;
