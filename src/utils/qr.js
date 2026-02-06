import qrcode from "qrcode";
import env from "../config/env.js";

export const generateQRCode = async (expoId, projectId) => {
    const appUrl = env.APP_URL || "http://localhost:4173";
    const projectUrl = `${appUrl}/exhibitions/${expoId}/${projectId}`;
    try {
        const qrDataURL = await qrcode.toDataURL(projectUrl, {
            errorCorrectionLevel: "H",
        });
        return qrDataURL;
    } catch (error) {
        throw new Error("Failed to generate QR code");
    }
};
