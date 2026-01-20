# Expomunity Backend API Documentation

## 📋 Table of Contents

- [Overview](#overview)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Authentication](#authentication)
- [API Endpoints](#api-endpoints)
    - [Auth APIs](#auth-apis)
    - [Exhibition APIs](#exhibition-apis)
- [Data Models](#data-models)
- [Error Handling](#error-handling)
- [File Upload](#file-upload)

---

## 🎯 Overview

Expomunity is a platform for managing exhibitions, projects, and votes. Users can create exhibitions (public or private), manage members and admins, and track engagement.

**Base URL:** `http://localhost:5000/api`

**Current Progress:**

- ✅ Auth System (100%)
- ✅ Exhibition Management (95%)
- ⏳ Projects Module (0%)
- ⏳ Votes System (0%)
- ⏳ Statistics (0%)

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
- **Refresh Token:** Valid for 36 hours, sent in `Refresh-Token` header
- **Reset Token:** Valid for 30 minutes (password reset only)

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
  "FirstName": "John",
  "LastName": "Doe",
  "UserName": "johndoe",
  "Email": "john@example.com",
  "Password": "password123",
  "ConfirmPassword": "password123",
  "PhoneNumber": "+1234567890" // optional
}
```

**Response (201):**

```json
{
    "success": true,
    "message": "Account created successfully. Please check your email to confirm your account.",
    "data": {
        "user": {
            "id": "507f1f77bcf86cd799439011",
            "firstName": "John",
            "lastName": "Doe",
            "userName": "johndoe",
            "email": "john@example.com",
            "role": "user"
        },
        "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
        "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
    }
}
```

---

#### 2. Confirm Email

```http
POST /api/auth/email-confirm
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "ConfirmCode": "123456"
}
```

**Response (200):**

```json
{
    "success": true,
    "message": "Email confirmed successfully"
}
```

---

#### 3. Login

```http
POST /api/auth/login
Content-Type: application/json

{
  "Email": "john@example.com",
  "Password": "password123"
}
```

**Response (200):**

```json
{
    "success": true,
    "message": "Login successful",
    "data": {
        "user": {
            "id": "507f1f77bcf86cd799439011",
            "firstName": "John",
            "lastName": "Doe",
            "userName": "johndoe",
            "email": "john@example.com",
            "role": "user",
            "isEmailConfirmed": true
        },
        "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
        "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
    }
}
```

---

#### 4. Get Current User Profile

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
        }
    }
}
```

---

#### 5. Update User Profile

```http
PUT /api/auth/me
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "FirstName": "John",
  "LastName": "Smith",
  "UserName": "johnsmith",
  "PhoneNumber": "+1234567890"
}
```

**Response (200):**

```json
{
    "success": true,
    "message": "Profile updated successfully",
    "data": {
        "FirstName": "John",
        "LastName": "Smith",
        "UserName": "johnsmith",
        "Email": "john@example.com",
        "PhoneNumber": "+1234567890",
        "ProfilePicture": "/assets/images/profiles/default-user.png",
        "Role": "user",
        "EmailConfirmed": true,
        "IsActive": true
    }
}
```

---

#### 6. Update Profile Picture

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
    "data": {
        "profilePicture": "/assets/images/profiles/1737393600000-abc123def456.jpg"
    }
}
```

**Notes:**
- Max file size: 5MB
- Allowed formats: JPEG, JPG, PNG, WEBP
- Old profile picture is automatically deleted (except default image)

---

#### 7. Change Password

```http
PUT /api/auth/change-password
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "OldPassword": "password123",
  "NewPassword": "newpassword123"
}
```

**Response (200):**

```json
{
    "success": true,
    "message": "Password changed successfully"
}
```

---

#### 8. Forgot Password

```http
POST /api/auth/forgot-password
Content-Type: application/json

{
  "Email": "john@example.com"
}
```

**Response (200):**

```json
{
    "success": true,
    "message": "Reset code sent to your email",
    "data": {
        "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
    }
}
```

---

#### 9. Verify Reset Code

```http
POST /api/auth/verify-reset-code
Content-Type: application/json

{
  "Token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "ResetCode": "123456"
}
```

**Response (200):**

```json
{
    "success": true,
    "message": "Reset code verified successfully",
    "data": {
        "resetToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
    }
}
```

---

#### 10. Reset Password

```http
PUT /api/auth/reset-password
Content-Type: application/json

{
  "Token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "NewPassword": "newpassword123",
  "ConfirmNewPassword": "newpassword123"
}
```

**Response (200):**

```json
{
    "success": true,
    "message": "Password reset successfully"
}
```

---

#### 11. Check Token Expiration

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

#### 12. Refresh Access Token

```http
POST /api/auth/refresh-token
Refresh-Token: <refresh_token>
```

**Response (200):**

```json
{
    "success": true,
    "message": "Token refreshed successfully",
    "data": {
        "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
    }
}
```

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

**Response (200):**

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
            "isPrivate": false,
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
            "createdAt": "2026-01-10T10:00:00.000Z",
            "updatedAt": "2026-01-18T10:00:00.000Z"
        }
    }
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
  "Name": "Tech Exhibition 2026",
  "Description": "Latest technology innovations",
  "StartDate": "2026-02-01",
  "EndDate": "2026-02-28",
  "RegistrationStartDate": "2026-01-15",
  "RegistrationEndDate": "2026-01-31",
  "IsPrivate": false,
  "AccessCode": "TECH2026",  // Required if IsPrivate is true
  "coverImage": <file>,      // Optional, single image (max 5MB)
  "images": [<file1>, <file2>]  // Optional, multiple images (max 10)
}
```

**Response (201):**

```json
{
    "success": true,
    "message": "Exhibition created successfully. Waiting for platform admin approval.",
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
            "isPrivate": false,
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
  "Name": "Updated Exhibition Name",
  "Description": "Updated description",
  "StartDate": "2026-03-01",
  "EndDate": "2026-03-31",
  "RegistrationStartDate": "2026-02-15",
  "RegistrationEndDate": "2026-02-28",
  "IsPrivate": true,
  "AccessCode": "UPDATED2026",
  "coverImage": <file>,      // New cover image
  "images": [<file1>, <file2>]  // Additional images (appended)
}
```

**Access:** Owner or Admin only

**Response (200):**

```json
{
    "success": true,
    "message": "Exhibition updated successfully",
    "data": {
        "exhibition": {
            "id": "507f1f77bcf86cd799439011",
            "name": "Updated Exhibition Name",
            // ... rest of exhibition data
            "updatedAt": "2026-01-18T11:00:00.000Z"
        }
    }
}
```

---

#### 5. Delete Exhibition

```http
DELETE /api/exhibitions/:id
Authorization: Bearer <access_token>
```

**Access:** Owner only

**Response (200):**

```json
{
    "success": true,
    "message": "Exhibition deleted successfully",
    "data": {
        "deletedExhibition": {
            "id": "507f1f77bcf86cd799439011",
            "name": "Tech Exhibition 2026"
        }
    }
}
```

---

#### 6. Delete Exhibition Image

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

#### 7. Check Exhibition Access (Private)

```http
POST /api/exhibitions/check-access
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "accessCode": "TECH2026"
}
```

**Response (200):**

```json
{
    "success": true,
    "message": "Access granted",
    "data": {
        "exhibition": {
            "id": "507f1f77bcf86cd799439011",
            "name": "Tech Exhibition 2026",
            "description": "Latest technology innovations",
            "coverImage": "/assets/images/exhibitions/507f/cover/cover-abc123.jpg",
            "startDate": "2026-02-01T00:00:00.000Z",
            "endDate": "2026-02-28T23:59:59.000Z",
            "owner": {
                "id": "507f1f77bcf86cd799439011",
                "name": "John Doe",
                "userName": "johndoe",
                "profilePicture": "/assets/images/profiles/john-123.jpg"
            },
            "userRole": "member", // owner, admin, or member
            "memberCount": 25,
            "adminCount": 3,
            "isExhibitionActive": true,
            "isRegistrationOpen": true
        }
    }
}
```

**Error Response (403):**

```json
{
    "success": false,
    "message": "You must be added as a member by an admin to access this exhibition"
}
```

---

#### 8. Get My Exhibitions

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
  "username": "janedoe"
}
```

**Access:** Owner or Admin

**Response (200):**

```json
{
    "success": true,
    "message": "Member added successfully",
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
DELETE /api/exhibitions/:id/members/:memberId
Authorization: Bearer <access_token>
```

**Access:** Owner or Admin

**Response (200):**

```json
{
    "success": true,
    "message": "Member removed successfully",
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
  "username": "bobsmith"
}
```

**Access:** Owner only

**Response (200):**

```json
{
    "success": true,
    "message": "Admin added successfully",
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
DELETE /api/exhibitions/:id/admins/:adminId
Authorization: Bearer <access_token>
```

**Access:** Owner only

**Response (200):**

```json
{
    "success": true,
    "message": "Admin removed successfully",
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

## 📦 Data Models

### User Model

```javascript
{
  FirstName: String,           // required, 2-50 chars
  LastName: String,            // required, 2-50 chars
  UserName: String,            // required, unique, 3-30 chars, alphanumeric + underscore
  Email: String,               // required, unique, valid email
  Password: String,            // required, hashed, min 8 chars
  PhoneNumber: String,         // optional, 10-15 digits
  Role: String,                // user | platform_admin | platform_owner
  ProfilePicture: String,      // default: /assets/images/default-user.png
  IsEmailConfirmed: Boolean,   // default: false
  ConfirmationCode: String,    // 6-digit code
  ConfirmationCodeExpires: Date,
  ResetCode: String,
  ResetCodeExpires: Date,
  IsActive: Boolean,           // default: true
  createdAt: Date,
  updatedAt: Date
}
```

---

### Exhibition Model

```javascript
{
  Name: String,                      // required, 5-100 chars
  Description: String,               // required, 20-2000 chars
  CoverImage: String,                // default: /assets/images/default-exhibition.png
  Images: [String],                  // max 10 images
  StartDate: Date,                   // required, must be in future
  EndDate: Date,                     // required, after StartDate
  RegistrationStartDate: Date,       // required
  RegistrationEndDate: Date,         // required, must end before/at exhibition start
  IsPrivate: Boolean,                // default: false
  AccessCode: String,                // required if IsPrivate is true, 6-20 chars
  Owner: ObjectId,                   // ref: User
  Admins: [ObjectId],                // ref: User
  Members: [ObjectId],               // ref: User
  Status: String,                    // PENDING | APPROVED | REJECTED | ARCHIVED
  ViewCount: Number,                 // default: 0
  IsActive: Boolean,                 // default: true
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
- **Total per Exhibition:** 10 images

### Upload Endpoints

- **Profile Picture:** Disk storage → `/assets/images/profiles/`
- **Exhibition Media:** Memory → Processed → `/assets/images/exhibitions/{id}/`
    - Cover: `/exhibitions/{id}/cover/cover-{hash}.jpg`
    - Gallery: `/exhibitions/{id}/images/img-{timestamp}-{hash}.jpg`

### Example

```http
POST /api/exhibitions
Content-Type: multipart/form-data

FormData:
  - Name: "Tech Exhibition"
  - Description: "..."
  - coverImage: <file>
  - images: [<file1>, <file2>]
```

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

## 📝 Validation Rules

### Exhibition Fields

- **Name:** 5-100 characters
- **Description:** 20-2000 characters
- **AccessCode:** 6-20 characters (if private)
- **Dates:** ISO 8601 format
- **Images:** Max 10, 5MB each

### User Fields

- **FirstName/LastName:** 2-50 characters
- **UserName:** 3-30 characters, alphanumeric + underscore
- **Email:** Valid email format
- **Password:** Minimum 8 characters
- **PhoneNumber:** 10-15 digits

---

## 🚧 Work In Progress

### Coming Soon

- **Projects Module** (30%)
    - Create/Update/Delete Projects
    - Project Approval System
    - Project Images
- **Votes System** (10%)
    - Vote for Projects
    - Vote Counting
    - Prevent Duplicate Votes
- **Statistics** (5%)
    - Visit Tracking
    - Analytics Dashboard
    - Export Reports

---

## 📞 Support

For issues or questions:

- Create an issue in the repository
- Contact: dev@expomunity.com

---

**Last Updated:** January 18, 2026  
**API Version:** 1.0.0  
**Backend Progress:** 42%
