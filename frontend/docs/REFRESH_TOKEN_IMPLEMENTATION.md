# Refresh Token Authentication Implementation

## Overview
This implementation adds refresh token authentication to the application with automatic token rotation, secure cookie-based storage, and seamless retry on token expiration.

## Features

### Security
- ✅ **Refresh tokens stored as SHA-256 hashes** in CosmosDB
- ✅ **HttpOnly cookies** prevent XSS attacks
- ✅ **Secure flag** enforced in production (HTTPS-only)
- ✅ **SameSite=Strict** prevents CSRF attacks
- ✅ **Token rotation** on every refresh (old token invalidated)
- ✅ **15-day refresh token expiration**
- ✅ **15-minute access token expiration**

### User Experience
- ✅ Seamless authentication without user intervention
- ✅ No logout when access token expires
- ✅ Failed requests automatically retry after refresh
- ✅ Proper logout with token revocation

## Architecture

### Backend

#### New Components

1. **Refresh Token Utilities** (`api/utils/refresh_token_utils.py`)
   - `generate_refresh_token()` - Generates cryptographically secure tokens (32 bytes)
   - `hash_refresh_token()` - Creates SHA-256 hash for storage
   - `create_refresh_token_record()` - Prepares DB record
   - `is_token_valid()` - Validates token (not revoked, not expired)
   - `extract_refresh_token_from_cookie()` - Parses cookie header

2. **Auth Routes** (`api/routes/auth.py`)
   - `POST /auth/refresh` - Refresh access token endpoint
   - `POST /auth/logout` - Logout and revoke tokens endpoint

3. **Database Container**
   - Container: `refresh-tokens`
   - Partition key: `tokenHash` (same as `id`)
   - Schema:
     ```json
     {
       "id": "sha256_hash",
      "id": "user_123",
       "tokenHash": "sha256_hash",
       "isRevoked": false,
       "createdAt": "YYYY-MM-DDTHH:MM:SSZ",
       "expiresAt": "YYYY-MM-DDTHH:MM:SSZ"
     }
     ```

#### Updated Components

1. **Login Endpoint** (`api/routes/users.py`)
   - Now generates both access and refresh tokens
   - Stores hashed refresh token in DB
   - Sets both cookies in response

2. **JWT Utilities** (`api/utils/jwt_utils.py`)
   - Added `create_cookie_header()` helper for consistent cookie formatting

3. **Settings** (`api/config/settings.py`)
   - Added `COSMOS_DB_REFRESH_TOKENS_CONTAINER`
   - Added `REFRESH_TOKEN_EXPIRATION_DAYS` (default: 15)

### Frontend

#### Updated Components

1. **API Service** (`frontend/src/services/apiService.ts`)
   - **Axios Response Interceptor** handles 401 errors
   - **Token Refresh Flow**:
     1. Detects 401 error
     2. Checks if endpoint is `/auth/refresh` or `/users/login` (avoid loop)
     3. Calls `/auth/refresh` endpoint
     4. On success: retries original request
     5. On failure: redirects to login
   - **Request Queue**: Concurrent 401s wait for single refresh

2. **Auth Service** (`frontend/src/services/authService.ts`)
   - Added `logoutAsync()` method that calls backend logout
   - Updated documentation for cookie-based auth

## API Endpoints

### POST /auth/refresh

Refreshes the access token using the refresh token from cookies.

**Request:**
- Headers: `Cookie: refresh_token=<token>`

**Response (200):**
```json
{
  "data": {
    "message": "Token refreshed successfully"
  }
}
```

**Set-Cookie Headers:**
- `auth_token` - New access token (15 min)
- `refresh_token` - New refresh token (15 days)

**Errors:**
- 401: Invalid, expired, or revoked refresh token

**Process:**
1. Extract refresh token from cookie
2. Hash token and lookup in database
3. Validate: exists, not revoked, not expired
4. Revoke old refresh token in DB
5. Generate new access token
6. Generate new refresh token
7. Store new refresh token hash in DB
8. Return both tokens in cookies

### POST /auth/logout

Logs out the user and revokes the refresh token.

**Request:**
- Headers: `Cookie: refresh_token=<token>` (optional)

**Response (200):**
```json
{
  "data": {
    "message": "Logged out successfully"
  }
}
```

**Set-Cookie Headers (clearing cookies):**
- `auth_token` - Expired cookie (Max-Age=0)
- `refresh_token` - Expired cookie (Max-Age=0)

**Process:**
1. Extract refresh token from cookie (if present)
2. Find and revoke token in database
3. Clear both cookies
4. Always return 200 (idempotent)

## Flow Diagrams

### Login Flow
```
User → Login → Backend
                  ↓
              Generate Access Token (15 min)
                  ↓
              Generate Refresh Token (15 days)
                  ↓
              Hash Refresh Token (SHA-256)
                  ↓
              Store Hash in DB
                  ↓
              Set Both Cookies (HttpOnly, Secure, SameSite=Strict)
                  ↓
              Return User Data
```

### Token Refresh Flow
```
Request → API Call → 401 Error
                        ↓
                    Interceptor
                        ↓
                 /auth/refresh
                        ↓
                  Validate Token
                        ↓
                  Rotate Tokens
                        ↓
                 Retry Request → Success
```

