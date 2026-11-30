// import { getEnvVar } from "./envHelpers";

// Application Constants
export const APP_CONSTANTS = {
  // PWA
  PWA_UPDATE_CHECK_PERIOD: 60 * 60 * 1000, // 1 hour in milliseconds
  
  // Theme
  THEME_STORAGE_KEY: 'magic-performance-theme',
  
  // Booking System
  DEFAULT_SESSION_CAPACITY: 7,

  // Admin Storage Keys
  ADMIN_NO_CLASS_DATES_KEY: 'admin-no-class-dates',
  ADMIN_ADDITIONAL_ACTIVITY_DATES_KEY: 'admin-additional-activity-dates',
  
  // Notifications
  NOTIFICATIONS_ENABLED_KEY: 'notifications-enabled',
} as const;

// Navigation Routes
export const ROUTES = {
  // Authentication
  LOGIN: '/login',
  REGISTER: '/register',
  FORGOT_PASSWORD: '/forgot-password',
  
  // Main App
  HOME: '/home',
  ACTIVITY: '/activity',
  PROFILE: '/profile',
  SETTINGS: '/settings',
  
  // Admin
  ADMIN: '/admin',
  ADMIN_HOME: '/admin/home',
  ADMIN_USERS: '/admin/users',
  ADMIN_SCHEDULES: '/admin/schedules',
} as const;


// Default Admin Time Slots
export const DEFAULT_ADMIN_TIME_SLOTS = [
  { id: '1', time: '08:00', day: 'monday', enabled: true },
  { id: '2', time: '09:00', day: 'monday', enabled: true },
  { id: '3', time: '15:00', day: 'monday', enabled: true },
  { id: '4', time: '18:00', day: 'monday', enabled: true },
  { id: '5', time: '19:00', day: 'monday', enabled: true },
  { id: '6', time: '08:00', day: 'wednesday', enabled: true },
  { id: '7', time: '09:00', day: 'wednesday', enabled: true },
  { id: '8', time: '15:00', day: 'wednesday', enabled: true },
  { id: '9', time: '18:00', day: 'wednesday', enabled: true },
  { id: '10', time: '19:00', day: 'wednesday', enabled: true },
];

// Booking Steps
export const BOOKING_STEPS = ["Elegir día", "Elegir horario", "Confirmar turno"] as const;

// Auth Page Paths (for conditional navigation)
export const AUTH_PAGES = [ROUTES.LOGIN, ROUTES.REGISTER, ROUTES.FORGOT_PASSWORD] as const;

// Bottom Navigation Routes (in order)
export const BOTTOM_NAV_ROUTES = [
  ROUTES.HOME,
  ROUTES.ACTIVITY,
  ROUTES.PROFILE,
  ROUTES.SETTINGS,
  ROUTES.ADMIN,
] as const;

export function getBottomNavRoutes(role?: string): string[] {
  if (role === 'admin') {
    return [ROUTES.ADMIN_HOME, ROUTES.ACTIVITY, ROUTES.PROFILE, ROUTES.SETTINGS, ROUTES.ADMIN];
  }

  return BOTTOM_NAV_ROUTES.filter((route) => route !== ROUTES.ADMIN);
}

// Status colors for training activities
export const STATUS_COLORS = {
  completed: '#4ade80',  // Green
  cancelled: '#f87171',  // Red
  upcoming: '#60a5fa',   // Blue
} as const;

export const LogType = {
  ERROR: "error",
  INFO: "info",
  WARN: "warn",
  SUCCESS: "success",
  DEFAULT: "default",
} as const;

export type LogType = (typeof LogType)[keyof typeof LogType];

// Service Worker message types
export const SW_MESSAGE_TYPES = {
  PUSH_NOTIFICATION_RECEIVED: 'PUSH_NOTIFICATION_RECEIVED',
} as const;

// Notification type literals
export const NOTIFICATION_TYPES = {
  ANNOUNCEMENT: 'announcement',
  CANCEL: 'cancel',
  EXTRA_CLASS: 'extra-class',
} as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[keyof typeof NOTIFICATION_TYPES];

// Exception type literals
export const EXCEPTION_TYPES = {
  CANCEL: 'cancel',
  EXTRA: 'extra',
} as const;

export type ExceptionType = (typeof EXCEPTION_TYPES)[keyof typeof EXCEPTION_TYPES];

// Validation error messages (Spanish)
export const VALIDATION_MESSAGES = {
  EMAIL_REQUIRED: 'El email es requerido',
  EMAIL_INVALID: 'Por favor ingresa un email válido',
  FIRST_NAME_REQUIRED: 'El nombre es requerido',
  LAST_NAME_REQUIRED: 'El apellido es requerido',
  PASSWORD_REQUIRED: 'La contraseña es requerida',
  PASSWORD_MIN_LENGTH_6: 'La contraseña debe tener al menos 6 caracteres',
  PASSWORD_MIN_LENGTH_8: 'La contraseña debe tener al menos 8 caracteres',
  PASSWORD_CONFIRM: 'Confirma tu contraseña',
  PASSWORD_MISMATCH: 'Las contraseñas no coinciden',
  BIRTH_DATE_REQUIRED: 'La fecha de nacimiento es requerida',
  MIN_AGE_REGISTER: 'Debes tener al menos 13 años para registrarte',
  MIN_AGE_GENERIC: 'Debes tener al menos 13 años',
} as const;

// export const azureStorageAccountName = getEnvVar(
//   "VITE_APP_AZURE_STORAGE_ACCOUNT_NAME",
//   ""
// );
