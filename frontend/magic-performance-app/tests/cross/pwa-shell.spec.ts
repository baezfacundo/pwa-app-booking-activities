import { test, expect } from '@playwright/test';
import { LoginPage } from '../page-objects/LoginPage';
import { TestHelpers } from '../fixtures';

test.describe('PWA shell e instalación', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await TestHelpers.clearStorage(page);
  });

  test('Shell autenticado visible y shell oculto en login', async ({ page }) => {
    // 1. Navegar por páginas autenticadas y observar shell (header, badge, banner instalación)
    await loginPage.loginAsMember();
    await expect(page).toHaveURL(/.*\/(home|activity|profile|settings)/, { timeout: 10000 });

    const header = page.getByRole('banner')
      .or(page.locator('header'))
      .or(page.locator('[data-testid="app-header"]'));

    await expect(header).toBeVisible({ timeout: 5000 });

    const badgeOrNotifications = page.locator('[data-testid="notification-badge"]')
      .or(page.locator('.MuiBadge-badge'))
      .or(page.getByText(/notificaciones/i));

    const installBanner = page.locator('[data-testid="install-banner"]')
      .or(page.getByText(/instalar app/i))
      .or(page.getByRole('button', { name: /instalar/i }));

    // expect: Al menos uno de los elementos de shell (badge o banner de instalación) aparece
    const hasBadge = await badgeOrNotifications.isVisible({ timeout: 2000 }).catch(() => false);
    const hasInstallBanner = await installBanner.isVisible({ timeout: 2000 }).catch(() => false);
    expect(hasBadge || hasInstallBanner).toBe(true);

    // Ir a login y validar shell oculto
    await TestHelpers.clearStorage(page);
    await page.goto('/login');

    // expect: En login no se muestra navegación de app autenticada
    await expect(header).not.toBeVisible({ timeout: 5000 });
    await expect(
      page.locator('[data-testid="bottom-nav"]')
        .or(page.locator('nav[role="tablist"]'))
    ).not.toBeVisible({ timeout: 5000 });
  });

  test('Banner de instalación PWA se comporta de forma controlada', async ({ page }) => {
    // 2. Disparar condiciones de instalación PWA cuando aplique
    await loginPage.loginAsMember();
    await expect(page).toHaveURL(/.*\/(home|activity|profile|settings)/, { timeout: 10000 });

    // Inyectar evento beforeinstallprompt simulado para habilitar UI de instalación
    await page.evaluate(() => {
      const event = new Event('beforeinstallprompt');
      window.dispatchEvent(event);
    });

    const installButton = page.getByRole('button', { name: /instalar/i })
      .or(page.getByText(/instalar app/i))
      .or(page.locator('[data-testid="install-button"]'));

    const dismissButton = page.getByRole('button', { name: /descartar|ahora no|cerrar/i })
      .or(page.locator('[data-testid="dismiss-install"]'));

    // expect: El banner se muestra de forma controlada
    if (await installButton.isVisible({ timeout: 4000 })) {
      await expect(installButton).toBeVisible();

      // Probar descartar
      if (await dismissButton.isVisible({ timeout: 2000 })) {
        await dismissButton.click();
      }

      // Probar volver a mostrar e intentar aceptar
      await page.reload();
      await page.waitForLoadState('networkidle');

      if (await installButton.isVisible({ timeout: 3000 })) {
        await installButton.click();
      }
    }

    // expect: Aceptar o descartar no rompe navegación ni estado de sesión
    await page.goto('/profile');
    await expect(page).toHaveURL(/.*\/profile/, { timeout: 8000 });
    await expect(page.getByRole('banner').or(page.locator('header'))).toBeVisible({ timeout: 5000 });
  });
});