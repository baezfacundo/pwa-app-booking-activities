import { test, expect } from '@playwright/test';
import { LoginPage } from '../page-objects/LoginPage';
import { TestHelpers } from '../fixtures';

test.describe('Responsive y navegación móvil', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await TestHelpers.clearStorage(page);
  });

  test('Flujos críticos en mobile mantienen layout y navegación usable', async ({ page }) => {
    // 1. Ejecutar flujos críticos en viewport móvil
    await page.setViewportSize({ width: 390, height: 844 });

    await loginPage.loginAsMember();
    await expect(page).toHaveURL(/.*\/home/, { timeout: 10000 });

    // expect: Layout no se rompe en formularios, tablas y cards
    const rootOverflow = await page.evaluate(() => {
      const root = document.documentElement;
      return root.scrollWidth > root.clientWidth;
    });
    expect(rootOverflow).toBe(false);

    // expect: Bottom nav y drawer son operables en móvil
    const bottomNav = page.locator('[data-testid="bottom-nav"]')
      .or(page.locator('nav[role="tablist"]'))
      .or(page.getByRole('navigation'));

    if (await bottomNav.isVisible({ timeout: 5000 })) {
      await expect(bottomNav).toBeVisible();

      const activityTab = page.getByRole('tab', { name: /activity|actividad/i })
        .or(page.getByRole('link', { name: /activity|actividad/i }));

      if (await activityTab.isVisible({ timeout: 2000 })) {
        await activityTab.click();
        await expect(page).toHaveURL(/.*\/activity/, { timeout: 8000 });
      }
    }

    const drawerButton = page.getByRole('button', { name: /notificaciones|menu|menú/i })
      .or(page.locator('[aria-label*="notification" i]'))
      .or(page.locator('[data-testid="open-drawer"]'));

    if (await drawerButton.isVisible({ timeout: 3000 })) {
      await drawerButton.click();
      await expect(
        page.getByText(/notificaciones/i)
          .or(page.locator('[role="dialog"]'))
          .or(page.locator('[data-testid="notifications-drawer"]'))
      ).toBeVisible({ timeout: 5000 });

      await page.keyboard.press('Escape');
    }
  });

  test('Flujos críticos en desktop mantienen layout usable', async ({ page }) => {
    // 1. Ejecutar flujos críticos en viewport desktop
    await page.setViewportSize({ width: 1366, height: 900 });

    await loginPage.loginAsAdmin();
    await page.goto('/admin/users');
    await page.waitForLoadState('networkidle');

    // expect: Layout no se rompe en formularios, tablas y cards
    const rootOverflow = await page.evaluate(() => {
      const root = document.documentElement;
      return root.scrollWidth > root.clientWidth;
    });
    expect(rootOverflow).toBe(false);

    await expect(
      page.getByText(/usuarios/i)
        .or(page.getByRole('table'))
        .or(page.locator('[data-testid="users-table"]'))
    ).toBeVisible({ timeout: 5000 });
  });

  test('Diálogos en mobile abren y cierran sin desbordes críticos', async ({ page }) => {
    // 2. Validar apertura/cierre de diálogos en mobile
    await page.setViewportSize({ width: 375, height: 812 });

    await loginPage.loginAsAdmin();
    await page.goto('/admin/users');
    await page.waitForLoadState('networkidle');

    const openDialogButton = page.getByRole('button', { name: /crear|agregar|nuevo/i })
      .or(page.locator('[data-testid="create-user"]'))
      .first();

    if (await openDialogButton.isVisible({ timeout: 5000 })) {
      await openDialogButton.click();

      const dialog = page.locator('[role="dialog"]').first();
      await expect(dialog).toBeVisible({ timeout: 5000 });

      // expect: Contenido es usable sin desbordes críticos
      const dialogOverflow = await dialog.evaluate((el) => el.scrollWidth > el.clientWidth);
      expect(dialogOverflow).toBe(false);

      // expect: Botones de acción permanecen accesibles
      await expect(
        page.getByRole('button', { name: /guardar|crear|cancelar|cerrar/i })
      ).toBeVisible({ timeout: 5000 });

      const closeDialogButton = page.getByRole('button', { name: /cerrar|cancelar/i }).first();
      if (await closeDialogButton.isVisible({ timeout: 2000 })) {
        await closeDialogButton.click();
      } else {
        await page.keyboard.press('Escape');
      }

      await expect(dialog).not.toBeVisible({ timeout: 5000 });
    }
  });
});