### Logout Flow
```
User → Logout → Frontend
                   ↓
              /auth/logout
                   ↓
              Revoke Token in DB
                   ↓
              Clear Cookies
                   ↓
              Redirect to Login
```

## Configuration

### Environment Variables

Backend (`api/config/settings.py`):
- `COSMOS_DB_REFRESH_TOKENS_CONTAINER` - Container name (default: "refresh-tokens")
- `REFRESH_TOKEN_EXPIRATION_DAYS` - Token lifetime (default: 15)
- `JWT_EXPIRATION_MINUTES` - Access token lifetime (default: 15)

Frontend:
- No additional configuration needed

## Security Considerations

### Token Storage
- **Access tokens**: HttpOnly cookies (not accessible via JavaScript)
- **Refresh tokens**: HttpOnly cookies (not accessible via JavaScript)
- **Database**: Only hashed tokens stored (SHA-256)

### Token Rotation
- Every refresh generates a new refresh token
- Old refresh token immediately revoked
- Prevents token replay attacks

### Cookie Security
- **HttpOnly**: Prevents XSS attacks
- **Secure**: HTTPS-only in production
- **SameSite=Strict**: Prevents CSRF attacks
- **Path=/**: Available for all routes

### Edge Cases Handled
1. **Multiple concurrent 401s**: Queued and resolved with single refresh
2. **Refresh endpoint 401**: Redirects to login (no infinite loop)
3. **Login endpoint 401**: Redirects to login (no infinite loop)
4. **Expired refresh token**: Redirects to login
5. **Revoked refresh token**: Redirects to login
6. **Database errors during refresh**: Falls back to logout
7. **Network errors during refresh**: Falls back to logout

## Testing Recommendations

### Manual Testing

1. **Login Flow**
   - Log in with valid credentials
   - Verify both cookies are set in browser DevTools
   - Verify refresh token hash exists in DB

2. **Token Refresh**
   - Wait for access token to expire (15 min)
   - Make an API call
   - Verify automatic refresh happens (Network tab)
   - Verify request succeeds

3. **Logout Flow**
   - Click logout
   - Verify cookies are cleared
   - Verify refresh token is revoked in DB
   - Verify redirect to login

4. **Token Rotation**
   - Capture refresh token from cookies
   - Call `/auth/refresh`
   - Verify new refresh token is different
   - Verify old token is revoked in DB
   - Try using old token - should fail

### Automated Testing (Future)

```python
# Example test cases
def test_login_creates_refresh_token():
    # Login and verify refresh token in DB
    pass

def test_refresh_rotates_token():
    # Refresh and verify old token revoked
    pass

def test_logout_revokes_token():
    # Logout and verify token revoked
    pass

def test_expired_refresh_token_fails():
    # Use expired token and verify rejection
    pass
```

## Troubleshooting

### Issue: 401 errors not triggering refresh
- **Check**: Browser console for errors
- **Verify**: Cookies are being sent with requests (`withCredentials: true`)
- **Check**: CORS settings allow credentials

### Issue: Refresh token not found in DB
- **Check**: Container name matches settings
- **Verify**: Login actually stores the token
- **Check**: Database connection

### Issue: Infinite refresh loop
- **Check**: URL matching in interceptor
- **Verify**: `/auth/refresh` and `/users/login` excluded from retry
- **Check**: Refresh endpoint returns 200

### Issue: Cookies not being set
- **Check**: CORS configuration allows credentials
- **Verify**: `Set-Cookie` header format is correct
- **Check**: Domain and Path settings in production

## Migration Notes

### Database Setup
Before deployment, ensure the `refresh-tokens` container exists in CosmosDB:
1. Container name: `refresh-tokens`
2. Partition key: `/tokenHash`
3. No unique indexes required

### Existing Users
- Existing sessions will require re-login
- Old access tokens will continue to work until expiration
- First 401 after deployment will redirect to login (expected)

### Frontend Deployment
- No localStorage cleanup needed
- Auth service methods are backward compatible
- Consider updating logout buttons to use `logoutAsync()`

## Performance Considerations

### Database Operations
- **Login**: 1 write (refresh token)
- **Refresh**: 1 read, 1 update, 1 write (token rotation)
- **Logout**: 1 read, 1 update (token revocation)

### Network
- Refresh adds ~100-200ms latency on first 401
- Subsequent requests use cached tokens
- No impact on normal (non-401) requests

### Storage
- Each user: 1 active refresh token (~200 bytes)
- Old tokens: Revoked but not deleted (cleanup recommended)
- Consider periodic cleanup job for revoked tokens > 30 days

## Future Enhancements

1. **Token Cleanup Job**
   - Delete revoked tokens older than X days
   - Delete expired tokens

2. **Multiple Device Support**
   - Store device info with tokens
   - Allow users to revoke specific devices

3. **Refresh Token Reuse Detection**
   - If revoked token used, revoke all user tokens
   - Enhanced security against token theft

4. **Rate Limiting**
   - Limit refresh requests per user
   - Prevent abuse

5. **Monitoring & Alerts**
   - Track refresh success/failure rates
   - Alert on suspicious patterns
   - Token rotation metrics
