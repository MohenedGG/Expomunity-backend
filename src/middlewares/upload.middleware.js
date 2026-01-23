import multer from "multer";
import path from "path";
import crypto from "crypto";
import fs from "fs";
import { fileURLToPath } from "url";
import * as CONSTANTS from "../utils/constants.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Multer storage configuration for profile pictures
 * Files are stored directly in public/assets/images/profiles folder
 */
const profileStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadPath = path.join(
            __dirname,
            "../../public/assets/images/profiles",
        );

        // Ensure directory exists
        if (!fs.existsSync(uploadPath)) {
            fs.mkdirSync(uploadPath, { recursive: true });
        }

        cb(null, uploadPath);
    },
    filename: (req, file, cb) => {
        // Use username as filename
        const userName = req.user?.userName;
        const fileExtension = path.extname(file.originalname);
        const filename = `${userName}${fileExtension}`;
        cb(null, filename);
    },
});

/**
 * Multer storage configuration for exhibition images
 * Files are stored in memory temporarily, then saved to specific exhibition folder
 */
const exhibitionStorage = multer.memoryStorage();

/**
 * Multer storage configuration for project images
 * Files are stored in memory temporarily, then saved to specific project folder
 */
const projectStorage = multer.memoryStorage();

/**
 * File filter to accept only images
 * @param {Object} req - Express request object
 * @param {Object} file - Multer file object
 * @param {Function} cb - Callback function
 */
const fileFilter = (req, file, cb) => {
    // Check if file type is allowed
    if (CONSTANTS.FILE_UPLOAD.ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(
            new Error(
                "Invalid file type. Only JPEG, JPG, PNG, and WEBP images are allowed.",
            ),
            false,
        );
    }
};

/**
 * Multer upload configuration for profile pictures
 */
const profileUpload = multer({
    storage: profileStorage,
    fileFilter: fileFilter,
    limits: {
        fileSize: CONSTANTS.FILE_UPLOAD.MAX_FILE_SIZE, // 5MB
    },
});

/**
 * Multer upload configuration for exhibition images
 */
const exhibitionUpload = multer({
    storage: exhibitionStorage,
    fileFilter: fileFilter,
    limits: {
        fileSize: CONSTANTS.FILE_UPLOAD.MAX_FILE_SIZE, // 5MB
    },
});

/**
 * Multer upload configuration for project images
 */
const projectUpload = multer({
    storage: projectStorage,
    fileFilter: fileFilter,
    limits: {
        fileSize: CONSTANTS.FILE_UPLOAD.MAX_FILE_SIZE, // 5MB
    },
});

/**
 * Middleware for uploading single profile picture
 */
export const uploadProfilePicture = profileUpload.single("profilePicture");

/**
 * Middleware for uploading exhibition cover image
 */
export const uploadExhibitionCover = exhibitionUpload.single("coverImage");

/**
 * Middleware for uploading multiple exhibition images
 */
export const uploadExhibitionImages = exhibitionUpload.array(
    "images",
    CONSTANTS.FILE_UPLOAD.MAX_IMAGES_PER_EXHIBITION,
);

/**
 * Middleware for uploading both cover and multiple images for exhibition
 */
export const uploadExhibitionMedia = exhibitionUpload.fields([
    { name: "coverImage", maxCount: 1 },
    {
        name: "images",
        maxCount: CONSTANTS.FILE_UPLOAD.MAX_IMAGES_PER_EXHIBITION,
    },
]);

/**
 * Middleware for uploading project cover image
 */
export const uploadProjectCover = projectUpload.single("coverImage");

/**
 * Middleware for uploading multiple project images
 */
export const uploadProjectImages = projectUpload.array(
    "images",
    CONSTANTS.FILE_UPLOAD.MAX_IMAGES_PER_PROJECT,
);

/**
 * Middleware for uploading both cover and multiple images for project
 */
export const uploadProjectMedia = projectUpload.fields([
    { name: "coverImage", maxCount: 1 },
    { name: "images", maxCount: CONSTANTS.FILE_UPLOAD.MAX_IMAGES_PER_PROJECT },
]);

/**
 * Error handler for multer errors
 * @param {Object} err - Error object
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
export const handleUploadError = (err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
            return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                success: false,
                message: `File size too large. Maximum size is ${
                    CONSTANTS.FILE_UPLOAD.MAX_FILE_SIZE / 1024 / 1024
                }MB`,
                messageAr: `حجم الملف كبير جدًا. الحد الأقصى هو ${
                    CONSTANTS.FILE_UPLOAD.MAX_FILE_SIZE / 1024 / 1024
                }ميغابايت`,
            });
        }
        if (err.code === "LIMIT_FILE_COUNT") {
            const maxFiles = req.path.includes("project")
                ? CONSTANTS.FILE_UPLOAD.MAX_IMAGES_PER_PROJECT
                : CONSTANTS.FILE_UPLOAD.MAX_IMAGES_PER_EXHIBITION;
            return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                success: false,
                message: `Too many files. Maximum is ${maxFiles} images`,
                messageAr: `عدد كبير جدًا من الملفات. الحد الأقصى هو ${maxFiles} صور`,
            });
        }
        if (err.code === "LIMIT_UNEXPECTED_FILE") {
            return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
                success: false,
                message: "Unexpected field name in form data",
                messageAr: "اسم حقل غير متوقع في بيانات النموذج",
            });
        }
    }

    if (err) {
        return res.status(CONSTANTS.HTTP_STATUS.BAD_REQUEST).json({
            success: false,
            message: err.message || "File upload error",
            messageAr: err.messageAr || "خطأ في تحميل الملف",
        });
    }

    next();
};

export default {
    uploadProfilePicture,
    uploadExhibitionCover,
    uploadExhibitionImages,
    uploadExhibitionMedia,
    uploadProjectCover,
    uploadProjectImages,
    uploadProjectMedia,
    handleUploadError,
};
