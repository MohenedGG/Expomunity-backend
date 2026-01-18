import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import * as CONSTANTS from "../utils/constants.js";

/**
 * Exhibition Schema Definition
 * Defines the structure and validation rules for exhibition documents in MongoDB
 */
const exhibitionSchema = new mongoose.Schema(
    {
        // Exhibition basic information
        Name: {
            type: String,
            required: [true, "Exhibition name is required"],
            trim: true,
            minlength: [
                CONSTANTS.EXHIBITION_FIELD_LIMITS.NAME.MIN,
                `Exhibition name must be at least ${CONSTANTS.EXHIBITION_FIELD_LIMITS.NAME.MIN} characters`,
            ],
            maxlength: [
                CONSTANTS.EXHIBITION_FIELD_LIMITS.NAME.MAX,
                `Exhibition name cannot exceed ${CONSTANTS.EXHIBITION_FIELD_LIMITS.NAME.MAX} characters`,
            ],
        },
        Description: {
            type: String,
            required: [true, "Description is required"],
            trim: true,
            minlength: [
                CONSTANTS.EXHIBITION_FIELD_LIMITS.DESCRIPTION.MIN,
                `Description must be at least ${CONSTANTS.EXHIBITION_FIELD_LIMITS.DESCRIPTION.MIN} characters`,
            ],
            maxlength: [
                CONSTANTS.EXHIBITION_FIELD_LIMITS.DESCRIPTION.MAX,
                `Description cannot exceed ${CONSTANTS.EXHIBITION_FIELD_LIMITS.DESCRIPTION.MAX} characters`,
            ],
        },

        // Exhibition images
        CoverImage: {
            type: String,
            default: CONSTANTS.DEFAULT_IMAGES.EXHIBITION_COVER,
            trim: true,
        },
        Images: [
            {
                type: String,
                trim: true,
            },
        ],

        // Exhibition dates
        StartDate: {
            type: Date,
            required: [true, "Exhibition start date is required"],
        },
        EndDate: {
            type: Date,
            required: [true, "Exhibition end date is required"],
        },

        // Project registration dates
        RegistrationStartDate: {
            type: Date,
            required: [true, "Registration start date is required"],
        },
        RegistrationEndDate: {
            type: Date,
            required: [true, "Registration end date is required"],
        },

        // Privacy settings
        IsPrivate: {
            type: Boolean,
            default: false,
        },
        AccessCode: {
            type: String,
            default: null,
            trim: true,
        },

        // Exhibition status
        Status: {
            type: String,
            enum: Object.values(CONSTANTS.EXHIBITION_STATUS),
            default: CONSTANTS.EXHIBITION_STATUS.PENDING,
        },

        // Owner reference
        Owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        // Exhibition admins (can manage exhibition with owner)
        Admins: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
                unique: true,
            },
        ],

        // Members who joined private exhibitions
        Members: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
                unique: true,
            },
        ],

        // Exhibition metadata
        ViewCount: {
            type: Number,
            default: 0,
        },
        IsActive: {
            type: Boolean,
            default: CONSTANTS.USER_STATUS.ACTIVE,
        },
    },
    {
        timestamps: true, // Automatically adds createdAt and updatedAt fields
        toJSON: {
            // Customize JSON output
            transform: function (doc, ret) {
                delete ret.AccessCode; // Don't expose access code in responses
                delete ret.__v; // Remove version key
                return ret;
            },
        },
    }
);

// Indexes for better query performance
exhibitionSchema.index({ Owner: 1 });
exhibitionSchema.index({ Admins: 1 });
exhibitionSchema.index({ Status: 1 });
exhibitionSchema.index({ StartDate: 1, EndDate: 1 });
exhibitionSchema.index({ RegistrationStartDate: 1, RegistrationEndDate: 1 });
exhibitionSchema.index({ IsPrivate: 1 });
exhibitionSchema.index({ IsPrivate: 1, Status: 1 });

/**
 * Instance method to check if exhibition is currently active
 * @returns {boolean} - True if exhibition is currently running
 */
exhibitionSchema.methods.isExhibitionActive = function () {
    const now = new Date();
    return this.StartDate <= now && this.EndDate >= now && this.IsActive;
};

