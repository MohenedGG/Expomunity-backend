import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import * as CONSTANTS from "../utils/constants.js";

/**
 * PlatformOwnerPassword Schema Definition
 * Stores the hashed password for the platform owner
 */
const platformOwnerPasswordSchema = new mongoose.Schema(
    {
        password: {
            type: String,
            required: [true, "Platform owner password is required"],
            minlength: [
                CONSTANTS.PASSWORD_CONFIG.MIN_LENGTH,
                `Password must be at least ${CONSTANTS.PASSWORD_CONFIG.MIN_LENGTH} characters long`,
            ],
        },
    },
    {
        timestamps: true,
    },
);

/**
 * Pre-save middleware to automatically hash the password before saving
 */
platformOwnerPasswordSchema.pre("save", async function () {
    // Only hash the password if it has been modified (or is new)
    if (!this.isModified("password")) {
        return;
    }

    // Generate salt and hash the password
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
});

/**
 * Method to compare entered password with hashed password
 */
platformOwnerPasswordSchema.methods.comparePassword = async function (
    enteredPassword,
) {
    return await bcrypt.compare(enteredPassword, this.password);
};

const PlatformOwnerPassword = mongoose.model(
    "PlatformOwnerPassword",
    platformOwnerPasswordSchema,
);

export default PlatformOwnerPassword;
