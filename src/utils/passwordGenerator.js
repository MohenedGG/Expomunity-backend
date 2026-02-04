import crypto from "crypto";

/**
 * Generate a strong random password
 * @param {number} length - Desired password length (default: 16)
 * @returns {string} Random password with mixed case, numbers, and symbols
 */
export const generateRandomPassword = (length = 16) => {
    // Generate random bytes (3/4 of desired length due to base64 encoding)
    const bytesNeeded = Math.ceil((length - 1) * 0.75);
    const randomBytes = crypto.randomBytes(bytesNeeded);
    const base64String = randomBytes.toString("base64");

    // Add a random special character for better security
    const specialChars = "!@#$%^&*";
    const randomSpecial =
        specialChars[crypto.randomInt(0, specialChars.length)];

    // Combine and trim to desired length
    return base64String.slice(0, length - 1) + randomSpecial;
};
