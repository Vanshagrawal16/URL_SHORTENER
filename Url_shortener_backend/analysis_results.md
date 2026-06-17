# URL Shortener — Project Analysis

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js (ES Modules) |
| Framework | Express 5 |
| Database | MongoDB Atlas (via Mongoose 9) |
| Auth | JWT (access + refresh tokens), bcrypt |
| Email | Nodemailer + Mailgen (Mailtrap SMTP) |
| Validation | express-validator |
| ID Generation | nanoid |
| Dev Tools | Nodemon, Prettier |

---

## Folder Structure

```
Url_shortener/
├── .env                          # Environment variables (secrets, DB URI, SMTP config)
├── .gitignore
├── .prettierrc / .prettierignore # Code formatting config
├── package.json                  # Dependencies & scripts
├── public/
│   └── images/                   # Static assets served by Express
└── src/
    ├── index.js                  # 🟢 Entry point — boots DB then starts server
    ├── app.js                    # Express app setup (middleware, routes, error handler)
    ├── db/
    │   └── index.js              # MongoDB connection via Mongoose
    ├── models/
    │   ├── user.model.js         # User schema (auth, tokens, password hashing)
    │   └── url.model.js          # URL schema (shortId, visitHistory, analytics)
    ├── controllers/
    │   ├── auth.controller.js    # All auth logic (register, login, verify, reset, etc.)
    │   └── url.controller.js     # URL shortening, redirect, analytics
    ├── routes/
    │   ├── user.routes.js        # Auth/user API endpoints
    │   └── url.routes.js         # URL API endpoints
    ├── middlewares/
    │   ├── auth.middleware.js     # JWT verification middleware
    │   └── validator.middleware.js# express-validator error extraction
    ├── utils/
    │   ├── api-error.js          # Custom ApiError class
    │   ├── api-response.js       # Standardised ApiResponse class
    │   ├── async-handler.js      # Try-catch wrapper for async route handlers
    │   └── mail.js               # Email sending + Mailgen templates
    └── validators/
        ├── index.js              # Auth-related validation rules
        └── url.validator.js      # URL validation (format + DNS existence check)
```

---

## Functionality Breakdown

### 1. Entry Point & App Setup

#### [index.js](file:///c:/Url_shortener/src/index.js)
- Loads `.env` config via `dotenv`
- Connects to MongoDB, then starts the Express server on the configured `PORT` (default 8000)
- Exits the process on DB connection failure

#### [app.js](file:///c:/Url_shortener/src/app.js)
- Configures Express middleware: JSON body parsing (16KB limit), URL-encoded data, static file serving, CORS, cookie-parser
- Mounts two routers:
  - `/api/v1/urls` → URL routes
  - `/api/v1/users` → User/Auth routes
- Global error handler that returns structured JSON for `ApiError` instances and a generic 500 for everything else

---

### 2. Database

#### [db/index.js](file:///c:/Url_shortener/src/db/index.js)
- Single `connectDB()` async function that connects to MongoDB Atlas using `MONGO_URI` from env
- Logs success/failure with emoji indicators

---

### 3. Models

#### [user.model.js](file:///c:/Url_shortener/src/models/user.model.js) — User Schema

| Field | Purpose |
|---|---|
| `avatar` | URL + local path for profile image |
| `username` | Unique, lowercase, indexed for search |
| `email` | Unique, lowercase |
| `fullName` | Display name |
| `password` | Hashed with bcrypt (salt rounds: 10) |
| `isEmailVerified` | Boolean flag, defaults to `false` |
| `refreshToken` | Stored refresh token for session management |
| `forgotPasswordToken` / `Expiry` | Hashed token for password reset flow |
| `emailVerificationToken` / `Expiry` | Hashed token for email verification flow |

**Instance Methods:**
- `isPasswordCorrect(password)` — Compares plaintext against bcrypt hash
- `generateAccessToken()` — Signs JWT with `_id`, `username`, `email` (1 day expiry)
- `generateRefreshToken()` — Signs JWT with `_id` only (10 day expiry)
- `generateTemporaryToken()` — Creates a random hex token pair (unhashed for the user, hashed for DB) with 20-minute expiry. Used for email verification and password reset

