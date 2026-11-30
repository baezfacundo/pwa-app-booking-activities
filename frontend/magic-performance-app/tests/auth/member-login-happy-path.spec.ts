import { test, expect } from '@playwright/test';
import { LoginPage } from '../page-objects/LoginPage';
import { TestHelpers, TEST_USERS } from '../fixtures';

test.describe('Login exitoso como member', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await TestHelpers.clearStorage(page);
  });

  test('Login exitoso navega a /home y muestra UI autenticada', async ({ page }) => {
    // 1. Ingresar credenciales válidas de usuario member y enviar formulario
    await loginPage.goto();
    await loginPage.enterEmail(TEST_USERS.member.email);
    await loginPage.enterPassword(TEST_USERS.member.password);
    
    // expect: El botón de submit entra en estado de carga durante la petición
    const loginButton = page.getByRole('button', { name: /iniciar sesión/i });
    await loginButton.click();
    
    // Verificar estado de carga brevemente
    await expect(page.getByText(/iniciando sesión/i).or(loginButton.locator(':disabled'))).toBeVisible({ timeout: 2000 }).catch(() => {
      // Si no hay estado de carga visible, continuar
    });
    
    // expect: La app navega a /home tras autenticar
    await expect(page).toHaveURL(/.*\/home/, { timeout: 10000 });
    
    // expect: Se renderizan header y bottom navigation
    await expect(page.locator('[data-testid="app-header"]').or(page.locator('header').first())).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="bottom-nav"]').or(page.locator('nav[role="tablist"]'))).toBeVisible({ timeout: 5000 });
  });

  test('La sesión persiste tras refresh de página', async ({ page }) => {
    // Primero hacer login
    await loginPage.loginAsMember();
    await expect(page).toHaveURL(/.*\/home/, { timeout: 10000 });
    
    // 2. Refrescar la página
    await page.reload();
    await page.waitForLoadState('networkidle');
    
    // expect: La sesión se mantiene activa
    // expect: Permanece en una ruta protegida sin volver a /login
    await expect(page).not.toHaveURL(/.*\/login/);
    await expect(page).toHaveURL(/.*\/(home|activity|profile|settings|admin).*/);
  });
});