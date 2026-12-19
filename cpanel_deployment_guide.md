# BEx Broker — cPanel Production Deployment Guide

This guide details the complete, step-by-step process for deploying the **BEx Broker** fullstack application to your cPanel hosting account.

---

## Architecture Overview

There are two recommended ways to deploy this project on cPanel:

| Method | Frontend | Backend | Best For |
| :--- | :--- | :--- | :--- |
| **Option A (Recommended)** | Static files in `public_html` (served via Apache + `.htaccess`) | Node.js App running on subdomain (`api.bexchangebroker.online`) | Performance, separation of concerns, standard cPanel setup |
| **Option B (Unified)** | Bundled inside `backend/` or `frontend/dist` | Single Node.js App serving both API routes and frontend HTML | Single domain setup with no subdomain needed |

The codebase has been configured to support **both** approaches out of the box.

---

## PART 1: Deploying the Frontend (Option A)

### Step 1: Build the Frontend Locally
Run the build script on your machine:
```bash
cd frontend
npm run build
```
This generates the optimized production bundle inside `frontend/dist/`, which automatically includes the `.htaccess` file configured with Apache rewrite rules for React SPA routing.

### Step 2: Upload to cPanel `public_html`
1. Log into your **cPanel**.
2. Open **File Manager** and navigate to `public_html/` (or the folder of your domain).
3. Upload all files and folders from inside `frontend/dist/` into `public_html/`:
   - `assets/`
   - `index.html`
   - `.htaccess` *(Make sure "Show Hidden Files (dotfiles)" is enabled in File Manager Settings)*
   - Any favicon, logos, or image files

> [!IMPORTANT]
> Ensure the `.htaccess` file is uploaded. It prevents **404 Not Found** errors when users refresh or navigate directly to routes like `/dashboard`, `/markets`, `/terms`, or `/login`.

---

## PART 2: Deploying the Backend (Node.js)

### Step 1: Create a Subdomain for the API
*(If using `api.bexchangebroker.online`)*
1. In cPanel, go to **Domains** > **Subdomains** (or **Domains** > **Create A New Domain**).
2. Create: `api.bexchangebroker.online`.
3. Note its document root (e.g., `/home/yourusername/api.bexchangebroker.online` or `/home/yourusername/broker-backend`).

### Step 2: Set Up the Node.js Application in cPanel
1. In cPanel, search for and open **Setup Node.js App** (CloudLinux Node.js Selector).
2. Click **Create Application**.
3. Configure the following fields:
   - **Node.js version**: Choose `18.x`, `20.x`, or newer.
   - **Application mode**: `Production`
   - **Application root**: The directory containing your backend code (e.g. `broker-backend` or `api`).
   - **Application URL**: Select `api.bexchangebroker.online` (or your chosen path).
   - **Application startup file**: `server.js`
4. Click **Create**.

### Step 3: Upload Backend Files
In cPanel File Manager, upload the following files from your `backend/` directory into your application root:
- `server.js`
- `.htaccess` *(CRITICAL: enables CORS, disables false-positive ModSecurity rules on API endpoints, and allows up to 30MB file uploads)*
- `package.json`
- `package-lock.json`
- `services/` (contains `emailService.js`)
- `.env` *(contains your production credentials)*

> [!WARNING]
> Do **NOT** upload the local `node_modules/` or `ngrok.exe` from your local machine. Node packages should be installed natively inside cPanel.

### Step 4: Install Dependencies on cPanel
1. In the **Setup Node.js App** page, find your created application.
2. Click **Run NPM Install** (or copy the provided virtual environment terminal command and run `npm install` via cPanel Terminal / SSH).
3. Ensure all packages (`express`, `mongoose`, `resend`, `nodemailer`, `bcryptjs`, `jsonwebtoken`, `cors`, `dotenv`, `axios`) install successfully.

### Step 5: Configure Environment Variables in cPanel
You can either upload the `.env` file directly into your backend application root OR add them via the **Environment variables** section inside cPanel's **Setup Node.js App**:

```env
PORT=5000
NODE_ENV=production
FRONTEND_URL=https://bexchangebroker.online
BACKEND_URL=https://api.bexchangebroker.online

MONGO_URI=<your_mongodb_atlas_uri>
JWT_SECRET=<your_64_char_random_jwt_secret>
ADMIN_PORTAL_SECRET=<your_strong_admin_portal_password>

RESEND_API_KEY=<your_resend_api_key>
RESEND_FROM_EMAIL="Bexchange Broker <no-reply@mail.bexchangebroker.online>"

EMAIL_USER=<your_gmail_address>
EMAIL_PASS=<your_gmail_app_password>

OWNER_ALERT_EMAIL=<your_alert_email>
SUPPORT_RECIPIENT_EMAIL=<your_support_email>

TELEGRAM_BOT_TOKEN=<your_telegram_bot_token>
TELEGRAM_CHAT_ID=<your_telegram_chat_id>

RECAPTCHA_SECRET_KEY=<your_recaptcha_secret_key>
GOOGLE_CLIENT_ID=<your_google_oauth_client_id>
```

### Step 6: Restart & Test
1. Click **Restart Application** in the Node.js App panel.
2. In your browser, test the health check endpoint:
   `https://api.bexchangebroker.online/api/ping`
   *(Should return: `{"status":"online","time":"..."}`)*
3. Visit `https://bexchangebroker.online` and test login, registration, and dashboard features.

---

## PART 3: Security & Production Checklist

- [x] **No Client-side Secrets**: `VITE_ADMIN_PASSWORD` removed from frontend; verified exclusively server-side via `/api/admin/portal-verify`.
- [x] **CORS Configuration**: Server allows requests from `https://bexchangebroker.online` and `https://www.bexchangebroker.online`.
- [x] **Client-side Routing**: Apache `.htaccess` ensures React routes (`/dashboard`, `/markets`, `/terms`) don't return 404s.
- [x] **Asset Caching & Deflate**: Compression and caching enabled via `.htaccess`.
- [x] **Environment Security**: `.env` files are ignored by git and hidden on Apache.
- [x] **cPanel Passenger Compatibility**: Port detection handles dynamic ports, sockets, and Passenger entry points.
