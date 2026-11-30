/**
 * Settings Service
 * Manages application settings persistence in localStorage
 */

import { consoleLog } from '../helpers/consoleLogger';
import { LogType } from '../helpers/constants';

export interface AppSettings {
  theme: 'light' | 'dark';
  notificationsEnabled: boolean;
  notificationPermission: NotificationPermission;
}

class SettingsService {
  private readonly SETTINGS_KEY = 'magic-performance-settings';

  private defaultSettings: AppSettings = {
    theme: 'light',
    notificationsEnabled: false,
    notificationPermission: 'default'
  };

  /**
   * Get current notification permission safely
   */
  private getNotificationPermission(): NotificationPermission {
    try {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        return Notification.permission;
      }
    } catch (error) {
      consoleLog(LogType.WARN, 'Failed to get notification permission', error);
    }
    return 'default';
  }

  /**
   * Load settings from localStorage
   */
  loadSettings(): AppSettings {
    try {
      // Check if localStorage is available
      if (typeof window === 'undefined' || !window.localStorage) {
        return {
          ...this.defaultSettings,
          notificationPermission: this.getNotificationPermission()
        };
      }

      const savedSettings = localStorage.getItem(this.SETTINGS_KEY);
      if (savedSettings) {
        const parsed = JSON.parse(savedSettings);
        return {
          ...this.defaultSettings,
          ...parsed,
          // Always get current permission state from browser
          notificationPermission: this.getNotificationPermission()
        };
      }
    } catch (error) {
      consoleLog(LogType.WARN, 'Failed to load settings from localStorage', error);
    }
    
    return {
      ...this.defaultSettings,
      notificationPermission: this.getNotificationPermission()
    };
  }

  /**
   * Save settings to localStorage
   */
  saveSettings(settings: Partial<AppSettings>): void {
    try {
      // Check if localStorage is available
      if (typeof window === 'undefined' || !window.localStorage) {
        consoleLog(LogType.WARN, 'localStorage not available');
        return;
      }

      const currentSettings = this.loadSettings();
      const updatedSettings = {
        ...currentSettings,
        ...settings
      };
      
      localStorage.setItem(this.SETTINGS_KEY, JSON.stringify(updatedSettings));
    } catch (error) {
      consoleLog(LogType.ERROR, 'Failed to save settings to localStorage', error);
    }
  }

  /**
   * Update theme setting
   */
  setTheme(theme: 'light' | 'dark'): void {
    this.saveSettings({ theme });
  }

  /**
   * Get current theme
   */
  getTheme(): 'light' | 'dark' {
    return this.loadSettings().theme;
  }

  /**
   * Update notifications setting
   */
  setNotificationsEnabled(enabled: boolean): void {
    this.saveSettings({ 
      notificationsEnabled: enabled,
      notificationPermission: Notification.permission
    });
  }

  /**
   * Get notifications enabled state
   */
  getNotificationsEnabled(): boolean {
    return this.loadSettings().notificationsEnabled;
  }

  /**
   * Update notification permission
   */
  setNotificationPermission(permission: NotificationPermission): void {
    this.saveSettings({ notificationPermission: permission });
  }

  /**
   * Reset settings to default
   */
  resetSettings(): void {
    try {
      localStorage.removeItem(this.SETTINGS_KEY);
    } catch (error) {
      consoleLog(LogType.ERROR, 'Failed to reset settings', error);
    }
  }

  /**
   * Check if settings exist in localStorage
   */
  hasSettings(): boolean {
    return localStorage.getItem(this.SETTINGS_KEY) !== null;
  }
}

// Export singleton instance
export const settingsService = new SettingsService();
export default settingsService;