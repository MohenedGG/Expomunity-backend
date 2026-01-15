# Expomunity Backend API

Professional authentication system with email confirmation, password reset, and JWT token management.

## Features

-   ✅ User Registration with email confirmation
-   ✅ Email Confirmation with 6-digit code
-   ✅ User Login with JWT tokens (Access & Refresh)
-   ✅ Password Change for authenticated users
-   ✅ Forgot Password with email reset code
-   ✅ Password Reset with token verification
-   ✅ Get User Profile information
-   ✅ Token Expiration Check
-   ✅ Refresh Token functionality
-   ✅ Professional error handling
-   ✅ Input validation
-   ✅ Password hashing with bcrypt
-   ✅ Email service integration

## Tech Stack

-   **Node.js** - Runtime environment
-   **Express.js** - Web framework
-   **MongoDB** - Database
-   **Mongoose** - ODM
-   **JWT** - Authentication
-   **Bcrypt** - Password hashing
-   **Nodemailer** - Email service
-   **Express Async Handler** - Error handling

## Installation

1. Clone the repository

```bash
git clone <repository-url>
cd backend
```

2. Install dependencies

```bash
npm install
```

3. Configure environment variables

```bash
cp .env.example .env
# Edit .env file with your configuration
```

4. Start the server

```bash
# Development mode
npm run dev

# Production mode
npm start
```

## Environment Variables

```env
PORT=5000
NODE_ENV=development

MONGO_URI=mongodb://localhost:27017/expomunity

ACCESS_SECRET_KEY=your_access_secret_key
REFRESH_SECRET_KEY=your_refresh_secret_key

EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-app-password

APP_NAME=Expomunity
```

## API Endpoints

### Authentication Routes

| Method | Endpoint                      | Description             | Auth Required |
| ------ | ----------------------------- | ----------------------- | ------------- |
| POST   | `/api/auth/register`          | Register new user       | No            |
| POST   | `/api/auth/email-confirm`     | Confirm email with code | Yes           |
| POST   | `/api/auth/login`             | User login              | No            |
| PUT    | `/api/auth/change-password`   | Change password         | Yes           |
| POST   | `/api/auth/forgot-password`   | Request password reset  | No            |
| POST   | `/api/auth/verify-reset-code` | Verify reset code       | No            |
| PUT    | `/api/auth/reset-password`    | Reset password          | No            |
| GET    | `/api/auth/me`                | Get user info           | Yes           |
| GET    | `/api/auth/has-token-expired` | Check token status      | No            |
| POST   | `/api/auth/refresh-token`     | Refresh access token    | No            |

## API Documentation

### 1. Register User

**POST** `/api/auth/register`

Register a new user account and send confirmation email.

**Request Body:**

```json
{
    "FirstName": "John",
    "LastName": "Doe",
    "UserName": "johndoe",
    "Email": "john@example.com",
    "Password": "password123",
    "ConfirmPassword": "password123",
    "PhoneNumber": "+1234567890"
}
```

**Response:** `201 Created`

```json
{
    "success": true,
    "message": "Account created successfully. Please check your email for confirmation code.",
    "data": {
        "userId": "...",
        "email": "john@example.com",
        "firstName": "John",
        "lastName": "Doe",
        "userName": "johndoe"
    }
}
```

### 2. Confirm Email

**POST** `/api/auth/email-confirm`

Confirm user email with 6-digit code sent via email.

**Headers:**

```
Authorization: Bearer <access_token>
```

**Request Body:**

```json
{
    "ConfirmCode": "123456"
}
```

**Response:** `200 OK`

```json
{
    "success": true,
    "message": "Email confirmed successfully. You can now log in."
}
```

### 3. Login

**POST** `/api/auth/login`

Authenticate user and receive access & refresh tokens.

**Request Body:**

```json
{
    "Email": "john@example.com",
    "Password": "password123"
}
```

**Response:** `200 OK`

```json
{
    "success": true,
    "message": "Login successful",
    "data": {
        "user": {
            "id": "...",
            "firstName": "John",
            "lastName": "Doe",
            "userName": "johndoe",
            "email": "john@example.com",
            "phoneNumber": "+1234567890",
            "role": "user",
            "emailConfirmed": true
        },
        "tokens": {
            "accessToken": "eyJhbGc...",
            "refreshToken": "eyJhbGc..."
        }
    }
}
```

### 4. Change Password

**PUT** `/api/auth/change-password`

Change password for authenticated user.

**Headers:**

```
Authorization: Bearer <access_token>
```

**Request Body:**

```json
{
    "OldPassword": "password123",
    "NewPassword": "newpassword123"
}
```

**Response:** `200 OK`

```json
{
    "success": true,
    "message": "Password changed successfully"
}
```

### 5. Forgot Password

**POST** `/api/auth/forgot-password`

Request password reset code via email.

**Request Body:**

```json
{
    "Email": "john@example.com"
}
```

