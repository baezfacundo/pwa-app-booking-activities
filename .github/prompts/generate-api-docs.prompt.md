---
agent: 'agent'
description: 'Generate OpenAPI 3.0 specification for API endpoints'
---

## Task

Analyze the API endpoint code and generate a valid OpenAPI 3.0 specification in YAML format.

## OpenAPI Structure

Generate a complete OpenAPI spec including:

1. **OpenAPI Header**
   - OpenAPI version (3.0.3)
   - API info (title, description, version)
   - Server configuration

2. **Path Definitions**
   - HTTP method and path
   - Operation summary and description
   - Tags for organization

3. **Parameters Schema**
   - Path parameters with type validation
   - Query parameters with constraints and defaults
   - Request body schema using proper JSON Schema
   - Required vs optional parameters

4. **Response Schemas**
   - Success responses (200, 201, etc.) with schema definitions
   - Error responses (400, 401, 404, 500) with error schema
   - Content-Type specifications
   - Realistic example values

5. **Components Section**
   - Reusable schemas for request/response models
   - Security schemes (Bearer token, API key, etc.)
   - Common parameter definitions

## Requirements

- Generate valid OpenAPI 3.0.3 YAML that passes validation
- Use proper JSON Schema for all data models
- Include realistic example values, not placeholders
- Define reusable components to avoid duplication
- Add appropriate data validation (required fields, formats, constraints)
- Include security requirements where applicable

Focus on: ${input:endpoint_focus:Which specific endpoint or endpoints should be documented?}

Generate production-ready OpenAPI specification that can be used with Swagger UI, Postman, and code generators.

## Codebase Context

All API endpoints are Azure Functions (v4) located in `api/src/functions/`.
Each function file exports an `app.http(...)` registration with `route`, `methods`, and `handler`.

### Response envelope
All success responses use `createSuccessResponse(data, statusCode)` which wraps the payload as:
```json
{ "data": <payload>, "timestamp": "<ISO-8601>", "version": "<api-version>" }
```
All error responses use `createErrorResponse(error, statusCode, details?)` which returns:
```json
{ "error": "<message>", "timestamp": "<ISO-8601>", "details": <optional> }
```

### Authentication
Protected endpoints call `requireAuth(request, context, handler)`.
Authentication uses an `auth_token` HttpOnly cookie (JWT).
Admin-only endpoints check `userInfo.role === 'admin'` and return 403 otherwise.

### How to update the OpenAPI spec

1. Open the relevant function file(s) in `api/src/functions/<name>/index.ts`.
2. Update or add a `@openapi` JSDoc block directly above the `import` statements using YAML syntax:
   ```typescript
   /**
    * @openapi
    * /your-route:
    *   get:
    *     tags: [TagName]
    *     summary: Short description
    *     ...
    */
   import { app, ... } from '@azure/functions';
   ```
3. After updating the JSDoc annotations, run the generation script:
   ```bash
   cd api && npm run generate-swagger
   ```
   This regenerates `api/src/openapi.ts` from all `@openapi` JSDoc blocks across the function files.
4. Commit both the updated function file(s) and the regenerated `api/src/openapi.ts`.
5. The CI workflow (`api-docs.yml`) performs this automatically on every push that changes function files and opens a PR if the spec changed.
