# Expomunity Backend API

Professional authentication system with email confirmation, password reset, and JWT token management.

## Features

-   ✅ User Registration with email confirmation
-   ✅ Automatic Owner role assignment for first user
-   ✅ Email Confirmation with 6-digit code
-   ✅ User Login with JWT tokens (Access & Refresh)
-   ✅ Password Change for authenticated users
-   ✅ Forgot Password with email reset code
-   ✅ Password Reset with token verification
-   ✅ Get User Profile information
-   ✅ Token Expiration Check
-   ✅ Refresh Token functionality
-   ✅ Token binding with IP and User-Agent validation
-   ✅ Professional error handling with consistent responses
-   ✅ Input validation with express-validator
-   ✅ Password hashing with bcrypt
-   ✅ Email service integration with HTML templates

## Tech Stack

-   **Node.js** - Runtime environment
-   **Express.js** - Web framework
-   **MongoDB** - Database
-   **Mongoose** - ODM
-   **JWT** - Authentication
-   **Bcrypt** - Password hashing
-   **Nodemailer** - Email service
-   **Express Async Handler** - Error handling
-   **Express Validator** - Input validation
-   **GG-Tools-Kit** - IP & User-Agent utilities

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
# =======================
# Server Configuration
# =======================
PORT=5000
NODE_ENV=development

# =======================
# Database Configuration
# =======================
MONGO_URI=mongodb://localhost:27017/expomunity

# =======================
# JWT Configuration
# =======================
# Generate strong keys using: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
ACCESS_SECRET_KEY=your_access_secret_key_here_change_in_production_32_chars_minimum
REFRESH_SECRET_KEY=your_refresh_secret_key_here_change_in_production_32_chars_minimum
REST_PASSWORD_KEY=your_rest_password_key_here_change_in_production_32_chars_minimum

# =======================
# Email Configuration
# =======================
# Gmail Setup:
# 1. Enable 2FA on your Google account
# 2. Generate App Password: https://myaccount.google.com/apppasswords
# 3. Use the generated password below
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-16-digit-app-password

# =======================
# Application Configuration
# =======================
APP_NAME=Expomunity
```

## API Endpoints

### Authentication Routes

| Method | Endpoint                      | Description             | Auth Required | Email Confirmed |
| ------ | ----------------------------- | ----------------------- | ------------- | --------------- |
| POST   | `/api/auth/register`          | Register new user       | No            | No              |
| POST   | `/api/auth/email-confirm`     | Confirm email with code | Yes           | No              |
| POST   | `/api/auth/login`             | User login              | No            | Yes             |
| PUT    | `/api/auth/change-password`   | Change password         | Yes           | No              |
| POST   | `/api/auth/forgot-password`   | Request password reset  | No            | No              |
| POST   | `/api/auth/verify-reset-code` | Verify reset code       | No            | No              |
| PUT    | `/api/auth/reset-password`    | Reset password          | No            | No              |
| GET    | `/api/auth/me`                | Get user info           | Yes           | No              |
| GET    | `/api/auth/has-token-expired` | Check token status      | No            | No              |
| POST   | `/api/auth/refresh-token`     | Refresh access token    | No            | No              |

**Security Notes:**

-   All tokens are bound to IP address and User-Agent
-   Login requires confirmed email
-   Password must be minimum 8 characters
-   Confirmation codes expire in 15 minutes
-   Reset codes expire in 30 minutes

## API Documentation

### 1. Register User

**POST** `/api/auth/register`

Register a new user account and send confirmation email. The first user to register automatically receives the "owner" role for system administration.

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
        "userName": "johndoe",
        "role": "owner"
    }
}
```

**Note:** The first registered user will have `"role": "owner"`, subsequent users will have `"role": "user"`.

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
            "userName": "johndoe",
            "role": "user"
        },
        "tokens": {
            "accessToken": "eyJhbGc...",
            "refreshToken": "eyJhbGc..."
        }
    }
}

**Note:**
- Tokens are bound to your IP address and User-Agent for security
- Access token expires in 1 hour
- Refresh token expires in 36 hours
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

