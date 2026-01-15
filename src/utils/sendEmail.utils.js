import nodemailer from "nodemailer";
import env from "../config/env.js";
import GGToolsKit from "gg-tools-kit";

/**
 * Create a reusable nodemailer transporter
 * Configure with your email service provider credentials
 */
const createTransporter = () => {
    return nodemailer.createTransport({
        host: env.EMAIL_HOST || "smtp.gmail.com",
        port: env.EMAIL_PORT || 587,
        secure: false, // true for 465, false for other ports
        auth: {
            user: env.EMAIL_USER,
            pass: env.EMAIL_PASSWORD,
        },
    });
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
            from: `"${env.APP_NAME || "Expomunity"}" <${env.EMAIL_USER}>`,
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
        console.log(`Confirmation email sent to: ${email}`);
    } catch (error) {
        console.error("Error sending confirmation email:", error);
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
            from: `"${env.APP_NAME || "Expomunity"}" <${env.EMAIL_USER}>`,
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
        console.log(`Password reset email sent to: ${email}`);
    } catch (error) {
        console.error("Error sending password reset email:", error);
        throw new Error("Failed to send password reset email");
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
            from: `"${env.APP_NAME || "Expomunity"}" <${env.EMAIL_USER}>`,
            to: options.to,
            subject: options.subject,
            text: options.text,
            html: options.html,
        };

        await transporter.sendMail(mailOptions);
        console.log(`Email sent to: ${options.to}`);
    } catch (error) {
        console.error("Error sending email:", error);
        throw new Error("Failed to send email");
    }
};
