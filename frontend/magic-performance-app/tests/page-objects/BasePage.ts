import { Page, Locator } from '@playwright/test';

/**
 * Clase base para Page Objects
 * Proporciona métodos comunes y utilidades para interactuar con la página
 */
export class BasePage {
  page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  /**
   * Navega a una ruta relativa
   */
  async goto(path: string) {
    await this.page.goto(path, { waitUntil: 'domcontentloaded' });
  }

  /**
   * Espera a que la página esté lista
   */
  async waitForPageReady() {
    await this.page.waitForLoadState('domcontentloaded');
  }

  /**
   * Toma un screenshot
   */
  async takeScreenshot(name: string) {
    await this.page.screenshot({ path: `screenshots/${name}.png` });
  }

  /**
   * Rellena un input por label
   */
  async fillInputByLabel(label: string, value: string) {
    await this.page.getByLabel(label).fill(value);
  }

  /**
   * Hace clic en un botón por su nombre
   */
  async clickButtonByName(name: string | RegExp) {
    await this.page.getByRole('button', { name }).click();
  }

  /**
   * Verifica que un elemento sea visible
   */
  async isElementVisible(locator: Locator): Promise<boolean> {
    try {
      await locator.waitFor({ state: 'visible', timeout: 5_000 });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Espera a que un elemento esté visible
   */
  async waitForElement(locator: Locator, timeout = 10_000) {
    await locator.waitFor({ state: 'visible', timeout });
  }

  /**
   * Obtiene el URL actual (ruta relativa)
   */
  async getCurrentRoute(): Promise<string> {
    const url = this.page.url();
    const baseURL = new URL(url).origin;
    return url.replace(baseURL, '');
  }
}
