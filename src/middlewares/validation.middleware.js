import { body, validationResult } from "express-validator";
import * as CONSTANTS from "../utils/constants.js";

/**
 * Middleware to handle validation errors
 * Extracts validation errors and returns formatted response
 */
export const handleValidationErrors = (req, res, next) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: "Validation failed",
            messageAr: "فشل التحقق من الصحة",
            errors: errors.array().map((error) => ({
                field: error.path || error.param,
                message: error.msg,
                value: error.value,
            })),
        });
    }

    next();
};

/**
 * Validation rules for user registration
 */
export const validateRegister = [
    body("firstName")
        .trim()
        .notEmpty()
        .withMessage("First name is required")
        .isLength({
            min: CONSTANTS.FIELD_LIMITS.FIRST_NAME.MIN,
            max: CONSTANTS.FIELD_LIMITS.FIRST_NAME.MAX,
        })
        .withMessage(
            `First name must be between ${CONSTANTS.FIELD_LIMITS.FIRST_NAME.MIN} and ${CONSTANTS.FIELD_LIMITS.FIRST_NAME.MAX} characters`,
        )
        .matches(CONSTANTS.VALIDATION_PATTERNS.NAME)
        .withMessage("First name can only contain letters and spaces"),

    body("lastName")
        .trim()
        .notEmpty()
        .withMessage("Last name is required")
        .isLength({
            min: CONSTANTS.FIELD_LIMITS.LAST_NAME.MIN,
            max: CONSTANTS.FIELD_LIMITS.LAST_NAME.MAX,
        })
        .withMessage(
            `Last name must be between ${CONSTANTS.FIELD_LIMITS.LAST_NAME.MIN} and ${CONSTANTS.FIELD_LIMITS.LAST_NAME.MAX} characters`,
        )
        .matches(CONSTANTS.VALIDATION_PATTERNS.NAME)
        .withMessage("Last name can only contain letters and spaces"),

    body("userName")
        .trim()
        .notEmpty()
        .withMessage("Username is required")
        .isLength({
            min: CONSTANTS.FIELD_LIMITS.USERNAME.MIN,
            max: CONSTANTS.FIELD_LIMITS.USERNAME.MAX,
        })
        .withMessage(
            `Username must be between ${CONSTANTS.FIELD_LIMITS.USERNAME.MIN} and ${CONSTANTS.FIELD_LIMITS.USERNAME.MAX} characters`,
        )
        .isLowercase()
        .withMessage("Username must be lowercase")
        .matches(CONSTANTS.VALIDATION_PATTERNS.USERNAME)
        .withMessage(
            "Username can only contain lowercase letters, numbers, and underscores",
        ),

    body("email")
        .trim()
        .notEmpty()
        .withMessage("Email is required")
        .isEmail()
        .withMessage("Please provide a valid email address")
        .normalizeEmail(),

    body("password")
        .notEmpty()
        .withMessage("Password is required")
        .isLength({ min: CONSTANTS.PASSWORD_CONFIG.MIN_LENGTH })
        .withMessage(
            `Password must be at least ${CONSTANTS.PASSWORD_CONFIG.MIN_LENGTH} characters long`,
        ),

    body("confirmPassword")
        .notEmpty()
        .withMessage("Confirm password is required")
        .custom((value, { req }) => {
            if (value !== req.body.password) {
                throw new Error("Passwords do not match");
            }
            return true;
        }),

    body("phoneNumber")
        .optional()
        .trim()
        .matches(CONSTANTS.VALIDATION_PATTERNS.PHONE)
        .withMessage("Please provide a valid phone number"),

    handleValidationErrors,
];

/**
 * Validation rules for login
 */
export const validateLogin = [
    body("email")
        .trim()
        .notEmpty()
        .withMessage("Email is required")
        .isEmail()
        .withMessage("Please provide a valid email address")
        .normalizeEmail(),

    body("password").notEmpty().withMessage("Password is required"),

    handleValidationErrors,
];

/**
 * Validation rules for email confirmation
 */
