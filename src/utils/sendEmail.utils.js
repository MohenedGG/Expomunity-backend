import nodemailer from "nodemailer";
import env from "../config/env.js";
import GGToolsKit from "gg-tools-kit";

/**
 * Create a reusable nodemailer transporter
 * Configure with your email service provider credentials
 */
const createTransporter = () => {
    const transporter = nodemailer.createTransport({
        host: env.EMAIL_HOST || "smtp.gmail.com",
        port: parseInt(env.EMAIL_PORT) || 587,
        secure: parseInt(env.EMAIL_PORT) === 465, // true for 465, false for other ports
        auth: {
            user: env.EMAIL_USER,
            pass: env.EMAIL_PASSWORD,
        },
        tls: {
            rejectUnauthorized: false,
        },
        debug: true, // Enable debug output
        logger: true, // Log information to console
    });

    // Verify transporter configuration
    transporter.verify((error, success) => {
        if (error) {
            console.error(
                "❌ Email transporter verification failed:",
                error.message,
            );
        } else {
            console.log("✅ Email server is ready to send messages");
        }
    });

    return transporter;
};

/**
 * Send email confirmation code to user
 * @param {string} email - Recipient email address
 * @param {string} firstName - User's first name
 * @param {string} confirmCode - 6-digit confirmation code
 * @returns {Promise<void>}
 */
