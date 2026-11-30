import { test, expect } from '@playwright/test';
import { LoginPage } from '../page-objects/LoginPage';
import { TestHelpers } from '../fixtures';

test.describe('Control de acceso por rol', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await TestHelpers.clearStorage(page);
  });

  test('Usuario member no puede acceder a vistas admin', async ({ page }) => {
    // 1. Iniciar sesión como member
    await loginPage.loginAsMember();
    await expect(page).toHaveURL(/.*\/home/, { timeout: 10000 });
    
    // Intentar acceder a rutas admin
    const adminRoutes = ['/admin', '/admin/home', '/admin/users', '/admin/schedules'];
    
    for (const route of adminRoutes) {
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      
      // expect: El usuario member no accede a vistas admin
      // expect: La app redirige a /home (o ruta permitida)
      await expect(page).not.toHaveURL(new RegExp(`.*${route}`));
      await expect(page).toHaveURL(/.*\/(home|activity|profile|settings)$/);
    }
  });

  test('Usuario admin puede acceder a vista admin', async ({ page }) => {
    // 2. Iniciar sesión como admin
    await loginPage.loginAsAdmin();
    
    // Esperar a que complete el login (admin puede ir a /admin/home)
    await page.waitForLoadState('networkidle');
    
    // Navegar específicamente a /admin/home
    await page.goto('/admin/home');
    await page.waitForLoadState('networkidle');
    
    // expect: La vista admin se carga correctamente
    await expect(page).toHaveURL(/.*\/admin\/home/);
    
    // expect: No hay redirecciones por falta de permisos
    await expect(page.getByText(/panel.*administración/i).or(page.getByText(/admin/i))).toBeVisible({ timeout: 5000 });
  });

  test('Admin puede navegar por todas las rutas admin', async ({ page }) => {
    // Iniciar sesión como admin
    await loginPage.loginAsAdmin();
    await page.waitForLoadState('networkidle');
    
    // Probar acceso a todas las rutas admin
    const adminRoutes = [
      { path: '/admin', name: 'panel principal' },
      { path: '/admin/home', name: 'home admin' },
      { path: '/admin/users', name: 'gestión usuarios' },
      { path: '/admin/schedules', name: 'gestión horarios' }
    ];
    
    for (const route of adminRoutes) {
      await page.goto(route.path);
      await page.waitForLoadState('networkidle');
      
      // Verificar que se carga la ruta correcta
      await expect(page).toHaveURL(new RegExp(`.*${route.path}`));
      
      // Verificar que no hay error 404 o redirección inesperada
      await expect(page.getByText(/404|not found|página no encontrada/i)).not.toBeVisible();
    }
  });
});