**Pre-save Hook:** Automatically hashes the password on save if it was modified.

#### [url.model.js](file:///c:/Url_shortener/src/models/url.model.js) — URL Schema

| Field | Purpose |
|---|---|
| `shortId` | Unique, indexed — the short code (e.g., `aBcDeFgH`) |
| `redirectUrl` | The original long URL |
| `visitHistory` | Array of `{timestamp}` objects — tracks every click |
| `owner` | Reference to User who created it |

**Pre-validate Hook:** Auto-generates an 8-character `nanoid` if `shortId` is not set.
**Instance Method:** `getAnalyticsData()` — Returns total clicks, visit history, redirect URL, short ID, and creation date.

---

### 4. Controllers

#### [auth.controller.js](file:///c:/Url_shortener/src/controllers/auth.controller.js) — 10 Functions

| Function | Description |
|---|---|
| `generateAccessandRefreshToken(userId)` | Internal helper — creates both tokens,  stores refresh token in DB |
| `registerUser` | Creates user, generates email verification token, sends verification email via Mailtrap |
| `loginUser` | Validates credentials, checks email is verified, generates tokens, sets HTTP-only cookies |
| `verifyEmail` | Takes unhashed token from URL param, hashes it, finds matching user, marks email as verified |
| `logOutUser` | Clears refresh token from DB, clears auth cookies |
| `getCurrentUser` | Returns the authenticated user's profile from `req.user` |
| `resendEmailVerification` | Generates a new verification token and re-sends the email |
| `forgotPasswordRequest` | Generates a password reset token and emails a reset link |
| `resetForgotPassword` | Validates the reset token, updates the password |
| `refreshAccessToken` | Verifies refresh token, rotates both access and refresh tokens |
| `changeCurrentPassword` | Verifies old password, sets new password (requires auth) |

---

#### [url.controller.js](file:///c:/Url_shortener/src/controllers/url.controller.js) — 4 Functions

| Function | Description |
|---|---|
| `generateShortUrl` | Creates a new shortened URL with an auto-generated `nanoid`. Requires auth — ties the URL to the logged-in user |
| `handleRedirectUrl` | Public endpoint — looks up the `shortId`, pushes a new visit timestamp, and **302 redirects** to the original URL |
| `getUrlAnalytics` | Returns click analytics for a URL. Only the owner can view their own URL's analytics |
| `getAllUrls` | Returns all URLs created by the authenticated user, sorted newest-first |

---

### 5. Routes

#### [user.routes.js](file:///c:/Url_shortener/src/routes/user.routes.js) — API: `/api/v1/users`

**Public (no auth required):**

| Method | Endpoint | Handler |
|---|---|---|
| `POST` | `/register` | Register new user |
| `GET` | `/verify-email/:verificationToken` | Verify email |
| `POST` | `/login` | Login |
| `POST` | `/resend-verification` | Resend verification email |
| `POST` | `/forgot-password` | Request password reset |
| `POST` | `/reset-password/:resetToken` | Reset password |
| `POST` | `/refresh-token` | Refresh access token |

**Protected (JWT required):**

| Method | Endpoint | Handler |
|---|---|---|
| `POST` | `/logout` | Logout |
| `POST` | `/change-password` | Change password |
| `GET` | `/current-user` | Get profile |

#### [url.routes.js](file:///c:/Url_shortener/src/routes/url.routes.js) — API: `/api/v1/urls`

| Method | Endpoint | Auth | Handler |
|---|---|---|---|
| `POST` | `/` | ✅ JWT | Create short URL |
| `GET` | `/` | ✅ JWT | List all user's URLs |
| `GET` | `/:shortId` | ❌ Public | Redirect to original URL |
| `GET` | `/analytics/:shortId` | ✅ JWT | Get click analytics |

---

### 6. Middlewares

#### [auth.middleware.js](file:///c:/Url_shortener/src/middlewares/auth.middleware.js)
- Extracts JWT from cookies (`accessToken`) or `Authorization: Bearer <token>` header
- Verifies the token, looks up the user, attaches `req.user` (excluding sensitive fields)
- Throws `401` on failure