export const validateEmailConfirm = [
    body("confirmationToken")
        .trim()
        .notEmpty()
        .withMessage("Confirmation token is required")
        .isJWT()
        .withMessage("Invalid confirmation token format"),
    body("confirmCode")
        .trim()
        .notEmpty()
        .withMessage("Confirmation code is required")
        .isLength({
            min: CONSTANTS.CODE_LENGTH.CONFIRMATION,
            max: CONSTANTS.CODE_LENGTH.CONFIRMATION,
        })
        .withMessage(
            `Confirmation code must be ${CONSTANTS.CODE_LENGTH.CONFIRMATION} digits`,
        )
        .isNumeric()
        .withMessage("Confirmation code must contain only numbers"),

    handleValidationErrors,
];

/**
 * Validation rules for password change
 */
export const validateChangePassword = [
    body("oldPassword").notEmpty().withMessage("Old password is required"),

    body("newPassword")
        .notEmpty()
        .withMessage("New password is required")
        .isLength({ min: CONSTANTS.PASSWORD_CONFIG.MIN_LENGTH })
        .withMessage(
            `New password must be at least ${CONSTANTS.PASSWORD_CONFIG.MIN_LENGTH} characters long`,
        )
        .custom((value, { req }) => {
            if (value === req.body.oldPassword) {
                throw new Error(
                    "New password must be different from old password",
                );
            }
            return true;
        }),

    handleValidationErrors,
];

/**
 * Validation rules for forgot password
 */
export const validateForgotPassword = [
    body("email")
        .trim()
        .notEmpty()
        .withMessage("Email is required")
        .isEmail()
        .withMessage("Please provide a valid email address")
        .normalizeEmail(),

    handleValidationErrors,
];

/**
 * Validation rules for verify reset code
 */
export const validateVerifyResetCode = [
    body("resetCode")
        .trim()
        .notEmpty()
        .withMessage("Reset code is required")
        .isLength({
            min: CONSTANTS.CODE_LENGTH.RESET,
            max: CONSTANTS.CODE_LENGTH.RESET,
        })
        .withMessage(`Reset code must be ${CONSTANTS.CODE_LENGTH.RESET} digits`)
        .isNumeric()
        .withMessage("Reset code must contain only numbers"),

    handleValidationErrors,
];

/**
 * Validation rules for reset password
 */
export const validateResetPassword = [
    body("token").trim().notEmpty().withMessage("Token is required"),

    body("newPassword")
        .notEmpty()
        .withMessage("New password is required")
        .isLength({ min: CONSTANTS.PASSWORD_CONFIG.MIN_LENGTH })
        .withMessage(
            `Password must be at least ${CONSTANTS.PASSWORD_CONFIG.MIN_LENGTH} characters long`,
        ),

    body("confirmNewPassword")
        .optional()
        .custom((value, { req }) => {
            if (value && value !== req.body.newPassword) {
                throw new Error("Passwords do not match");
            }
            return true;
        }),

    handleValidationErrors,
];

/**
 * Custom validator for strong password
 * Checks for uppercase, lowercase, number, and special character
 */
export const strongPassword = body("password")
    .matches(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]/,
    )
    .withMessage(
        "Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character",
    );

/**
 * Custom validator for email domain whitelist
 * @param {Array} allowedDomains - Array of allowed email domains
 */
export const validateEmailDomain = (allowedDomains = []) => {
    return body("email").custom((value) => {
        const domain = value.split("@")[1];
        if (allowedDomains.length > 0 && !allowedDomains.includes(domain)) {
            throw new Error(
                `Email domain must be one of: ${allowedDomains.join(", ")}`,
            );
        }
        return true;
    });
};

/**
 * Sanitization middleware
 * Removes potentially harmful characters from input
 */
export const sanitizeInput = (req, res, next) => {
    // Trim all string values in body
    for (const key in req.body) {
        if (typeof req.body[key] === "string") {
            req.body[key] = req.body[key].trim();
        }
    }
    next();
};
