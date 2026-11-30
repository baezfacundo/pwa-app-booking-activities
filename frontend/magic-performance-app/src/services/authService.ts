import { apiClient } from './httpClient';

/**
 * Authentication Service
 * Manages authentication tokens and authentication state
 * This service decouples token management from localStorage implementation
 * 
 * Note: With httpOnly cookies, tokens are managed by the browser.
 * This service primarily manages client-side authentication state.
 */
class AuthService {
  private readonly TOKEN_KEY = 'authToken';
  /**
   * Set of callbacks to be invoked when a logout occurs.
   * Listeners can subscribe via subscribeToLogout() and are notified
   * through notifyLogout() whenever logout() or logoutAsync() is called.
   */
  private readonly logoutListeners = new Set<() => void>();

  /**
   * Get the current authentication token
   * @returns string | null - The authentication token or null if not authenticated
   * @deprecated - With httpOnly cookies, tokens are not accessible from JavaScript
   */
  getToken(): string | null {
    try {
      return localStorage.getItem(this.TOKEN_KEY);
    } catch (error) {
      console.error('Failed to retrieve auth token:', error);
      return null;
    }
  }

  /**
   * Set the authentication token
   * @param token - The authentication token to store
   * @deprecated - With httpOnly cookies, tokens are set by the server
   */
  setToken(token: string): void {
    try {
      localStorage.setItem(this.TOKEN_KEY, token);
    } catch (error) {
      console.error('Failed to store auth token:', error);
    }
  }

  /**
   * Remove the authentication token
   * @deprecated - With httpOnly cookies, tokens are cleared by the server
   */
  removeToken(): void {
    try {
      localStorage.removeItem(this.TOKEN_KEY);
    } catch (error) {
      console.error('Failed to remove auth token:', error);
    }
  }

  /**
   * Check if user is authenticated
   * @returns boolean - true if authenticated, false otherwise
   * 
   * Note: This is a best-effort check. With httpOnly cookies,
   * the only way to truly know is to make an authenticated request.
   */
  isAuthenticated(): boolean {
    // With httpOnly cookies, we can't directly check the token
    // This is a fallback check for any client-side token
    const token = this.getToken();
    return token !== null && token.trim() !== '';
  }

  /**
   * Logout user
   * Clears client-side authentication state
   * 
   * Note: This does NOT call the backend logout endpoint.
   * Use logoutAsync() for a proper logout that revokes refresh tokens.
   */
  logout(): void {
    this.removeToken();
    this.notifyLogout();
  }

  subscribeToLogout(listener: () => void): () => void {
    this.logoutListeners.add(listener);

    return () => {
      this.logoutListeners.delete(listener);
    };
  }

  private notifyLogout(): void {
    this.logoutListeners.forEach((listener) => {
      listener();
    });
  }

  /**
   * Async logout that calls the backend to revoke tokens
   * This is the preferred method for logging out users.
   */
  async logoutAsync(): Promise<void> {
    try {
      await apiClient.post('/auth/logout');
    } catch (error) {
      console.error('Logout failed:', error);
      // Continue with client-side cleanup even if backend fails
    } finally {
      this.logout();
    }
  }
}

// Export singleton instance
export const authService = new AuthService();

// Export the class for testing purposes
export { AuthService };
