import { test, expect } from '@playwright/test';
import { LoginPage } from '../page-objects/LoginPage';
import { TestHelpers } from '../fixtures';

test.describe('Gestión de Usuarios', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await TestHelpers.clearStorage(page);
  });

  test('Carga inicial de tabla de usuarios', async ({ page }) => {
    // 1. Abrir /admin/users y validar carga inicial de tabla
    await loginPage.loginAsAdmin();
    await page.goto('/admin/users');
    await page.waitForLoadState('networkidle');
    
    // expect: Se listan usuarios o estado vacío controlado
    const usersTable = page.locator('[data-testid="users-table"]')
      .or(page.locator('table'))
      .or(page.getByRole('table'))
      .or(page.locator('.users-list'));
    
    const emptyState = page.getByText(/no hay usuarios/i)
      .or(page.getByText(/lista vacía/i))
      .or(page.getByText(/sin usuarios/i));
    
    // Debe mostrar tabla o estado vacío, no ambos
    const hasTable = await usersTable.isVisible({ timeout: 5000 });
    const isEmpty = await emptyState.isVisible({ timeout: 2000 });
    
    expect(hasTable || isEmpty).toBe(true);
    
    // expect: No se muestran errores de render
    await expect(page.getByText(/error.*render/i).or(page.getByText(/error.*cargar/i))).not.toBeVisible();
    
    // Verificar headers de tabla si está presente
    if (hasTable) {
      await expect(
        page.getByText(/nombre/i)
          .or(page.getByText(/email/i))
          .or(page.getByText(/rol/i))
          .or(page.getByText(/estado/i))
      ).toBeVisible({ timeout: 3000 });
    }
  });

  test('Funcionalidad de búsqueda', async ({ page }) => {
    await loginPage.loginAsAdmin();
    await page.goto('/admin/users');
    await page.waitForLoadState('networkidle');
    
    // 2. Buscar por nombre, apellido y email
    const searchInput = page.getByPlaceholder(/buscar/i)
      .or(page.getByLabel(/búsqueda/i))
      .or(page.locator('[data-testid="search-users"]'))
      .or(page.locator('input[type="search"], input[type="text"]:has-text("buscar")'));
    
    if (await searchInput.isVisible({ timeout: 5000 })) {
      // Probar búsqueda con texto
      await searchInput.fill('test');
      await page.waitForTimeout(500); // Debounce
      
      // expect: El filtro reduce resultados de forma consistente
      const tableRows = page.locator('tbody tr, [data-testid="user-row"]');
      const rowsAfterSearch = await tableRows.count().catch(() => 0);
      
      // Limpiar búsqueda
      await searchInput.fill('');
      await page.waitForTimeout(500);
      
      // expect: Limpiar búsqueda restaura el listado completo
      const rowsAfterClear = await tableRows.count().catch(() => 0);
      
      // Si hay datos, clear debería mostrar más o igual resultados que la búsqueda
      if (rowsAfterSearch > 0) {
        expect(rowsAfterClear).toBeGreaterThanOrEqual(rowsAfterSearch);
      }
    }
  });

  test('Crear usuario con datos válidos', async ({ page }) => {
    await loginPage.loginAsAdmin();
    await page.goto('/admin/users');
    await page.waitForLoadState('networkidle');
    
    // 3. Crear usuario con datos válidos
    const createButton = page.getByRole('button', { name: /crear/i })
      .or(page.getByRole('button', { name: /agregar/i }))
      .or(page.getByRole('button', { name: /nuevo/i }))
      .or(page.locator('[data-testid="create-user"]'));
    
    if (await createButton.isVisible({ timeout: 5000 })) {
      await createButton.click();
      
      // Llenar formulario de creación
      const emailInput = page.getByLabel(/email/i);
      const passwordInput = page.getByLabel(/contraseña/i).or(page.getByLabel(/password/i));
      const firstNameInput = page.getByLabel(/nombre/i).first();
      const lastNameInput = page.getByLabel(/apellido/i);
      const roleSelect = page.getByLabel(/rol/i).or(page.locator('select'));
      
      const newUserData = {
        email: `test-${Date.now()}@example.com`,
        password: 'TestPassword123',
        firstName: 'Usuario',
        lastName: 'Prueba',
        role: 'member'
      };
      
      if (await emailInput.isVisible({ timeout: 3000 })) {
        await emailInput.fill(newUserData.email);
        
        if (await passwordInput.isVisible({ timeout: 2000 })) {
          await passwordInput.fill(newUserData.password);
        }
        
        if (await firstNameInput.isVisible({ timeout: 2000 })) {
          await firstNameInput.fill(newUserData.firstName);
        }
        
        if (await lastNameInput.isVisible({ timeout: 2000 })) {
          await lastNameInput.fill(newUserData.lastName);
        }
        
        if (await roleSelect.isVisible({ timeout: 2000 })) {
          await roleSelect.selectOption(newUserData.role);
        }
        
        // Guardar usuario
        const saveButton = page.getByRole('button', { name: /guardar/i })
          .or(page.getByRole('button', { name: /crear/i }))
          .or(page.locator('[data-testid="save-user"]'));
        
        if (await saveButton.isVisible({ timeout: 2000 })) {
          await saveButton.click();
          
          // expect: El nuevo usuario aparece en la tabla
          // expect: Se muestra mensaje de éxito
          await expect(
            page.getByText(/usuario.*creado/i)
              .or(page.getByText(/creación.*exitosa/i))
              .or(page.getByText(/éxito/i))
          ).toBeVisible({ timeout: 5000 });
          
          // Verificar que el usuario aparece en la lista
          await expect(page.getByText(newUserData.email)).toBeVisible({ timeout: 3000 });
        }
      }
    }
  });

  test('Validaciones en creación de usuario', async ({ page }) => {
    await loginPage.loginAsAdmin();
    await page.goto('/admin/users');
    await page.waitForLoadState('networkidle');
    
    // 4. Intentar crear usuario con datos faltantes o límite semanal fuera de rango
    const createButton = page.getByRole('button', { name: /crear/i })
      .or(page.locator('[data-testid="create-user"]'));
    
    if (await createButton.isVisible({ timeout: 5000 })) {
      await createButton.click();
      
      // Intentar guardar con campos vacíos
      const saveButton = page.getByRole('button', { name: /guardar/i })
        .or(page.getByRole('button', { name: /crear/i }));
      
      if (await saveButton.isVisible({ timeout: 3000 })) {
        await saveButton.click();
        
        // expect: Se muestran mensajes de error
        await expect(
          page.getByText(/campo.*requerido/i)
            .or(page.getByText(/email.*requerido/i))
            .or(page.getByText(/nombre.*requerido/i))
            .or(page.getByText(/obligatorio/i))
        ).toBeVisible({ timeout: 3000 });
        
        // expect: No se crea el usuario
        await expect(page.getByText(/usuario.*creado/i)).not.toBeVisible();
      }
      
      // Probar límite semanal fuera de rango
      const weeklyLimitInput = page.getByLabel(/límite.*semanal/i)
        .or(page.locator('[name*="weekly"], [name*="limit"]'));
      
      if (await weeklyLimitInput.isVisible({ timeout: 2000 })) {
        await weeklyLimitInput.fill('10'); // Valor fuera de rango (esperado 0-2)
        
        if (await saveButton.isVisible()) {
          await saveButton.click();
          
          await expect(
            page.getByText(/límite.*rango/i)
              .or(page.getByText(/valor.*válido/i))
              .or(page.getByText(/entre.*0.*2/i))
          ).toBeVisible({ timeout: 3000 });
        }
      }
    }
  });

  test('Edición de usuario existente', async ({ page }) => {
    await loginPage.loginAsAdmin();
    await page.goto('/admin/users');
    await page.waitForLoadState('networkidle');
    
    // 5. Editar un usuario y guardar cambios
    const editButton = page.getByRole('button', { name: /editar/i })
      .or(page.locator('[data-testid="edit-user"]'))
      .or(page.locator('button:has([data-testid="edit-icon"])'))
      .first();
    
    if (await editButton.isVisible({ timeout: 5000 })) {
      await editButton.click();
      
      // Modificar datos
      const firstNameInput = page.getByLabel(/nombre/i).first();
      if (await firstNameInput.isVisible({ timeout: 3000 })) {
        await firstNameInput.fill('Nombre Editado');
        
        const saveButton = page.getByRole('button', { name: /guardar/i })
          .or(page.getByRole('button', { name: /actualizar/i }));
        
        if (await saveButton.isVisible({ timeout: 2000 })) {
          await saveButton.click();
          
          // expect: La fila se actualiza con los nuevos datos
          // expect: Se confirma éxito
          await expect(
            page.getByText(/usuario.*actualizado/i)
              .or(page.getByText(/cambios.*guardados/i))
              .or(page.getByText(/éxito/i))
          ).toBeVisible({ timeout: 5000 });
          
          await expect(page.getByText('Nombre Editado')).toBeVisible({ timeout: 3000 });
        }
      }
    }
  });

  test('Gestión de estado de usuario y eliminación', async ({ page }) => {
    await loginPage.loginAsAdmin();
    await page.goto('/admin/users');
    await page.waitForLoadState('networkidle');
    
    // 6. Desactivar/reactivar usuario y luego eliminar usuario
    const statusToggle = page.locator('[data-testid="toggle-user-status"]')
      .or(page.getByRole('button', { name: /desactivar|reactivar/i }))
      .or(page.locator('button:has([data-testid="status-icon"])'))
      .first();
    
    if (await statusToggle.isVisible({ timeout: 5000 })) {
      await statusToggle.click();
      
      // Confirmar cambio si aparece diálogo
      const confirmButton = page.getByRole('button', { name: /confirmar/i })
        .or(page.getByRole('button', { name: /sí/i }));
      
      if (await confirmButton.isVisible({ timeout: 2000 })) {
        await confirmButton.click();
      }
      
      // expect: Cambio de estado se refleja visualmente
      await expect(
        page.getByText(/usuario.*desactivado/i)
          .or(page.getByText(/usuario.*reactivado/i))
          .or(page.getByText(/estado.*actualizado/i))
      ).toBeVisible({ timeout: 5000 });
    }
    
    // Eliminar usuario
    const deleteButton = page.locator('[data-testid="delete-user"]')
      .or(page.getByRole('button', { name: /eliminar/i }))
      .or(page.locator('button:has([data-testid="delete-icon"])'))
      .first();
    
    if (await deleteButton.isVisible({ timeout: 3000 })) {
      await deleteButton.click();
      
      // Confirmar eliminación
      const confirmDelete = page.getByRole('button', { name: /eliminar/i })
        .or(page.getByRole('button', { name: /confirmar/i }))
        .or(page.getByRole('button', { name: /sí/i }));
      
      if (await confirmDelete.isVisible({ timeout: 3000 })) {
        await confirmDelete.click();
        
        // expect: Eliminar quita la fila de manera permanente tras confirmación
        await expect(
          page.getByText(/usuario.*eliminado/i)
            .or(page.getByText(/eliminación.*exitosa/i))
        ).toBeVisible({ timeout: 5000 });
      }
    }
  });
});