/**
 * Instance method to check if registration is currently open
 * @returns {boolean} - True if registration period is active
 */
exhibitionSchema.methods.isRegistrationOpen = function () {
    const now = new Date();
    return (
        this.RegistrationStartDate <= now &&
        this.RegistrationEndDate >= now &&
        this.Status === CONSTANTS.EXHIBITION_STATUS.APPROVED
    );
};

/**
 * Instance method to check if user is owner
 * @param {string} userId - User ID to check
 * @returns {boolean} - True if user is owner
 */
exhibitionSchema.methods.isOwner = function (userId) {
    return this.Owner.toString() === userId.toString();
};

/**
 * Instance method to check if user is admin
 * @param {string} userId - User ID to check
 * @returns {boolean} - True if user is admin
 */
exhibitionSchema.methods.isAdmin = function (userId) {
    return this.Admins.some(
        (adminId) => adminId.toString() === userId.toString()
    );
};

/**
 * Instance method to check if user is owner or admin
 * @param {string} userId - User ID to check
 * @returns {boolean} - True if user is owner or admin
 */
exhibitionSchema.methods.canManage = function (userId) {
    return this.isOwner(userId) || this.isAdmin(userId);
};

/**
 * Instance method to add admin
 * @param {string} userId - User ID to add as admin
 */
exhibitionSchema.methods.addAdmin = function (userId) {
    if (!this.isAdmin(userId) && !this.isOwner(userId)) {
        this.Admins.push(userId);
    }
};

/**
 * Instance method to remove admin
 * @param {string} userId - User ID to remove from admins
 */
exhibitionSchema.methods.removeAdmin = function (userId) {
    this.Admins = this.Admins.filter(
        (adminId) => adminId.toString() !== userId.toString()
    );
};

/**
 * Instance method to check if user is member
 * @param {string} userId - User ID to check
 * @returns {boolean} - True if user is member
 */
exhibitionSchema.methods.isMember = function (userId) {
    return this.Members.some(
        (memberId) => memberId.toString() === userId.toString()
    );
};

/**
 * Instance method to add member
 * @param {string} userId - User ID to add
 */
exhibitionSchema.methods.addMember = function (userId) {
    if (!this.isMember(userId)) {
        this.Members.push(userId);
    }
};

/** Instance method to remove member
 * @param {string} userId - User ID to remove
 */
exhibitionSchema.methods.removeMember = function (userId) {
    this.Members = this.Members.filter(
        (memberId) => memberId.toString() !== userId.toString()
    );
};

/** Instance method to check if exhibition is public
 * @returns {boolean} - True if exhibition is public
 */
exhibitionSchema.methods.isPublic = function () {
    return !this.IsPrivate;
};

/**
 * Pre-save middleware to validate exhibition data
 * Validates dates and access code requirements
 */
exhibitionSchema.pre("save", async function (next) {
    // Validate exhibition end date is after start date
    if (this.EndDate <= this.StartDate) {
        return next(new Error("Exhibition end date must be after start date"));
    }

    // Validate registration end date is after start date
    if (this.RegistrationEndDate <= this.RegistrationStartDate) {
        return next(
            new Error(
                "Registration end date must be after registration start date"
            )
        );
    }

    // Validate registration period ends before or at exhibition start
    if (this.RegistrationEndDate > this.StartDate) {
        return next(
            new Error(
                "Registration period must end before or when exhibition starts"
            )
        );
    }

    // Validate registration ends before exhibition end date
    if (this.RegistrationEndDate > this.EndDate) {
        return next(
            new Error(
                "Registration end date must be before exhibition end date"
            )
        );
    }

    // Validate access code for private exhibitions
    if (this.IsPrivate && !this.AccessCode) {
        return next(
            new Error("Access code is required for private exhibitions")
        );
    }

    // Hash access code if present and private
    if (this.IsPrivate && this.AccessCode && this.isModified("AccessCode")) {
        const salt = await bcrypt.genSalt(10);
        this.AccessCode = await bcrypt.hash(this.AccessCode, salt);
    }

    next();
});

const Exhibition = mongoose.model("Exhibition", exhibitionSchema);

export default Exhibition;