**Response:** `200 OK`

```json
{
    "success": true,
    "message": "Password reset code sent to your email",
    "data": {
        "token": "abc123def456..."
    }
}
```

### 6. Verify Reset Code

**POST** `/api/auth/verify-reset-code`

Verify the password reset code sent to email.

**Request Body:**

```json
{
    "Token": "abc123def456...",
    "ResetCode": "123456"
}
```

**Response:** `200 OK`

```json
{
    "success": true,
    "message": "Reset code verified successfully",
    "data": {
        "resetToken": "abc123def456..."
    }
}
```

### 7. Reset Password

**PUT** `/api/auth/reset-password`

Reset password using verified token.

**Request Body:**

```json
{
    "Token": "abc123def456...",
    "NewPassword": "newpassword123",
    "ConfirmNewPassword": "newpassword123"
}
```

**Response:** `200 OK`

```json
{
    "success": true,
    "message": "Password reset successfully. You can now log in with your new password."
}
```

### 8. Get Current User

**GET** `/api/auth/me`

Get authenticated user information.

**Headers:**

```
Authorization: Bearer <access_token>
```

**Response:** `200 OK`

```json
{
    "success": true,
    "data": {
        "user": {
            "id": "...",
            "firstName": "John",
            "lastName": "Doe",
            "userName": "johndoe",
            "email": "john@example.com",
            "phoneNumber": "+1234567890",
            "role": "user",
            "emailConfirmed": true,
            "isActive": true,
            "createdAt": "2025-01-15T...",
            "updatedAt": "2025-01-15T..."
        }
    }
}
```

### 9. Check Token Expiration

**GET** `/api/auth/has-token-expired`

Check if access token has expired.

**Headers:**

```
Authorization: Bearer <access_token>
```

**Response:** `200 OK`

```json
{
    "success": true,
    "data": {
        "expired": false,
        "expiresAt": "2025-01-15T...",
        "message": "Token is valid"
    }
}
```

### 10. Refresh Access Token

**POST** `/api/auth/refresh-token`

Generate new access token using refresh token.

**Headers:**

```
Refresh-Token: <refresh_token>
```

**Response:** `200 OK`

```json
{
    "success": true,
    "message": "Access token refreshed successfully",
    "data": {
        "accessToken": "eyJhbGc..."
    }
}
```

## Error Responses

All error responses follow this format:

```json
{
    "success": false,
    "message": "Error message description"
}
```

Common HTTP status codes:

-   `400` - Bad Request (validation errors)
-   `401` - Unauthorized (authentication required)
-   `403` - Forbidden (insufficient permissions)
-   `404` - Not Found
-   `500` - Internal Server Error

## Project Structure

```
backend/
├── src/
│   ├── config/
│   │   ├── db.js              # Database connection
│   │   ├── env.js             # Environment variables
│   │   ├── mail.config.js     # Email configuration
│   │   └── roles.js           # User roles
│   ├── controllers/
│   │   └── auth.controllers.js # Auth logic
│   ├── middlewares/
│   │   └── auth.middleware.js  # Auth protection
│   ├── models/
│   │   └── User.js            # User schema
│   ├── routes/
│   │   └── auth.routes.js     # Auth routes
│   ├── utils/
│   │   ├── jwt.js             # JWT utilities
│   │   ├── qr.js              # QR code utilities
│   │   └── sendEmail.utils.js # Email utilities
│   └── server.js              # App entry point
├── .env                        # Environment variables
├── .env.example               # Example env file
├── package.json
└── README.md
```

## Security Features

-   ✅ Password hashing with bcrypt (10 salt rounds)
-   ✅ JWT token-based authentication
-   ✅ Access token (1 hour expiry)
-   ✅ Refresh token (36 hours expiry)
-   ✅ Token type verification
-   ✅ Email confirmation required before login
-   ✅ Password reset with time-limited codes (15 min)
-   ✅ Account deactivation support
-   ✅ Input validation and sanitization
-   ✅ Sensitive data exclusion from responses

## Email Configuration (Gmail)

1. Enable 2-Factor Authentication in your Google account
2. Generate an App Password:
    - Go to Google Account → Security
    - 2-Step Verification → App passwords
    - Generate password for "Mail"
3. Use the generated password in `EMAIL_PASSWORD` env variable

## Development

```bash
# Install dependencies
npm install

# Run in development mode with auto-reload
npm run dev

# Run tests
npm test

# Lint code
npm run lint
```

## Production Deployment

1. Set `NODE_ENV=production`
2. Use strong secret keys
3. Enable HTTPS
4. Configure proper CORS settings
5. Set up email service with production credentials
6. Use environment-specific MongoDB URI
7. Enable rate limiting
8. Add request logging

## Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to branch (`git push origin feature/AmazingFeature`)
5. Open Pull Request

## License

This project is licensed under the MIT License.

## Support

For issues and questions, please open an issue in the repository.