export const sendConfirmationEmail = async (email, firstName, confirmCode) => {
    try {
        const transporter = createTransporter();

        const mailOptions = {
            from: `"${env.APP_NAME || "Expomunity"}" <${env.EMAIL_FROM}>`,
            to: email,
            subject: "Email Confirmation - Expomunity",
            html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #4CAF50; color: white; padding: 20px; text-align: center; }
            .content { background-color: #f4f4f4; padding: 30px; }
            .code { background-color: #fff; padding: 15px; text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 5px; margin: 20px 0; border: 2px dashed #4CAF50; }
            .footer { text-align: center; padding: 20px; font-size: 12px; color: #777; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Welcome to Expomunity!</h1>
            </div>
            <div class="content">
              <p>Hi <strong>${firstName}</strong>,</p>
              <p>Thank you for registering with Expomunity. Please use the confirmation code below to verify your email address:</p>
              <div class="code">${confirmCode}</div>
              <p>This code will expire in <strong>15 minutes</strong>.</p>
              <p>If you didn't create this account, please ignore this email.</p>
            </div>
            <div class="footer">
              <p>&copy; ${GGToolsKit.Utils.today().slice(0, 4)} Expomunity. All rights reserved.</p>
            </div>
          </div>
        </body>
        </html>
      `,
        };

        await transporter.sendMail(mailOptions);
        console.log(`✅ Confirmation email sent successfully to: ${email}`);
    } catch (error) {
        console.error("❌ Error sending confirmation email:", {
            error: error.message,
            code: error.code,
            command: error.command,
        });
        throw new Error("Failed to send confirmation email");
    }
};

/**
 * Send password reset code to user
 * @param {string} email - Recipient email address
 * @param {string} firstName - User's first name
 * @param {string} resetCode - 6-digit reset code
 * @returns {Promise<void>}
 */
export const sendPasswordResetEmail = async (email, firstName, resetCode) => {
    try {
        const transporter = createTransporter();

        const mailOptions = {
            from: `"${env.APP_NAME || "Expomunity"}" <${env.EMAIL_FROM}>`,
            to: email,
            subject: "Password Reset Request - Expomunity",
            html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #FF5722; color: white; padding: 20px; text-align: center; }
            .content { background-color: #f4f4f4; padding: 30px; }
            .code { background-color: #fff; padding: 15px; text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 5px; margin: 20px 0; border: 2px dashed #FF5722; }
            .warning { background-color: #fff3cd; border-left: 4px solid #ffc107; padding: 10px; margin: 20px 0; }
            .footer { text-align: center; padding: 20px; font-size: 12px; color: #777; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Password Reset Request</h1>
            </div>
            <div class="content">
              <p>Hi <strong>${firstName}</strong>,</p>
              <p>We received a request to reset your password. Use the code below to proceed:</p>
              <div class="code">${resetCode}</div>
              <p>This code will expire in <strong>15 minutes</strong>.</p>
              <div class="warning">
                <strong>⚠️ Security Notice:</strong> If you didn't request this password reset, please ignore this email and ensure your account is secure.
              </div>
            </div>
            <div class="footer">
              <p>&copy; ${GGToolsKit.Utils.today().slice(0, 4)} Expomunity. All rights reserved.</p>
            </div>
          </div>
        </body>
        </html>
      `,
        };

        await transporter.sendMail(mailOptions);
        console.log(`✅ Password reset email sent successfully to: ${email}`);
    } catch (error) {
        console.error("❌ Error sending password reset email:", {
            error: error.message,
            code: error.code,
            command: error.command,
        });
        throw new Error("Failed to send password reset email");
    }
};

/**
 * Send platform owner password to email
 * @param {string} email - Recipient email address
 * @param {string} firstName - Owner's first name
 * @param {string} password - Generated password for platform owner
 * @returns {Promise<void>}
 */
export const sendPlatformOwnerPassword = async (email, firstName, password) => {
    try {
        const transporter = createTransporter();

        const mailOptions = {
            from: `"${env.APP_NAME || "Expomunity"}" <${env.EMAIL_FROM}>`,
            to: email,
            subject: "Platform Owner Password - Expomunity",
            html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #FF5722; color: white; padding: 20px; text-align: center; }
            .content { background-color: #f9f9f9; padding: 30px; border-radius: 5px; margin: 20px 0; }
            .password-box { background-color: #fff; padding: 20px; border: 2px solid #FF5722; border-radius: 5px; text-align: center; margin: 20px 0; }
            .password { font-size: 24px; font-weight: bold; color: #FF5722; letter-spacing: 2px; }
            .footer { text-align: center; color: #777; font-size: 12px; margin-top: 30px; }
            .warning { background-color: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 5px; margin: 20px 0; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Welcome to Expomunity!</h1>
            </div>
            <div class="content">
              <h2>Hello ${firstName},</h2>
              <p>Congratulations! You are the first user and have been assigned as the <strong>Platform Owner</strong>.</p>
              <p>A secure password has been generated for the platform owner account management:</p>
              
              <div class="password-box">
                <p style="margin: 0; font-size: 14px; color: #666;">Change Platform Owner Password:</p>
                <p class="password">${password}</p>
              </div>

              <div class="warning">
                <strong>⚠️ Important Security Notes:</strong>
                <ul style="text-align: left; margin: 10px 0;">
                  <li>This password is for platform owner operations only</li>
                  <li>Store this password securely</li>
                  <li>Change this password after first use</li>
                  <li>Never share this password with anyone</li>
                  <li>This email will not be resent</li>
                </ul>
              </div>

              <p>You can now access all platform owner features and manage the entire platform.</p>
              <p>Thank you for choosing Expomunity!</p>
            </div>
            <div class="footer">
              <p>© 2026 Expomunity. All rights reserved.</p>
              <p>This is an automated message, please do not reply to this email.</p>
            </div>
          </div>
        </body>
        </html>
      `,
        };

        await transporter.sendMail(mailOptions);
        console.log(
            `✅ Platform owner password sent successfully to: ${email}`,
        );
    } catch (error) {
        console.error("❌ Error sending platform owner password email:", {
            error: error.message,
            code: error.code,
            command: error.command,
        });
        throw new Error("Failed to send platform owner password email");
    }
};

/**
 * Send project deletion notification email to project owner
 * @param {string} email - Project owner's email address
 * @param {string} firstName - Project owner's first name
 * @param {string} projectTitle - Title of the deleted project
 * @param {string} deletionReason - Reason for project deletion
 * @param {string} exhibitionName - Name of the exhibition
 * @param {string} deletedBy - Name of the person who deleted the project
 * @returns {Promise<void>}
 */
export const sendProjectDeletionEmail = async (
    email,
    firstName,
    projectTitle,
    deletionReason,
    exhibitionName,
    deletedBy,
) => {
    try {
        const transporter = createTransporter();

        const mailOptions = {
            from: `"${env.APP_NAME || "Expomunity"}" <${env.EMAIL_FROM}>`,
            to: email,
            subject: `Project Deletion Notification - ${projectTitle}`,
            html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #f44336; color: white; padding: 20px; text-align: center; }
            .content { background-color: #f4f4f4; padding: 30px; }
            .info-box { background-color: #fff; padding: 20px; margin: 20px 0; border-left: 4px solid #f44336; }
            .reason-box { background-color: #fff3cd; padding: 15px; margin: 20px 0; border: 1px solid #ffc107; border-radius: 5px; }
            .footer { text-align: center; padding: 20px; font-size: 12px; color: #777; }
            .label { font-weight: bold; color: #555; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>⚠️ Project Deletion Notification</h1>
            </div>
            <div class="content">
              <p>Hi <strong>${firstName}</strong>,</p>
              <p>We regret to inform you that your project has been deleted from the exhibition.</p>
              
              <div class="info-box">
                <p><span class="label">Project Title:</span> ${projectTitle}</p>
                <p><span class="label">Exhibition:</span> ${exhibitionName}</p>
                <p><span class="label">Deleted By:</span> ${deletedBy}</p>
                <p><span class="label">Date:</span> ${new Date().toLocaleString()}</p>
              </div>

              <div class="reason-box">
                <p><span class="label">Reason for Deletion:</span></p>
                <p>${deletionReason}</p>
              </div>

              <p>If you have any questions or concerns about this action, please contact the exhibition administrators.</p>
              <p>Thank you for your understanding.</p>
            </div>
            <div class="footer">
              <p>&copy; ${new Date().getFullYear()} Expomunity. All rights reserved.</p>
            </div>
          </div>
        </body>
        </html>
      `,
        };

        await transporter.sendMail(mailOptions);
        console.log(
            `✅ Project deletion email sent successfully to: ${email}`,
        );
    } catch (error) {
        console.error("❌ Error sending project deletion email:", {
            error: error.message,
            code: error.code,
            command: error.command,
        });
        throw new Error("Failed to send project deletion email");
    }
};

/**
 * Send exhibition deletion notification email to exhibition owner
 * @param {string} email - Exhibition owner's email address
 * @param {string} firstName - Exhibition owner's first name
 * @param {string} exhibitionName - Name of the deleted exhibition
 * @param {string} deletionReason - Reason for exhibition deletion
 * @param {string} deletedBy - Name of the person who deleted the exhibition
 * @returns {Promise<void>}
 */
export const sendExhibitionDeletionEmail = async (
    email,
    firstName,
    exhibitionName,
    deletionReason,
    deletedBy,
) => {
    try {
        const transporter = createTransporter();

        const mailOptions = {
            from: `"${env.APP_NAME || "Expomunity"}" <${env.EMAIL_FROM}>`,
            to: email,
            subject: `Exhibition Deletion Notification - ${exhibitionName}`,
            html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #f44336; color: white; padding: 20px; text-align: center; }
            .content { background-color: #f4f4f4; padding: 30px; }
            .info-box { background-color: #fff; padding: 20px; margin: 20px 0; border-left: 4px solid #f44336; }
            .reason-box { background-color: #fff3cd; padding: 15px; margin: 20px 0; border: 1px solid #ffc107; border-radius: 5px; }
            .footer { text-align: center; padding: 20px; font-size: 12px; color: #777; }
            .label { font-weight: bold; color: #555; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>⚠️ Exhibition Deletion Notification</h1>
            </div>
            <div class="content">
              <p>Hi <strong>${firstName}</strong>,</p>
              <p>We regret to inform you that your exhibition has been deleted from the platform.</p>
              
              <div class="info-box">
                <p><span class="label">Exhibition Name:</span> ${exhibitionName}</p>
                <p><span class="label">Deleted By:</span> ${deletedBy}</p>
                <p><span class="label">Date:</span> ${new Date().toLocaleString()}</p>
              </div>

              <div class="reason-box">
                <p><span class="label">Reason for Deletion:</span></p>
                <p>${deletionReason}</p>
              </div>

              <p>If you have any questions or concerns about this action, please contact the platform administrators.</p>
              <p>Thank you for your understanding.</p>
            </div>
            <div class="footer">
              <p>&copy; ${new Date().getFullYear()} Expomunity. All rights reserved.</p>
            </div>
          </div>
        </body>
        </html>
      `,
        };

        await transporter.sendMail(mailOptions);
        console.log(
            `✅ Exhibition deletion email sent successfully to: ${email}`,
        );
    } catch (error) {
        console.error("❌ Error sending exhibition deletion email:", {
            error: error.message,
            code: error.code,
            command: error.command,
        });
        throw new Error("Failed to send exhibition deletion email");
    }
};

/**
 * Generic function to send any email
 * @param {Object} options - Email options (to, subject, html, text)
 * @returns {Promise<void>}
 */
export const sendEmail = async (options) => {
    try {
        const transporter = createTransporter();

        const mailOptions = {
            from: `"${env.APP_NAME || "Expomunity"}" <${env.EMAIL_FROM}>`,
            to: options.to,
            subject: options.subject,
            text: options.text,
            html: options.html,
        };

        await transporter.sendMail(mailOptions);
        console.log(`✅ Email sent successfully to: ${options.to}`);
    } catch (error) {
        console.error("❌ Error sending email:", {
            error: error.message,
            code: error.code,
            command: error.command,
        });
        throw new Error("Failed to send email");
    }
};
