import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import crypto from "crypto";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Save exhibition cover image to specific exhibition folder
 * @param {Object} file - Multer file object
 * @param {string} exhibitionId - Exhibition ID
 * @returns {Promise<string>} - Relative file path
 */
export const saveExhibitionCover = async (file, exhibitionId) => {
    if (!file) {
        return null;
    }

    // Generate unique filename
    const uniqueSuffix = crypto.randomBytes(8).toString("hex");
    const fileExtension = path.extname(file.originalname);
    const filename = `cover-${uniqueSuffix}${fileExtension}`;

    // Full path: public/assets/images/exhibitions/{exhibitionId}/cover/
    const uploadPath = path.join(
        __dirname,
        "../../public/assets/images/exhibitions",
        exhibitionId,
        "cover",
    );
    const filePath = path.join(uploadPath, filename);

    // Ensure directory exists
    if (!fs.existsSync(uploadPath)) {
        fs.mkdirSync(uploadPath, { recursive: true });
    }

    // Write file to disk
    await fs.promises.writeFile(filePath, file.buffer);

    // Return relative path for storing in database
    return `/assets/images/exhibitions/${exhibitionId}/cover/${filename}`;
};

/**
 * Save exhibition images to specific exhibition folder
 * @param {Array} files - Array of multer file objects
 * @param {string} exhibitionId - Exhibition ID
 * @returns {Promise<Array<string>>} - Array of relative file paths
 */
export const saveExhibitionImages = async (files, exhibitionId) => {
    if (!files || files.length === 0) {
        return [];
    }

    const savedPaths = [];

    for (const file of files) {
        // Generate unique filename
        const uniqueSuffix = crypto.randomBytes(8).toString("hex");
        const fileExtension = path.extname(file.originalname);
        const filename = `img-${Date.now()}-${uniqueSuffix}${fileExtension}`;

        // Full path: public/assets/images/exhibitions/{exhibitionId}/images/
        const uploadPath = path.join(
            __dirname,
            "../../public/assets/images/exhibitions",
            exhibitionId,
            "images",
        );
        const filePath = path.join(uploadPath, filename);

        // Ensure directory exists
        if (!fs.existsSync(uploadPath)) {
            fs.mkdirSync(uploadPath, { recursive: true });
        }

        // Write file to disk
        await fs.promises.writeFile(filePath, file.buffer);

        // Add relative path to array
        savedPaths.push(
            `/assets/images/exhibitions/${exhibitionId}/images/${filename}`,
        );
    }

    return savedPaths;
};

/**
 * Save project cover image to specific project folder
 * @param {Object} file - Multer file object
 * @param {string} exhibitionId - Exhibition ID
 * @param {string} projectId - Project ID
 * @returns {Promise<string>} - Relative file path
 */
export const saveProjectCover = async (file, exhibitionId, projectId) => {
    if (!file) {
        return null;
    }

    // Generate unique filename
    const uniqueSuffix = crypto.randomBytes(8).toString("hex");
    const fileExtension = path.extname(file.originalname);
    const filename = `cover-${uniqueSuffix}${fileExtension}`;

    // Full path: public/assets/images/projects/{exhibitionId}/{projectId}/cover/
    const uploadPath = path.join(
        __dirname,
        "../../public/assets/images/projects",
        exhibitionId,
        projectId,
        "cover",
    );
    const filePath = path.join(uploadPath, filename);

    // Ensure directory exists
    if (!fs.existsSync(uploadPath)) {
        fs.mkdirSync(uploadPath, { recursive: true });
    }

    // Write file to disk
    await fs.promises.writeFile(filePath, file.buffer);

    // Return relative path for storing in database
    return `/assets/images/projects/${exhibitionId}/${projectId}/cover/${filename}`;
};

/**
 * Save project images to specific project folder
 * @param {Array} files - Array of multer file objects
 * @param {string} exhibitionId - Exhibition ID
 * @param {string} projectId - Project ID
 * @returns {Promise<Array<string>>} - Array of relative file paths
 */
