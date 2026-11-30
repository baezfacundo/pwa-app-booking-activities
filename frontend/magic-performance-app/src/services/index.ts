/**
 * Services Barrel Export
 * 
 * This file exports all services from a centralized location
 * for easier imports throughout the application.
 * 
 * Usage:
 * import { apiService, userService, authService, blobService, settingsService } from '../services';
 * 
 * Or import specific services:
 * import { userService } from '../services';
 */

// Export Auth Service
export { authService, AuthService } from './authService';

// Export API Service
export { apiService, apiClient } from './apiService';
export type { AxiosRequestConfig, AxiosResponse } from './apiService';

// Export User Service
export { userService, UserService } from './userService';

// Export Booking Service
export { bookingService, BookingService } from './bookingService';

// Export Blob Service
export * from './blobService';

// Export Settings Service
export * from './settingsService';

// Export Special Dates Service
export * from './specialDatesService';

// Export Weekly Slots Service
export * from './weeklySlotsService';

// Export Notifications Service
export * from './notificationsService';

// Export Push Notification Service
export * from './pushNotificationService';

// Re-export commonly used interfaces for convenience
export type {
  User,
  CreateUserRequest,
  LoginRequest,
  UpdateUserProfileRequest,
  UpdateUserScheduleRequest,
  ChangePasswordRequest,
  ScheduleItem
} from '../interfaces/UserManagementInterfaces';