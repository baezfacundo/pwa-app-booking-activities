import { test, expect } from '@playwright/test';
import { LoginPage } from '../page-objects/LoginPage';
import { TestHelpers, TEST_USERS } from '../fixtures';

test.describe('Manejo de errores y feedback', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await TestHelpers.clearStorage(page);
  });

  test('Fallos 5xx/timeout muestran feedback y no bloquean UI', async ({ page }) => {
    // 1. Simular fallos 5xx/timeout en endpoints clave (login, bookings, users, weekly-slots)
    await page.route('**/api/users/login', async (route) => {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Internal server error' }),
      });
    });

    await loginPage.goto();
    await loginPage.enterEmail(TEST_USERS.member.email);
    await loginPage.enterPassword(TEST_USERS.member.password);
    await loginPage.clickLogin();

    // expect: Cada pantalla muestra mensaje de error entendible
    await expect(
      page.getByText(/error/i)
        .or(page.getByText(/no pudimos/i))
        .or(page.getByText(/intenta nuevamente/i))
        .or(page.getByText(/problema/i))
    ).toBeVisible({ timeout: 8000 });

    // expect: No quedan loaders infinitos ni UI bloqueada
    await expect(
      page.locator('[data-testid="loading"]')
        .or(page.locator('.loading'))
        .or(page.getByText(/cargando/i))
    ).not.toBeVisible({ timeout: 8000 });

    await expect(page.getByRole('button', { name: /iniciar sesión/i })).toBeEnabled();
  });

  test('Pantallas protegidas manejan errores de bookings/users/weekly-slots', async ({ page }) => {
    // 1. Simular fallos 5xx/timeout en endpoints clave (bookings, users, weekly-slots)
    await page.route('**/api/users/me/upcoming-bookings**', async (route) => {
      await route.fulfill({
        status: 504,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Gateway timeout' }),
      });
    });

    await page.route('**/api/users**', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Service unavailable' }),
        });
      } else {
        await route.continue();
      }
    });

    await page.route('**/api/settings/weekly-slots**', async (route) => {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Failed to load weekly slots' }),
      });
    });

    await loginPage.loginAsAdmin();
    await page.goto('/admin/home');
    await page.waitForLoadState('networkidle');

    // expect: Cada pantalla muestra mensaje de error entendible
    await expect(
      page.getByText(/error/i)
        .or(page.getByText(/no pudimos/i))
        .or(page.getByText(/intenta más tarde/i))
        .or(page.getByText(/problema/i))
    ).toBeVisible({ timeout: 8000 });

    // expect: No quedan loaders infinitos ni UI bloqueada
    await expect(
      page.locator('[data-testid="loading"]')
        .or(page.locator('.loading'))
        .or(page.getByText(/cargando/i))
    ).not.toBeVisible({ timeout: 8000 });
  });

  test('Reintento luego de error recupera la acción', async ({ page }) => {
    // 2. Reintentar acción luego de error
    let shouldFail = true;

    await page.route('**/api/settings/weekly-slots**', async (route) => {
      if (shouldFail) {
        shouldFail = false;
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Temporary error' }),
        });
        return;
      }
      await route.continue();
    });

    await loginPage.loginAsAdmin();
    await page.goto('/admin/schedules');
    await page.waitForLoadState('networkidle');

    await expect(
      page.getByText(/error/i)
        .or(page.getByText(/no pudimos/i))
        .or(page.getByText(/problema/i))
    ).toBeVisible({ timeout: 8000 });

    const retryButton = page.getByRole('button', { name: /reintentar/i })
      .or(page.getByRole('button', { name: /volver a intentar/i }));

    if (await retryButton.isVisible({ timeout: 3000 })) {
      await retryButton.click();
    } else {
      await page.reload();
    }

    await page.waitForLoadState('networkidle');

    // expect: La acción puede recuperarse al normalizar red
    await expect(page.getByText(/error/i)).not.toBeVisible({ timeout: 8000 });

    // expect: Los mensajes de éxito/error no se superponen indebidamente
    const visibleAlerts = page.locator('[role="alert"]:visible');
    await expect(visibleAlerts).toHaveCount(0, { timeout: 5000 });
  });
});
