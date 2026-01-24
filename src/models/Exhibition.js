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
        name: {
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
        description: {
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
        coverImage: {
            type: String,
            default: CONSTANTS.DEFAULT_IMAGES.EXHIBITION_COVER,
            trim: true,
        },
        images: [
            {
                type: String,
                trim: true,
            },
        ],

        // Exhibition dates
        startDate: {
            type: Date,
            required: [true, "Exhibition start date is required"],
        },
        endDate: {
            type: Date,
            required: [true, "Exhibition end date is required"],
        },

        // Project registration dates
        registrationStartDate: {
            type: Date,
            required: [true, "Registration start date is required"],
        },
        registrationEndDate: {
            type: Date,
            required: [true, "Registration end date is required"],
        },

        // Privacy settings
        isPrivate: {
            type: Boolean,
            default: false,
        },
        accessCode: {
            type: String,
            default: null,
            trim: true,
            unique: true,
        },

        // Exhibition status
        status: {
            type: String,
            enum: Object.values(CONSTANTS.EXHIBITION_STATUS),
            default: CONSTANTS.EXHIBITION_STATUS.PENDING,
        },

        // Owner reference
        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: [true, "Exhibition owner is required"],
        },

        // Exhibition admins (can manage exhibition with owner)
        admins: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
                default: [],
            },
        ],

        // Members who joined private exhibitions
        members: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
                default: [],
            },
        ],

        // Exhibition metadata
        viewCount: {
            type: Number,
            default: 0,
        },
        isActive: {
            type: Boolean,
            default: CONSTANTS.USER_STATUS.ACTIVE,
        },
    },
    {
        timestamps: true, // Automatically adds createdAt and updatedAt fields
        toJSON: {
            // Customize JSON output
            transform: function (doc, ret) {
                delete ret.accessCode; // Don't expose access code in responses
                delete ret.__v; // Remove version key
                return ret;
            },
        },
    },
);

// Indexes for better query performance
exhibitionSchema.index({ owner: 1 });
exhibitionSchema.index({ admins: 1 });
exhibitionSchema.index({ status: 1 });
exhibitionSchema.index({ startDate: 1, endDate: 1 });
exhibitionSchema.index({ registrationStartDate: 1, registrationEndDate: 1 });
exhibitionSchema.index({ isPrivate: 1, status: 1 });

/**
 * Instance method to check if exhibition is currently active
 * @returns {boolean} - True if exhibition is currently running
 */
exhibitionSchema.methods.isExhibitionActive = function () {
    const now = new Date();
    return this.startDate <= now && this.endDate >= now && this.isActive;
};

/**
 * Instance method to check if registration is currently open
 * @returns {boolean} - True if registration period is active
 */
exhibitionSchema.methods.isRegistrationOpen = function () {
    const now = new Date();
    return (
        this.registrationStartDate <= now &&
        this.registrationEndDate >= now &&
        this.status === CONSTANTS.EXHIBITION_STATUS.APPROVED
    );
};

/**
 * Instance method to check if user is owner
 * @param {string} userId - User ID to check
 * @returns {boolean} - True if user is owner
 */
exhibitionSchema.methods.isOwner = function (userId) {
    return this.owner.toString() === userId.toString();
};

/**
 * Instance method to check if user is admin
 * @param {string} userId - User ID to check
 * @returns {boolean} - True if user is admin
 */
exhibitionSchema.methods.isAdmin = function (userId) {
    return this.admins.some(
        (adminId) => adminId.toString() === userId.toString(),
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
        this.admins.push(userId);
    }
};

/**
 * Instance method to remove admin
 * @param {string} userId - User ID to remove from admins
 */
exhibitionSchema.methods.removeAdmin = function (userId) {
    this.admins = this.admins.filter(
        (adminId) => adminId.toString() !== userId.toString(),
    );
};

/**
 * Instance method to check if user is member
 * @param {string} userId - User ID to check
 * @returns {boolean} - True if user is member
 */
exhibitionSchema.methods.isMember = function (userId) {
    return this.members.some(
        (memberId) => memberId.toString() === userId.toString(),
    );
};

/**
 * Instance method to add member
 * @param {string} userId - User ID to add
 */
exhibitionSchema.methods.addMember = function (userId) {
    if (!this.isMember(userId)) {
        this.members.push(userId);
    }
};

/** Instance method to remove member
 * @param {string} userId - User ID to remove
 */
exhibitionSchema.methods.removeMember = function (userId) {
    this.members = this.members.filter(
        (memberId) => memberId.toString() !== userId.toString(),
    );
};

/** Instance method to check if exhibition is public
 * @returns {boolean} - True if exhibition is public
 */
exhibitionSchema.methods.isPublic = function () {
    return !this.isPrivate;
};

/**
 * Static method to generate a unique 6-character access code
 * @returns {string} - Unique access code (alphanumeric)
 */
exhibitionSchema.statics.generateAccessCode = async function () {
    const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code;
    let isUnique = false;

    while (!isUnique) {
        code = '';
        for (let i = 0; i < 6; i++) {
            code += characters.charAt(Math.floor(Math.random() * characters.length));
        }
        
        // Check if code already exists
        const existing = await this.findOne({ accessCode: code });
        if (!existing) {
            isUnique = true;
        }
    }
    
    return code;
};

/**
 * Pre-save middleware to validate exhibition data
 * Validates dates and access code requirements
 */
exhibitionSchema.pre("save", async function () {
    // Validate exhibition end date is after start date
    if (this.endDate <= this.startDate) {
        throw new Error("Exhibition end date must be after start date");
    }

    // Validate registration end date is after start date
    if (this.registrationEndDate <= this.registrationStartDate) {
        throw new Error(
            "Registration end date must be after registration start date",
        );
    }

    // Validate registration period ends before or at exhibition start
    if (this.registrationEndDate > this.startDate) {
        throw new Error(
            "Registration period must end before or when exhibition starts",
        );
    }

    // Validate registration ends before exhibition end date
    if (this.registrationEndDate > this.endDate) {
        throw new Error(
            "Registration end date must be before exhibition end date",
        );
    }

    // Generate access code automatically for new private exhibitions
    if (this.isPrivate && !this.accessCode && this.isNew) {
        this.accessCode = await this.constructor.generateAccessCode();
    }
    
    // Clear access code if exhibition becomes public
    if (!this.isPrivate && this.accessCode) {
        this.accessCode = null;
    }
});

const Exhibition = mongoose.model("Exhibition", exhibitionSchema);

export default Exhibition;
