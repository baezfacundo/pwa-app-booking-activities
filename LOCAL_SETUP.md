# Local Setup Guide

This guide explains how to run the **Magic Performance** app locally — both the Azure Functions v4 API and the React/TypeScript frontend.

---

## Table of Contents

- [Prerequisites](#prerequisites)
- [Repository structure](#repository-structure)
- [1. Set up the API (Azure Functions)](#1-set-up-the-api-azure-functions)
  - [1.1 Install dependencies](#11-install-dependencies)
  - [1.2 Create local.settings.json](#12-create-localsettingsjson)
  - [1.3 Build and start the Functions host](#13-build-and-start-the-functions-host)
- [2. Set up the Frontend](#2-set-up-the-frontend)
  - [2.1 Install dependencies](#21-install-dependencies)
  - [2.2 Start the dev server](#22-start-the-dev-server)
- [3. How the two services connect](#3-how-the-two-services-connect)
- [4. Cosmos DB options](#4-cosmos-db-options)
  - [4.1 Azure Cosmos DB account](#41-azure-cosmos-db-account)
  - [4.2 Cosmos DB emulator (local)](#42-cosmos-db-emulator-local)
- [5. Available scripts](#5-available-scripts)
- [6. Common issues](#6-common-issues)

---

## Prerequisites

| Tool | Version | Install |
|---|---|---|
| Node.js | **22.x** | https://nodejs.org or via a version manager (see note below) |
| npm | ≥ 10 (comes with Node 22) | – |
| Azure Functions Core Tools | **v4** | `npm i -g azure-functions-core-tools@4` |
| Azure Cosmos DB | any (or emulator) | see [section 4](#4-cosmos-db-options) |

> **Node.js version:** Azure Functions Core Tools v4 requires **Node.js 20 or 22**. Node.js 20 reached EOL in April 2026.
> The repository includes a `.nvmrc` file pinned to `22`.
> If you use **nvm-windows**: `nvm install 22 && nvm use 22`
> If you use **fnm**: `fnm install 22 && fnm use 22`

> **Note:** Python is no longer required. The API is now written in TypeScript and runs on Node.js.

---

## Repository structure

```
fb-pwa-poc/
├── api/                        # Azure Functions v4 (TypeScript)
│   ├── src/
│   │   ├── functions/          # One folder per HTTP endpoint
│   │   └── shared/             # Shared utilities (settings, JWT, CORS, Cosmos DB)
│   ├── host.json
│   ├── package.json
│   └── tsconfig.json
│
├── frontend/
│   └── magic-performance-app/  # React + TypeScript + Vite PWA
│       ├── src/
│       └── vite.config.ts      # Includes /api proxy → localhost:7071
│
└── staticwebapp.config.json    # Azure Static Web Apps config (routing, headers)
```

---

## 1. Set up the API (Azure Functions)

### 1.1 Install dependencies

```bash
cd api
npm install
```

### 1.2 Create local.settings.json

Azure Functions Core Tools reads settings from `api/local.settings.json` when running locally. This file is **git-ignored** and must be created manually.

Create `api/local.settings.json` with the following content and fill in your values:

```json
{
  "IsEncrypted": false,
  "Values": {
    "AzureWebJobsStorage": "UseDevelopmentStorage=true",
    "FUNCTIONS_WORKER_RUNTIME": "node",
    "AUTH_ENABLED": "true",
    "COSMOS_DB_ENDPOINT": "https://<your-account>.documents.azure.com:443/",
    "COSMOS_DB_KEY": "<your-cosmos-db-key>",
    "COSMOS_DB_DATABASE": "tribuapp",
    "COSMOS_DB_USERS_CONTAINER": "users",
    "COSMOS_DB_USER_EMAIL_LOOKUP_CONTAINER": "userEmailLookup",
    "COSMOS_DB_TEAMS_CONTAINER": "teams",
    "COSMOS_DB_MESSAGES_CONTAINER": "messages",
    "COSMOS_DB_CONVERSATIONS_CONTAINER": "conversations",
    "COSMOS_DB_USER_MOVEMENTS_CONTAINER": "user-movements",
    "COSMOS_DB_REFRESH_TOKENS_CONTAINER": "refresh-tokens",
    "JWT_SECRET_KEY": "dev-secret-key-change-in-production",
    "JWT_ALGORITHM": "HS256",
    "JWT_EXPIRATION_MINUTES": "15",
    "REFRESH_TOKEN_EXPIRATION_DAYS": "15",
    "CORS_ALLOWED_ORIGINS": "http://localhost:5173",
    "ENVIRONMENT": "development",
    "API_VERSION": "1.0.0"
  }
}
```

> ⚠️ **Required:** `COSMOS_DB_ENDPOINT` and `COSMOS_DB_KEY` must be filled in. The API will throw an error on start if either is missing.

> ⚠️ **Security:** The example `JWT_SECRET_KEY` is only accepted when `ENVIRONMENT` is explicitly `development`. Otherwise, configure a randomly generated secret of at least 32 characters. Omitting `ENVIRONMENT` defaults to `production`.

> For local development, you can disable the auth flow by setting `AUTH_ENABLED` to `false`. The bypass only applies when `ENVIRONMENT` is `development`.

If you are using the **Cosmos DB emulator**, see [section 4.2](#42-cosmos-db-emulator-local) for the emulator endpoint and key.

### 1.3 Build and start the Functions host

```bash
# From the api/ directory
npm start
```

This command:
1. Compiles TypeScript (`tsc`) into the `dist/` folder.
2. Starts the Azure Functions Core Tools host (`func start`).

The API will be available at: **`http://localhost:7071/api/`**

You should see output similar to:

```
Azure Functions Core Tools
Core Tools Version: 4.x.x
Function Runtime Version: 4.x.x

Functions:
  LoginUser: [POST] http://localhost:7071/api/users/login
  CreateUser: [POST] http://localhost:7071/api/users
  GetCurrentUser: [GET] http://localhost:7071/api/users/me
  ...
```

To watch for TypeScript changes and rebuild automatically during development, use:

```bash
# Terminal 1 – watch and recompile TypeScript
npm run watch

# Terminal 2 – start the Functions host (without building first)
func start
```

---

## 2. Set up the Frontend

### 2.1 Install dependencies

```bash
cd frontend/magic-performance-app
npm install
```

### 2.2 Start the dev server

```bash
npm run dev
```

The frontend will be available at: **`http://localhost:5173`**

---

## 3. How the two services connect

During local development, the Vite dev server proxies all `/api/*` requests to the Functions host:

```
Browser  →  http://localhost:5173/api/...
                  ↓ (Vite proxy)
Azure Functions  →  http://localhost:7071/api/...
```

This proxy is configured in `frontend/magic-performance-app/vite.config.ts`:

```ts
server: {
  proxy: {
    '/api': {
      target: 'http://localhost:7071',
      changeOrigin: true,
    },
  },
},
```

Because of the proxy, **you do not need to configure CORS** when both services run locally. CORS is only relevant in deployed/cross-origin scenarios.

**Both services must be running** for the app to work fully. Start the API first (step 1), then the frontend (step 2).

---

## 4. Cosmos DB options

### 4.1 Azure Cosmos DB account

1. Create a **Cosmos DB for NoSQL** account in the Azure portal.
2. Create a database named `tribuapp` (or whatever you set in `COSMOS_DB_DATABASE`).
3. Create the following containers (partition key `/userId` for `user-movements`, `/id` for the rest):

   | Container | Suggested partition key |
   |---|---|
  | `users` | `/id` |
  | `userEmailLookup` | `/id` |
   | `teams` | `/id` |
   | `messages` | `/id` |
   | `conversations` | `/id` |
   | `user-movements` | `/userId` |
   | `refresh-tokens` | `/id` |

4. Copy the **URI** and **Primary Key** from the Azure portal into your `local.settings.json`.

### 4.2 Cosmos DB emulator (local)

The [Azure Cosmos DB emulator](https://learn.microsoft.com/azure/cosmos-db/local-emulator) lets you run a local instance without an Azure account.

After installing and starting the emulator, use these values in `local.settings.json`:

```json
"COSMOS_DB_ENDPOINT": "https://localhost:8081/",
"COSMOS_DB_KEY": "C2y6yDjf5/R+ob0N8A7Cgv30VRDJIWEHLM+4QDU5DE2nQ9nDuVTqobD4b8mGGyPMbIZnqyMsEcaGQy67XIw/Jw=="
```

> The emulator key above is the well-known default for the local emulator. It is safe to use in local dev only.

You still need to create the database and containers in the emulator's Data Explorer (accessible at `https://localhost:8081/_explorer/index.html`).

---

## 5. Available scripts

### API (`api/`)

| Command | Description |
|---|---|
| `npm start` | Build TypeScript and start the Functions host |
| `npm run build` | Compile TypeScript only (`tsc`) |
| `npm run watch` | Watch TypeScript files and recompile on change |
| `npm run clean` | Remove the `dist/` build output |
| `npm run dev` | Alias for `npm start` |

### Frontend (`frontend/magic-performance-app/`)

| Command | Description |
|---|---|
| `npm run dev` | Start Vite dev server with HMR |
| `npm run build` | Production build (TypeScript check + Vite bundle) |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint |
| `npm run optimize-splash` | Regenerate PWA splash-screen images |

---

## 6. Common issues

### API does not start — "COSMOS_DB_ENDPOINT environment variable not set"

Make sure `api/local.settings.json` exists and contains a non-empty `COSMOS_DB_ENDPOINT` value.

### API does not start — "JWT_SECRET_KEY must be a randomly generated secret of at least 32 characters outside development"

For local development, explicitly set `"ENVIRONMENT": "development"` in `local.settings.json`. For deployment, keep `production` and generate a secret with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`; store it in the deployment environment, never in tracked files.

### Frontend shows network errors / API calls fail

Make sure the Functions host is running on port `7071` **before** starting the frontend. The Vite proxy (`/api → localhost:7071`) will fail silently if the Functions host is not listening.

### TypeScript compilation errors in the API

Run `npm run build` in the `api/` directory and check the output. Ensure you are using Node.js ≥ 22 (`node -v`).

### Functions host not found (`func: command not found`)

Install Azure Functions Core Tools v4 globally:

```bash
npm i -g azure-functions-core-tools@4
```

### Port conflicts

| Service | Default port |
|---|---|
| Azure Functions host | `7071` |
| Vite dev server | `5173` |
| Cosmos DB emulator | `8081` |

If any of these ports are in use, stop the conflicting process or reconfigure the port.
