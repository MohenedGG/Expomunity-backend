# API Testing Examples

## Base URL

```
http://localhost:5000/api
```

## Postman Collection Structure

### 1. Register User

**POST** `/auth/register`

```json
{
    "FirstName": "Ahmed",
    "LastName": "Ali",
    "UserName": "ahmedali",
    "Email": "ahmed@example.com",
    "Password": "Pass@123",
    "ConfirmPassword": "Pass@123",
    "PhoneNumber": "+9647801234567"
}
```

**Expected Response:** 201 Created

```json
{
    "success": true,
    "message": "Account created successfully. Please check your email for confirmation code.",
    "data": {
        "userId": "65a1b2c3d4e5f6g7h8i9j0",
        "email": "ahmed@example.com",
        "firstName": "Ahmed",
        "lastName": "Ali",
        "userName": "ahmedali"
    }
}
```

---

### 2. Email Confirmation

**POST** `/auth/email-confirm`

**Headers:**

```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Body:**

```json
{
    "ConfirmCode": "123456"
}
```

**Expected Response:** 200 OK

```json
{
    "success": true,
    "message": "Email confirmed successfully. You can now log in."
}
```

---

### 3. Login

**POST** `/auth/login`

```json
{
    "Email": "ahmed@example.com",
    "Password": "Pass@123"
}
```

**Expected Response:** 200 OK

```json
{
    "success": true,
    "message": "Login successful",
    "data": {
        "user": {
            "id": "65a1b2c3d4e5f6g7h8i9j0",
            "firstName": "Ahmed",
            "lastName": "Ali",
            "userName": "ahmedali",
            "email": "ahmed@example.com",
            "phoneNumber": "+9647801234567",
            "role": "user",
            "emailConfirmed": true
        },
        "tokens": {
            "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
            "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
        }
    }
}
```

---

### 4. Get Current User

**GET** `/auth/me`

**Headers:**

```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Expected Response:** 200 OK

```json
{
    "success": true,
    "data": {
        "user": {
            "id": "65a1b2c3d4e5f6g7h8i9j0",
            "firstName": "Ahmed",
            "lastName": "Ali",
            "userName": "ahmedali",
            "email": "ahmed@example.com",
            "phoneNumber": "+9647801234567",
            "role": "user",
            "emailConfirmed": true,
            "isActive": true,
            "createdAt": "2025-01-15T10:30:00.000Z",
            "updatedAt": "2025-01-15T10:35:00.000Z"
        }
    }
}
```

---

### 5. Change Password

**PUT** `/auth/change-password`

**Headers:**

```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Body:**

```json
{
    "OldPassword": "Pass@123",
    "NewPassword": "NewPass@456"
}
```

**Expected Response:** 200 OK

```json
{
    "success": true,
    "message": "Password changed successfully"
}
```

---

### 6. Forgot Password

**POST** `/auth/forgot-password`

```json
{
    "Email": "ahmed@example.com"
}
```

**Expected Response:** 200 OK

```json
{
    "success": true,
    "message": "Password reset code sent to your email",
    "data": {
        "token": "abc123def456ghi789jkl012mno345pqr678stu901vwx234yz"
    }
}
```

**Note:** Save the `token` for next steps!

---

### 7. Verify Reset Code

**POST** `/auth/verify-reset-code`

```json
{
    "Token": "abc123def456ghi789jkl012mno345pqr678stu901vwx234yz",
    "ResetCode": "654321"
}
```

**Expected Response:** 200 OK

```json
{
    "success": true,
    "message": "Reset code verified successfully",
    "data": {
        "resetToken": "abc123def456ghi789jkl012mno345pqr678stu901vwx234yz"
    }
}
```

---

### 8. Reset Password

**PUT** `/auth/reset-password`

```json
{
    "Token": "abc123def456ghi789jkl012mno345pqr678stu901vwx234yz",
    "NewPassword": "NewSecurePass@789",
    "ConfirmNewPassword": "NewSecurePass@789"
}
```

**Expected Response:** 200 OK

```json
{
    "success": true,
    "message": "Password reset successfully. You can now log in with your new password."
}
```

---

### 9. Check Token Expiration

**GET** `/auth/has-token-expired`

**Headers:**

```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Expected Response (Valid Token):** 200 OK

