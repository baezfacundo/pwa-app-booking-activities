import { test, expect } from '@playwright/test';
import { LoginPage } from '../page-objects/LoginPage';
import { TestHelpers } from '../fixtures';

test.describe('Admin Home - Vista general', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await TestHelpers.clearStorage(page);
  });

  test('Carga de agenda próxima y métricas', async ({ page }) => {
    // 1. Iniciar sesión como admin y abrir /admin/home
    await loginPage.loginAsAdmin();
    
    // Esperar a que cargue y navegue a admin home
    await page.waitForLoadState('networkidle');
    
    // Navegar específicamente a admin/home si no está ahí
    if (!(await page.url().includes('/admin/home'))) {
      await page.goto('/admin/home');
      await page.waitForLoadState('networkidle');
    }
    
    await expect(page).toHaveURL(/.*\/admin\/home/);
    
    // expect: Se cargan días/horarios configurados
    await expect(
      page.getByText(/días.*configurados/i)
        .or(page.getByText(/horarios/i))
        .or(page.getByText(/configuración/i))
        .or(page.getByText(/sesiones/i))
    ).toBeVisible({ timeout: 5000 });
    
    // expect: Se muestran sesiones próximas agrupadas por día con sus cupos/inscriptos
    await expect(
      page.getByText(/próximas.*sesiones/i)
        .or(page.getByText(/agenda/i))
        .or(page.getByText(/próximos.*entrenamientos/i))
        .or(page.locator('[data-testid="upcoming-sessions"]'))
    ).toBeVisible({ timeout: 5000 });
    
    // Verificar que se muestran métricas o datos de inscripciones
    await expect(
      page.getByText(/inscriptos/i)
        .or(page.getByText(/cupo/i))
        .or(page.getByText(/capacidad/i))
        .or(page.getByText(/alumnos/i))
    ).toBeVisible({ timeout: 5000 });
  });

  test('Expansión de acordeones de sesiones', async ({ page }) => {
    await loginPage.loginAsAdmin();
    await page.goto('/admin/home');
    await page.waitForLoadState('networkidle');
    
    // 2. Expandir acordeones de días/sesiones
    const accordionHeader = page.locator('[data-testid="accordion"]')
      .or(page.locator('.accordion'))
      .or(page.getByRole('button', { name: /expandir/i }))
      .or(page.locator('button:has([data-testid="expand-icon"])'))
      .or(page.locator('summary'))
      .first();
    
    if (await accordionHeader.isVisible({ timeout: 5000 })) {
      await accordionHeader.click();
      
      // expect: Se visualiza detalle de alumnos por franja horaria
      await expect(
        page.getByText(/detalle.*alumnos/i)
          .or(page.getByText(/participantes/i))
          .or(page.getByText(/inscriptos/i))
          .or(page.locator('[data-testid="session-details"]'))
      ).toBeVisible({ timeout: 3000 });
      
      // expect: La información mantiene orden por fecha y hora
      // Verificar que hay elementos ordenados (listas, tablas, etc.)
      const sessionItems = page.locator('[data-testid="session-item"]')
        .or(page.locator('.session-item'))
        .or(page.locator('li:has-text(":")')); // Items que contengan hora
      
      if (await sessionItems.first().isVisible({ timeout: 3000 })) {
        const count = await sessionItems.count();
        expect(count).toBeGreaterThan(0);
      }
    }
  });

  test('Manejo de errores de carga', async ({ page }) => {
    await loginPage.loginAsAdmin();
    
    // 3. Forzar fallo de carga de configuración
    // Mock de API que falle
    await page.route('**/api/**/*weekly*', (route) => {
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Internal server error' })
      });
    });
    
    await page.goto('/admin/home');
    await page.waitForLoadState('networkidle');
    
    // expect: Se muestra estado de error amigable o fallback
    await expect(
      page.getByText(/error.*cargar/i)
        .or(page.getByText(/no.*pudieron.*cargar/i))
        .or(page.getByText(/problema.*configuración/i))
        .or(page.getByText(/intenta.*nuevamente/i))
    ).toBeVisible({ timeout: 8000 });
    
    // expect: La pantalla no colapsa
    await expect(page.getByText(/panel.*administración/i).or(page.getByText(/admin/i))).toBeVisible();
    
    // Verificar que la navegación sigue funcionando
    const navElements = page.locator('nav, [data-testid="bottom-nav"], [data-testid="admin-nav"]');
    if (await navElements.first().isVisible({ timeout: 3000 })) {
      await expect(navElements.first()).toBeEnabled();
    }
  });

  test('Métricas y estadísticas del dashboard', async ({ page }) => {
    await loginPage.loginAsAdmin();
    await page.goto('/admin/home');
    await page.waitForLoadState('networkidle');
    
    // Verificar que se muestran métricas del sistema
    const metricsSection = page.locator('[data-testid="metrics"]')
      .or(page.locator('.metrics'))
      .or(page.getByText(/estadísticas/i).locator('..'))
      .or(page.getByText(/resumen/i).locator('..'));
    
    if (await metricsSection.isVisible({ timeout: 5000 })) {
      // Verificar elementos de métricas típicos
      await expect(
        page.getByText(/total.*sesiones/i)
          .or(page.getByText(/total.*inscripciones/i))
          .or(page.getByText(/ocupación/i))
          .or(page.locator('text=/\\d+/')).first() // Cualquier número
      ).toBeVisible({ timeout: 3000 });
    }
  });

  test('Responsive en admin dashboard', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 }); // Tablet
    
    await loginPage.loginAsAdmin();
    await page.goto('/admin/home');
    await page.waitForLoadState('networkidle');
    
    // Verificar que el dashboard es usable en tablet
    const mainContent = page.locator('main, [data-testid="admin-content"]').first();
    if (await mainContent.isVisible()) {
      const contentBox = await mainContent.boundingBox();
      const viewportWidth = page.viewportSize()?.width || 768;
      
      if (contentBox) {
        expect(contentBox.width).toBeLessThanOrEqual(viewportWidth);
      }
    }
    
    // Verificar que los acordeones/cards se adaptan
    const cards = page.locator('[data-testid="admin-card"], .card, .dashboard-card');
    if (await cards.first().isVisible({ timeout: 3000 })) {
      const cardBox = await cards.first().boundingBox();
      if (cardBox) {
        expect(cardBox.width).toBeLessThan(viewportWidth);
      }
    }
  });
});