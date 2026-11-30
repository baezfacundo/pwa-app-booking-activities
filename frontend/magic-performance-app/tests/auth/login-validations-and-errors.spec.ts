import { test, expect } from '@playwright/test';
import { LoginPage } from '../page-objects/LoginPage';
import { TestHelpers } from '../fixtures';

test.describe('Validaciones y errores de login', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await TestHelpers.clearStorage(page);
    await loginPage.goto();
  });

  test('Formulario vacío muestra validaciones', async ({ page }) => {
    // 1. Intentar enviar el formulario vacío
    await loginPage.clickLogin();
    
    // expect: Se muestran mensajes de validación para email/contraseña
    await expect(page.getByText(/email.*requerido/i).or(page.getByText(/correo.*requerido/i))).toBeVisible({ timeout: 3000 });
    await expect(page.getByText(/contraseña.*requerida/i).or(page.getByText(/password.*requerida/i))).toBeVisible({ timeout: 3000 });
    
    // expect: No se dispara navegación
    await expect(page).toHaveURL(/.*\/login/);
  });

  test('Datos inválidos muestran errores de formato', async ({ page }) => {
    // 2. Ingresar email inválido y contraseña corta, luego enviar
    await loginPage.enterEmail('email-invalido');
    await loginPage.enterPassword('123');
    await loginPage.clickLogin();
    
    // expect: Se muestran errores de formato y/o longitud mínima
    await expect(
      page.getByText(/email.*válido/i)
        .or(page.getByText(/correo.*válido/i))
        .or(page.getByText(/formato.*email/i))
    ).toBeVisible({ timeout: 3000 });
    
    await expect(
      page.getByText(/contraseña.*6.*caracteres/i)
        .or(page.getByText(/mínimo.*6/i))
        .or(page.getByText(/al menos.*6/i))
    ).toBeVisible({ timeout: 3000 });
    
    // expect: El login no se completa
    await expect(page).toHaveURL(/.*\/login/);
  });

  test('Credenciales inválidas muestran error global', async ({ page }) => {
    // 3. Ingresar credenciales inválidas (usuario inexistente o password incorrecta)
    await loginPage.enterEmail('usuario@inexistente.com');
    await loginPage.enterPassword('passwordIncorrecta123');
    await loginPage.clickLogin();
    
    // Esperar a que el sistema procese el login
    await page.waitForTimeout(3000);
    
    // expect: Se muestra feedback de error global (toast/mensaje)
    await expect(
      page.getByText(/credenciales.*inválidas/i)
        .or(page.getByText(/usuario.*contraseña.*incorrectos/i))
        .or(page.getByText(/error.*login/i))
        .or(page.getByText(/acceso.*denegado/i))
    ).toBeVisible({ timeout: 5000 });
    
    // expect: La ruta sigue siendo /login
    await expect(page).toHaveURL(/.*\/login/);
  });

  test('Toggle de visibilidad de contraseña funciona correctamente', async ({ page }) => {
    // 4. Usar el ícono de visibilidad de contraseña dos veces
    await loginPage.enterPassword('miPassword123');
    
    // expect: El input alterna entre modo password y text
    const passwordInput = page.getByLabel('Contraseña');
    await expect(passwordInput).toHaveAttribute('type', 'password');
    
    await loginPage.togglePasswordVisibility();
    await expect(passwordInput).toHaveAttribute('type', 'text');
    
    // expect: El contenido vuelve a ocultarse en el segundo toggle
    await loginPage.togglePasswordVisibility();
    await expect(passwordInput).toHaveAttribute('type', 'password');
  });
});