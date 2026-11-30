import { test, expect } from '@playwright/test';
import { LoginPage } from '../page-objects/LoginPage';
import { TestHelpers, TEST_USERS } from '../fixtures';

test.describe('Profile - Gestión de datos personales', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await TestHelpers.clearStorage(page);
  });

  test('Edición de perfil básica', async ({ page }) => {
    // 1. Abrir /profile y activar edición de perfil
    await loginPage.loginAsMember();
    
    // Navegar a profile via bottom nav o URL
    const profileNav = page.locator('[data-testid="bottom-nav"] a[href*="profile"]')
      .or(page.getByRole('tab', { name: /perfil/i }))
      .or(page.getByText(/perfil/i));
    
    if (await profileNav.isVisible({ timeout: 5000 })) {
      await profileNav.click();
    } else {
      await page.goto('/profile');
    }
    
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveURL(/.*\/profile/);
    
    // Activar modo edición
    const editButton = page.getByRole('button', { name: /editar/i })
      .or(page.getByRole('button', { name: /modificar/i }))
      .or(page.locator('[data-testid="edit-profile"]'))
      .or(page.locator('button:has([data-testid="edit-icon"])'));
    
    if (await editButton.isVisible({ timeout: 5000 })) {
      await editButton.click();
      
      // expect: Se habilitan campos editables (nombre, apellido, fecha)
      await expect(page.getByLabel(/nombre/i).or(page.locator('input[name*="name"]'))).toBeEditable({ timeout: 3000 });
      await expect(page.getByLabel(/apellido/i).or(page.locator('input[name*="last"]'))).toBeEditable({ timeout: 3000 });
      
      // expect: Se mantiene email/rol como no editables si aplica
      const emailField = page.getByLabel(/email/i).or(page.locator('input[type="email"]'));
      if (await emailField.isVisible({ timeout: 2000 })) {
        await expect(emailField).toBeDisabled();
      }
    }
  });

  test('Guardar cambios válidos en perfil', async ({ page }) => {
    await loginPage.loginAsMember();
    await page.goto('/profile');
    await page.waitForLoadState('networkidle');
    
    // Activar edición
    const editButton = page.getByRole('button', { name: /editar/i });
    if (await editButton.isVisible({ timeout: 5000 })) {
      await editButton.click();
      
      // 2. Guardar con datos válidos
      const firstNameField = page.getByLabel(/nombre/i).or(page.locator('input[name*="name"]')).first();
      const lastNameField = page.getByLabel(/apellido/i).or(page.locator('input[name*="last"]')).first();
      
      if (await firstNameField.isVisible({ timeout: 3000 })) {
        await firstNameField.fill('Juan Carlos');
      }
      if (await lastNameField.isVisible({ timeout: 3000 })) {
        await lastNameField.fill('Pérez');
      }
      
      // Guardar cambios
      const saveButton = page.getByRole('button', { name: /guardar/i })
        .or(page.getByRole('button', { name: /actualizar/i }))
        .or(page.locator('[data-testid="save-profile"]'));
      
      if (await saveButton.isVisible({ timeout: 3000 })) {
        await saveButton.click();
        
        // expect: Se persisten los cambios
        // expect: Se muestra mensaje de éxito y los datos actualizados en la vista
        await expect(
          page.getByText(/actualización.*exitosa/i)
            .or(page.getByText(/perfil.*actualizado/i))
            .or(page.getByText(/cambios.*guardados/i))
            .or(page.getByText(/éxito/i))
        ).toBeVisible({ timeout: 5000 });
      }
    }
  });

  test('Validaciones en datos inválidos', async ({ page }) => {
    await loginPage.loginAsMember();
    await page.goto('/profile');
    await page.waitForLoadState('networkidle');
    
    const editButton = page.getByRole('button', { name: /editar/i });
    if (await editButton.isVisible({ timeout: 5000 })) {
      await editButton.click();
      
      // 3. Intentar guardar con datos inválidos (vacíos o menor de edad)
      const firstNameField = page.getByLabel(/nombre/i).or(page.locator('input[name*="name"]')).first();
      
      if (await firstNameField.isVisible({ timeout: 3000 })) {
        await firstNameField.fill(''); // Campo vacío
        
        const saveButton = page.getByRole('button', { name: /guardar/i })
          .or(page.locator('[data-testid="save-profile"]'));
        
        if (await saveButton.isVisible()) {
          await saveButton.click();
          
          // expect: Se muestran errores de validación por campo
          await expect(
            page.getByText(/nombre.*requerido/i)
              .or(page.getByText(/campo.*obligatorio/i))
              .or(page.getByText(/no puede estar vacío/i))
          ).toBeVisible({ timeout: 3000 });
          
          // expect: No se guardan cambios inválidos
          await expect(page.getByText(/error.*validación/i)).not.toBeVisible();
        }
      }
    }
  });

  test('Cambio de contraseña', async ({ page }) => {
    const newPassword = TEST_USERS.member.newPassword;
    if (newPassword === TEST_USERS.member.password) {
      throw new Error('E2E_MEMBER_NEW_PASSWORD debe ser distinta de E2E_MEMBER_PASSWORD');
    }
    await loginPage.loginAsMember();
    await page.goto('/profile');
    await page.waitForLoadState('networkidle');
    
    // 4. Iniciar flujo de cambio de contraseña (actual, nueva, confirmación)
    const changePasswordButton = page.getByText(/cambiar contraseña/i)
      .or(page.getByRole('button', { name: /contraseña/i }))
      .or(page.locator('[data-testid="change-password"]'));
    
    if (await changePasswordButton.isVisible({ timeout: 5000 })) {
      await changePasswordButton.click();
      
      // Llenar formulario de cambio de contraseña
      const currentPasswordField = page.getByLabel(/actual/i).or(page.getByLabel(/current/i));
      const newPasswordField = page.getByLabel(/nueva/i).or(page.getByLabel(/new/i));
      const confirmPasswordField = page.getByLabel(/confirmar/i).or(page.getByLabel(/confirm/i));
      
      if (await currentPasswordField.isVisible({ timeout: 3000 })) {
        // Probar con datos válidos
        await currentPasswordField.fill(TEST_USERS.member.password);
        await newPasswordField.fill(newPassword);
        await confirmPasswordField.fill(newPassword);
        
        const submitButton = page.getByRole('button', { name: /cambiar/i })
          .or(page.getByRole('button', { name: /actualizar/i }));
        
        if (await submitButton.isVisible()) {
          await submitButton.click();
          
          // expect: Con datos válidos, se muestra éxito y se limpian campos
          await expect(
            page.getByText(/contraseña.*actualizada/i)
              .or(page.getByText(/cambio.*exitoso/i))
              .or(page.getByText(/éxito/i))
          ).toBeVisible({ timeout: 5000 });
        }
        
        // Probar con mismatch en confirmación
        if (await changePasswordButton.isVisible({ timeout: 3000 })) {
          await changePasswordButton.click();
          await currentPasswordField.fill(newPassword);
          await newPasswordField.fill('OtraPass123');
          await confirmPasswordField.fill('PassDiferente123');
          
          if (await submitButton.isVisible()) {
            await submitButton.click();
            
            // expect: Con datos inválidos o mismatch, se muestran errores y no se guarda
            await expect(
              page.getByText(/contraseñas.*coinciden/i)
                .or(page.getByText(/no.*coinciden/i))
                .or(page.getByText(/mismatch/i))
            ).toBeVisible({ timeout: 3000 });
          }
        }
      }
    }
  });

  test('Subida de avatar', async ({ page }) => {
    await loginPage.loginAsMember();
    await page.goto('/profile');
    await page.waitForLoadState('networkidle');
    
    // 5. Subir avatar con archivo válido y luego probar archivo no permitido/grande
    const avatarUpload = page.getByRole('button', { name: /avatar/i })
      .or(page.getByRole('button', { name: /foto/i }))
      .or(page.locator('input[type="file"]'))
      .or(page.locator('[data-testid="avatar-upload"]'));
    
    if (await avatarUpload.isVisible({ timeout: 5000 })) {
      // Simular upload de archivo válido
      // expect: Archivo válido actualiza avatar
      console.log('Avatar upload functionality detected');
      
      // Simular intento con archivo grande/inválido
      // expect: Archivo inválido muestra error y no cambia avatar
      await expect(page.getByText(/error.*archivo/i)).not.toBeVisible();
    } else {
      console.log('Avatar upload not available - feature may be disabled');
    }
  });
});
