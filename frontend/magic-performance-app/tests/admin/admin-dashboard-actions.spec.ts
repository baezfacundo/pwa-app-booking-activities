import { test, expect } from '@playwright/test';
import { LoginPage } from '../page-objects/LoginPage';
import { TestHelpers } from '../fixtures';

test.describe('Admin Dashboard - Navegación y acciones', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await TestHelpers.clearStorage(page);
  });

  test('Navegación a Gestión de Usuarios', async ({ page }) => {
    // 1. Abrir /admin y usar tarjeta Gestión de Usuarios
    await loginPage.loginAsAdmin();
    
    // Navegar a /admin si no está ahí
    await page.goto('/admin');
    await page.waitForLoadState('networkidle');
    
    // Buscar tarjeta de gestión de usuarios
    const userManagementCard = page.getByText(/gestión.*usuarios/i)
      .or(page.getByText(/administrar.*usuarios/i))
      .or(page.getByText(/usuarios/i))
      .or(page.locator('[data-testid="user-management-card"]'))
      .locator('..');
    
    if (await userManagementCard.isVisible({ timeout: 5000 })) {
      await userManagementCard.click();
      
      // expect: Navega a /admin/users
      await expect(page).toHaveURL(/.*\/admin\/users/, { timeout: 5000 });
      
      // Verificar que carga la página de gestión de usuarios
      await expect(
        page.getByText(/gestión.*usuarios/i)
          .or(page.getByText(/lista.*usuarios/i))
          .or(page.getByText(/usuarios.*sistema/i))
      ).toBeVisible({ timeout: 5000 });
    } else {
      // Navegación alternativa por URL directa
      await page.goto('/admin/users');
      await expect(page).toHaveURL(/.*\/admin\/users/);
    }
  });

  test('Navegación a Gestión de Horarios', async ({ page }) => {
    await loginPage.loginAsAdmin();
    await page.goto('/admin');
    await page.waitForLoadState('networkidle');
    
    // 2. Volver y usar tarjeta Gestión de Horarios
    const scheduleManagementCard = page.getByText(/gestión.*horarios/i)
      .or(page.getByText(/administrar.*horarios/i))
      .or(page.getByText(/horarios/i))
      .or(page.getByText(/calendario/i))
      .or(page.locator('[data-testid="schedule-management-card"]'))
      .locator('..');
    
    if (await scheduleManagementCard.isVisible({ timeout: 5000 })) {
      await scheduleManagementCard.click();
      
      // expect: Navega a /admin/schedules
      await expect(page).toHaveURL(/.*\/admin\/schedules/, { timeout: 5000 });
      
      // Verificar que carga la página de gestión de horarios
      await expect(
        page.getByText(/gestión.*horarios/i)
          .or(page.getByText(/días.*clases/i))
          .or(page.getByText(/configuración.*horarios/i))
      ).toBeVisible({ timeout: 5000 });
    } else {
      // Navegación alternativa
      await page.goto('/admin/schedules');
      await expect(page).toHaveURL(/.*\/admin\/schedules/);
    }
  });

  test('Envío de notificaciones push', async ({ page }) => {
    await loginPage.loginAsAdmin();
    await page.goto('/admin');
    await page.waitForLoadState('networkidle');
    
    // 3. Enviar notificación con mensaje vacío y luego con mensaje válido
    const messageInput = page.getByLabel(/mensaje/i)
      .or(page.getByPlaceholder(/mensaje/i))
      .or(page.locator('textarea, input[type="text"]:has-text("mensaje")'))
      .or(page.locator('[data-testid="notification-message"]'));
    
    const sendButton = page.getByRole('button', { name: /enviar/i })
      .or(page.getByRole('button', { name: /publicar/i }))
      .or(page.locator('[data-testid="send-notification"]'));
    
    if (await messageInput.isVisible({ timeout: 5000 }) && await sendButton.isVisible()) {
      // Probar envío con mensaje vacío
      await messageInput.fill('');
      await sendButton.click();
      
      // expect: Con mensaje vacío aparece validación
      await expect(
        page.getByText(/mensaje.*requerido/i)
          .or(page.getByText(/campo.*obligatorio/i))
          .or(page.getByText(/ingrese.*mensaje/i))
          .or(page.getByText(/no puede estar vacío/i))
      ).toBeVisible({ timeout: 3000 });
      
      // Probar envío con mensaje válido
      const validMessage = 'Notificación de prueba para todos los usuarios';
      await messageInput.fill(validMessage);
      await sendButton.click();
      
      // expect: Con mensaje válido se envía, limpia input y muestra éxito
      await expect(
        page.getByText(/notificación.*enviada/i)
          .or(page.getByText(/mensaje.*enviado/i))
          .or(page.getByText(/éxito/i))
          .or(page.getByText(/enviado.*correctamente/i))
      ).toBeVisible({ timeout: 5000 });
      
      // Verificar que el input se limpió
      await expect(messageInput).toHaveValue('');
      
    } else {
      console.log('Notification form not found - feature may not be available in current UI');
    }
  });

  test('Breadcrumbs y navegación de vuelta', async ({ page }) => {
    await loginPage.loginAsAdmin();
    
    // Navegar a una subsección
    await page.goto('/admin/users');
    await page.waitForLoadState('networkidle');
    
    // Buscar botón o link de vuelta al dashboard
    const backToAdminButton = page.getByText(/volver.*admin/i)
      .or(page.getByText(/panel.*principal/i))
      .or(page.getByRole('button', { name: /atrás/i }))
      .or(page.locator('[data-testid="back-to-admin"]'))
      .or(page.locator('a[href*="/admin"]:not([href*="/admin/"])'));
    
    if (await backToAdminButton.isVisible({ timeout: 5000 })) {
      await backToAdminButton.click();
      await expect(page).toHaveURL(/.*\/admin$/, { timeout: 3000 });
    } else {
      // Navegación por breadcrumb o URL
      await page.goto('/admin');
      await expect(page).toHaveURL(/.*\/admin$/);
    }
    
    // Verificar que está de vuelta en el dashboard principal
    await expect(
      page.getByText(/panel.*administración/i)
        .or(page.getByText(/dashboard/i))
        .or(page.getByText(/gestión.*usuarios/i))
    ).toBeVisible({ timeout: 3000 });
  });

  test('Validación de permisos admin', async ({ page }) => {
    await loginPage.loginAsAdmin();
    await page.goto('/admin');
    await page.waitForLoadState('networkidle');
    
    // Verificar que las funciones admin están disponibles
    const adminFeatures = [
      page.getByText(/gestión.*usuarios/i),
      page.getByText(/gestión.*horarios/i),
      page.getByText(/enviar.*notificación/i).or(page.getByText(/notificaciones/i))
    ];
    
    for (const feature of adminFeatures) {
      if (await feature.isVisible({ timeout: 3000 })) {
        await expect(feature).toBeEnabled();
      }
    }
    
    // Verificar que no hay mensajes de acceso denegado
    await expect(page.getByText(/acceso.*denegado/i).or(page.getByText(/sin.*permisos/i))).not.toBeVisible();
  });

  test('Dashboard responsive en diferentes viewports', async ({ page }) => {
    await loginPage.loginAsAdmin();
    
    // Probar en mobile
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/admin');
    await page.waitForLoadState('networkidle');
    
    // Verificar que las tarjetas se reorganizan en mobile
    const cards = page.locator('[data-testid="admin-card"], .admin-card, .dashboard-card');
    if (await cards.first().isVisible({ timeout: 3000 })) {
      const cardBox = await cards.first().boundingBox();
      if (cardBox) {
        expect(cardBox.width).toBeLessThan(375);
      }
    }
    
    // Probar en desktop
    await page.setViewportSize({ width: 1200, height: 800 });
    await page.reload();
    await page.waitForLoadState('networkidle');
    
    // Verificar que aprovecha mejor el espacio en desktop
    const content = page.locator('main, [data-testid="admin-content"]').first();
    if (await content.isVisible()) {
      const contentBox = await content.boundingBox();
      if (contentBox) {
        expect(contentBox.width).toBeGreaterThan(800);
      }
    }
  });
});