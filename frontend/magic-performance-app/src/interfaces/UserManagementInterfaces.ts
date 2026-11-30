// Interfaces for User Management

// User roles
export type UserRole = 'admin' | 'member';

export interface ScheduleItem {
  day: string;
  time: string;
}

export interface User {
  id: string;
  role: UserRole;
  email: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  avatarUrl: string;
  weeklyLimit: number;
  defaultSchedule: ScheduleItem[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  deactivatedAt?: string;
}

export interface CreateUserRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  birthDate?: string;
  role?: UserRole;
  avatarUrl?: string;
  weeklyLimit?: number;
  defaultSchedule?: ScheduleItem[];
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: User;
  token: string;
}

export interface UpdateUserProfileRequest {
  firstName?: string;
  lastName?: string;
  birthDate?: string;
  avatarUrl?: string;
  weeklyLimit?: number;
  role?: UserRole;
}

export interface UpdateUserScheduleRequest {
  defaultSchedule: ScheduleItem[];
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface UserFormData {
  email: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  role?: UserRole;
  avatarUrl?: string;
  weeklyLimit?: number;
  defaultSchedule?: ScheduleItem[];
}