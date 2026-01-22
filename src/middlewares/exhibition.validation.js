import { body } from "express-validator";
import { handleValidationErrors } from "./validation.middleware.js";
import * as CONSTANTS from "../utils/constants.js";

/**
 * Validation rules for creating exhibition
 */
export const validateCreateExhibition = [
    body("name")
        .trim()
        .notEmpty()
        .withMessage("Exhibition name is required")
        .isLength({
            min: CONSTANTS.EXHIBITION_FIELD_LIMITS.NAME.MIN,
            max: CONSTANTS.EXHIBITION_FIELD_LIMITS.NAME.MAX,
        })
        .withMessage(
            `Exhibition name must be between ${CONSTANTS.EXHIBITION_FIELD_LIMITS.NAME.MIN} and ${CONSTANTS.EXHIBITION_FIELD_LIMITS.NAME.MAX} characters`,
        ),

    body("description")
        .trim()
        .notEmpty()
        .withMessage("Description is required")
        .isLength({
            min: CONSTANTS.EXHIBITION_FIELD_LIMITS.DESCRIPTION.MIN,
            max: CONSTANTS.EXHIBITION_FIELD_LIMITS.DESCRIPTION.MAX,
        })
        .withMessage(
            `Description must be between ${CONSTANTS.EXHIBITION_FIELD_LIMITS.DESCRIPTION.MIN} and ${CONSTANTS.EXHIBITION_FIELD_LIMITS.DESCRIPTION.MAX} characters`,
        ),

    body("startDate")
        .notEmpty()
        .withMessage("Exhibition start date is required")
        .isISO8601()
        .withMessage("Exhibition start date must be a valid date"),

    body("endDate")
        .notEmpty()
        .withMessage("Exhibition end date is required")
        .isISO8601()
        .withMessage("Exhibition end date must be a valid date"),

    body("registrationStartDate")
        .notEmpty()
        .withMessage("Registration start date is required")
        .isISO8601()
        .withMessage("Registration start date must be a valid date"),

    body("registrationEndDate")
        .notEmpty()
        .withMessage("Registration end date is required")
        .isISO8601()
        .withMessage("Registration end date must be a valid date"),

    body("isPrivate")
        .optional()
        .isBoolean()
        .withMessage("isPrivate must be a boolean"),

    body("accessCode")
        .optional()
        .trim()
        .isLength({
            min: CONSTANTS.EXHIBITION_FIELD_LIMITS.ACCESS_CODE.MIN,
            max: CONSTANTS.EXHIBITION_FIELD_LIMITS.ACCESS_CODE.MAX,
        })
        .withMessage(
            `Access code must be between ${CONSTANTS.EXHIBITION_FIELD_LIMITS.ACCESS_CODE.MIN} and ${CONSTANTS.EXHIBITION_FIELD_LIMITS.ACCESS_CODE.MAX} characters`,
        ),

    handleValidationErrors,
];

/**
 * Validation rules for updating exhibition
 */
export const validateUpdateExhibition = [
    body("name")
        .optional()
        .trim()
        .notEmpty()
        .withMessage("Exhibition name cannot be empty")
        .isLength({
            min: CONSTANTS.EXHIBITION_FIELD_LIMITS.NAME.MIN,
            max: CONSTANTS.EXHIBITION_FIELD_LIMITS.NAME.MAX,
        })
        .withMessage(
            `Exhibition name must be between ${CONSTANTS.EXHIBITION_FIELD_LIMITS.NAME.MIN} and ${CONSTANTS.EXHIBITION_FIELD_LIMITS.NAME.MAX} characters`,
        ),

    body("description")
        .optional()
        .trim()
        .notEmpty()
        .withMessage("Description cannot be empty")
        .isLength({
            min: CONSTANTS.EXHIBITION_FIELD_LIMITS.DESCRIPTION.MIN,
            max: CONSTANTS.EXHIBITION_FIELD_LIMITS.DESCRIPTION.MAX,
        })
        .withMessage(
            `Description must be between ${CONSTANTS.EXHIBITION_FIELD_LIMITS.DESCRIPTION.MIN} and ${CONSTANTS.EXHIBITION_FIELD_LIMITS.DESCRIPTION.MAX} characters`,
        ),

    body("startDate")
        .optional()
        .isISO8601()
        .withMessage("Exhibition start date must be a valid date"),

    body("endDate")
        .optional()
        .isISO8601()
        .withMessage("Exhibition end date must be a valid date"),

    body("registrationStartDate")
        .optional()
        .isISO8601()
        .withMessage("Registration start date must be a valid date"),

    body("registrationEndDate")
        .optional()
        .isISO8601()
        .withMessage("Registration end date must be a valid date"),

    body("isPrivate")
        .optional()
        .isBoolean()
        .withMessage("isPrivate must be a boolean"),

    body("accessCode")
        .optional()
        .trim()
        .isLength({
            min: CONSTANTS.EXHIBITION_FIELD_LIMITS.ACCESS_CODE.MIN,
            max: CONSTANTS.EXHIBITION_FIELD_LIMITS.ACCESS_CODE.MAX,
        })
        .withMessage(
            `Access code must be between ${CONSTANTS.EXHIBITION_FIELD_LIMITS.ACCESS_CODE.MIN} and ${CONSTANTS.EXHIBITION_FIELD_LIMITS.ACCESS_CODE.MAX} characters`,
        ),

    handleValidationErrors,
];
