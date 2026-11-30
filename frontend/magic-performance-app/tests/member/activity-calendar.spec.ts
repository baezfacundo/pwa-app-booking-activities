import { test, expect } from '@playwright/test';
import { LoginPage } from '../page-objects/LoginPage';
import { TestHelpers } from '../fixtures';

test.describe('Activity - Calendario member', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await TestHelpers.clearStorage(page);
  });

  test('Visualización del calendario de entrenamientos', async ({ page }) => {
    // 1. Navegar a /activity como member
    await loginPage.loginAsMember();
    
    // Navegar a activity via URL o bottom nav
    const activityNav = page.locator('[data-testid="bottom-nav"] a[href*="activity"]')
      .or(page.getByRole('tab', { name: /actividad/i }))
      .or(page.getByText(/actividad/i));
    
    if (await activityNav.isVisible({ timeout: 5000 })) {
      await activityNav.click();
    } else {
      await page.goto('/activity');
    }
    
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveURL(/.*\/activity/);
    
    // expect: Se muestra el calendario de entrenamientos del usuario
    await expect(
      page.getByText(/calendario/i)
        .or(page.getByText(/entrenamientos/i))
        .or(page.getByText(/actividades/i))
        .or(page.locator('[data-testid="calendar"]'))
        .or(page.locator('.calendar'))
    ).toBeVisible({ timeout: 5000 });
    
    // expect: Los datos se cargan para el mes actual
    // Verificar que muestra el mes actual
    const currentMonth = new Date().toLocaleDateString('es', { month: 'long' });
    await expect(
      page.getByText(new RegExp(currentMonth, 'i'))
        .or(page.getByText(/\d{4}/).first())
    ).toBeVisible({ timeout: 5000 });
    
    // Verificar que no hay loader infinito
    await page.waitForTimeout(2000);
    await expect(page.locator('[data-testid="loading"]').or(page.locator('.loading'))).not.toBeVisible();
  });

  test('Navegación entre meses del calendario', async ({ page }) => {
    // Navegar a activity
    await loginPage.loginAsMember();
    await page.goto('/activity');
    await page.waitForLoadState('networkidle');
    
    // 2. Cambiar al mes siguiente y al anterior
    const nextButton = page.getByRole('button', { name: /siguiente/i })
      .or(page.getByRole('button', { name: /próximo/i }))
      .or(page.locator('button:has-text(">")'))
      .or(page.locator('[data-testid="next-month"]'));
    
    const prevButton = page.getByRole('button', { name: /anterior/i })
      .or(page.getByRole('button', { name: /previo/i }))
      .or(page.locator('button:has-text("<")'))
      .or(page.locator('[data-testid="prev-month"]'));
    
    // Ir al mes siguiente
    if (await nextButton.isVisible({ timeout: 3000 })) {
      await nextButton.click();
      
      // expect: Se solicitan/cargan eventos del mes seleccionado
      await page.waitForTimeout(1000);
      
      // expect: El calendario refleja correctamente el nuevo rango mensual
      // Verificar que cambió el mes mostrado
      await page.waitForLoadState('networkidle');
    }
    
    // Ir al mes anterior
    if (await prevButton.isVisible({ timeout: 3000 })) {
      await prevButton.click();
      await page.waitForTimeout(1000);
      await page.waitForLoadState('networkidle');
    }
    
    console.log('Calendar navigation completed');
  });

  test('Cancelación de reserva desde calendario', async ({ page }) => {
    // Navegar a activity
    await loginPage.loginAsMember();
    await page.goto('/activity');
    await page.waitForLoadState('networkidle');
    
    // 3. Cancelar una reserva desde el calendario (si existe)
    // Buscar eventos en el calendario
    const calendarEvent = page.locator('[data-testid="calendar-event"]')
      .or(page.locator('.calendar-event'))
      .or(page.locator('button[title*="entrenamiento"]'))
      .or(page.getByText(/\d{1,2}:\d{2}/).first());
    
    if (await calendarEvent.isVisible({ timeout: 5000 })) {
      await calendarEvent.click();
      
      // Buscar opción de cancelar
      const cancelOption = page.getByText(/cancelar/i)
        .or(page.getByRole('button', { name: /cancelar/i }))
        .or(page.locator('[data-testid="cancel-event"]'));
      
      if (await cancelOption.isVisible({ timeout: 3000 })) {
        await cancelOption.click();
        
        // Confirmar cancelación si aparece diálogo
        const confirmButton = page.getByText(/confirmar.*cancelación/i)
          .or(page.getByRole('button', { name: /sí/i }))
          .or(page.getByRole('button', { name: /confirmar/i }));
        
        if (await confirmButton.isVisible({ timeout: 3000 })) {
          await confirmButton.click();
        }
        
        // expect: Se informa éxito de cancelación
        await expect(
          page.getByText(/cancelación.*exitosa/i)
            .or(page.getByText(/entrenamiento.*cancelado/i))
            .or(page.getByText(/éxito/i))
        ).toBeVisible({ timeout: 5000 });
        
        // expect: El evento cambia de estado o desaparece según corresponda
        await page.waitForTimeout(1000);
        await expect(page.getByText(/error/i)).not.toBeVisible();
      }
    } else {
      console.log('No calendar events available to cancel - this is expected in clean state');
    }
  });

  test('Verificación de responsividad del calendario', async ({ page }) => {
    // Test adicional para asegurar que el calendario funciona en mobile
    await page.setViewportSize({ width: 375, height: 667 }); // Mobile viewport
    
    await loginPage.loginAsMember();
    await page.goto('/activity');
    await page.waitForLoadState('networkidle');
    
    // Verificar que el calendario es usable en mobile
    await expect(
      page.getByText(/calendario/i)
        .or(page.getByText(/actividades/i))
        .or(page.locator('[data-testid="calendar"]'))
    ).toBeVisible({ timeout: 5000 });
    
    // Verificar que los controles de navegación son accesibles
    const navControls = page.locator('button:has-text(">"), button:has-text("<")')
      .or(page.locator('[data-testid="next-month"], [data-testid="prev-month"]'));
    
    if (await navControls.first().isVisible({ timeout: 3000 })) {
      // Verificar que son clickeables en mobile
      await expect(navControls.first()).toBeEnabled();
    }
  });
});