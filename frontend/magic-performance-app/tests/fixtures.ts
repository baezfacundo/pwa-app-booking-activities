import { Page } from '@playwright/test';

/**
 * Test fixtures y datos reutilizables para todos los tests
 */

export function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value?.trim()) {
    throw new Error(`Falta configurar ${name} para ejecutar este E2E`);
  }
  return value;
}

// Leer solo al usar cada credencial permite ejecutar tests sin login y --list.
export const TEST_USERS = {
  member: {
    get email() { return requiredEnv('E2E_MEMBER_EMAIL'); },
    get password() { return requiredEnv('E2E_MEMBER_PASSWORD'); },
    get newPassword() { return requiredEnv('E2E_MEMBER_NEW_PASSWORD'); },
  },
  admin: {
    get email() { return requiredEnv('E2E_ADMIN_EMAIL'); },
    get password() { return requiredEnv('E2E_ADMIN_PASSWORD'); },
  },
};

// Timeouts comunes
export const TIMEOUTS = {
  SHORT: 5_000,
  NORMAL: 10_000,
  LONG: 30_000,
};

// URLs comunes (relativas a baseURL en config)
export const ROUTES = {
  LOGIN: '/',
  HOME: '/home',
  PROFILE: '/profile',
  ADMIN: '/admin',
  SETTINGS: '/settings',
};

/**
 * Utilidades para tests
 */
export class TestHelpers {
  /**
   * Espera a que la app esté lista después de un login
   */
  static async waitForAppReady(page: Page) {
    await page.waitForLoadState('networkidle');
  }

  /**
   * Limpia el localStorage y sessionStorage
   */
  static async clearStorage(page: Page) {
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
  }

  /**
   * Navega a una ruta y espera que la app esté lista
   */
  static async navigateToRoute(page: Page, route: string) {
    await page.goto(route);
    await this.waitForAppReady(page);
  }

  /**
   * Captura la URL actual sin incluir la baseURL
   */
  static async getCurrentRoute(page: Page): Promise<string> {
    const url = page.url();
    const baseURL = new URL(url).origin;
    return url.replace(baseURL, '');
  }
}
