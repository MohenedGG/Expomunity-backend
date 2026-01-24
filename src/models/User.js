import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import * as CONSTANTS from "../utils/constants.js";

/**
 * User Schema Definition
 * Defines the structure and validation rules for user documents in MongoDB
 */
const userSchema = new mongoose.Schema(
    {
        // Basic user information
        firstName: {
            type: String,
            required: [true, "First name is required"],
            trim: true,
            minlength: [
                CONSTANTS.FIELD_LIMITS.FIRST_NAME.MIN,
                `First name must be at least ${CONSTANTS.FIELD_LIMITS.FIRST_NAME.MIN} characters`,
            ],
            maxlength: [
                CONSTANTS.FIELD_LIMITS.FIRST_NAME.MAX,
                `First name cannot exceed ${CONSTANTS.FIELD_LIMITS.FIRST_NAME.MAX} characters`,
            ],
        },
        lastName: {
            type: String,
            required: [true, "Last name is required"],
            trim: true,
            minlength: [
                CONSTANTS.FIELD_LIMITS.LAST_NAME.MIN,
                `Last name must be at least ${CONSTANTS.FIELD_LIMITS.LAST_NAME.MIN} characters`,
            ],
            maxlength: [
                CONSTANTS.FIELD_LIMITS.LAST_NAME.MAX,
                `Last name cannot exceed ${CONSTANTS.FIELD_LIMITS.LAST_NAME.MAX} characters`,
            ],
        },
        userName: {
            type: String,
            required: [true, "Username is required"],
            unique: true,
            trim: true,
            lowercase: true,
            minlength: [
                CONSTANTS.FIELD_LIMITS.USERNAME.MIN,
                `Username must be at least ${CONSTANTS.FIELD_LIMITS.USERNAME.MIN} characters`,
            ],
            maxlength: [
                CONSTANTS.FIELD_LIMITS.USERNAME.MAX,
                `Username cannot exceed ${CONSTANTS.FIELD_LIMITS.USERNAME.MAX} characters`,
            ],
            match: [
                CONSTANTS.VALIDATION_PATTERNS.USERNAME,
                "Username can only contain lowercase letters, numbers, and underscores",
            ],
        },
        email: {
            type: String,
            required: [true, "Email is required"],
            unique: true,
            trim: true,
            lowercase: true,
            match: [
                CONSTANTS.VALIDATION_PATTERNS.EMAIL,
                "Please provide a valid email address",
            ],
        },
        password: {
            type: String,
            required: [true, "Password is required"],
            minlength: [
                CONSTANTS.PASSWORD_CONFIG.MIN_LENGTH,
                `Password must be at least ${CONSTANTS.PASSWORD_CONFIG.MIN_LENGTH} characters`,
            ],
        },
        phoneNumber: {
            type: String,
            trim: true,
            default: null,
            minlength: [11, "Phone number must be at least 11 characters"],
            required: [true, "Phone number is required"],
            match: [
                CONSTANTS.VALIDATION_PATTERNS.PHONE,
                "Please provide a valid phone number",
            ],
        },
        profilePicture: {
            type: String,
            default: CONSTANTS.DEFAULT_IMAGES.USER_PROFILE,
            trim: true,
        },

        // Email confirmation fields
        emailConfirmed: {
            type: Boolean,
            default: false,
        },
        confirmCode: {
            type: Number,
            default: null,
        },
        confirmCodeExpires: {
            type: Date,
            default: null,
        },

        // Password reset fields
        resetCode: {
            type: Number,
            default: null,
        },
        resetCodeExpires: {
            type: Date,
            default: null,
        },

        // User role and status (Platform-level only)
        role: {
            type: String,
            enum: [
                CONSTANTS.USER_ROLES.USER,
                CONSTANTS.USER_ROLES.PLATFORM_ADMIN,
                CONSTANTS.USER_ROLES.PLATFORM_OWNER,
            ],
            default: CONSTANTS.USER_ROLES.DEFAULT,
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
                delete ret.password; // Never expose password in JSON responses
                delete ret.confirmCode;
                delete ret.resetCode;
                delete ret.__v;
                return ret;
            },
        },
    },
);

/**
 * Pre-save middleware to hash password before saving to database
 * Only hashes if password is new or modified
 */
userSchema.pre("save", async function () {
    // Only hash password if it has been modified (or is new)
    if (!this.isModified("password")) {
        return;
    }

    // Generate salt and hash password
    const salt = await bcrypt.genSalt(CONSTANTS.PASSWORD_CONFIG.SALT_ROUNDS);
    this.password = await bcrypt.hash(this.password, salt);
});

/**
 * Instance method to compare provided password with hashed password
 * @param {string} enteredPassword - The plain text password to compare
 * @returns {Promise<boolean>} - True if passwords match, false otherwise
 */
userSchema.methods.comparePassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

/**
 * Instance method to generate a random confirmation code
 * @returns {string} - 6-digit confirmation code
 */
userSchema.methods.generateConfirmCode = function () {
    const code = Math.floor(100000 + Math.random() * 900000);
    this.confirmCode = code;
    this.confirmCodeExpires = new Date(
        Date.now() + CONSTANTS.CODE_EXPIRY.CONFIRMATION_CODE,
    );
    return code;
};

/**
 * Instance method to generate a random password reset code
 * @returns {string} - 6-digit reset code
 */
userSchema.methods.generateResetCode = function () {
    const code = Math.floor(100000 + Math.random() * 900000);
    this.resetCode = code;
    this.resetCodeExpires = new Date(
        Date.now() + CONSTANTS.CODE_EXPIRY.RESET_CODE,
    );
    return code;
};

/**
 * Instance method to clear password reset fields
 */
userSchema.methods.clearResetFields = function () {
    this.resetCode = null;
    this.resetCodeExpires = null;
};

const User = mongoose.model("User", userSchema);

export default User;
