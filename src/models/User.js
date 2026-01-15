import mongoose from "mongoose";
import bcrypt from "bcryptjs";

/**
 * User Schema Definition
 * Defines the structure and validation rules for user documents in MongoDB
 */
const userSchema = new mongoose.Schema(
    {
        // Basic user information
        FirstName: {
            type: String,
            required: [true, "First name is required"],
            trim: true,
            minlength: [2, "First name must be at least 2 characters"],
            maxlength: [50, "First name cannot exceed 50 characters"],
        },
        LastName: {
            type: String,
            required: [true, "Last name is required"],
            trim: true,
            minlength: [2, "Last name must be at least 2 characters"],
            maxlength: [50, "Last name cannot exceed 50 characters"],
        },
        UserName: {
            type: String,
            required: [true, "Username is required"],
            unique: true,
            trim: true,
            lowercase: true,
            minlength: [3, "Username must be at least 3 characters"],
            maxlength: [30, "Username cannot exceed 30 characters"],
            match: [
                /^[a-z0-9_]+$/,
                "Username can only contain lowercase letters, numbers, and underscores",
            ],
        },
        Email: {
            type: String,
            required: [true, "Email is required"],
            unique: true,
            trim: true,
            lowercase: true,
            match: [/^\S+@\S+\.\S+$/, "Please provide a valid email address"],
        },
        Password: {
            type: String,
            required: [true, "Password is required"],
            minlength: [8, "Password must be at least 8 characters"],
        },
        PhoneNumber: {
            type: String,
            trim: true,
            default: null,
            minlength: [11, "Phone number must be at least 11 characters"],
            match: [/^[\d\s\-\+\(\)]+$/, "Please provide a valid phone number"],
        },

        // Email confirmation fields
        EmailConfirmed: {
            type: Boolean,
            default: false,
        },
        ConfirmCode: {
            type: Number,
            default: null,
        },
        ConfirmCodeExpires: {
            type: Date,
            default: null,
        },

        // Password reset fields
        ResetCode: {
            type: Number,
            default: null,
        },
        ResetCodeExpires: {
            type: Date,
            default: null,
        },

        // User role and status
        Role: {
            type: String,
            enum: ["user", "admin"],
            default: "user",
        },
        IsActive: {
            type: Boolean,
            default: true,
        },
    },
    {
        timestamps: true, // Automatically adds createdAt and updatedAt fields
        toJSON: {
            // Customize JSON output
            transform: function (doc, ret) {
                delete ret.Password; // Never expose password in JSON responses
                delete ret.ConfirmCode;
                delete ret.ResetCode;
                delete ret.__v;
                return ret;
            },
        },
    }
);

/**
 * Pre-save middleware to hash password before saving to database
 * Only hashes if password is new or modified
 */
userSchema.pre("save", async function (next) {
    // Only hash password if it has been modified (or is new)
    if (!this.isModified("Password")) {
        return next();
    }

    try {
        // Generate salt and hash password
        const salt = await bcrypt.genSalt(10);
        this.Password = await bcrypt.hash(this.Password, salt);
        next();
    } catch (error) {
        next(error);
    }
});

/**
 * Instance method to compare provided password with hashed password
 * @param {string} enteredPassword - The plain text password to compare
 * @returns {Promise<boolean>} - True if passwords match, false otherwise
 */
userSchema.methods.comparePassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.Password);
};

/**
 * Instance method to generate a random confirmation code
 * @returns {string} - 6-digit confirmation code
 */
userSchema.methods.generateConfirmCode = function () {
    const code = Math.floor(100000 + Math.random() * 900000);
    this.ConfirmCode = code;
    this.ConfirmCodeExpires = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
    return code;
};

/**
 * Instance method to generate a random password reset code
 * @returns {string} - 6-digit reset code
 */
userSchema.methods.generateResetCode = function () {
    const code = Math.floor(100000 + Math.random() * 900000);
    this.ResetCode = code;
    this.ResetCodeExpires = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
    return code;
};

/**
 * Instance method to clear password reset fields
 */
userSchema.methods.clearResetFields = function () {
    this.ResetCode = null;
    this.ResetCodeExpires = null;
};

const User = mongoose.model("User", userSchema);

export default User;
