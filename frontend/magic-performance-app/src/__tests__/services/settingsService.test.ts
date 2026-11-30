import { describe, it, expect, beforeEach, vi } from 'vitest';
import { settingsService } from '../../services/settingsService';

const SETTINGS_KEY = 'magic-performance-settings';

// Stub the global Notification object so jsdom doesn't throw.
// settingsService reads Notification.permission in several paths.
vi.stubGlobal('Notification', { permission: 'default' as NotificationPermission });

describe('SettingsService', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  // ── loadSettings ────────────────────────────────────────────────────────────

  describe('loadSettings', () => {
    it('returns default settings when localStorage is empty', () => {
      const settings = settingsService.loadSettings();
      expect(settings.theme).toBe('light');
      expect(settings.notificationsEnabled).toBe(false);
    });

    it('returns saved settings merged with defaults', () => {
      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify({ theme: 'dark', notificationsEnabled: true }),
      );
      const settings = settingsService.loadSettings();
      expect(settings.theme).toBe('dark');
      expect(settings.notificationsEnabled).toBe(true);
    });

    it('always reflects the current Notification.permission', () => {
      const settings = settingsService.loadSettings();
      // We stubbed it to 'default'
      expect(settings.notificationPermission).toBe('default');
    });

    it('returns defaults when localStorage contains invalid JSON', () => {
      localStorage.setItem(SETTINGS_KEY, 'not-valid-json{{');
      const settings = settingsService.loadSettings();
      expect(settings.theme).toBe('light');
    });
  });

  // ── saveSettings ────────────────────────────────────────────────────────────

  describe('saveSettings', () => {
    it('persists partial settings to localStorage', () => {
      settingsService.saveSettings({ theme: 'dark' });
      const raw = localStorage.getItem(SETTINGS_KEY);
      expect(raw).not.toBeNull();
      const parsed = JSON.parse(raw!);
      expect(parsed.theme).toBe('dark');
    });

    it('merges with existing settings rather than overwriting them', () => {
      settingsService.saveSettings({ notificationsEnabled: true });
      settingsService.saveSettings({ theme: 'dark' });
      const settings = settingsService.loadSettings();
      expect(settings.notificationsEnabled).toBe(true);
      expect(settings.theme).toBe('dark');
    });
  });

  // ── setTheme / getTheme ──────────────────────────────────────────────────────

  describe('setTheme / getTheme', () => {
    it('getTheme returns "light" by default', () => {
      expect(settingsService.getTheme()).toBe('light');
    });

    it('setTheme persists "dark" and getTheme retrieves it', () => {
      settingsService.setTheme('dark');
      expect(settingsService.getTheme()).toBe('dark');
    });

    it('setTheme persists "light" after being set to "dark"', () => {
      settingsService.setTheme('dark');
      settingsService.setTheme('light');
      expect(settingsService.getTheme()).toBe('light');
    });
  });

  // ── setNotificationsEnabled / getNotificationsEnabled ───────────────────────

  describe('setNotificationsEnabled / getNotificationsEnabled', () => {
    it('getNotificationsEnabled returns false by default', () => {
      expect(settingsService.getNotificationsEnabled()).toBe(false);
    });

    it('setNotificationsEnabled(true) makes getNotificationsEnabled return true', () => {
      settingsService.setNotificationsEnabled(true);
      expect(settingsService.getNotificationsEnabled()).toBe(true);
    });

    it('setNotificationsEnabled(false) makes getNotificationsEnabled return false', () => {
      settingsService.setNotificationsEnabled(true);
      settingsService.setNotificationsEnabled(false);
      expect(settingsService.getNotificationsEnabled()).toBe(false);
    });
  });

  // ── resetSettings ───────────────────────────────────────────────────────────

  describe('resetSettings', () => {
    it('removes the settings key from localStorage', () => {
      settingsService.saveSettings({ theme: 'dark' });
      settingsService.resetSettings();
      expect(localStorage.getItem(SETTINGS_KEY)).toBeNull();
    });

    it('hasSettings returns false after resetSettings', () => {
      settingsService.saveSettings({ theme: 'dark' });
      settingsService.resetSettings();
      expect(settingsService.hasSettings()).toBe(false);
    });

    it('does not throw when called with no settings stored', () => {
      expect(() => settingsService.resetSettings()).not.toThrow();
    });

    it('loadSettings returns defaults after reset', () => {
      settingsService.setTheme('dark');
      settingsService.resetSettings();
      expect(settingsService.getTheme()).toBe('light');
    });
  });

  // ── hasSettings ─────────────────────────────────────────────────────────────

  describe('hasSettings', () => {
    it('returns false when nothing is stored', () => {
      expect(settingsService.hasSettings()).toBe(false);
    });

    it('returns true after saveSettings is called', () => {
      settingsService.saveSettings({ theme: 'light' });
      expect(settingsService.hasSettings()).toBe(true);
    });
  });

  // ── round-trip: save → reset → reload ────────────────────────────────────────

  describe('full round-trip', () => {
    it('save dark theme → reset → reload gives light (default)', () => {
      settingsService.setTheme('dark');
      expect(settingsService.getTheme()).toBe('dark');

      settingsService.resetSettings();
      expect(settingsService.getTheme()).toBe('light');
    });

    it('save multiple settings → load → values are preserved', () => {
      settingsService.setTheme('dark');
      settingsService.setNotificationsEnabled(true);

      const loaded = settingsService.loadSettings();
      expect(loaded.theme).toBe('dark');
      expect(loaded.notificationsEnabled).toBe(true);
    });
  });
});
