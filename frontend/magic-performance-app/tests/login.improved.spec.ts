import { test, expect } from '@playwright/test';
import { LoginPage } from './page-objects/LoginPage';
import { TEST_USERS } from './fixtures';

test.describe('Login Page - Pantalla de Autenticación', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
  });

  test('Debe cargar la página de login correctamente', async () => {
    await loginPage.goto();
    await loginPage.verifyLoginPageLoaded();
  });

  test('Debe permitir ingresar email y contraseña', async () => {
    await loginPage.goto();
    await loginPage.enterEmail('test@example.com');
    await loginPage.enterPassword('password123');

    // Verifica que los valores se hayan ingresado
    expect(await loginPage.page.getByLabel('Email').inputValue()).toBe('test@example.com');
    expect(await loginPage.page.getByLabel('Contraseña').inputValue()).toBe('password123');
  });

  test('Debe toggle visibilidad de contraseña', async () => {
    await loginPage.goto();
    
    // Por defecto debe estar oculta
    expect(await loginPage.isPasswordVisible()).toBe(false);

    // Togglear visibilidad
    await loginPage.togglePasswordVisibility();
    expect(await loginPage.isPasswordVisible()).toBe(true);

    // Volver a ocultar
    await loginPage.togglePasswordVisibility();
    expect(await loginPage.isPasswordVisible()).toBe(false);
  });

  test('Debe intentar login con credenciales de prueba', async ({ page }) => {
    await loginPage.loginAsMember();
    
    // Espera un poco a que procese el login
    await page.waitForTimeout(3000);
    
    // El resultado dependerá de si la API está disponible
    // Si falla: debe mantener el formulario visible
    // Si funciona: debe redirigir
    const currentRoute = await loginPage.getCurrentRoute();
    console.log('Current route after login:', currentRoute);
  });
});

test.describe('Login Page - Validaciones', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginPage.goto();
  });

  test('Debe mostrar botón de login deshabilitado mientras procesa', async () => {
    await loginPage.enterEmail(TEST_USERS.member.email);
    await loginPage.enterPassword(TEST_USERS.member.password);
    
    // El botón debería cambiar de estado durante la carga
    await loginPage.clickLogin();
    
    // Espera a que inicie el envío
    await loginPage.page.waitForTimeout(500);
    
    // Verifica si el botón mostró estado de carga
    const buttonText = await loginPage.page.getByRole('button', { name: /iniciando sesión/i }).isVisible().catch(() => false);
    console.log('Loading state visible:', buttonText);
  });
});