```json
{
    "success": true,
    "data": {
        "expired": false,
        "expiresAt": "2025-01-15T12:30:00.000Z",
        "message": "Token is valid"
    }
}
```

**Expected Response (Expired Token):** 200 OK

```json
{
    "success": true,
    "data": {
        "expired": true,
        "expiredAt": "2025-01-15T11:30:00.000Z",
        "message": "Token has expired"
    }
}
```

---

### 10. Refresh Access Token

**POST** `/auth/refresh-token`

**Headers:**

```
Refresh-Token: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Expected Response:** 200 OK

```json
{
    "success": true,
    "message": "Access token refreshed successfully",
    "data": {
        "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
    }
}
```

---

## Error Response Examples

### 400 Bad Request

```json
{
    "success": false,
    "message": "Email and password are required"
}
```

### 401 Unauthorized

```json
{
    "success": false,
    "message": "Invalid email or password"
}
```

### 404 Not Found

```json
{
    "success": false,
    "message": "User not found"
}
```

### 500 Internal Server Error

```json
{
    "success": false,
    "message": "Failed to send confirmation email"
}
```

---

## Complete User Flow Test

### Step 1: Register

```bash
POST /auth/register
{
  "FirstName": "Test",
  "LastName": "User",
  "UserName": "testuser",
  "Email": "test@example.com",
  "Password": "Test@123",
  "ConfirmPassword": "Test@123"
}
```

### Step 2: Check Email

Check your inbox for 6-digit confirmation code

### Step 3: Confirm Email

```bash
POST /auth/email-confirm
Authorization: Bearer <token_from_step1>
{
  "ConfirmCode": "123456"
}
```

### Step 4: Login

```bash
POST /auth/login
{
  "Email": "test@example.com",
  "Password": "Test@123"
}
```

Save both `accessToken` and `refreshToken`

### Step 5: Get User Info

```bash
GET /auth/me
Authorization: Bearer <accessToken>
```

### Step 6: Change Password

```bash
PUT /auth/change-password
Authorization: Bearer <accessToken>
{
  "OldPassword": "Test@123",
  "NewPassword": "NewTest@456"
}
```

### Step 7: Test Forgot Password Flow

```bash
POST /auth/forgot-password
{
  "Email": "test@example.com"
}
```

Check email for reset code

```bash
POST /auth/verify-reset-code
{
  "Token": "<token_from_email>",
  "ResetCode": "654321"
}
```

```bash
PUT /auth/reset-password
{
  "Token": "<token_from_verify>",
  "NewPassword": "FinalPass@789",
  "ConfirmNewPassword": "FinalPass@789"
}
```

### Step 8: Login with New Password

```bash
POST /auth/login
{
  "Email": "test@example.com",
  "Password": "FinalPass@789"
}
```

### Step 9: Check Token Expiration

```bash
GET /auth/has-token-expired
Authorization: Bearer <accessToken>
```

### Step 10: Refresh Token

Wait until access token expires (or use expired token), then:

```bash
POST /auth/refresh-token
Refresh-Token: <refreshToken>
```

---

## cURL Examples

### Register

```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "FirstName": "Ahmed",
    "LastName": "Ali",
    "UserName": "ahmedali",
    "Email": "ahmed@example.com",
    "Password": "Pass@123",
    "ConfirmPassword": "Pass@123"
  }'
```

### Login

```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "Email": "ahmed@example.com",
    "Password": "Pass@123"
  }'
```

### Get User Info

```bash
curl -X GET http://localhost:5000/api/auth/me \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

---

## Postman Tips

1. **Environment Variables**: Create variables for:

    - `baseUrl`: http://localhost:5000/api
    - `accessToken`: (auto-save from login response)
    - `refreshToken`: (auto-save from login response)
    - `resetToken`: (auto-save from forgot-password response)

2. **Pre-request Script** (for auto token):

```javascript
pm.environment.set("accessToken", pm.response.json().data.tokens.accessToken);
```

3. **Tests** (verify response):

```javascript
pm.test("Status code is 200", function () {
    pm.response.to.have.status(200);
});

pm.test("Response has success true", function () {
    pm.expect(pm.response.json().success).to.be.true;
});
```
