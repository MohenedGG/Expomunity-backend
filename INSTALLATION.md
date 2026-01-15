# Installation Guide

## Prerequisites

-   Node.js (v14 or higher)
-   MongoDB (local or cloud instance)
-   Git

## Step-by-Step Installation

### 1. Install Dependencies

```bash
cd backend
npm install
```

If nodemailer is not installed, add it:

```bash
npm install nodemailer
```

### 2. Configure Environment Variables

```bash
cp .env.example .env
```

Edit `.env` file with your configuration:

```env
PORT=5000
NODE_ENV=development

MONGO_URI=mongodb://localhost:27017/expomunity

ACCESS_SECRET_KEY=your_super_secret_access_key_change_this_in_production
REFRESH_SECRET_KEY=your_super_secret_refresh_key_change_this_in_production

# Gmail Configuration
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-app-specific-password

APP_NAME=Expomunity
```

### 3. Gmail App Password Setup

1. Go to your Google Account settings
2. Navigate to Security → 2-Step Verification
3. Scroll to "App passwords"
4. Generate a new app password for "Mail"
5. Copy the generated password to `EMAIL_PASSWORD` in your `.env` file

### 4. Start MongoDB

If using local MongoDB:

```bash
# Windows
net start MongoDB

# Linux/Mac
sudo systemctl start mongod
```

### 5. Run the Application

```bash
# Development mode (with auto-reload)
npm run dev

# Production mode
npm start
```

### 6. Verify Installation

Open your browser or API client (Postman) and test:

```
GET http://localhost:5000/health
```

You should receive:

```json
{
    "success": true,
    "message": "Server is running",
    "timestamp": "..."
}
```

## Testing the APIs

### 1. Register a new user

```bash
POST http://localhost:5000/api/auth/register
Content-Type: application/json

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

### 2. Check your email for confirmation code

### 3. Confirm email

```bash
POST http://localhost:5000/api/auth/email-confirm
Authorization: Bearer <token_from_registration>
Content-Type: application/json

{
  "ConfirmCode": "123456"
}
```

### 4. Login

```bash
POST http://localhost:5000/api/auth/login
Content-Type: application/json

{
  "Email": "john@example.com",
  "Password": "password123"
}
```

## Troubleshooting

### MongoDB Connection Error

-   Ensure MongoDB is running
-   Check `MONGO_URI` in `.env` file
-   Verify network connectivity

### Email Sending Error

-   Verify Gmail credentials
-   Enable "Less secure app access" or use App Password
-   Check EMAIL_HOST and EMAIL_PORT

### Token Errors

-   Ensure ACCESS_SECRET_KEY and REFRESH_SECRET_KEY are set
-   Verify token format in Authorization header: `Bearer <token>`

## Next Steps

-   Implement rate limiting
-   Add request logging with Morgan
-   Set up API documentation with Swagger
-   Implement input sanitization with express-validator
-   Add unit and integration tests
