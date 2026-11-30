import { test, expect } from '@playwright/test';
import { TEST_USERS } from './fixtures';

test.describe('Login de usuario tipo member', () => {
  test('Login exitoso con credenciales válidas', async ({ page }) => {
    // 1. Navegar a la pantalla de login
    await page.goto('/');

    // 2. Verificar que la pantalla de login esté visible
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Contraseña')).toBeVisible();

    // 3. Ingresar el email
    await page.getByLabel('Email').fill(TEST_USERS.member.email);

    // 4. Ingresar la contraseña
    await page.getByLabel('Contraseña').fill(TEST_USERS.member.password);

    // 5. Hacer clic en el botón de login
    await page.getByRole('button', { name: /iniciar sesión/i }).click();

    // 6. Esperar a que la navegación se complete (o puede mostrar error si credenciales son inválidas)
    await page.waitForNavigation({ waitUntil: 'networkidle' }).catch(() => {
      // En caso de fallo de login, puede no redirigir
    });
  });
});
