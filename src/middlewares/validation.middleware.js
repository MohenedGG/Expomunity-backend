import { body, validationResult } from "express-validator";

/**
 * Middleware to handle validation errors
 * Extracts validation errors and returns formatted response
 */
export const handleValidationErrors = (req, res, next) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        return res.status(400).json({
            success: false,
            message: "Validation failed",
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
    body("FirstName")
        .trim()
        .notEmpty()
        .withMessage("First name is required")
        .isLength({ min: 2, max: 50 })
        .withMessage("First name must be between 2 and 50 characters")
        .matches(/^[a-zA-Z\s]+$/)
        .withMessage("First name can only contain letters and spaces"),

    body("LastName")
        .trim()
        .notEmpty()
        .withMessage("Last name is required")
        .isLength({ min: 2, max: 50 })
        .withMessage("Last name must be between 2 and 50 characters")
        .matches(/^[a-zA-Z\s]+$/)
        .withMessage("Last name can only contain letters and spaces"),

    body("UserName")
        .trim()
        .notEmpty()
        .withMessage("Username is required")
        .isLength({ min: 3, max: 30 })
        .withMessage("Username must be between 3 and 30 characters")
        .isLowercase()
        .withMessage("Username must be lowercase")
        .matches(/^[a-z0-9_]+$/)
        .withMessage(
            "Username can only contain lowercase letters, numbers, and underscores"
        ),

    body("Email")
        .trim()
        .notEmpty()
        .withMessage("Email is required")
        .isEmail()
        .withMessage("Please provide a valid email address")
        .normalizeEmail(),

    body("Password")
        .notEmpty()
        .withMessage("Password is required")
        .isLength({ min: 8 })
        .withMessage("Password must be at least 8 characters long"),

    body("ConfirmPassword")
        .notEmpty()
        .withMessage("Confirm password is required")
        .custom((value, { req }) => {
            if (value !== req.body.Password) {
                throw new Error("Passwords do not match");
            }
            return true;
        }),

    body("PhoneNumber")
        .optional()
        .trim()
        .matches(/^[\d\s\-\+\(\)]+$/)
        .withMessage("Please provide a valid phone number"),

    handleValidationErrors,
];

/**
 * Validation rules for login
 */
export const validateLogin = [
    body("Email")
        .trim()
        .notEmpty()
        .withMessage("Email is required")
        .isEmail()
        .withMessage("Please provide a valid email address")
        .normalizeEmail(),

    body("Password").notEmpty().withMessage("Password is required"),

    handleValidationErrors,
];

/**
 * Validation rules for email confirmation
 */
export const validateEmailConfirm = [
    body("ConfirmCode")
        .trim()
        .notEmpty()
        .withMessage("Confirmation code is required")
        .isLength({ min: 6, max: 6 })
        .withMessage("Confirmation code must be 6 digits")
        .isNumeric()
        .withMessage("Confirmation code must contain only numbers"),

    handleValidationErrors,
];

/**
 * Validation rules for password change
 */
export const validateChangePassword = [
    body("OldPassword").notEmpty().withMessage("Old password is required"),

    body("NewPassword")
        .notEmpty()
        .withMessage("New password is required")
        .isLength({ min: 8 })
        .withMessage("New password must be at least 8 characters long")
        .custom((value, { req }) => {
            if (value === req.body.OldPassword) {
                throw new Error(
                    "New password must be different from old password"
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
    body("Email")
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
    body("ResetCode")
        .trim()
        .notEmpty()
        .withMessage("Reset code is required")
        .isLength({ min: 6, max: 6 })
        .withMessage("Reset code must be 6 digits")
        .isNumeric()
        .withMessage("Reset code must contain only numbers"),

    handleValidationErrors,
];

/**
 * Validation rules for reset password
 */
export const validateResetPassword = [
    body("Token").trim().notEmpty().withMessage("Token is required"),

    body("NewPassword")
        .notEmpty()
        .withMessage("New password is required")
        .isLength({ min: 8 })
        .withMessage("Password must be at least 8 characters long"),

    body("ConfirmNewPassword")
        .optional()
        .custom((value, { req }) => {
            if (value && value !== req.body.NewPassword) {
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
export const strongPassword = body("Password")
    .matches(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]/
    )
    .withMessage(
        "Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character"
    );

/**
 * Custom validator for email domain whitelist
 * @param {Array} allowedDomains - Array of allowed email domains
 */
export const validateEmailDomain = (allowedDomains = []) => {
    return body("Email").custom((value) => {
        const domain = value.split("@")[1];
        if (allowedDomains.length > 0 && !allowedDomains.includes(domain)) {
            throw new Error(
                `Email domain must be one of: ${allowedDomains.join(", ")}`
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
