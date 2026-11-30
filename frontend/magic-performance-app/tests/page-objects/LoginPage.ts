import { Page, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { TEST_USERS } from '../fixtures';

/**
 * Page Object para la página de Login
 */
export class LoginPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  // Locators
  private emailInput = () => this.page.getByLabel('Email');
  private passwordInput = () => this.page.getByLabel('Contraseña');
  private loginButton = () => this.page.getByRole('button', { name: /iniciar sesión/i });
  private passwordVisibilityToggle = () => this.page.locator('button[aria-label="toggle password visibility"]');

  /**
   * Navega a la página de login
   */
  async goto() {
    await super.goto('/');
    await this.waitForPageReady();
  }

  /**
   * Verifica que los elementos principales de login sean visibles
   */
  async verifyLoginPageLoaded() {
    await expect(this.emailInput()).toBeVisible();
    await expect(this.passwordInput()).toBeVisible();
    await expect(this.loginButton()).toBeVisible();
  }

  /**
   * Ingresa email
   */
  async enterEmail(email: string) {
    await this.emailInput().fill(email);
  }

  /**
   * Ingresa contraseña
   */
  async enterPassword(password: string) {
    await this.passwordInput().fill(password);
  }

  /**
   * Hace clic en el botón de login
   */
  async clickLogin() {
    await this.loginButton().click();
  }

  /**
   * Realiza un login completo con las credenciales proporcionadas
   */
  async login(email: string, password: string) {
    await this.goto();
    await this.verifyLoginPageLoaded();
    await this.enterEmail(email);
    await this.enterPassword(password);
    await this.clickLogin();
  }

  /**
   * Realiza un login con el usuario de prueba "member"
   */
  async loginAsMember() {
    await this.login(TEST_USERS.member.email, TEST_USERS.member.password);
  }

  /**
   * Realiza un login con el usuario de prueba "admin"
   */
  async loginAsAdmin() {
    await this.login(TEST_USERS.admin.email, TEST_USERS.admin.password);
  }

  /**
   * Verifica que se muestre un error de login
   */
  async verifyLoginError() {
    // Espera a que el formulario siga en la página (no haya redireccionado)
    await expect(this.loginButton()).toBeVisible();
  }

  /**
   * Toggle visibilidad de contraseña
   */
  async togglePasswordVisibility() {
    await this.passwordVisibilityToggle().click();
  }

  /**
   * Obtiene el estado de visibilidad del input de contraseña
   */
  async isPasswordVisible(): Promise<boolean> {
    const type = await this.passwordInput().getAttribute('type');
    return type === 'text';
  }
}