export const saveProjectImages = async (files, exhibitionId, projectId) => {
    if (!files || files.length === 0) {
        return [];
    }

    const savedPaths = [];

    for (const file of files) {
        // Generate unique filename
        const uniqueSuffix = crypto.randomBytes(8).toString("hex");
        const fileExtension = path.extname(file.originalname);
        const filename = `img-${Date.now()}-${uniqueSuffix}${fileExtension}`;

        // Full path: public/assets/images/projects/{exhibitionId}/{projectId}/images/
        const uploadPath = path.join(
            __dirname,
            "../../public/assets/images/projects",
            exhibitionId,
            projectId,
            "images",
        );
        const filePath = path.join(uploadPath, filename);

        // Ensure directory exists
        if (!fs.existsSync(uploadPath)) {
            fs.mkdirSync(uploadPath, { recursive: true });
        }

        // Write file to disk
        await fs.promises.writeFile(filePath, file.buffer);

        // Add relative path to array
        savedPaths.push(
            `/assets/images/projects/${exhibitionId}/${projectId}/images/${filename}`,
        );
    }

    return savedPaths;
};

/**
 * Save uploaded file to disk
 * @param {Object} file - Multer file object
 * @param {string} folder - Folder name (profiles, exhibitions, etc.)
 * @returns {Promise<string>} - Relative file path
 */
export const saveFile = async (file, folder) => {
    if (!file) {
        return null;
    }

    // Generate unique filename
    const uniqueSuffix = crypto.randomBytes(16).toString("hex");
    const fileExtension = path.extname(file.originalname);
    const filename = `${Date.now()}-${uniqueSuffix}${fileExtension}`;

    // Full path
    const uploadPath = path.join(
        __dirname,
        "../../public/assets/images",
        folder,
    );
    const filePath = path.join(uploadPath, filename);

    // Ensure directory exists
    if (!fs.existsSync(uploadPath)) {
        fs.mkdirSync(uploadPath, { recursive: true });
    }

    // Write file to disk
    await fs.promises.writeFile(filePath, file.buffer);

    // Return relative path for storing in database
    return `/assets/images/${folder}/${filename}`;
};

/**
 * Save multiple files to disk
 * @param {Array} files - Array of multer file objects
 * @param {string} folder - Folder name
 * @returns {Promise<Array<string>>} - Array of relative file paths
 */
export const saveFiles = async (files, folder) => {
    if (!files || files.length === 0) {
        return [];
    }

    const savedPaths = [];
    for (const file of files) {
        const filePath = await saveFile(file, folder);
        if (filePath) {
            savedPaths.push(filePath);
        }
    }

    return savedPaths;
};

/**
 * Delete file from disk
 * @param {string} filePath - Relative file path
 * @returns {Promise<boolean>} - True if deleted successfully
 */
export const deleteFile = async (filePath) => {
    if (!filePath || filePath.startsWith("/assets/")) {
        // Don't delete default images
        return false;
    }

    try {
        const fullPath = path.join(__dirname, "../../", filePath);
        if (fs.existsSync(fullPath)) {
            await fs.promises.unlink(fullPath);
            return true;
        }
    } catch (error) {
        console.error("Error deleting file:", error);
    }

    return false;
};

/**
 * Delete multiple files from disk
 * @param {Array<string>} filePaths - Array of relative file paths
 * @returns {Promise<number>} - Number of files deleted
 */
export const deleteFiles = async (filePaths) => {
    if (!filePaths || filePaths.length === 0) {
        return 0;
    }

    let deletedCount = 0;
    for (const filePath of filePaths) {
        const deleted = await deleteFile(filePath);
        if (deleted) {
            deletedCount++;
        }
    }

    return deletedCount;
};

export default {
    saveFile,
    saveFiles,
    deleteFile,
    deleteFiles,
    saveExhibitionCover,
    saveExhibitionImages,
    saveProjectCover,
    saveProjectImages,
};