#### [validator.middleware.js](file:///c:/Url_shortener/src/middlewares/validator.middleware.js)
- Runs after `express-validator` chains
- If validation errors exist, throws `ApiError(422)` with an array of `{field: message}` objects

---

### 7. Utilities

#### [api-error.js](file:///c:/Url_shortener/src/utils/api-error.js)
- Custom `Error` subclass with `statusCode`, `message`, `errors[]`, and `success: false`
- Captures stack trace automatically

#### [api-response.js](file:///c:/Url_shortener/src/utils/api-response.js)
- Standardised success response: `{statusCode, data, message, success: true/false}`

#### [async-handler.js](file:///c:/Url_shortener/src/utils/async-handler.js)
- HOF wrapper that catches rejected promises in async route handlers and forwards errors to Express's `next()`

#### [mail.js](file:///c:/Url_shortener/src/utils/mail.js)
- `sendEmail(options)` — Creates a Nodemailer transporter (Mailtrap SMTP), generates both HTML and plaintext via Mailgen, then sends
- `emailVerificationMailgenContent(username, url)` — Mailgen template for "Confirm your email" emails
- `forgotPasswordMailgenContent(username, url)` — Mailgen template for "Reset Password" emails

---

### 8. Validators

#### [validators/index.js](file:///c:/Url_shortener/src/validators/index.js) — Auth validators

| Validator | Rules |
|---|---|
| `userRegisterValidator` | email (required, valid format), username (required, lowercase, min 3 chars), password (required, min 6 chars) |
| `userLoginValidator` | email (optional, valid format), username (optional), password (required) |
| `userResendVerificationValidator` | email (required, valid format) |
| `forgotPasswordValidator` | email (required, valid format) |
| `resetPasswordValidator` | newPassword (required, min 6 chars) |
| `changePasswordValidator` | oldPassword (required), newPassword (required, min 6 chars) |

#### [validators/url.validator.js](file:///c:/Url_shortener/src/validators/url.validator.js) — URL validator
- `originalUrl` must be a valid HTTP/HTTPS URL
- Blocks `localhost` and `127.0.0.1` (prevents self-referencing)
- Performs a **DNS lookup** to verify the domain actually exists on the internet

---

## ⚠️ Bug Found

In [auth.controller.js:L318](file:///c:/Url_shortener/src/controllers/auth.controller.js#L318), there's a typo:

```diff
- .cookie("refreshToken", newRefreshTokenToken, options)
+ .cookie("refreshToken", newRefreshToken, options)
```

`newRefreshTokenToken` is undefined — the variable is named `newRefreshToken` (defined on line 306). This would cause the `refreshAccessToken` endpoint to crash at runtime.

---

## Architecture Diagram

```mermaid
graph TD
    Client["Client (Frontend @ :5174)"]
    
    subgraph "Express Server (:8000)"
        App["app.js (Middleware Stack)"]
        
        subgraph "Middlewares"
            CORS["CORS"]
            CookieP["Cookie Parser"]
            AuthMW["verifyJWT"]
            ValMW["validate"]
        end

        subgraph "Routes"
            UR["/api/v1/users"]
            URLr["/api/v1/urls"]
        end

        subgraph "Controllers"
            AuthC["auth.controller"]
            UrlC["url.controller"]
        end

        subgraph "Models"
            UserM["User Model"]
            UrlM["URL Model"]
        end

        ErrH["Global Error Handler"]
    end

    DB["MongoDB Atlas"]
    Mail["Mailtrap SMTP"]

    Client -->|HTTP| App
    App --> CORS --> CookieP
    CookieP --> UR & URLr
    UR -->|auth routes| AuthMW --> ValMW --> AuthC
    URLr -->|url routes| AuthMW --> UrlC
    AuthC --> UserM
    UrlC --> UrlM
    UserM & UrlM -->|Mongoose| DB
    AuthC -->|Email| Mail
    AuthC & UrlC -->|errors| ErrH
    ErrH -->|JSON| Client
```
