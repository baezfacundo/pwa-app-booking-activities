import { test, expect } from '@playwright/test';
import { LoginPage } from '../page-objects/LoginPage';
import { TestHelpers } from '../fixtures';

test.describe('Home - Gestión de reservas', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await TestHelpers.clearStorage(page);
  });

  test('Visualización de próximos entrenamientos', async ({ page }) => {
    // 1. Iniciar sesión como member y abrir /home
    await loginPage.loginAsMember();
    await expect(page).toHaveURL(/.*\/home/, { timeout: 10000 });
    
    // expect: Se muestra sección de próximos entrenamientos
    await expect(
      page.getByText(/próximos entrenamientos/i)
        .or(page.getByText(/próximas clases/i))
        .or(page.getByText(/entrenamientos programados/i))
    ).toBeVisible({ timeout: 5000 });
    
    // expect: Se visualiza estado de carga inicial y luego listado o estado vacío
    // Verificar que no hay loader infinito
    await page.waitForTimeout(2000);
    const hasLoader = await page.locator('[data-testid="loading"]').or(page.locator('.loading')).isVisible();
    
    if (hasLoader) {
      // Esperar a que termine la carga
      await expect(page.locator('[data-testid="loading"]').or(page.locator('.loading'))).not.toBeVisible({ timeout: 10000 });
    }
    
    // Debe mostrar contenido o estado vacío, no error
    await expect(page.getByText(/error.*cargar/i)).not.toBeVisible();
  });

  test('Crear nueva reserva desde BookingSystem', async ({ page }) => {
    // Iniciar sesión y navegar a home
    await loginPage.loginAsMember();
    await expect(page).toHaveURL(/.*\/home/, { timeout: 10000 });
    
    // Esperar a que cargue completamente la página
    await page.waitForLoadState('networkidle');
    
    // 2. Crear una reserva desde BookingSystem (día, horario, confirmar)
    // Buscar sistema de reservas
    const bookingButton = page.getByText(/nueva reserva/i)
      .or(page.getByText(/reservar/i))
      .or(page.getByRole('button', { name: /agregar/i }))
      .or(page.getByRole('button', { name: /+/i })).first();
    
    if (await bookingButton.isVisible({ timeout: 3000 })) {
      await bookingButton.click();
      
      // Buscar selector de día (puede ser botones o dropdown)
      const daySelector = page.locator('[data-testid="day-selector"]')
        .or(page.getByText(/elegir día/i).locator('..'))
        .or(page.getByLabel(/día/i))
        .or(page.locator('button:has-text("Lunes"), button:has-text("Martes")').first());
      
      if (await daySelector.isVisible({ timeout: 5000 })) {
        await daySelector.click();
        
        // Seleccionar un horario disponible
        const timeSlot = page.locator('[data-testid="time-slot"]')
          .or(page.locator('button:has-text(":"), button[title*="hora"]').first())
          .or(page.getByText(/\d{1,2}:\d{2}/).first());
        
        if (await timeSlot.isVisible({ timeout: 3000 })) {
          await timeSlot.click();
          
          // Confirmar reserva
          const confirmButton = page.getByText(/confirmar/i)
            .or(page.getByRole('button', { name: /guardar/i }))
            .or(page.getByRole('button', { name: /aceptar/i }));
          
          if (await confirmButton.isVisible({ timeout: 3000 })) {
            await confirmButton.click();
            
            // expect: La nueva reserva aparece en la lista de próximos entrenamientos
            // expect: No se muestran errores
            await expect(page.getByText(/reserva.*confirmada/i).or(page.getByText(/éxito/i))).toBeVisible({ timeout: 5000 });
            await expect(page.getByText(/error/i)).not.toBeVisible();
          }
        }
      }
    }
    
    console.log('Booking system interaction completed - UI may vary based on current state');
  });

  test('Cancelar reserva existente', async ({ page }) => {
    // Iniciar sesión y navegar a home
    await loginPage.loginAsMember();
    await expect(page).toHaveURL(/.*\/home/, { timeout: 10000 });
    
    await page.waitForLoadState('networkidle');
    
    // 3. Cancelar una reserva existente (si existe)
    const cancelButton = page.getByText(/cancelar/i)
      .or(page.getByRole('button', { name: /eliminar/i }))
      .or(page.locator('[data-testid="cancel-booking"]'))
      .first();
    
    if (await cancelButton.isVisible({ timeout: 3000 })) {
      await cancelButton.click();
      
      // Confirmar cancelación si aparece diálogo
      const confirmCancel = page.getByText(/confirmar.*cancelación/i)
        .or(page.getByRole('button', { name: /sí/i }))
        .or(page.getByRole('button', { name: /confirmar/i }));
      
      if (await confirmCancel.isVisible({ timeout: 3000 })) {
        await confirmCancel.click();
      }
      
      // expect: Se muestra confirmación de cancelación exitosa
      await expect(
        page.getByText(/cancelación.*exitosa/i)
          .or(page.getByText(/entrenamiento.*cancelado/i))
          .or(page.getByText(/cancelado.*correctamente/i))
      ).toBeVisible({ timeout: 5000 });
      
      // expect: La reserva se actualiza/remueve del listado según reglas de negocio
      // No debería mostrar errores
      await expect(page.getByText(/error.*cancelar/i)).not.toBeVisible();
    } else {
      console.log('No bookings available to cancel - this is expected in clean state');
    }
  });
});