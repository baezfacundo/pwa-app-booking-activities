import { test, expect } from '@playwright/test';
import { LoginPage } from '../page-objects/LoginPage';
import { TestHelpers } from '../fixtures';

test.describe('Settings - Tema y notificaciones', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await TestHelpers.clearStorage(page);
  });

  test('Alternancia de tema claro/oscuro', async ({ page }) => {
    // 1. Abrir /settings y alternar tema claro/oscuro
    await loginPage.loginAsMember();
    
    // Navegar a settings
    const settingsNav = page.locator('[data-testid="bottom-nav"] a[href*="settings"]')
      .or(page.getByRole('tab', { name: /configuración/i }))
      .or(page.getByRole('tab', { name: /settings/i }));
    
    if (await settingsNav.isVisible({ timeout: 5000 })) {
      await settingsNav.click();
    } else {
      await page.goto('/settings');
    }
    
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveURL(/.*\/settings/);
    
    // Buscar controles de tema
    const themeToggle = page.getByText(/tema/i).locator('..')
      .or(page.getByText(/claro/i))
      .or(page.getByText(/oscuro/i))
      .or(page.locator('button:has-text("Claro"), button:has-text("Oscuro")').first())
      .or(page.locator('[data-testid="theme-toggle"]'));
    
    if (await themeToggle.isVisible({ timeout: 5000 })) {
      // Obtener tema actual del body o root
      const initialTheme = await page.evaluate(() => {
        return document.documentElement.getAttribute('data-theme') || 
               document.body.getAttribute('data-theme') ||
               (document.body.classList.contains('dark') ? 'dark' : 'light');
      });
      
      await themeToggle.click();
      
      // expect: El tema visual cambia inmediatamente
      await page.waitForTimeout(500); // Esperar transición
      
      const newTheme = await page.evaluate(() => {
        return document.documentElement.getAttribute('data-theme') || 
               document.body.getAttribute('data-theme') ||
               (document.body.classList.contains('dark') ? 'dark' : 'light');
      });
      
      expect(newTheme).not.toBe(initialTheme);
      
      // 2. Refrescar la página para verificar persistencia
      await page.reload();
      await page.waitForLoadState('networkidle');
      
      // expect: La preferencia persiste tras recarga
      const persistedTheme = await page.evaluate(() => {
        return document.documentElement.getAttribute('data-theme') || 
               document.body.getAttribute('data-theme') ||
               (document.body.classList.contains('dark') ? 'dark' : 'light');
      });
      
      expect(persistedTheme).toBe(newTheme);
    }
  });

  test('Habilitación de notificaciones push', async ({ page }) => {
    // Mock del API de notificaciones para testing
    // addInitScript must be called before navigation so the mock is applied on page load
    await page.addInitScript(() => {
      // Mock Notification API
      Object.defineProperty(window, 'Notification', {
        value: class MockNotification {
          static permission = 'default';
          static async requestPermission() {
            this.permission = 'granted';
            return 'granted';
          }
          constructor(title: string, options?: NotificationOptions) {
            console.log('Mock notification:', title, options);
          }
        },
        configurable: true
      });
    });

    await loginPage.loginAsMember();
    await page.goto('/settings');
    await page.waitForLoadState('networkidle');
    
    // 2. Intentar habilitar notificaciones con permiso default
    // Use a container locator for visibility check and clicking
    const notificationToggle = page.locator('[data-testid="notifications-toggle"]')
      .or(page.locator('.MuiSwitch-root'))
      .or(page.getByRole('switch'));
    // Use the underlying checkbox input for reading checked state
    const notificationInput = page.locator('.MuiSwitch-input');
    
    if (await notificationToggle.isVisible({ timeout: 5000 })) {
      // Verificar estado inicial
      const isInitiallyEnabled = await notificationInput.isChecked();
      
      if (!isInitiallyEnabled) {
        await notificationToggle.click();
        
        // expect: Se solicita permiso del navegador
        // expect: Si se concede, se activa switch y se intenta suscripción push
        await page.waitForTimeout(1000);
        
        // Verificar que el toggle cambió de estado (si el mock funcionó)
        const isNowEnabled = await notificationInput.isChecked();
        expect(isNowEnabled).toBe(true);
        
        // Verificar que no hay errores visibles
        await expect(page.getByText(/error.*notificaciones/i)).not.toBeVisible();
      }
    }
  });

  test('Manejo de fallo en notificaciones', async ({ page }) => {
    // Mock del API con rechazo
    // addInitScript must be called before navigation so the mock is applied on page load
    await page.addInitScript(() => {
      Object.defineProperty(window, 'Notification', {
        value: class MockNotification {
          static permission = 'default';
          static async requestPermission() {
            this.permission = 'denied';
            return 'denied';
          }
        },
        configurable: true
      });
    });

    await loginPage.loginAsMember();
    await page.goto('/settings');
    await page.waitForLoadState('networkidle');
    
    // 3. Simular rechazo o fallo de suscripción push
    // Use a container locator for visibility check and clicking
    const notificationToggle = page.locator('[data-testid="notifications-toggle"]')
      .or(page.locator('.MuiSwitch-root'))
      .or(page.getByRole('switch'));
    // Use the underlying checkbox input for reading checked state
    const notificationInput = page.locator('.MuiSwitch-input');
    
    if (await notificationToggle.isVisible({ timeout: 5000 })) {
      const isInitiallyEnabled = await notificationInput.isChecked();
      
      if (!isInitiallyEnabled) {
        await notificationToggle.click();
        await page.waitForTimeout(1000);
        
        // expect: La UI revierte el estado de activación
        const isStillEnabled = await notificationInput.isChecked();
        expect(isStillEnabled).toBe(false);
        
        // expect: Se muestra mensaje de error claro
        await expect(
          page.getByText(/error.*notificaciones/i)
            .or(page.getByText(/permisos.*denegados/i))
            .or(page.getByText(/no.*pudo.*activar/i))
        ).toBeVisible({ timeout: 3000 });
      }
    }
  });

  test('Deshabilitación de notificaciones', async ({ page }) => {
    // Mock con notificaciones ya habilitadas
    // addInitScript must be called before navigation so the mock is applied on page load
    await page.addInitScript(() => {
      Object.defineProperty(window, 'Notification', {
        value: class MockNotification {
          static permission = 'granted';
          static async requestPermission() {
            return 'granted';
          }
        },
        configurable: true
      });
      
      // Simular que ya están habilitadas
      localStorage.setItem('notifications-enabled', 'true');
    });

    await loginPage.loginAsMember();
    await page.goto('/settings');
    await page.waitForLoadState('networkidle');
    
    // 4. Deshabilitar notificaciones cuando están activas
    // Use a container locator for visibility check and clicking
    const notificationToggle = page.locator('[data-testid="notifications-toggle"]')
      .or(page.locator('.MuiSwitch-root'))
      .or(page.getByRole('switch'));
    // Use the underlying checkbox input for reading checked state
    const notificationInput = page.locator('.MuiSwitch-input');
    
    if (await notificationToggle.isVisible({ timeout: 5000 })) {
      // Verificar que están habilitadas
      const isEnabled = await notificationInput.isChecked();
      
      if (isEnabled) {
        await notificationToggle.click();
        
        // expect: Se ejecuta desuscripción push
        // expect: El switch queda desactivado y persiste
        await page.waitForTimeout(1000);
        
        const isNowDisabled = await notificationInput.isChecked();
        expect(isNowDisabled).toBe(false);
        
        // Verificar persistencia
        await page.reload();
        await page.waitForLoadState('networkidle');
        
        const persistedState = await notificationInput.isChecked();
        expect(persistedState).toBe(false);
      }
    }
  });

  test('Configuración responsiva en mobile', async ({ page }) => {
    // Test adicional para verificar que settings funciona en mobile
    await page.setViewportSize({ width: 375, height: 667 });
    
    await loginPage.loginAsMember();
    await page.goto('/settings');
    await page.waitForLoadState('networkidle');
    
    // Verificar que los controles son accesibles en mobile
    const settingsCard = page.locator('[data-testid="settings-card"]')
      .or(page.getByText(/configuración/i).locator('..'))
      .or(page.getByText(/apariencia/i).locator('..'));
    
    if (await settingsCard.isVisible({ timeout: 5000 })) {
      // Verificar que no hay overflow horizontal
      const cardBox = await settingsCard.boundingBox();
      const viewportWidth = page.viewportSize()?.width || 375;
      
      if (cardBox) {
        expect(cardBox.width).toBeLessThanOrEqual(viewportWidth);
      }
    }
  });
});