import { test, expect } from '@playwright/test';
import { TestHelpers } from '../fixtures';

test.describe('Carga inicial y redirección a login', () => {
  test.beforeEach(async ({ page }) => {
    // Limpiar storage para simular sesión limpia
    await TestHelpers.clearStorage(page);
  });

  test('Se redirige a /login desde raíz para usuario no autenticado', async ({ page }) => {
    // 1. Abrir la raíz de la aplicación en una sesión limpia
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // expect: Se redirige a /login
    await expect(page).toHaveURL(/.*\/login/);
    
    // expect: Se muestra el formulario con campos Email y Contraseña
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Contraseña')).toBeVisible();
    
    // expect: No se visualizan header ni bottom navigation de la app autenticada
    await expect(page.locator('[data-testid="app-header"]').or(page.locator('header'))).not.toBeVisible();
    await expect(page.locator('[data-testid="bottom-nav"]').or(page.locator('nav[role="tablist"]'))).not.toBeVisible();
  });

  test('Rutas protegidas redirigen a /login sin autenticación', async ({ page }) => {
    // 2. Intentar navegar manualmente a /home y /activity
    await page.goto('/home');
    await page.waitForLoadState('networkidle');
    
    // expect: Ambas rutas redirigen nuevamente a /login
    await expect(page).toHaveURL(/.*\/login/);
    
    // Probar también /activity
    await page.goto('/activity');
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveURL(/.*\/login/);
    
    // expect: No se expone contenido protegido
    await expect(page.getByText('próximos entrenamientos').or(page.getByText('calendario'))).not.toBeVisible();
  });
});