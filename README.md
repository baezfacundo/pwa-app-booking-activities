# Magic Performance – PWA Proof of Concept

A Progressive Web App (PWA) for booking and managing sports activities. Built with **React + TypeScript + Vite** on the frontend and **Azure Functions v4 (TypeScript/Node.js)** on the backend, backed by **Azure Cosmos DB**. Deployed as an **Azure Static Web App**.

---

## Table of Contents

- [Overview](#overview)
- [Screenshots](#screenshots)
- [Architecture](#architecture)
- [Prerequisites](#prerequisites)
- [Getting Started](#getting-started)
  - [Backend (API)](#backend-api)
  - [Frontend](#frontend)
- [Local Development](#local-development)
- [API Reference](#api-reference)
- [Environment Variables](#environment-variables)
- [Frontend Documentation](#frontend-documentation)
- [Contributing](#contributing)

---

## Overview

Magic Performance lets users reserve and manage their sport-class schedules from any device. Because it is shipped as a PWA it can be installed on the home screen of any iOS or Android device and works with full offline awareness through a Workbox-powered service worker.

Key capabilities:

- **User management** – registration, login, profile & schedule updates, password changes, account deactivation/reactivation
- **Refresh-token authentication** – 15-minute JWT access tokens rotated automatically via HttpOnly cookies; 15-day refresh tokens stored as SHA-256 hashes in Cosmos DB
- **PWA** – installable, auto-updating service worker, push notifications (with iOS/Safari VAPID fix), splash screens, and Safari/iOS fixes
- **Admin panel** – user management (with mobile-responsive table) and schedule management, including cancellation exceptions with support for full-day or slot-level cancellations validated against configured class days

---

## Screenshots

These screenshots show the actual app running locally with fictional demonstration data and simulated API responses. Mobile views use a 390 × 844 viewport; desktop views use 1366 × 900.

### Mobile

| Sign in | Upcoming training sessions |
|:---:|:---:|
| <img src="docs/screenshots/login-mobile.png" alt="Mobile sign-in screen for Magic Performance" width="300"> | <img src="docs/screenshots/home-mobile.png" alt="Mobile home showing upcoming training sessions and booking controls" width="300"> |

| Activity calendar | Settings in dark mode |
|:---:|:---:|
| <img src="docs/screenshots/activity-mobile.png" alt="Mobile activity calendar with completed, cancelled and confirmed training sessions" width="300"> | <img src="docs/screenshots/settings-dark-mobile.png" alt="Mobile settings screen with dark theme enabled" width="300"> |

### Desktop

**Training bookings**

![Desktop home with upcoming training sessions](docs/screenshots/home-desktop.png)

**User administration**

![Desktop administration showing demo users and management actions](docs/screenshots/admin-users-desktop.png)

<details>
<summary>Regenerate the screenshots</summary>

From `frontend/magic-performance-app`, install the dependencies with `npm ci` and Chromium with `npx playwright install chromium`. Start the frontend:

```bash
npm run dev -- --host 127.0.0.1 --port 4173
```

Then, in another terminal in the same directory:

```bash
node scripts/capture-readme.mjs
```

The script saves the PNGs to `docs/screenshots/` at the repository root. It uses a fixed demonstration date and browser-only API fixtures, so no backend, Cosmos DB connection or account credentials are needed.

</details>

---

## Architecture

```
fb-pwa-poc/
├── api/                        # Azure Functions v4 (TypeScript/Node.js)
│   ├── src/
│   │   ├── functions/          # One folder per HTTP endpoint
│   │   │   ├── loginUser/
│   │   │   ├── createUser/
│   │   │   ├── getCurrentUser/
│   │   │   ├── getUserById/
│   │   │   ├── updateUserProfile/
│   │   │   ├── updateUserSchedule/
│   │   │   ├── changeUserPassword/
│   │   │   ├── deleteUser/
│   │   │   ├── deactivateUser/
│   │   │   ├── reactivateUser/
│   │   │   ├── refreshToken/
│   │   │   ├── logout/
│   │   │   ├── createUserMovement/
│   │   │   ├── deleteUserMovement/
│   │   │   └── handleOptions/  # Wildcard CORS preflight handler
│   │   ├── shared/             # Shared modules (settings, auth, CORS, Cosmos DB, JWT)
│   │   └── index.ts            # Registers all function handlers
│   ├── host.json               # Functions host configuration
│   ├── package.json
│   └── tsconfig.json
│
├── frontend/
│   ├── magic-performance-app/  # Vite + React + TypeScript PWA
│   │   ├── src/
│   │   │   ├── components/     # Shared UI components
│   │   │   ├── pages/          # Route-level page components
│   │   │   ├── services/       # API & auth service layer
│   │   │   ├── helpers/        # Browser detection & utilities
│   │   │   └── sw.ts           # Custom Workbox service worker
│   │   └── vite.config.ts      # Vite + VitePWA + dev proxy configuration
│   └── docs/                   # Supplementary frontend documentation
│
└── staticwebapp.config.json    # Azure Static Web Apps routing & headers config
```

**Tech stack:**

| Layer | Technology |
|---|---|
| Frontend framework | React 19 + TypeScript |
| Build tool | Vite 7 + vite-plugin-pwa |
| UI library | Material UI 7 |
| Styling | Tailwind CSS 3 |
| HTTP client | Axios |
| Service worker | Workbox 7 |
| Backend runtime | Azure Functions v4 (Node.js ≥ 20, TypeScript) |
| Database | Azure Cosmos DB (NoSQL) |
| Auth | JWT (jsonwebtoken) + bcryptjs + HttpOnly cookies |
| Hosting | Azure Static Web Apps |

---

## Prerequisites

- **Node.js** ≥ 20 and **npm**
- **Azure Functions Core Tools** v4 (`npm i -g azure-functions-core-tools@4`)
- An **Azure Cosmos DB** account (or the [Cosmos DB emulator](https://learn.microsoft.com/azure/cosmos-db/local-emulator) for local development)

---

## Getting Started

### Backend (API)

```bash
cd api

# Install Node.js dependencies
npm install

# Create the local settings file (used by Azure Functions Core Tools)
cp local.settings.json.example local.settings.json  # then fill in your values

# Build TypeScript and start the Functions host
npm start
```

The API will be available at `http://localhost:7071/api/`.

> **Required environment variables** – see the [Environment Variables](#environment-variables) section below.  
> **Local settings** – place your values in `api/local.settings.json` (this file is git-ignored).

### Frontend

```bash
cd frontend/magic-performance-app

# Install dependencies
npm install

# Start the development server
npm run dev
```

The app will be available at `http://localhost:5173`. The Vite dev server automatically proxies `/api/*` requests to the local Functions host at `http://localhost:7071`, so you don't need to configure CORS when developing locally.

Other useful scripts:

| Command | Description |
|---|---|
| `npm run build` | Production build (TypeScript + Vite) |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint |
| `npm run optimize-splash` | Regenerate PWA splash-screen images |

---

## Local Development

See **[LOCAL_SETUP.md](LOCAL_SETUP.md)** for a complete step-by-step guide to running both the API and frontend locally, including `local.settings.json` configuration, Cosmos DB emulator setup, and common troubleshooting tips.

---

## API Reference

All endpoints are relative to `/api/`. All endpoints use `authLevel: 'anonymous'` (authentication is handled via JWT cookies in the application layer, not Azure Function keys).

### Users

| Method | Route | Auth required | Description |
|---|---|---|---|
| `POST` | `/users` | No | Create a new user (role is always forced to `member`) |
| `POST` | `/users/login` | No | Log in and receive JWT cookies |
| `GET` | `/users/me` | Yes | Get the currently authenticated user |
| `GET` | `/users/{userId}` | Yes | Get a user by ID |
| `PUT` | `/users/{userId}/profile` | Yes | Update user profile (`weeklyLimit` validated as integer 0–100) |
| `PUT` | `/users/{userId}/schedule` | Yes | Update user default schedule (each entry must have string `day` and `time`) |
| `PUT` | `/users/{userId}/password` | Yes | Change user password (non-admins must supply `currentPassword`) |
| `DELETE` | `/users/{userId}` | Yes (admin) | Permanently delete a user |
| `PATCH` | `/users/{userId}/deactivate` | Yes (admin) | Deactivate a user (logical delete) |
| `PATCH` | `/users/{userId}/reactivate` | Yes (admin) | Reactivate a deactivated user |

### Authentication

| Method | Route | Auth required | Description |
|---|---|---|---|
| `POST` | `/auth/refresh` | No (cookie) | Refresh access token using the refresh-token cookie |
| `POST` | `/auth/logout` | No (cookie) | Revoke refresh token and clear cookies |

### User Movements

| Method | Route | Auth required | Description |
|---|---|---|---|
| `POST` | `/user-movements` | Yes | Create a user movement (e.g. cancellation) |
| `DELETE` | `/user-movements/{movementId}` | Yes | Delete a user movement |

### CORS Preflight

| Method | Route | Description |
|---|---|---|
| `OPTIONS` | `/{*path}` | Handles all CORS preflight requests (wildcard) |

---

## Environment Variables

The backend reads the following variables from the environment (or `api/local.settings.json` when running locally with Azure Functions Core Tools):

| Variable | Default | Description |
|---|---|---|
| `COSMOS_DB_ENDPOINT` | *(required)* | Cosmos DB account endpoint URL |
| `COSMOS_DB_KEY` | *(required)* | Cosmos DB account key |
| `COSMOS_DB_DATABASE` | `tribuapp` | Database name |
| `COSMOS_DB_USERS_CONTAINER` | `users` | Users container |
| `COSMOS_DB_TEAMS_CONTAINER` | `teams` | Teams container |
| `COSMOS_DB_MESSAGES_CONTAINER` | `messages` | Messages container |
| `COSMOS_DB_CONVERSATIONS_CONTAINER` | `conversations` | Conversations container |
| `COSMOS_DB_USER_MOVEMENTS_CONTAINER` | `user-movements` | User movements container |
| `COSMOS_DB_REFRESH_TOKENS_CONTAINER` | `refresh-tokens` | Refresh tokens container |
| `JWT_SECRET_KEY` | `dev-secret-key-change-in-production` | **Must be changed in production** |
| `JWT_ALGORITHM` | `HS256` | JWT signing algorithm |
| `JWT_EXPIRATION_MINUTES` | `15` | Access token lifetime (minutes) |
| `REFRESH_TOKEN_EXPIRATION_DAYS` | `15` | Refresh token lifetime (days) |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173` | Comma-separated list of allowed origins (entries are trimmed automatically) |
| `ENVIRONMENT` | `production` | Set explicitly to `development` only for local development |
| `API_VERSION` | `1.0.0` | Included in all API responses |

> ⚠️ **Security note:** Always set a strong, random `JWT_SECRET_KEY` in production. Outside explicit `development`, JWT signing and verification reject blank secrets, both documented placeholders, and secrets shorter than 32 characters. If `ENVIRONMENT` is omitted, it defaults to `production`.
> Generate one with: `node -e "const c=require('crypto');console.log(c.randomBytes(32).toString('hex'))"`

---

## Frontend Documentation

Additional technical documentation for the frontend is available in [`frontend/docs/`](frontend/docs/):

| Document | Description |
|---|---|
| [REFRESH_TOKEN_IMPLEMENTATION.md](frontend/docs/REFRESH_TOKEN_IMPLEMENTATION.md) | Full details on the refresh-token auth flow |
| [AUTO_UPDATE.md](frontend/docs/AUTO_UPDATE.md) | How the PWA auto-update mechanism works |
| [SAFARI_FIXES.md](frontend/docs/SAFARI_FIXES.md) | Safari/iOS viewport and rendering fixes |
| [SAFARI_QUICK_REFERENCE.md](frontend/docs/SAFARI_QUICK_REFERENCE.md) | Quick reference for Safari-specific fixes |
| [SPLASH_OPTIMIZATION.md](frontend/docs/SPLASH_OPTIMIZATION.md) | PWA splash-screen image optimization guide |

---

## Contributing

1. Fork the repository and create a feature branch.
2. Make your changes, ensuring existing functionality is not broken.
3. Open a pull request describing what was changed and why.