Request password reset code via email. A 6-digit reset code is sent to the user's email, and a JWT token is returned for the next verification step.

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
        "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
    }
}
```

**Note:**

-   Token is signed with ACCESS_SECRET_KEY and expires in 30 minutes
-   Token contains userId for verification step
-   6-digit reset code sent to email expires in 30 minutes

### 6. Verify Reset Code

**POST** `/api/auth/verify-reset-code`

Verify the password reset code sent to email. Returns a new token specifically for password reset.

**Headers:**

```
Authorization: Bearer <token_from_forgot_password>
```

**Request Body:**

```json
{
    "resetCode": "123456"
}
```

**Response:** `200 OK`

```json
{
    "success": true,
    "message": "Reset code verified successfully",
    "data": {
        "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
    }
}
```

**Note:**

-   Token is decoded to extract userId
-   Reset code is validated against database
-   New token is signed with REST_PASSWORD_KEY
-   Token contains type: "reset" for validation
-   Token expires in 30 minutes

### 7. Reset Password

**PUT** `/api/auth/reset-password`

Reset password using verified token. The token must be the one received from verify-reset-code endpoint.

**Headers:**

```
restToken: Bearer <token_from_verify_reset_code>
```

**Request Body:**

```json
{
    "newPassword": "newpassword123",
    "confirmNewPassword": "newpassword123"
}
```

**Response:** `200 OK`

```json
{
    "success": true,
    "message": "Password reset successfully. You can now log in with your new password."
}
```

**Note:**

-   Token is verified with REST_PASSWORD_KEY
-   Token type must be "reset"
-   Password must be minimum 8 characters
-   Passwords must match
-   All reset fields are cleared after successful reset
-   User can immediately login with new password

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

**Note:** Token binding is verified - IP and User-Agent must match the original login

## Error Responses

All error responses follow this format:

```json
{
    "success": false,
    "message": "Error message description"
}
```

Common HTTP status codes:

-   `400` - Bad Request (validation errors, passwords don't match, weak password)
-   `401` - Unauthorized (authentication required, invalid credentials, token expired, token binding mismatch)
-   `403` - Forbidden (insufficient permissions, email not confirmed)
-   `404` - Not Found (user not found)
-   `500` - Internal Server Error

## Authentication Flow

### Registration Flow

1. User registers → Account created with default "user" role (first user gets "owner")
2. 6-digit confirmation code sent to email (expires in 15 minutes)
3. User confirms email with code
4. Email confirmed → User can now login

### Login Flow

1. User logs in with email & password
2. Email confirmation is checked
3. Account active status is verified
4. JWT tokens generated and bound to IP + User-Agent
5. Access token (1h) + Refresh token (36h) returned

### Password Reset Flow

1. User requests password reset with email (forgot-password)
2. System generates 6-digit reset code + JWT token (expires in 30 min)
3. Reset code sent to email
4. Token returned in response (contains userId)
5. User submits reset code + token (verify-reset-code)
6. System validates code and generates new token with type "reset" (REST_PASSWORD_KEY)
7. New token returned for final step
8. User submits new password + reset token (reset-password)
9. System validates token type, updates password
10. All reset codes cleared from database

### Token Refresh Flow

1. Access token expires (after 1 hour)
2. Client sends refresh token in header
3. System validates token binding (IP + User-Agent)
4. New access token generated and returned

## Project Structure

```
backend/
├── src/
│   ├── config/
│   │   ├── db.js              # Database connection
│   │   ├── env.js             # Environment variables
│   │   ├── mail.config.js     # Email configuration
│   │   └── roles.js           # User roles (user, admin, owner)
│   ├── controllers/
│   │   └── auth.controllers.js # Auth logic (12 APIs)
│   ├── middlewares/
│   │   ├── auth.middleware.js  # Auth protection & role checks
│   │   └── validation.middleware.js # Input validation
│   ├── models/
│   │   └── User.js            # User schema with methods
│   ├── routes/
│   │   └── auth.routes.js     # Auth routes
│   ├── utils/
│   │   ├── jwt.js             # JWT utilities
│   │   ├── qr.js              # QR code utilities
│   │   └── sendEmail.utils.js # Email utilities with templates
│   └── server.js              # App entry point
├── .env                        # Environment variables
├── .env.example               # Example env file with comments
├── package.json
└── README.md
```

## Security Features

-   ✅ Password hashing with bcrypt (10 salt rounds)
-   ✅ JWT token-based authentication
-   ✅ Access token (1 hour expiry)
-   ✅ Refresh token (36 hours expiry)
-   ✅ Password reset token (30 minutes expiry)
-   ✅ Token type verification (access, refresh, reset)
-   ✅ Token binding with IP address and User-Agent validation
-   ✅ Email confirmation required before login
-   ✅ Password reset with time-limited codes (30 min)
-   ✅ First user auto-assigned as owner
-   ✅ Account deactivation support
-   ✅ Input validation and sanitization
-   ✅ Sensitive data exclusion from responses
-   ✅ Consistent error responses (no throw statements)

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
