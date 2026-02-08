# Expomunity Backend API Documentation

## 📋 Table of Contents

- [Overview](#overview)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Authentication](#authentication)
- [API Endpoints](#api-endpoints)
    - [Auth APIs](#auth-apis)
    - [Exhibition APIs](#exhibition-apis)
    - [Project APIs](#project-apis)
    - [Votes APIs](#votes-apis)
    - [Statistics APIs](#statistics-apis)
- [Data Models](#data-models)
- [Error Handling](#error-handling)
- [File Upload](#file-upload)

---

## 🎯 Overview

Expomunity is a platform for managing exhibitions, projects, and votes. Users can create exhibitions (public or private), manage members and admins, and track engagement.

**Base URL:** `http://localhost:5000/api`

**Current Progress:**

- ✅ Auth System (100%) - 50 Total APIs
- ✅ Exhibition Management (100%)
- ✅ Projects Module (100%)
- ✅ Votes System (100%)
- ✅ Statistics (100%)

---

## 🛠️ Tech Stack

- **Runtime:** Node.js
- **Framework:** Express.js
- **Database:** MongoDB + Mongoose 9.1.3
- **Authentication:** JWT (Access + Refresh tokens)
- **File Upload:** Multer
- **Validation:** express-validator 7.3.1
- **Security:** bcryptjs, rate limiting, input sanitization, GGToolsKit
- **Email:** Nodemailer

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- MongoDB 6+
- SMTP Server (for email)

### Installation

```bash
# Install dependencies
npm install

# Configure environment
cp .env.example .env

# Start server
npm start
```

### Environment Variables

```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://localhost:27017/expomunity
ACCESS_SECRET_KEY=your_access_secret
REFRESH_SECRET_KEY=your_refresh_secret
RESET_SECRET_KEY=your_reset_secret
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_password
```

---

## 🔐 Authentication

### Token System

- **Access Token:** Valid for 1 hour, sent in `Authorization: Bearer <token>`
- **Refresh Token:** Valid for 36 hours, returned in login response and stored by client
- **Reset Token:** Valid for 30 minutes (password reset only)

**Important:** Refresh tokens are returned in the response body (not cookies) and should be stored securely by the client (e.g., localStorage, sessionStorage, or secure storage).

### User Roles

- **user:** Regular user (default)
- **platform_admin:** Platform administrator
- **platform_owner:** Platform owner

### Exhibition Roles (Context-specific)

- **Owner:** Exhibition creator
- **Admin:** Can manage members, approve projects
- **Member:** Can access private exhibitions

---

## 📡 API Endpoints

### Auth APIs

#### 1. Register User

```http
POST /api/auth/register
Content-Type: application/json

{
  "firstName": "John",
  "lastName": "Doe",
  "userName": "johndoe",
  "email": "john@example.com",
  "password": "password123",
  "confirmPassword": "password123",
  "phoneNumber": "+1234567890" // optional
}
```

**Response (201):**

```json
{
    "success": true,
    "message": "Account created successfully. Please check your email for confirmation code.",
    "messageAr": "تم إنشاء الحساب بنجاح. يرجى التحقق من بريدك الإلكتروني للحصول على رمز التأكيد.",
    "data": {
        "userId": "507f1f77bcf86cd799439011",
        "email": "john@example.com",
        "firstName": "John",
        "lastName": "Doe",
        "userName": "johndoe",
        "emailConfirmationToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
    }
}
```

**Notes:**

- A 6-digit confirmation code is sent to the user's email
- `emailConfirmationToken` is a JWT token used for email confirmation (expires in 24 hours)
- The token identifies the user and must be used with the confirmation code
- First user in the system is automatically assigned `platform_owner` role and email is auto-confirmed

````

---

#### 2. Check Username Availability

```http
POST /api/auth/check-username
Content-Type: application/json

{
  "userName": "johndoe"
}
```

**Response (200) - Available:**

```json
{
    "success": true,
    "data": {
        "available": true,
        "message": "Username is available"
    }
}
```

**Response (200) - Not Available:**

```json
{
    "success": true,
    "data": {
        "available": false,
        "message": "Username is already taken"
    }
}
```

**Notes:**
- Public endpoint (no authentication required)
- Username must contain only lowercase letters, numbers, and underscores
- Useful for real-time validation during registration
- Rate limited to 20 requests

---

#### 3. Confirm Email

```http
POST /api/auth/email-confirm
Authorization: Bearer <confirmation_token>
Content-Type: application/json

{
  "confirmCode": "123456"
}
````

**Response (200):**

```json
{
    "success": true,
    "message": "Email confirmed successfully. You can now log in.",
    "messageAr": "تم تأكيد البريد الإلكتروني بنجاح. يمكنك الآن تسجيل الدخول."
}
```

**Notes:**

- `confirmationToken` is sent in the `Authorization` header as `Bearer <token>` (received from registration or resend-confirmation)
- `confirmCode` is the 6-digit code sent to the email
- Confirmation code expires after 15 minutes
- No authentication required (public endpoint)

---

#### 4. Resend Confirmation Code

```http
POST /api/auth/resend-confirmation
Content-Type: application/json

{
  "email": "john@example.com"
}
```

**Response (200):**

```json
{
    "success": true,
    "message": "Confirmation code resent successfully. Please check your email.",
    "messageAr": "تم إعادة إرسال رمز التأكيد بنجاح. يرجى التحقق من بريدك الإلكتروني.",
    "data": {
        "emailConfirmationToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
    }
}
```

**Notes:**

- Generates a new 6-digit confirmation code and sends it to the email
- Returns a new JWT confirmation token
- Only works for unconfirmed email addresses
- Rate limited to prevent abuse

---

#### 5. Login

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "password123"
}
```

**Response (200):**

```json
{
    "success": true,
    "message": "Login successful",
    "messageAr": "تم تسجيل الدخول بنجاح",
    "data": {
        "user": {
            "id": "507f1f77bcf86cd799439011",
            "firstName": "John",
            "lastName": "Doe",
            "userName": "johndoe",
            "email": "john@example.com",
            "phoneNumber": "+1234567890",
            "role": "user",
            "emailConfirmed": true,
            "isActive": true,
            "profilePicture": "/assets/images/profiles/default-user.png",
            "createdAt": "2026-01-18T10:00:00.000Z",
            "updatedAt": "2026-01-18T10:00:00.000Z"
        },
        "ownedOrAdminExhibitions": [
            "507f1f77bcf86cd799439012",
            "507f1f77bcf86cd799439013"
        ],
        "joinedPrivateExhibitions": [
            "507f1f77bcf86cd799439016",
            "507f1f77bcf86cd799439017"
        ],
        "projects": ["507f1f77bcf86cd799439014", "507f1f77bcf86cd799439015"],
        "tokens": {
            "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
            "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
        }
    }
}
```

**Notes:**

- Returns complete user information along with owned/admin exhibitions, joined private exhibitions, and projects
- Both `accessToken` and `refreshToken` are returned in the response body under `tokens` object
- `accessToken` is valid for 1 hour
- `refreshToken` is valid for 36 hours
- Client should securely store both tokens (e.g., localStorage, sessionStorage, or secure storage)
- Data is also cached in Redis for subsequent `/api/auth/me` requests

---

#### 6. Logout

```http
POST /api/auth/logout
```

**Response (200):**

```json
{
    "success": true,
    "message": "Logged out successfully",
    "messageAr": "تم تسجيل الخروج بنجاح"
}
```

**Notes:**

- Token cleanup should be handled on the client side
- Client should remove stored tokens (accessToken and refreshToken) from storage
- No server-side token invalidation is performed

- Clears the `refreshToken` HTTP-only cookie
- No authentication required (public endpoint)
- Client should also clear the access token from local storage/memory
- After logout, refresh token cannot be used to generate new access tokens

---

#### 7. Get Current User Profile

```http
GET /api/auth/me
Authorization: Bearer <access_token>
```

**Response (200):**

```json
{
    "success": true,
    "data": {
        "user": {
            "id": "507f1f77bcf86cd799439011",
            "firstName": "John",
            "lastName": "Doe",
            "userName": "johndoe",
            "email": "john@example.com",
            "phoneNumber": "+1234567890",
            "role": "user",
            "profilePicture": "/assets/images/profiles/default-user.png",
            "isEmailConfirmed": true,
            "isActive": true,
            "createdAt": "2026-01-18T10:00:00.000Z"
        },
        "ownedOrAdminExhibitions": [
            "507f1f77bcf86cd799439012",
            "507f1f77bcf86cd799439013"
        ],
        "joinedPrivateExhibitions": [
            "507f1f77bcf86cd799439016",
            "507f1f77bcf86cd799439017"
        ],
        "projects": ["507f1f77bcf86cd799439014", "507f1f77bcf86cd799439015"]
    }
}
```

**Notes:**

- `ownedOrAdminExhibitions`: Array of exhibition IDs where user is owner or admin
- `joinedPrivateExhibitions`: Array of private exhibition IDs where user is member
- `projects`: Array of project IDs where user is owner
- Data is cached in Redis for 100 minutes for performance
- Only active exhibitions and projects are included

---

#### 8. Update User Profile

```http
PUT /api/auth/me
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "firstName": "John",
  "lastName": "Smith",
  "userName": "johnsmith",
  "phoneNumber": "+1234567890"
}
```

**Response (200):**

```json
{
    "success": true,
    "message": "Profile updated successfully",
    "messageAr": "تم تحديث الملف الشخصي بنجاح",
    "data": {
        "firstName": "John",
        "lastName": "Smith",
        "userName": "johnsmith",
        "email": "john@example.com",
        "phoneNumber": "+1234567890",
        "profilePicture": "/assets/images/profiles/default-user.png",
        "role": "user",
        "isEmailConfirmed": true,
        "isActive": true
    }
}
```

---

#### 9. Update Profile Picture

```http
PATCH /api/auth/me/picture
Authorization: Bearer <access_token>
Content-Type: multipart/form-data

Form Data:
- profilePicture: [image file]
```

**Response (200):**

```json
{
    "success": true,
    "message": "Profile picture updated successfully",
    "messageAr": "تم تحديث صورة الملف الشخصي بنجاح",
    "data": {
        "profilePicture": "/assets/images/profiles/johndoe.jpg"
    }
}
```

**Notes:**

- Max file size: 5MB
- Allowed formats: JPEG, JPG, PNG, WEBP
- Old profile picture is automatically deleted (except default image)
- Profile picture filename is based on the user's username (e.g., `johndoe.jpg`)
- When username is updated via profile update, the profile picture is automatically renamed to match the new username

---

#### 10. Change Password

```http
PUT /api/auth/change-password
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "oldPassword": "password123",
  "newPassword": "newpassword123"
}
```

**Response (200):**

```json
{
    "success": true,
    "message": "Password changed successfully",
    "messageAr": "تم تغيير كلمة المرور بنجاح"
}
```

---

#### 11. Forgot Password

```http
POST /api/auth/forgot-password
Content-Type: application/json

{
  "email": "john@example.com"
}
```

**Response (200):**

```json
{
    "success": true,
    "message": "Reset code sent to your email",
    "messageAr": "تم إرسال بريد إعادة تعيين كلمة المرور",
    "data": {
        "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
    }
}
```

---

#### 12. Verify Reset Code

```http
POST /api/auth/verify-reset-code
Authorization: Bearer <reset_token>
Content-Type: application/json

{
  "resetCode": "123456"
}
```

**Response (200):**

```json
{
    "success": true,
    "message": "Reset code verified successfully",
    "messageAr": "تم التحقق من رمز إعادة التعيين بنجاح",
    "data": {
        "resetToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
    }
}
```

---

#### 11. Reset Password

````http
---

#### 13. Reset Password

```http
PUT /api/auth/reset-password
Authorization: Bearer <reset_token>
Content-Type: application/json

{
  "newPassword": "newpassword123",
  "confirmNewPassword": "newpassword123"
}
````

**Response (200):**

```json
{
    "success": true,
    "message": "Password reset successfully",
    "messageAr": "تمت إعادة تعيين كلمة المرور بنجاح"
}
```

---

#### 14. Check Token Expiration

```http
GET /api/auth/has-token-expired
Authorization: Bearer <access_token>
```

**Response (200):**

```json
{
    "success": true,
    "data": {
        "isExpired": false,
        "expiresAt": "2026-01-18T11:00:00.000Z"
    }
}
```

---

#### 15. Refresh Access Token

```http
POST /api/auth/refresh-token
Content-Type: application/json

{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Request Body:**

- `refreshToken` (string, required): The refresh token received during login

**Response (200):**

```json
{
    "success": true,
    "message": "Access token refreshed successfully",
    "messageAr": "تم تحديث رمز الوصول بنجاح",
    "data": {
        "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
    }
}
```

**Notes:**

- Refresh token must be sent in the request body
- Client should retrieve the stored refresh token and send it in the request
- Returns a new access token valid for 1 hour
- Refresh token remains valid for 36 hours from login
- Same refresh token can be reused until it expires

**Error Responses:**

- **400:** Refresh token is required
- **401:** Refresh token expired or invalid

---

### Platform Admins APIs

These endpoints are for managing Platform Admins:

#### 1. Get All Platform Admins

```http
GET /api/admins
Authorization: Bearer <access_token>
```

**Access:** Platform Owner or Platform Admin only

**Response (200):**

```json
{
    "success": true,
    "data": [
        {
            "id": "507f1f77bcf86cd799439013",
            "name": "Admin Name",
            "userName": "adminusername",
            "email": "admin@example.com",
            "role": "platform_admin",
            "profilePicture": "/assets/images/profiles/admin-789.jpg"
        }
    ]
}
```

---

#### 2. Get Platform Admin by Username

```http
GET /api/admins/:userName
Authorization: Bearer <access_token>
```

**Access:** Platform Owner or Platform Admin only

**Response (200):**

```json
{
    "success": true,
    "data": {
        "id": "507f1f77bcf86cd799439013",
        "name": "Admin Name",
        "userName": "adminusername",
        "email": "admin@example.com",
        "role": "platform_admin",
        "profilePicture": "/assets/images/profiles/admin-789.jpg"
    }
}
```

---

#### 3. Add Platform Admin

```http
POST /api/admins/
Authorization: Bearer <access_token>
```

**Body:**

```json
{
    "userName": "adminusername"
}
```

**Access:** Platform Owner only

**Response (201):**

```json
{
    "success": true,
    "data": {
        "id": "507f1f77bcf86cd799439013",
        "name": "Admin Name",
        "userName": "adminusername",
        "email": "admin@example.com",
        "role": "platform_admin",
        "profilePicture": "/assets/images/profiles/admin-789.jpg"
    }
}
```

---

#### 4. Delete Platform Admin

```http
DELETE /api/admins/
Authorization: Bearer <access_token>
```

**Body:**

```json
{
    "userName": "adminusername"
}
```

**Access:** Platform Owner only

**Response (200):**

```json
{
    "success": true,
    "message": "Admin deleted successfully",
    "messageAr": "تم حذف المسؤول بنجاح"
}
```

---

#### 5. Change Platform Owner

```http
PUT /api/admins/owner
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Body:**

```json
{
    "newOwnerUsername": "newowner",
    "password": "platform_owner_password"
}
```

**Access:** Platform Owner only

**Response (200):**

```json
{
    "success": true,
    "data": {
        "id": "507f1f77bcf86cd799439011",
        "firstName": "New",
        "lastName": "Owner",
        "userName": "newowner",
        "email": "newowner@example.com",
        "role": "platform_owner",
        "emailConfirmed": true,
        "isActive": true,
        "profilePicture": "/assets/images/profiles/newowner.jpg",
        "createdAt": "2026-01-15T10:30:00.000Z",
        "updatedAt": "2026-02-04T14:20:00.000Z"
    }
}
```

**Notes:**

- Requires the special platform owner password (created when first user registered)
- Current platform owner becomes a platform admin
- New owner receives a new platform owner password via email
- A new random platform owner password is generated and replaces the old one
- This operation is irreversible - use with caution
- Cache for both users is invalidated

**Error Responses:**

- **401:** Invalid platform owner password
- **403:** Only platform owner can change ownership
- **404:** New owner user not found

---

## 🏛️ Exhibition APIs

### Public Endpoints

#### 1. Get All Exhibitions

```http
GET /api/exhibitions?page=1&limit=10&search=tech&isActive=true
```

**Query Parameters:**

- `page` (default: 1)
- `limit` (default: 10, max: 100)
- `search` - Search by name or description
- `isActive` - Filter by active status

**Response (200):**

```json
{
    "success": true,
    "data": {
        "exhibitions": [
            {
                "id": "507f1f77bcf86cd799439011",
                "name": "Tech Exhibition 2026",
                "description": "Latest technology innovations",
                "coverImage": "/assets/images/exhibitions/507f/cover/cover-abc123.jpg",
                "startDate": "2026-02-01T00:00:00.000Z",
                "endDate": "2026-02-28T23:59:59.000Z",
                "registrationStartDate": "2026-01-15T00:00:00.000Z",
                "registrationEndDate": "2026-01-31T23:59:59.000Z",
                "isPrivate": false,
                "status": "APPROVED",
                "owner": {
                    "id": "507f1f77bcf86cd799439011",
                    "name": "John Doe",
                    "userName": "johndoe"
                },
                "viewCount": 150,
                "isExhibitionActive": true,
                "isRegistrationOpen": true,
                "createdAt": "2026-01-10T10:00:00.000Z"
            }
        ],
        "pagination": {
            "currentPage": 1,
            "totalPages": 5,
            "totalItems": 50,
            "itemsPerPage": 10,
            "hasNextPage": true,
            "hasPreviousPage": false
        }
    }
}
```

---

#### 2. Get Exhibition by ID

```http
GET /api/exhibitions/:id
```

**Access Rules:**

- **Public exhibitions:** Anyone can view
- **Private exhibitions:** Accessible by:
    - Exhibition owner
    - Exhibition admins
    - Exhibition members (must be added by owner/admin)
    - Platform admins (can access any exhibition)

**Response (200) - Public or Authorized Access:**

```json
{
    "success": true,
    "data": {
        "exhibition": {
            "id": "507f1f77bcf86cd799439011",
            "name": "Tech Exhibition 2026",
            "description": "Latest technology innovations",
            "coverImage": "/assets/images/exhibitions/507f/cover/cover-abc123.jpg",
            "images": [
                "/assets/images/exhibitions/507f/images/img-123-abc.jpg",
                "/assets/images/exhibitions/507f/images/img-456-def.jpg"
            ],
            "startDate": "2026-02-01T00:00:00.000Z",
            "endDate": "2026-02-28T23:59:59.000Z",
            "registrationStartDate": "2026-01-15T00:00:00.000Z",
            "registrationEndDate": "2026-01-31T23:59:59.000Z",
            "isPrivate": true,
            "owner": {
                "id": "507f1f77bcf86cd799439011",
                "name": "John Doe",
                "userName": "johndoe",
                "email": "john@example.com",
                "profilePicture": "/assets/images/profiles/john-123.jpg"
            },
            "viewCount": 151,
            "memberCount": 25,
            "adminCount": 3,
            "isExhibitionActive": true,
            "isRegistrationOpen": true,
            "status": "APPROVED",
            "createdAt": "2026-01-10T10:00:00.000Z",
            "updatedAt": "2026-01-18T10:00:00.000Z"
        }
    }
}
```

**Error Response (403) - Private Without Access:**

```json
{
    "success": false,
    "message": "This is a private exhibition. You must be added as a member to access it.",
    "messageAr": "هذا معرض خاص. يجب إضافتك كعضو للوصول إليه."
}
```

---

### Private Endpoints (Authenticated)

#### 3. Create Exhibition

```http
POST /api/exhibitions
Authorization: Bearer <access_token>
Content-Type: multipart/form-data

{
  "name": "Tech Exhibition 2026",
  "description": "Latest technology innovations",
  "startDate": "2026-02-01",
  "endDate": "2026-02-28",
  "registrationStartDate": "2026-01-15",
  "registrationEndDate": "2026-01-31",
  "isPrivate": true,       // Set to true for private exhibition
  "coverImage": <file>,    // Optional, single image (max 5MB)
  "images": [<file1>, <file2>]  // Optional, multiple images (max 10)
}
```

**Note:**

- For private exhibitions (`isPrivate: true`), only members added by owner/admin can access
- Use member management endpoints to add users to private exhibitions

**Response (201):**

```json
{
    "success": true,
    "message": "Exhibition created successfully. Waiting for platform admin approval.",
    "messageAr": "تم إنشاء المعرض بنجاح. في انتظار موافقة مدير المنصة.",
    "data": {
        "exhibition": {
            "id": "507f1f77bcf86cd799439011",
            "name": "Tech Exhibition 2026",
            "description": "Latest technology innovations",
            "coverImage": "/assets/images/exhibitions/507f/cover/cover-abc123.jpg",
            "images": [
                "/assets/images/exhibitions/507f/images/img-123-abc.jpg"
            ],
            "startDate": "2026-02-01T00:00:00.000Z",
            "endDate": "2026-02-28T23:59:59.000Z",
            "registrationStartDate": "2026-01-15T00:00:00.000Z",
            "registrationEndDate": "2026-01-31T23:59:59.000Z",
            "isPrivate": true,
            "status": "PENDING",
            "owner": {
                "id": "507f1f77bcf86cd799439011",
                "name": "John Doe",
                "userName": "johndoe",
                "email": "john@example.com"
            },
            "createdAt": "2026-01-18T10:00:00.000Z"
        }
    }
}
```

---

#### 4. Update Exhibition

```http
PUT /api/exhibitions/:id
Authorization: Bearer <access_token>
Content-Type: multipart/form-data

// All fields are optional
{
  "name": "Updated Exhibition Name",
  "description": "Updated description",
  "startDate": "2026-03-01",
  "endDate": "2026-03-31",
  "registrationStartDate": "2026-02-15",
  "registrationEndDate": "2026-02-28",
  "isPrivate": true,       // Changing to private auto-generates access code
  "coverImage": <file>,    // New cover image
  "images": [<file1>, <file2>]  // Additional images (appended)
}
```

**Note:**

- Changing `isPrivate` from `false` to `true` automatically generates a new access code
- Changing `isPrivate` from `true` to `false` automatically clears the access code
- Access code is managed automatically and cannot be manually set

````

**Access:** Owner or Admin only

**Response (200):**

```json
{
    "success": true,
    "message": "Exhibition updated successfully",
    "messageAr": "تم تحديث المعرض بنجاح",
    "data": {
        "exhibition": {
            "id": "507f1f77bcf86cd799439011",
            "name": "Updated Exhibition Name",
            "description": "Updated description",
            "coverImage": "/assets/images/exhibitions/507f/cover/cover-abc123.jpg",
            "images": [
                "/assets/images/exhibitions/507f/images/img-123-abc.jpg"
            ],
            "startDate": "2026-03-01T00:00:00.000Z",
            "endDate": "2026-03-31T23:59:59.000Z",
            "registrationStartDate": "2026-02-15T00:00:00.000Z",
            "registrationEndDate": "2026-02-28T23:59:59.000Z",
            "isPrivate": true,
            "status": "APPROVED",
            "owner": {
                "id": "507f1f77bcf86cd799439011",
                "name": "John Doe",
                "userName": "johndoe",
                "email": "john@example.com"
            },
            "createdAt": "2026-01-10T10:00:00.000Z",
            "updatedAt": "2026-01-18T10:00:00.000Z"
        }
    }
}
````

---

#### 5. Delete Exhibition

```http
DELETE /api/exhibitions/:id
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Access:** Exhibition Owner, Platform Admin, or Platform Owner

**Body (Optional):**

```json
{
    "deletionReason": "Reason for deletion (optional, triggers email notification to owner)"
}
```

**Note:** When platform managers (admin/owner) delete an exhibition they don't own, and a `deletionReason` is provided, an email notification will be sent to the exhibition owner.

**Response (200):**

```json
{
    "success": true,
    "message": "Exhibition deleted successfully",
    "messageAr": "تم حذف المعرض بنجاح",
    "data": {
        "deletedExhibition": {
            "id": "507f1f77bcf86cd799439011",
            "name": "Tech Exhibition 2026"
        }
    }
}
```

---

#### 6. Update Exhibition Cover Image

```http
PUT /api/exhibitions/:id/cover
Authorization: Bearer <access_token>
Content-Type: multipart/form-data
```

**Access:** Exhibition Owner or Admin

**Form Data:**

- `coverImage` (File, required) - New cover image file

**Response (200):**

```json
{
    "success": true,
    "message": "Cover image updated successfully",
    "messageAr": "تم تحديث صورة الغلاف بنجاح",
    "data": {
        "exhibition": {
            "id": "507f1f77bcf86cd799439011",
            "name": "Tech Exhibition 2026",
            "coverImage": "/assets/images/exhibitions/507f/cover/cover-abc123.jpg"
        }
    }
}
```

---

#### 7. Delete Exhibition Image

```http
DELETE /api/exhibitions/:id/images/:imageUrl
Authorization: Bearer <access_token>
```

**Access:** Owner or Admin

**Note:** URL encode the `imageUrl` parameter

**Response (200):**

```json
{
    "success": true,
    "message": "Image deleted successfully",
    "messageAr": "تم حذف الصورة بنجاح",
    "data": {
        "exhibition": {
            "id": "507f1f77bcf86cd799439011",
            "images": [
                "/assets/images/exhibitions/507f/images/img-456-def.jpg"
            ],
            "totalImages": 1
        }
    }
}
```

---

#### 8. Check Exhibition Access (Private) - DEPRECATED

**⚠️ This endpoint is deprecated and has been removed.**

For private exhibition access, use member management endpoints:

- `POST /api/exhibitions/:id/members` - Add member by username (Owner/Admin only)
- `GET /api/exhibitions/:id/members` - View exhibition members

---

#### 9. Get My Exhibitions

```http
GET /api/exhibitions/my-exhibitions?page=1&limit=10&role=owner
Authorization: Bearer <access_token>
```

**Query Parameters:**

- `page` (default: 1)
- `limit` (default: 10)
- `role` - Filter by role: `owner`, `admin`, `member` (optional)

**Response (200):**

```json
{
    "success": true,
    "data": {
        "exhibitions": [
            {
                "id": "507f1f77bcf86cd799439011",
                "name": "Tech Exhibition 2026",
                "description": "Latest technology innovations",
                "coverImage": "/assets/images/exhibitions/507f/cover/cover-abc123.jpg",
                "startDate": "2026-02-01T00:00:00.000Z",
                "endDate": "2026-02-28T23:59:59.000Z",
                "isPrivate": false,
                "status": "APPROVED",
                "userRole": "owner", // User's role in this exhibition
                "owner": {
                    "id": "507f1f77bcf86cd799439011",
                    "name": "John Doe",
                    "userName": "johndoe"
                },
                "memberCount": 25,
                "adminCount": 3,
                "isExhibitionActive": true,
                "isRegistrationOpen": true,
                "createdAt": "2026-01-10T10:00:00.000Z"
            }
        ],
        "pagination": {
            "currentPage": 1,
            "totalPages": 2,
            "totalItems": 15,
            "itemsPerPage": 10,
            "hasNextPage": true,
            "hasPreviousPage": false
        }
    }
}
```

---

### Member Management

#### 9. Add Member by Username

```http
POST /api/exhibitions/:id/members
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "userName": "janedoe"
}
```

**Access:** Owner or Admin

**Validation:**

- Exhibition must be approved (status: APPROVED)
- User must exist with the provided username
- User cannot be the exhibition owner
- User cannot already be an admin
- User cannot already be a member

**Response (200):**

```json
{
    "success": true,
    "message": "Member added successfully",
    "messageAr": "تمت إضافة العضو بنجاح",
    "data": {
        "member": {
            "id": "507f1f77bcf86cd799439012",
            "name": "Jane Doe",
            "userName": "janedoe",
            "email": "jane@example.com",
            "profilePicture": "/assets/images/profiles/jane-456.jpg"
        },
        "exhibition": {
            "id": "507f1f77bcf86cd799439011",
            "name": "Tech Exhibition 2026",
            "memberCount": 26
        }
    }
}
```

---

#### 10. Remove Member

```http
DELETE /api/exhibitions/:id/members
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "userName": "janedoe"
}
```

**Access:** Owner or Admin

**Response (200):**

```json
{
    "success": true,
    "message": "Member removed successfully",
    "messageAr": "تمت إزالة العضو بنجاح",
    "data": {
        "exhibition": {
            "id": "507f1f77bcf86cd799439011",
            "name": "Tech Exhibition 2026",
            "memberCount": 25
        }
    }
}
```

---

#### 11. Get Exhibition Members

```http
GET /api/exhibitions/:id/members
Authorization: Bearer <access_token>
```

**Access:** Owner, Admin, or Member

**Response (200):**

```json
{
    "success": true,
    "data": {
        "exhibition": {
            "id": "507f1f77bcf86cd799439011",
            "name": "Tech Exhibition 2026"
        },
        "members": [
            {
                "id": "507f1f77bcf86cd799439012",
                "name": "Jane Doe",
                "userName": "janedoe",
                "email": "jane@example.com",
                "profilePicture": "/assets/images/profiles/jane-456.jpg"
            }
        ],
        "totalMembers": 25
    }
}
```

---

### Admin Management

#### 12. Add Admin by Username

```http
POST /api/exhibitions/:id/admins
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "userName": "bobsmith"
}
```

**Access:** Owner only

**Response (200):**

```json
{
    "success": true,
    "message": "Admin added successfully",
    "messageAr": "تمت إضافة المسؤول بنجاح",
    "data": {
        "admin": {
            "id": "507f1f77bcf86cd799439013",
            "name": "Bob Smith",
            "userName": "bobsmith",
            "email": "bob@example.com",
            "profilePicture": "/assets/images/profiles/bob-789.jpg"
        },
        "exhibition": {
            "id": "507f1f77bcf86cd799439011",
            "name": "Tech Exhibition 2026",
            "adminCount": 4,
            "memberCount": 24
        }
    }
}
```

**Note:** If the user was a member, they will be removed from members and added as admin.

---

#### 13. Remove Admin

```http
DELETE /api/exhibitions/:id/admins/
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "userName": "bobsmith"
}
```

**Access:** Owner only

**Response (200):**

```json
{
    "success": true,
    "message": "Admin removed successfully",
    "messageAr": "تمت إزالة المسؤول بنجاح",
    "data": {
        "exhibition": {
            "id": "507f1f77bcf86cd799439011",
            "name": "Tech Exhibition 2026",
            "adminCount": 3
        }
    }
}
```

---

#### 14. Get Exhibition Admins

```http
GET /api/exhibitions/:id/admins
Authorization: Bearer <access_token>
```

**Access:** Owner, Admin, or Member

**Response (200):**

```json
{
    "success": true,
    "data": {
        "exhibition": {
            "id": "507f1f77bcf86cd799439011",
            "name": "Tech Exhibition 2026"
        },
        "owner": {
            "id": "507f1f77bcf86cd799439011",
            "name": "John Doe",
            "userName": "johndoe",
            "email": "john@example.com",
            "profilePicture": "/assets/images/profiles/john-123.jpg"
        },
        "admins": [
            {
                "id": "507f1f77bcf86cd799439013",
                "name": "Bob Smith",
                "userName": "bobsmith",
                "email": "bob@example.com",
                "profilePicture": "/assets/images/profiles/bob-789.jpg"
            }
        ],
        "totalAdmins": 3
    }
}
```

---

### Platform Admin Endpoints

#### 15. Get Pending Exhibitions

```http
GET /api/exhibitions/pending?page=1&limit=10
Authorization: Bearer <access_token>
```

**Access:** Platform Admin or Owner only

**Response (200):**

```json
{
    "success": true,
    "data": {
        "exhibitions": [
            {
                "id": "507f1f77bcf86cd799439014",
                "name": "Science Exhibition 2026",
                "description": "Latest science discoveries",
                "coverImage": "/assets/images/exhibitions/507f2/cover/cover-xyz789.jpg",
                "startDate": "2026-03-01T00:00:00.000Z",
                "endDate": "2026-03-31T23:59:59.000Z",
                "isPrivate": false,
                "owner": {
                    "id": "507f1f77bcf86cd799439015",
                    "name": "Alice Johnson",
                    "userName": "alicejohnson",
                    "email": "alice@example.com"
                },
                "createdAt": "2026-01-17T10:00:00.000Z"
            }
        ],
        "pagination": {
            "currentPage": 1,
            "totalPages": 1,
            "totalItems": 5,
            "itemsPerPage": 10,
            "hasNextPage": false,
            "hasPreviousPage": false
        }
    }
}
```

---

#### 16. Approve Exhibition

```http
PUT /api/exhibitions/:id/approve
Authorization: Bearer <access_token>
```

**Access:** Platform Admin or Owner only

**Response (200):**

```json
{
    "success": true,
    "message": "Exhibition approved successfully",
    "messageAr": "تمت الموافقة على المعرض بنجاح",
    "data": {
        "exhibition": {
            "id": "507f1f77bcf86cd799439014",
            "name": "Science Exhibition 2026",
            "status": "APPROVED",
            "owner": {
                "id": "507f1f77bcf86cd799439015",
                "name": "Alice Johnson",
                "userName": "alicejohnson",
                "email": "alice@example.com"
            }
        }
    }
}
```

---

#### 17. Reject Exhibition

```http
PUT /api/exhibitions/:id/reject
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "reason": "Content does not meet guidelines"  // Optional
}
```

**Access:** Platform Admin or Owner only

**Response (200):**

```json
{
    "success": true,
    "message": "Exhibition rejected successfully",
    "messageAr": "تم رفض المعرض بنجاح",
    "data": {
        "exhibition": {
            "id": "507f1f77bcf86cd799439014",
            "name": "Science Exhibition 2026",
            "status": "REJECTED",
            "rejectionReason": "Content does not meet guidelines",
            "owner": {
                "id": "507f1f77bcf86cd799439015",
                "name": "Alice Johnson",
                "userName": "alicejohnson",
                "email": "alice@example.com"
            }
        }
    }
}
```

---

#### 18. Add Images to Exhibition

```http
POST /api/exhibitions/:id/images
Authorization: Bearer <access_token>
Content-Type: multipart/form-data

Form Data:
- images: [image file 1]
- images: [image file 2]
- images: [image file 3]
```

**Access:** Exhibition Owner or Admins only

**Response (200):**

```json
{
    "success": true,
    "message": "3 images added to exhibition successfully",
    "messageAr": "تمت إضافة الصور بنجاح",
    "data": {
        "exhibitionId": "507f1f77bcf86cd799439014",
        "exhibitionName": "Science Exhibition 2026",
        "addedImages": [
            "/assets/images/exhibitions/507f1f77bcf86cd799439014/images/img-1737393600000-abc123.jpg",
            "/assets/images/exhibitions/507f1f77bcf86cd799439014/images/img-1737393600001-def456.jpg",
            "/assets/images/exhibitions/507f1f77bcf86cd799439014/images/img-1737393600002-ghi789.jpg"
        ],
        "totalImages": 3,
        "maxImagesAllowed": 10
    }
}
```

**Notes:**

- Max 10 images total per exhibition
- Max file size: 5MB per image
- Allowed formats: JPEG, JPG, PNG, WEBP
- Multiple images can be uploaded at once
- Returns error if total images exceed 10

---

## 🎨 Project APIs

Projects are submissions within exhibitions. Each project belongs to an exhibition and has an owner and optional team members.

### Public Endpoints

#### 1. Get All Approved Projects in Exhibition

```http
GET /api/exhibitions/:exhibitionId/projects?page=1&limit=10&category=Tech&search=AI&sortBy=voteCount&order=desc
```

**Query Parameters:**

- `page` (default: 1)
- `limit` (default: 10, max: 100)
- `category` - Filter by category
- `search` - Full-text search on title, description, category
- `sortBy` - Sort field: `createdAt`, `voteCount`, `viewCount` (default: createdAt)
- `order` - Sort order: `asc`, `desc` (default: desc)

**Description:** Returns all approved and active projects for the specified exhibition only.

**Response (200):**

```json
{
    "success": true,
    "data": [
        {
            "id": "507f1f77bcf86cd799439020",
            "_id": "507f1f77bcf86cd799439020",
            "title": "AI-Powered Smart Home",
            "description": "An intelligent home automation system using machine learning",
            "coverImage": "/assets/images/projects/507f11/507f20/cover/cover-abc123.jpg",
            "images": [
                "/assets/images/projects/507f11/507f20/images/img-123-abc.jpg"
            ],
            "exhibition": "507f1f77bcf86cd799439011",
            "owner": {
                "_id": "507f1f77bcf86cd799439012",
                "userName": "janedoe",
                "email": "jane@example.com"
            },
            "teamMembers": [
                {
                    "_id": "507f1f77bcf86cd799439013",
                    "userName": "bobsmith",
                    "email": "bob@example.com"
                }
            ],
            "status": "APPROVED",
            "category": "Tech",
            "tags": ["AI", "IoT", "Smart Home"],
            "viewCount": 150,
            "voteCount": 45,
            "externalLinks": [
                {
                    "title": "Project Website",
                    "url": "https://smarthome-ai.com"
                }
            ],
            "isActive": true,
            "createdAt": "2026-01-15T10:00:00.000Z",
            "updatedAt": "2026-01-18T10:00:00.000Z"
        }
    ],
    "pagination": {
        "current": 1,
        "total": 5,
        "count": 10,
        "totalProjects": 45
    }
}
```

---

#### 2. Get Project by ID

```http
GET /api/exhibitions/:exhibitionId/projects/:projectId
```

**Access:**

- Public for approved projects
- Private for owner/team members/exhibition admins for pending/rejected projects

**Response (200):**

```json
{
    "success": true,
    "data": {
        "id": "507f1f77bcf86cd799439020",
        "_id": "507f1f77bcf86cd799439020",
        "title": "AI-Powered Smart Home",
        "description": "An intelligent home automation system using machine learning...",
        "coverImage": "/assets/images/projects/507f11/507f20/cover/cover-abc123.jpg",
        "images": [
            "/assets/images/projects/507f11/507f20/images/img-123-abc.jpg",
            "/assets/images/projects/507f11/507f20/images/img-456-def.jpg"
        ],
        "exhibition": {
            "_id": "507f1f77bcf86cd799439011",
            "name": "Tech Exhibition 2026",
            "status": "APPROVED"
        },
        "owner": {
            "_id": "507f1f77bcf86cd799439012",
            "userName": "janedoe",
            "email": "jane@example.com"
        },
        "teamMembers": [
            {
                "_id": "507f1f77bcf86cd799439013",
                "userName": "bobsmith",
                "email": "bob@example.com"
            }
        ],
        "status": "APPROVED",
        "category": "Tech",
        "tags": ["AI", "IoT", "Smart Home"],
        "viewCount": 151,
        "voteCount": 45,
        "externalLinks": [
            {
                "title": "Project Website",
                "url": "https://smarthome-ai.com",
                "_id": "507f1f77bcf86cd799439021"
            }
        ],
        "isActive": true,
        "createdAt": "2026-01-15T10:00:00.000Z",
        "updatedAt": "2026-01-18T10:00:00.000Z"
    }
}
```

**Note:** View count is incremented for approved projects only.

---

### Private Endpoints (Authenticated)

#### 3. Create Project

```http
POST /api/exhibitions/:exhibitionId/projects
Authorization: Bearer <access_token>
Content-Type: multipart/form-data

{
  "title": "AI-Powered Smart Home",
  "description": "An intelligent home automation system...",
  "category": "Tech",
  "tags": ["AI", "IoT", "Smart Home"],  // Optional, max 5
  "teamMembers": ["مهند فؤاد كاظم", "أحمد علي"],  // Optional, array of full names, max 10
  "externalLinks": [                     // Optional, max 10
    {
      "title": "Project Website",
      "url": "https://smarthome-ai.com"
    }
  ],
  "coverImage": <file>,                 // Optional, single image (max 5MB)
  "images": [<file1>, <file2>]          // Optional, multiple images (max 15)
}
```

**Validations:**

- Exhibition must be approved
- User must be a member if exhibition is private
- Registration period must be active
- Title: 5-150 characters
- Description: 20-5000 characters
- Category: max 50 characters
- Each tag: max 50 characters

**Response (201):**

```json
{
    "success": true,
    "message": "Project created successfully - pending approval",
    "messageAr": "تم إنشاء المشروع بنجاح - في انتظار الموافقة",
    "data": {
        "id": "507f1f77bcf86cd799439020",
        "_id": "507f1f77bcf86cd799439020",
        "title": "AI-Powered Smart Home",
        "description": "An intelligent home automation system...",
        "coverImage": "/assets/images/projects/507f11/507f20/cover/cover-abc123.jpg",
        "images": [
            "/assets/images/projects/507f11/507f20/images/img-123-abc.jpg"
        ],
        "exhibition": "507f1f77bcf86cd799439011",
        "owner": {
            "_id": "507f1f77bcf86cd799439012",
            "userName": "janedoe",
            "email": "jane@example.com",
            "phoneNumber": "+1234567890"
        },
        "teamMembers": ["مهند فؤاد كاظم"],
        "status": "PENDING",
        "category": "Tech",
        "tags": ["AI", "IoT", "Smart Home"],
        "viewCount": 0,
        "voteCount": 0,
        "externalLinks": [
            {
                "title": "Project Website",
                "url": "https://smarthome-ai.com",
                "_id": "507f1f77bcf86cd799439021"
            }
        ],
        "isActive": true,
        "createdAt": "2026-01-18T10:00:00.000Z",
        "updatedAt": "2026-01-18T10:00:00.000Z"
    }
}
```

---

#### 4. Update Project

```http
PUT /api/exhibitions/:exhibitionId/projects/:projectId
Authorization: Bearer <access_token>
Content-Type: multipart/form-data

// All fields are optional
{
  "title": "Updated Title",
  "description": "Updated description...",
  "category": "Technology",

  "tags": {
    "add": ["AI", "Machine Learning"],           // Add new tags
    "edit": [                                      // Edit existing tags
      { "old": "ML", "new": "Machine Learning" }
    ],
    "remove": ["OldTag"]                          // Remove tags
  },

  "externalLinks": {
    "add": [                                      // Add new links
      {
        "title": "GitHub Repository",
        "url": "https://github.com/project"
      }
    ],
    "edit": [                                     // Edit existing links
      {
        "old": "https://old-link.com",
        "new": {
          "title": "New Title",
          "url": "https://new-link.com"
        }
      }
    ],
    "remove": ["https://link-to-remove.com"]    // Remove links by URL
  },

  "teamMembers": {
    "add": ["Ali Hassan", "Sara Mohammed"],     // Add new members
    "edit": [                                     // Edit existing names
      { "old": "Ahmed", "new": "Ahmed Al-Ali" }
    ],
    "remove": ["Omar Khalid"]                    // Remove members
  },

  "coverImage": <file>,                 // New cover image
  "images": [<file1>, <file2>]          // Additional images (max total 15)
}
```

**Access:** Owner only

**Important Notes:**

- All arrays (`add`, `edit`, `remove`) are optional and can be empty
- Tags: Max 5 tags, each max 50 characters
- External Links: Max 10 links, title max 50 chars, URL max 500 chars
- Team Members: Max 10 members
- Duplicate detection is case-insensitive
- Operations are executed in order: Remove → Edit → Add

**Response (200):**

```json
{
    "success": true,
    "message": "Project updated successfully",
    "messageAr": "تم تحديث المشروع بنجاح",
    "data": {
        "id": "507f1f77bcf86cd799439020",
        "_id": "507f1f77bcf86cd799439020",
        "title": "Updated Title",
        "tags": ["AI", "Machine Learning"],
        "externalLinks": [
            {
                "title": "GitHub Repository",
                "url": "https://github.com/project"
            }
        ],
        "teamMembers": ["Ali Hassan", "Sara Mohammed"],
        "updatedAt": "2026-01-27T11:00:00.000Z"
    }
}
```

**Note:** Uploading new images will add them to existing ones (up to 15 total).

---

#### 5. Delete Project

```http
DELETE /api/exhibitions/:exhibitionId/projects/:projectId
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Access:** Project Owner, Exhibition Admin, or Exhibition Owner

**Body (Optional):**

```json
{
    "deletionReason": "Reason for deletion (optional, triggers email notification to owner)"
}
```

**Note:** When exhibition admins/owners delete a project they don't own, and a `deletionReason` is provided, an email notification will be sent to the project owner.

**Response (200):**

```json
{
    "success": true,
    "message": "Project deleted successfully",
    "messageAr": "تم حذف المشروع بنجاح"
}
```

---

#### 6. Get My Projects

```http
GET /api/exhibitions/projects/my-projects?page=1&limit=10&status=APPROVED
Authorization: Bearer <access_token>
```

**Query Parameters:**

- `page` (default: 1)
- `limit` (default: 10)
- `status` - Filter by status: `PENDING`, `APPROVED`, `REJECTED` (optional)

**Description:** Returns all projects where user is Owner across all exhibitions.

**Response (200):**

```json
{
    "success": true,
    "data": [
        {
            "id": "507f1f77bcf86cd799439020",
            "_id": "507f1f77bcf86cd799439020",
            "title": "AI-Powered Smart Home",
            "description": "An intelligent home automation system...",
            "coverImage": "/assets/images/projects/507f11/507f20/cover/cover-abc123.jpg",
            "images": [],
            "exhibition": {
                "_id": "507f1f77bcf86cd799439011",
                "name": "Tech Exhibition 2026",
                "status": "APPROVED"
            },
            "owner": {
                "_id": "507f1f77bcf86cd799439012",
                "userName": "janedoe",
                "firstName": "Jane",
                "lastName": "Doe",
                "email": "jane@example.com",
                "profilePicture": "/assets/images/profiles/janedoe.jpg"
            },
            "teamMembers": ["مهند فؤاد كاظم", "أحمد علي"],
            "status": "APPROVED",
            "category": "Tech",
            "tags": ["AI"],
            "viewCount": 150,
            "voteCount": 45,
            "externalLinks": [],
            "isActive": true,
            "createdAt": "2026-01-15T10:00:00.000Z",
            "updatedAt": "2026-01-18T10:00:00.000Z"
        }
    ],
    "pagination": {
        "current": 1,
        "total": 3,
        "count": 8,
        "totalProjects": 8
    }
}
```

---

### Team Management

#### 7. Add Team Member

```http
POST /api/exhibitions/:exhibitionId/projects/:projectId/team
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "name": "مهند فؤاد كاظم"
}
```

**Access:** Owner only

**Validations:**

- Name is required
- Name is not already in the team
- Team members limit: max 10

**Response (200):**

```json
{
    "success": true,
    "message": "Team member added successfully",
    "messageAr": "تمت إضافة عضو الفريق بنجاح",
    "data": {
        "id": "507f1f77bcf86cd799439020",
        "_id": "507f1f77bcf86cd799439020",
        "title": "AI-Powered Smart Home",
        "teamMembers": ["مهند فؤاد كاظم"]
        // ... rest of project data
    }
}
```

---

#### 8. Remove Team Member

```http
DELETE /api/exhibitions/:exhibitionId/projects/:projectId/team
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "name": "مهند فؤاد كاظم"
}
```

**Access:** Owner only

**Response (200):**

```json
{
    "success": true,
    "message": "Team member removed successfully",
    "messageAr": "تمت إزالة عضو الفريق بنجاح",
    "data": {
        "id": "507f1f77bcf86cd799439020",
        "_id": "507f1f77bcf86cd799439020",
        "title": "AI-Powered Smart Home",
        "teamMembers": []
        // ... rest of project data
    }
}
```

---

### Project Approval (Exhibition Admins)

#### 9. Approve Project

```http
PUT /api/exhibitions/:exhibitionId/projects/:projectId/approve
Authorization: Bearer <access_token>
```

**Access:** Exhibition Owner or Admins only

**Validations:**

- Project must belong to the exhibition
- Only pending projects can be approved

**Response (200):**

```json
{
    "success": true,
    "message": "Project approved successfully",
    "messageAr": "تمت الموافقة على المشروع بنجاح",
    "data": {
        "id": "507f1f77bcf86cd799439020",
        "_id": "507f1f77bcf86cd799439020",
        "title": "AI-Powered Smart Home",
        "status": "APPROVED",
        "rejectionReason": null,
        "owner": {
            "_id": "507f1f77bcf86cd799439012",
            "userName": "janedoe",
            "email": "jane@example.com"
        }
        // ... rest of project data
    }
}
```

---

#### 10. Reject Project

```http
PUT /api/exhibitions/:exhibitionId/projects/:projectId/reject
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "rejectionReason": "Project does not meet exhibition guidelines"
}
```

**Access:** Exhibition Owner or Admins only

**Response (200):**

```json
{
    "success": true,
    "message": "Project rejected",
    "messageAr": "تم رفض المشروع",
    "data": {
        "id": "507f1f77bcf86cd799439020",
        "_id": "507f1f77bcf86cd799439020",
        "title": "AI-Powered Smart Home",
        "status": "REJECTED",
        "rejectionReason": "Project does not meet exhibition guidelines",
        "owner": {
            "_id": "507f1f77bcf86cd799439012",
            "userName": "janedoe",
            "email": "jane@example.com"
        }
        // ... rest of project data
    }
}
```

---

#### 11. Get Pending Projects (Admin Only)

```http
GET /api/exhibitions/:exhibitionId/projects/pending?page=1&limit=10
Authorization: Bearer <access_token>
```

**Access:** Exhibition Owner or Admins only

**Query Parameters:**

- `page` (default: 1)
- `limit` (default: 10, max: 100)

**Response (200):**

```json
{
    "success": true,
    "message": "Pending projects fetched successfully",
    "messageAr": "تم جلب المشاريع المعلقة بنجاح",
    "data": {
        "exhibitionId": "507f1f77bcf86cd799439011",
        "exhibitionName": "Tech Expo 2026",
        "projects": [
            {
                "_id": "507f1f77bcf86cd799439020",
                "title": "AI-Powered Smart Home",
                "description": "An intelligent home automation system using machine learning",
                "coverImage": "/assets/images/projects/507f11/507f20/cover/cover-abc123.jpg",
                "images": [
                    "/assets/images/projects/507f11/507f20/images/img-123-abc.jpg"
                ],
                "exhibition": "507f1f77bcf86cd799439011",
                "owner": {
                    "_id": "507f1f77bcf86cd799439012",
                    "userName": "janedoe",
                    "firstName": "Jane",
                    "lastName": "Doe",
                    "email": "jane@example.com",
                    "profilePicture": "/assets/images/profiles/janedoe.jpg"
                },
                "teamMembers": [
                    {
                        "_id": "507f1f77bcf86cd799439013",
                        "userName": "bobsmith",
                        "firstName": "Bob",
                        "lastName": "Smith",
                        "email": "bob@example.com",
                        "profilePicture": "/assets/images/profiles/bobsmith.jpg"
                    }
                ],
                "status": "PENDING",
                "category": "Tech",
                "tags": ["AI", "IoT", "Smart Home"],
                "viewCount": 0,
                "voteCount": 0,
                "externalLinks": [
                    {
                        "title": "Project Website",
                        "url": "https://smarthome-ai.com"
                    }
                ],
                "isActive": true,
                "createdAt": "2026-01-15T10:00:00.000Z",
                "updatedAt": "2026-01-18T10:00:00.000Z"
            }
        ],
        "pagination": {
            "currentPage": 1,
            "totalPages": 1,
            "totalPendingProjects": 5,
            "projectsPerPage": 10,
            "hasNextPage": false,
            "hasPreviousPage": false
        }
    }
}
```

**Notes:**

- Only returns projects with "PENDING" status
- Only exhibition owner or admins can view pending projects
- Sorted by creation date (newest first)

---

#### 12. Add Images to Project

```http
POST /api/exhibitions/:exhibitionId/projects/:projectId/images
Authorization: Bearer <access_token>
Content-Type: multipart/form-data

Form Data:
- images: [image file 1]
- images: [image file 2]
- images: [image file 3]
```

**Access:** Project Owner or Team Members only

**Response (200):**

```json
{
    "success": true,
    "message": "3 images added to project successfully",
    "messageAr": "تمت إضافة الصور بنجاح",
    "data": {
        "projectId": "507f1f77bcf86cd799439020",
        "projectTitle": "AI-Powered Smart Home",
        "exhibitionId": "507f1f77bcf86cd799439011",
        "addedImages": [
            "/assets/images/projects/507f11/507f20/images/img-1737393600000-abc123.jpg",
            "/assets/images/projects/507f11/507f20/images/img-1737393600001-def456.jpg",
            "/assets/images/projects/507f11/507f20/images/img-1737393600002-ghi789.jpg"
        ],
        "totalImages": 3,
        "maxImagesAllowed": 10
    }
}
```

**Notes:**

- Max 10 images total per project
- Max file size: 5MB per image
- Allowed formats: JPEG, JPG, PNG, WEBP
- Multiple images can be uploaded at once
- Only project owner and team members can add images
- Returns error if total images exceed 10

---

#### 13. Update Project Cover Image

```http
PUT /api/exhibitions/:exhibitionId/projects/:projectId/cover
Authorization: Bearer <access_token>
Content-Type: multipart/form-data
```

**Access:** Project Owner only

**Form Data:**

- `coverImage` (File, required) - New cover image file

**Response (200):**

```json
{
    "success": true,
    "message": "Cover image updated successfully",
    "messageAr": "تم تحديث صورة الغلاف بنجاح",
    "data": {
        "project": {
            "id": "507f1f77bcf86cd799439020",
            "title": "AI-Powered Smart Home",
            "coverImage": "/assets/images/projects/507f11/507f20/cover/cover-abc123.jpg"
        }
    }
}
```

---

#### 14. Delete Image from Project

```http
DELETE /api/exhibitions/:exhibitionId/projects/:projectId/images
Authorization: Bearer <access_token>
Content-Type: application/json

{
    "imagePath": "/assets/images/projects/507f11/507f20/images/img-1737393600000-abc123.jpg"
}
```

**Access:** Project Owner only

**Response (200):**

```json
{
    "success": true,
    "message": "Image deleted successfully",
    "messageAr": "تم حذف الصورة بنجاح",
    "data": {
        "images": [
            "/assets/images/projects/507f11/507f20/images/img-1737393600001-def456.jpg",
            "/assets/images/projects/507f11/507f20/images/img-1737393600002-ghi789.jpg"
        ],
        "totalImages": 2
    }
}
```

**Notes:**

- Only project owner can delete images
- Deletes both database record and physical file from server
- Image path must match exactly
- Returns error if image not found in project
- Automatically clears cache after deletion

---

#### 15. Get Project QR Code

```http
GET /api/exhibitions/:exhibitionId/projects/:projectId/qrcode
```

**Access:** Public

**Description:** Generates or retrieves a QR code for the project. The QR code contains a link to view the project details in the frontend application.

**Response (200):**

```json
{
    "success": true,
    "data": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAASwAAAEsCAYAAAB5fY51..."
}
```

**Error Response (404):**

```json
{
    "success": false,
    "message": "Project not found",
    "messageAr": "المشروع غير موجود"
}
```

**Notes:**

- Returns QR code as base64 data URL (PNG image)
- Can be displayed directly in HTML: `<img src="{data}" alt="QR Code" />`
- QR code links to: `{APP_URL}/exhibitions/{exhibitionId}/{projectId}`
- Error correction level: High (H) - allows ~30% damage recovery
- Rate limited to 50 requests per 15 minutes
- Public endpoint - no authentication required

**Example Frontend Usage:**

````jsx
// React example
<img src={qrCodeData} alt="Project QR Code" width="200" height="200" />

---

#### 16. Get Project Tags

```http
GET /api/exhibitions/:exhibitionId/projects/:projectId/tags
````

**Access:** Public

**Response (200):**

```json
{
    "success": true,
    "data": {
        "tags": ["AI", "Machine Learning", "Computer Vision"]
    }
}
```

**Notes:**

- Cached with project data for better performance
- Returns empty array if no tags
- Public endpoint - no authentication required
- Rate limited to 100 requests per 15 minutes

---

#### 17. Get Project External Links

```http
GET /api/exhibitions/:exhibitionId/projects/:projectId/external-links
```

**Access:** Public

**Response (200):**

```json
{
    "success": true,
    "data": {
        "externalLinks": [
            {
                "title": "GitHub Repository",
                "url": "https://github.com/username/project"
            },
            {
                "title": "Live Demo",
                "url": "https://demo.example.com"
            }
        ]
    }
}
```

**Notes:**

- Cached with project data for better performance
- Returns empty array if no external links
- Public endpoint - no authentication required
- Rate limited to 100 requests per 15 minutes

---

#### 18. Get Project Team Members

```http
GET /api/exhibitions/:exhibitionId/projects/:projectId/members
```

**Access:** Public

**Response (200):**

```json
{
    "success": true,
    "data": {
        "teamMembers": ["Ahmed Ali", "Sara Mohammed", "Khalid Hassan"]
    }
}
```

**Notes:**

- Cached with project data for better performance
- Returns empty array if no team members
- Public endpoint - no authentication required
- Rate limited to 100 requests per 15 minutes

---

#### 19. Get Project Arrays Data (Combined)

```http
GET /api/exhibitions/:exhibitionId/projects/:projectId/arrays-data
```

**Access:** Public

**Description:** Returns all array-type data (tags, external links, and team members) in a single request. This endpoint is more efficient than calling each endpoint separately.

**Response (200):**

```json
{
    "success": true,
    "data": {
        "tags": ["AI", "Machine Learning", "Computer Vision"],
        "externalLinks": [
            {
                "title": "GitHub Repository",
                "url": "https://github.com/username/project"
            },
            {
                "title": "Live Demo",
                "url": "https://demo.example.com"
            }
        ],
        "teamMembers": ["Ahmed Ali", "Sara Mohammed", "Khalid Hassan"]
    }
}
```

**Notes:**

- Cached with project data for better performance
- More efficient than calling each endpoint separately (reduces 3 API calls to 1)
- Returns empty arrays for missing data
- Public endpoint - no authentication required
- Rate limited to 100 requests per 15 minutes

**Example Frontend Usage:**

```jsx
// Fetch all arrays data at once
const response = await fetch(
    `/api/exhibitions/${exhibitionId}/projects/${projectId}/arrays-data`,
);
const { data } = await response.json();
const { tags, externalLinks, teamMembers } = data;
```

---

## �️ Votes APIs

### Overview

Users can vote for approved projects within exhibitions they are members of. **Each user can vote only once per exhibition** (for one project only, cannot vote for multiple projects in the same exhibition).

### Public Endpoints

#### 1. Get Project Votes

```http
GET /api/exhibitions/:exhibitionId/projects/:projectId/votes
Authorization: Bearer <access_token> (optional for public exhibitions)
```

**Access:** Public for public exhibitions, Members for private exhibitions

**Response (200):**

```json
{
    "success": true,
    "data": {
        "projectId": "507f1f77bcf86cd799439020",
        "voteCount": 42,
        "hasVotedForThisProject": true,
        "hasVotedInExhibition": true
    }
}
```

**Note:**

- `hasVotedForThisProject`: `true` if user voted for this specific project
- `hasVotedInExhibition`: `true` if user voted for any project in this exhibition
- Both fields are only returned if user is authenticated.

---

### Private Endpoints

#### 2. Cast Vote

```http
POST /api/exhibitions/:exhibitionId/projects/:projectId/votes
Authorization: Bearer <access_token>
```

**Access:**

- Public exhibitions: Any authenticated user
- Private exhibitions: Members, Admins, or Owner only

**Validation:**

- Project must be approved
- For private exhibitions: User must be member/admin/owner
- User can only vote once per exhibition (cannot vote for multiple projects)

**Response (201):**

```json
{
    "success": true,
    "message": "Vote cast successfully",
    "messageAr": "تم تسجيل التصويت بنجاح",
    "data": {
        "vote": {
            "_id": "507f1f77bcf86cd799439030",
            "votedAt": "2026-01-20T12:00:00.000Z"
        },
        "voteCount": 43
    }
}
```

**Error Responses:**

```json
// Already voted in this exhibition
{
    "success": false,
    "message": "You have already voted for another project in this exhibition",
    "messageAr": "لقد قمت بالفعل بالتصويت لمشروع آخر في هذا المعرض"
}
```

```json
// Not a member
{
    "success": false,
    "message": "Only exhibition members can vote",
    "messageAr": "فقط أعضاء المعرض يمكنهم التصويت"
}
```

```json
// Project not approved
{
    "success": false,
    "message": "Only approved projects can receive votes",
    "messageAr": "فقط المشاريع المعتمدة يمكن أن تحصل على تصويت"
}
```

---

#### 3. Remove Vote

```http
DELETE /api/exhibitions/:exhibitionId/projects/:projectId/votes
Authorization: Bearer <access_token>
```

**Access:** User who cast the vote

**Response (200):**

```json
{
    "success": true,
    "message": "Vote removed successfully",
    "messageAr": "تمت إزالة التصويت بنجاح",
    "data": {
        "voteCount": 42
    }
}
```

**Error Response:**

```json
{
    "success": false,
    "message": "You have not voted for this project",
    "messageAr": "لم تقم بالتصويت لهذا المشروع"
}
```

---

## 📊 Statistics APIs

### 1. Exhibition Statistics

```http
GET /api/exhibitions/:exhibitionId/statistics
Authorization: Bearer <access_token>
```

**Access:** Exhibition Owner or Admins

**Response (200):**

```json
{
    "success": true,
    "data": {
        "exhibition": {
            "id": "507f1f77bcf86cd799439011",
            "name": "Tech Exhibition 2026"
        },
        "projects": {
            "total": 25,
            "approved": 20,
            "pending": 3,
            "rejected": 2
        },
        "engagement": {
            "totalVotes": 150,
            "totalMembers": 45,
            "totalAdmins": 3
        },
        "topProjects": [
            {
                "_id": "507f1f77bcf86cd799439020",
                "title": "AI Project",
                "coverImage": "/assets/images/projects/...",
                "voteCount": 42,
                "viewCount": 320,
                "owner": {
                    "_id": "507f1f77bcf86cd799439012",
                    "firstName": "Jane",
                    "lastName": "Doe",
                    "userName": "janedoe",
                    "profilePicture": "/assets/images/profiles/jane.jpg"
                }
            }
        ]
    }
}
```

---

### 2. Project Statistics

```http
GET /api/exhibitions/:exhibitionId/projects/:projectId/statistics
Authorization: Bearer <access_token>
```

**Access:** Exhibition Owner/Admins or Project Owner/Team

**Response (200):**

```json
{
    "success": true,
    "data": {
        "project": {
            "id": "507f1f77bcf86cd799439020",
            "title": "AI Project",
            "status": "APPROVED",
            "owner": {
                "_id": "507f1f77bcf86cd799439012",
                "firstName": "Jane",
                "lastName": "Doe",
                "userName": "janedoe",
                "profilePicture": "/assets/images/profiles/jane.jpg"
            },
            "teamMembers": []
        },
        "stats": {
            "voteCount": 42,
            "viewCount": 320,
            "rank": 1,
            "totalApprovedProjects": 20
        }
    }
}
```

---

### 3. Platform Statistics

```http
GET /api/statistics/platform
Authorization: Bearer <access_token>
```

**Access:** Platform Admin or Owner only

**Response (200):**

```json
{
    "success": true,
    "data": {
        "users": {
            "total": 500,
            "active": 450,
            "confirmed": 480
        },
        "exhibitions": {
            "total": 50,
            "approved": 40,
            "pending": 5,
            "rejected": 5,
            "public": 30,
            "private": 10
        },
        "projects": {
            "total": 250,
            "approved": 200,
            "pending": 30,
            "rejected": 20
        },
        "engagement": {
            "totalVotes": 5000,
            "totalViews": 25000
        },
        "topExhibitionsByProjects": [
            {
                "_id": "507f1f77bcf86cd799439011",
                "name": "Tech Exhibition 2026",
                "coverImage": "/assets/images/exhibitions/...",
                "projectCount": 25
            }
        ],
        "topProjectsByVotes": [
            {
                "_id": "507f1f77bcf86cd799439020",
                "title": "AI Project",
                "coverImage": "/assets/images/projects/...",
                "voteCount": 42,
                "exhibition": {
                    "_id": "507f1f77bcf86cd799439011",
                    "name": "Tech Exhibition 2026"
                }
            }
        ]
    }
}
```

---

## �📦 Data Models

### User Model

```javascript
{
  firstName: String,           // required, 2-50 chars
  lastName: String,            // required, 2-50 chars
  userName: String,            // required, unique, 3-30 chars, alphanumeric + underscore
  email: String,               // required, unique, valid email
  password: String,            // required, hashed, min 8 chars
  phoneNumber: String,         // optional, 10-15 digits
  role: String,                // user | platform_admin | platform_owner
  profilePicture: String,      // default: /assets/images/default-user.png
  isEmailConfirmed: Boolean,   // default: false
  confirmationCode: String,    // 6-digit code
  confirmationCodeExpires: Date,
  resetCode: String,
  resetCodeExpires: Date,
  isActive: Boolean,           // default: true
  createdAt: Date,
  updatedAt: Date
}
```

---

### Exhibition Model

```javascript
{
  name: String,                      // required, 5-100 chars
  description: String,               // required, 20-2000 chars
  coverImage: String,                // default: /assets/images/default-exhibition.png
  images: [String],                  // max 10 images
  startDate: Date,                   // required, must be in future
  endDate: Date,                     // required, after startDate
  registrationStartDate: Date,       // required
  registrationEndDate: Date,         // required, must end before/at exhibition start
  isPrivate: Boolean,                // default: false
  owner: ObjectId,                   // ref: User
  admins: [ObjectId],                // ref: User
  members: [ObjectId],               // ref: User
  status: String,                    // PENDING | APPROVED | REJECTED | ARCHIVED
  viewCount: Number,                 // default: 0
  isActive: Boolean,                 // default: true
  createdAt: Date,
  updatedAt: Date
}
```

**Methods:**

- `isExhibitionActive()` - Check if exhibition is currently running
- `isRegistrationOpen()` - Check if registration period is open
- `isOwner(userId)` - Check if user is owner
- `isAdmin(userId)` - Check if user is admin
- `isMember(userId)` - Check if user is member
- `canManage(userId)` - Check if user can manage (owner or admin)
- `addAdmin(userId)` - Add admin (removes from members if present)
- `removeAdmin(userId)` - Remove admin
- `addMember(userId)` - Add member
- `removeMember(userId)` - Remove member

---

### Project Model

```javascript
{
  title: String,                   // required, 5-150 chars
  description: String,             // required, 20-5000 chars
  coverImage: String,              // default: /assets/images/default-project.png
  images: [String],                // max 15 images
  exhibition: ObjectId,            // required, ref: Exhibition
  owner: ObjectId,                 // required, ref: User
  teamMembers: [ObjectId],         // ref: User, max 10
  status: String,                  // PENDING | APPROVED | REJECTED
  category: String,                // max 50 chars
  tags: [String],                  // max 5 tags, each max 50 chars
  viewCount: Number,               // default: 0
  voteCount: Number,               // default: 0
  externalLinks: [{               // max 10 links
    title: String,                 // max 50 chars
    url: String,                   // max 500 chars, valid URL
  }],
  rejectionReason: String,         // max 500 chars
  isActive: Boolean,               // default: true
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes:**

- Exhibition + Status (compound)
- Owner + Status (compound)
- Status + createdAt (compound)
- Exhibition + VoteCount (for top projects)
- Text index on Title + Description + Category (for search)

**Methods:**

- `isOwner(userId)` - Check if user is project owner
- `isTeamMember(userId)` - Check if user is team member
- `canEdit(userId)` - Check if user can edit (owner or team member)
- `addTeamMember(userId)` - Add team member
- `removeTeamMember(userId)` - Remove team member

**Pre-save Hooks:**

- Enforce max 10 team members
- Enforce max 5 tags
- Enforce max 15 images
- Enforce max 10 external links

---

### Vote Model

```javascript
{
  user: ObjectId,                  // required, ref: User
  project: ObjectId,               // required, ref: Project
  exhibition: ObjectId,            // required, ref: Exhibition
  votedAt: Date,                   // default: Date.now
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes:**

- Project + User (compound, unique) - Prevent duplicate votes
- Project (for vote counting)
- User (for user's votes)

**Static Methods:**

- `getVoteCount(projectId)` - Get total votes for a project
- `hasUserVoted(projectId, userId)` - Check if user voted for project

---

## ⚠️ Error Handling

### Standard Error Response

```json
{
    "success": false,
    "message": "Error description",
    "errors": [
        {
            "field": "Email",
            "message": "Email is already registered"
        }
    ]
}
```

### Common HTTP Status Codes

- `200` - Success
- `201` - Created
- `400` - Bad Request (validation error)
- `401` - Unauthorized (missing/invalid token)
- `403` - Forbidden (insufficient permissions)
- `404` - Not Found
- `429` - Too Many Requests (rate limit)
- `500` - Internal Server Error

---

## 📤 File Upload

### Supported File Types

- Images: `jpg`, `jpeg`, `png`, `gif`, `webp`

### Size Limits

- **Single File:** 5MB
- **Exhibition Images:** Max 10 per exhibition
- **Project Images:** Max 15 per project

### Upload Endpoints

- **Profile Picture:** Disk storage → `/assets/images/profiles/`
- **Exhibition Media:** Memory → Processed → `/assets/images/exhibitions/{id}/`
    - Cover: `/exhibitions/{id}/cover/cover-{hash}.jpg`
    - Gallery: `/exhibitions/{id}/images/img-{timestamp}-{hash}.jpg`
- **Project Media:** Memory → Processed → `/assets/images/projects/{exhibitionId}/{projectId}/`
    - Cover: `/projects/{exhibitionId}/{projectId}/cover/cover-{hash}.jpg`
    - Gallery: `/projects/{exhibitionId}/{projectId}/images/img-{timestamp}-{hash}.jpg`

### Example

````http
POST /api/exhibitions
Content-Type: multipart/form-data

FormData:
  - name: "Tech Exhibition"
  - description: "..."
  - coverImage: <file>
  - images: [<file1>, <file2>]

```http
POST /api/exhibitions/:exhibitionId/projects
Content-Type: multipart/form-data

FormData:
  - title: "AI Project"
  - description: "..."
  - category: "Tech"
  - coverImage: <file>
  - images: [<file1>, <file2>, <file3>]
```
````

---

## 🔒 Security Features

1. **Password Hashing:** bcrypt with 10 salt rounds
2. **JWT Tokens:** Signed with secret keys
3. **Rate Limiting:** Configurable per endpoint
4. **Input Sanitization:** All inputs sanitized
5. **Validation:** express-validator on all inputs
6. **CORS:** Configured for production
7. **Helmet:** Security headers

---

- **Images:** Max 15, 5MB eachs

---

## 📝 Validation Rules

### Exhibition Fields

- **name:** 5-100 characters
- **description:** 20-2000 characters
- **Dates:** ISO 8601 format
- **Images:** Max 10, 5MB each

### Project Fields

- **title:** 5-150 characters
- **description:** 20-5000 characters
- **category:** Max 50 characters
- **tags:** Max 5 tags, each max 50 characters
- **externalLinks:** Max 10 links
    - title: Max 50 characters
    - url: Max 500 characters, valid URL format
- **teamMembers:** Max 10 members
- **images:** Max 15, 5MB each

---

## 🚧 Work In Progress

### Coming Soon

- **Statistics** (0%)
    - Exhibition Statistics
    - Project Statistics
    - Platform Statistics

---

## 📊 API Summary

- **Auth:** 14 endpoints (Added: Check Username Availability, Resend Confirmation Code)
- **Exhibitions:** 18 endpoints (Added: Add Images to Exhibition)
- **Projects:** 13 endpoints (Added: Get Pending Projects, Add Images to Project, Delete Image from Project)
- **Votes:** 3 endpoints
- **Statistics:** 3 endpoints
- **Total:** 51 endpoints

---

**Last Updated:** January 22, 2026  
**API Version:** 1.0.0  
**Backend Progress:** 100%

---

## 📝 Recent Updates & Changes

### **IMPORTANT: Breaking Changes - Field Naming Convention**

**All API fields have been updated from PascalCase to camelCase for consistency and JavaScript best practices.**

**Changed Fields Examples:**

- `FirstName` → `firstName`
- `LastName` → `lastName`
- `UserName` → `userName`
- `Email` → `email`
- `Password` → `password`
- `PhoneNumber` → `phoneNumber`
- `ProfilePicture` → `profilePicture`
- `IsActive` → `isActive`
- Exhibition fields: `Name` → `name`, `Description` → `description`, etc.
- Project fields: `Title` → `title`, `Description` → `description`, etc.
- Vote fields: `VotedAt` → `votedAt`

**This applies to:**

- ✅ All request body fields
- ✅ All response JSON fields
- ✅ All query parameters
- ✅ All route parameters (userName instead of username)
- ✅ All database model fields

**Frontend Impact:**

- Update all API request payloads to use camelCase
- Update all response data parsing to use camelCase
- Update all form field names to match new convention

---

### **IMPORTANT: Token Handling Changes**

**All Token Authentication Methods Updated to use Authorization Header:**

#### 1. Refresh Token

**OLD (Not Working):**

```http
POST /api/auth/refresh-token
Refresh-Token: <refresh_token>
```

**NEW (Current Implementation):**

```http
POST /api/auth/refresh-token
Authorization: Bearer <refresh_token>
```

#### 2. Email Confirmation Token

**OLD (Not Working):**

```http
POST /api/auth/email-confirm
Content-Type: application/json
{
  "confirmationToken": "eyJ...",
  "confirmCode": "123456"
}
```

**NEW (Current Implementation):**

```http
POST /api/auth/email-confirm
Authorization: Bearer <confirmation_token>
Content-Type: application/json
{
  "confirmCode": "123456"
}
```

#### 3. Password Reset Token (Verify & Reset)

**OLD (Not Working):**

```http
POST /api/auth/verify-reset-code
Content-Type: application/json
{
  "token": "eyJ...",
  "resetCode": "123456"
}

PUT /api/auth/reset-password
Content-Type: application/json
{
  "token": "eyJ...",
  "newPassword": "...",
  "confirmNewPassword": "..."
}
```

**NEW (Current Implementation):**

```http
POST /api/auth/verify-reset-code
Authorization: Bearer <reset_token>
Content-Type: application/json
{
  "resetCode": "123456"
}

PUT /api/auth/reset-password
Authorization: Bearer <reset_token>
Content-Type: application/json
{
  "newPassword": "...",
  "confirmNewPassword": "..."
}
```

**Why the changes:**

- **Unified authentication** - all tokens (access, refresh, confirmation, reset) use the same `Authorization: Bearer <token>` header format
- **Better compatibility** with standard HTTP clients and frameworks
- **Easier to implement** in frontend applications - one header for all token types
- **More secure** and follows OAuth 2.0 and industry best practices
- **Cleaner API design** - separates authentication (header) from data (body)

**Frontend Impact:**

- ✅ Access Token: `Authorization: Bearer <access_token>`
- ✅ Refresh Token: `Authorization: Bearer <refresh_token>`
- ✅ Confirmation Token: `Authorization: Bearer <confirmation_token>`
- ✅ Reset Token: `Authorization: Bearer <reset_token>`
- All tokens now use the same header format for consistency

---

### New Features (Latest)

#### 1. Enhanced Email Confirmation System (JWT Token + Code)

- **Dual Authentication**: Uses JWT token + 6-digit confirmation code for email verification
- **Token-Based User Identification**: JWT token contains userId and email, expires in 24 hours
- **Numeric Confirmation Code**: 6-digit code sent via email, expires in 15 minutes
- **Resend Functionality**: New API to resend confirmation code with email only
- **Security Benefits**:
    - JWT token identifies the user without exposing userId directly
    - Confirmation code provides additional verification layer
    - No need for authentication middleware on confirmation endpoints
    - Prevents email enumeration attacks

**How it works:**

1. User registers → Receives JWT token in response + 6-digit code via email
2. User submits token + code to confirm email
3. If code expires, user can request new code using email address
4. New JWT token generated with each code resend

#### 2. Enhanced Profile Picture System

- **Username-Based Filenames**: Profile pictures are now saved with the username as the filename (e.g., `johndoe.jpg`)
- **Auto-Rename on Username Change**: When a user updates their username, the profile picture file is automatically renamed to match the new username
- **Benefits**:
    - Easier file management
    - Consistent naming convention
    - Automatic cleanup of old filenames

#### 3. New API Endpoints (4 Added)

**Auth APIs:**

- **Resend Confirmation Code** (`POST /api/auth/resend-confirmation`)
    - Accepts email address only
    - Generates new 6-digit code and JWT token
    - Rate limited to prevent abuse
    - Only works for unconfirmed accounts

**Exhibition APIs:**

- **Add Images to Exhibition** (`POST /api/exhibitions/:id/images`)
    - Upload multiple images to an exhibition (max 10 total)
    - Owner or Admin access only
    - Supports batch upload

**Project APIs:**

- **Get Pending Projects** (`GET /api/exhibitions/:exhibitionId/projects/pending`)
    - Admin-only endpoint to view all pending projects in an exhibition
    - Includes pagination support
    - Sorted by creation date (newest first)

- **Add Images to Project** (`POST /api/exhibitions/:exhibitionId/projects/:projectId/images`)
    - Upload multiple images to a project (max 10 total)
    - Owner or Team Member access only
    - Supports batch upload

- **Delete Image from Project** (`DELETE /api/exhibitions/:exhibitionId/projects/:projectId/images`)
    - Delete specific image from project by image path
    - Owner only access
    - Deletes both database record and physical file
    - Automatically clears cache

#### 4. Bug Fixes & Improvements

- **Authentication System**:
    - Fixed refresh token handling (moved from headers to request body)
    - First user automatically confirmed as `platform_owner`
    - Enhanced user role compatibility (both `Role` and `role` fields)
    - Removed IP/UserAgent validation for better Postman testing
    - Enhanced email confirmation with JWT token system

- **Project System**:
    - Fixed Tags and ExternalLinks parsing from JSON strings in formdata
    - Fixed pre-save middleware error handling (changed from `next()` to `throw`)
    - Enhanced project status validation

- **Vote System**:
    - Fixed import statement for PROJECT_STATUS constants
    - Direct usage of status constants instead of nested objects

#### 5. Postman Collection

- Created comprehensive Postman Collection with all 49 APIs
- Auto-save tokens (accessToken, refreshToken, emailConfirmationToken)
- Auto-save IDs (userId, exhibitionId, projectId)
- Pre-filled test data for all endpoints
- Organized into 5 folders: Auth, Exhibition, Project, Votes, Statistics
