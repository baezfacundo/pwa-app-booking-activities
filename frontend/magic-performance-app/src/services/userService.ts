import { apiService } from './apiService';
import { authService } from './authService';
import type { 
  User, 
  CreateUserRequest, 
  LoginRequest,
  UpdateUserProfileRequest,
  UpdateUserScheduleRequest,
  ChangePasswordRequest
} from '../interfaces/UserManagementInterfaces';

type ApiDataResponse<T> = {
  data: T;
  timestamp: string;
  version?: string;
};

type LoginApiResponse = {
  data: {
    user: User;
  };
  timestamp: string;
  version?: string;
};

/**
 * User Service
 * Handles all user-related API calls using the base apiService
 */
class UserService {
  private readonly baseUrl = '/users';

  /**
   * List all users (admin only)
   * @returns Promise<User[]> - Array of all users
   */
  async listUsers(): Promise<User[]> {
    const response = await apiService.get<ApiDataResponse<User[]>>(this.baseUrl);
    return response.data;
  }

  /**
   * Get user by ID
   * @param id - User ID to retrieve
   * @returns Promise<User> - User data without password hash
   */
  async getUserById(id: string): Promise<User> {
    const response = await apiService.get<ApiDataResponse<User>>(`${this.baseUrl}/${id}`);
    return response.data;
  }

  /**
   * Create a new user
   * @param userData - User creation data
   * @returns Promise<User> - Created user data without password hash
   */
  async createUser(userData: CreateUserRequest): Promise<User> {
    const response = await apiService.post<ApiDataResponse<User>, CreateUserRequest>(this.baseUrl, userData);
    return response.data;
  }

  /**
   * Login user
    * @param credentials - Email and password
   * @returns Promise<User> - User data if login successful (token in httpOnly cookie)
   */
  async loginUser(credentials: LoginRequest): Promise<User> {
    const response = await apiService.post<LoginApiResponse, LoginRequest>(`${this.baseUrl}/login`, credentials);
    
    // Token is automatically stored in httpOnly cookie by the browser
    // No manual token management needed
    
    // Return just the user data
    return response.data.user;
  }

  /**
   * Update user profile (excluding password)
   * @param id - User ID to update
   * @param profileData - Profile data to update
   * @returns Promise<User> - Updated user data
   */
  async updateUserProfile(id: string, profileData: UpdateUserProfileRequest): Promise<User> {
    const response = await apiService.put<ApiDataResponse<User>, UpdateUserProfileRequest>(
      `${this.baseUrl}/${id}/profile`, 
      profileData
    );
    return response.data;
  }

  /**
   * Update user's default schedule
   * @param id - User ID to update
   * @param scheduleData - Schedule data to update
   * @returns Promise<User> - Updated user data
   */
  async updateUserSchedule(id: string, scheduleData: UpdateUserScheduleRequest): Promise<User> {
    const response = await apiService.put<ApiDataResponse<User>, UpdateUserScheduleRequest>(
      `${this.baseUrl}/${id}/schedule`, 
      scheduleData
    );
    return response.data;
  }

  /**
   * Change user password
   * @param id - User ID
   * @param passwordData - Current and new password
   * @returns Promise<{message: string}> - Success message
   */
  async changeUserPassword(id: string, passwordData: ChangePasswordRequest): Promise<{message: string}> {
    const response = await apiService.put<ApiDataResponse<{message: string}>, ChangePasswordRequest>(
      `${this.baseUrl}/${id}/password`, 
      passwordData
    );
    return response.data;
  }

  /**
   * Delete user permanently
   * @param id - User ID to delete
   * @returns Promise<{message: string}> - Success message
   */
  async deleteUser(id: string): Promise<{message: string}> {
    const response = await apiService.delete<ApiDataResponse<{message: string}>>(`${this.baseUrl}/${id}`);
    return response.data;
  }

  /**
   * Deactivate user (soft delete)
   * @param id - User ID to deactivate
   * @returns Promise<User> - Deactivated user data
   */
  async deactivateUser(id: string): Promise<User> {
    const response = await apiService.patch<ApiDataResponse<User>>(`${this.baseUrl}/${id}/deactivate`);
    return response.data;
  }

  /**
   * Reactivate previously deactivated user
   * @param id - User ID to reactivate
   * @returns Promise<User> - Reactivated user data
   */
  async reactivateUser(id: string): Promise<User> {
    const response = await apiService.patch<ApiDataResponse<User>>(`${this.baseUrl}/${id}/reactivate`);
    return response.data;
  }

  /**
   * Get current user info from token
   * This assumes the token contains user info or we have a /me endpoint
   * @returns Promise<User | null> - Current user or null if not authenticated
   */
  async getCurrentUser(): Promise<User | null> {
    // This would require a /me endpoint in the backend
    // For now, we can return null or implement token parsing
    if (!authService.isAuthenticated()) {
      return null;
    }
    
    // If we had a /me endpoint:
    // return await apiService.get<User>('/users/me');
    
    // For now, return null - this should be implemented with proper authentication
    return null;
  }

  /**
   * Logout user
   * Clears local storage and redirects if needed
   */
  logout(): void {
    authService.logout();
    // Additional cleanup can be added here
  }
}

// Export singleton instance
export const userService = new UserService();

// Export the class for testing purposes
export { UserService };