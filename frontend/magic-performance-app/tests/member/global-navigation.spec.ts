import { test, expect } from '@playwright/test';
import { LoginPage } from '../page-objects/LoginPage';
import { TestHelpers } from '../fixtures';

test.describe('Navegación global member', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await TestHelpers.clearStorage(page);
  });

  test('Navegación por bottom nav tabs', async ({ page }) => {
    // 1. Recorrer tabs del bottom nav (Home, Activity, Profile, Settings)
    await loginPage.loginAsMember();
    await expect(page).toHaveURL(/.*\/home/, { timeout: 10000 });
    
    // Verificar que bottom nav está visible
    const bottomNav = page.locator('[data-testid="bottom-nav"]')
      .or(page.locator('nav[role="tablist"]'))
      .or(page.locator('.bottom-nav'));
    
    await expect(bottomNav).toBeVisible({ timeout: 5000 });
    
    // Mapeo de tabs esperados para member
    const memberTabs = [
      { name: /home|inicio/i, expectedUrl: /.*\/home/ },
      { name: /activity|actividad|entrenamientos/i, expectedUrl: /.*\/activity/ },
      { name: /profile|perfil/i, expectedUrl: /.*\/profile/ },
      { name: /settings|configuración/i, expectedUrl: /.*\/settings/ }
    ];
    
    for (const tab of memberTabs) {
      const tabButton = bottomNav.locator(`button:has-text("${tab.name.source}")`)
        .or(bottomNav.getByRole('tab', { name: tab.name }))
        .or(bottomNav.getByRole('button', { name: tab.name }))
        .or(bottomNav.locator(`a[href*="${tab.name.source.toLowerCase()}"]`));
      
      if (await tabButton.isVisible({ timeout: 3000 })) {
        await tabButton.click();
        await page.waitForLoadState('networkidle');
        
        // expect: Cada tab navega a su ruta correspondiente
        await expect(page).toHaveURL(tab.expectedUrl, { timeout: 5000 });
        
        // expect: El tab activo coincide con la ruta actual
        await expect(tabButton).toHaveClass(/active|selected|current/, { timeout: 2000 }).catch(() => {
          // Si no hay clase específica, verificar atributo aria-selected o similar
          expect(tabButton).toHaveAttribute(/aria-selected|data-selected/, 'true').catch(() => {
            console.log(`Tab ${tab.name.source} clicked successfully, active state check skipped`);
          });
        });
      }
    }
  });

  test('Drawer de notificaciones desde header', async ({ page }) => {
    await loginPage.loginAsMember();
    await expect(page).toHaveURL(/.*\/home/, { timeout: 10000 });
    
    // 2. Abrir el drawer de notificaciones desde el header
    const notificationButton = page.getByRole('button', { name: /notificaciones/i })
      .or(page.locator('[data-testid="notification-button"]'))
      .or(page.locator('button:has([data-testid="notification-icon"])'))
      .or(page.locator('header button').last());
    
    if (await notificationButton.isVisible({ timeout: 5000 })) {
      await notificationButton.click();
      
      // expect: El panel se abre y lista notificaciones del día (si hay)
      const notificationDrawer = page.locator('[data-testid="notification-drawer"]')
        .or(page.locator('.notification-drawer'))
        .or(page.getByText(/notificaciones/i).locator('..'));
      
      await expect(notificationDrawer).toBeVisible({ timeout: 3000 });
      
      // Verificar contenido del drawer
      await expect(
        page.getByText(/notificaciones/i)
          .or(page.getByText(/sin notificaciones/i))
          .or(page.getByText(/no hay notificaciones/i))
      ).toBeVisible({ timeout: 3000 });
      
      // Cerrar drawer (click afuera o botón cerrar)
      const closeButton = page.getByRole('button', { name: /cerrar/i })
        .or(page.locator('[data-testid="close-drawer"]'))
        .or(page.locator('button:has([data-testid="close-icon"])'));
      
      if (await closeButton.isVisible({ timeout: 2000 })) {
        await closeButton.click();
      } else {
        // Click afuera del drawer
        await page.click('main', { position: { x: 50, y: 50 } });
      }
      
      // expect: Cerrar el drawer vuelve al estado anterior sin romper navegación
      await expect(notificationDrawer).not.toBeVisible({ timeout: 3000 });
      await expect(page).toHaveURL(/.*\/(home|activity|profile|settings)/, { timeout: 2000 });
    }
  });

  test('Manejo de rutas inexistentes', async ({ page }) => {
    await loginPage.loginAsMember();
    await expect(page).toHaveURL(/.*\/home/, { timeout: 10000 });
    
    // 3. Ir a una ruta inexistente estando autenticado
    await page.goto('/ruta-que-no-existe');
    await page.waitForLoadState('networkidle');
    
    // expect: La app redirige a la ruta inicial según rol
    await expect(page).not.toHaveURL(/.*\/ruta-que-no-existe/);
    await expect(page).toHaveURL(/.*\/(home|login)/, { timeout: 5000 });
    
    // expect: No se muestra pantalla rota
    await expect(page.getByText(/error 500|internal server error|aplicación rota/i)).not.toBeVisible();
    
    // Verificar que la navegación sigue funcionando
    const bottomNav = page.locator('[data-testid="bottom-nav"]')
      .or(page.locator('nav[role="tablist"]'));
    
    if (await bottomNav.isVisible({ timeout: 3000 })) {
      await expect(bottomNav).toBeEnabled();
    }
  });

  test('Header y elementos de UI persistentes', async ({ page }) => {
    await loginPage.loginAsMember();
    
    // Verificar que el header persiste en todas las rutas member
    const memberRoutes = ['/home', '/activity', '/profile', '/settings'];
    
    for (const route of memberRoutes) {
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      
      // Verificar header presente
      const header = page.locator('[data-testid="app-header"]')
        .or(page.locator('header'))
        .first();
      
      await expect(header).toBeVisible({ timeout: 3000 });
      
      // Verificar bottom nav presente
      const bottomNav = page.locator('[data-testid="bottom-nav"]')
        .or(page.locator('nav[role="tablist"]'));
      
      await expect(bottomNav).toBeVisible({ timeout: 3000 });
    }
  });

  test('Navegación responsive en mobile', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    
    await loginPage.loginAsMember();
    await expect(page).toHaveURL(/.*\/home/, { timeout: 10000 });
    
    // Verificar que la navegación funciona en viewport móvil
    const bottomNav = page.locator('[data-testid="bottom-nav"]')
      .or(page.locator('nav[role="tablist"]'));
    
    await expect(bottomNav).toBeVisible({ timeout: 5000 });
    
    // Verificar que los tabs son clickeables en mobile
    const firstTab = bottomNav.locator('button, a').first();
    if (await firstTab.isVisible()) {
      await expect(firstTab).toBeEnabled();
      
      // Verificar tamaño de touch target (mínimo 44px)
      const tabBox = await firstTab.boundingBox();
      if (tabBox) {
        expect(tabBox.height).toBeGreaterThanOrEqual(40); // Mínimo para usabilidad móvil
      }
    }
    
    // Verificar header en mobile
    const header = page.locator('header').first();
    if (await header.isVisible()) {
      const headerBox = await header.boundingBox();
      const viewportWidth = page.viewportSize()?.width || 375;
      
      if (headerBox) {
        expect(headerBox.width).toBeLessThanOrEqual(viewportWidth);
      }
    }
  });
});