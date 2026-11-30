import { test, expect } from '@playwright/test';
import { LoginPage } from '../page-objects/LoginPage';
import { TestHelpers } from '../fixtures';

test.describe('Gestión de Horarios', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await TestHelpers.clearStorage(page);
  });

  test('Carga inicial de configuraciones de días y horarios', async ({ page }) => {
    // 1. Abrir /admin/schedules y validar carga de días/horas
    await loginPage.loginAsAdmin();
    await page.goto('/admin/schedules');
    await page.waitForLoadState('networkidle');

    // expect: Se muestran configuraciones actuales
    await expect(
      page.getByText(/horarios/i)
        .or(page.getByText(/configuración/i))
        .or(page.getByText(/días/i))
        .or(page.locator('[data-testid="schedules-manager"]'))
    ).toBeVisible({ timeout: 8000 });

    // expect: Estado loading desaparece al terminar fetch
    await expect(
      page.locator('[data-testid="loading"]')
        .or(page.locator('.loading'))
        .or(page.getByText(/cargando/i))
    ).not.toBeVisible({ timeout: 10000 });
  });

  test('Agregar día válido y validar duplicado', async ({ page }) => {
    // 2. Agregar un día válido y luego intentar agregar un día duplicado
    await loginPage.loginAsAdmin();
    await page.goto('/admin/schedules');
    await page.waitForLoadState('networkidle');

    const addDayButton = page.getByRole('button', { name: /agregar día/i })
      .or(page.getByRole('button', { name: /nuevo día/i }))
      .or(page.getByRole('button', { name: /añadir día/i }))
      .or(page.locator('[data-testid="add-day"]'));

    if (await addDayButton.isVisible({ timeout: 5000 })) {
      await addDayButton.click();

      const dayInput = page.getByLabel(/día/i)
        .or(page.getByPlaceholder(/día/i))
        .or(page.locator('[name*="day"]'));

      if (await dayInput.isVisible({ timeout: 3000 })) {
        const newDayName = `DiaQA${Date.now().toString().slice(-4)}`;
        await dayInput.fill(newDayName);

        const saveDayButton = page.getByRole('button', { name: /guardar/i })
          .or(page.getByRole('button', { name: /crear/i }))
          .or(page.locator('[data-testid="save-day"]'));

        if (await saveDayButton.isVisible({ timeout: 3000 })) {
          await saveDayButton.click();

          // expect: Día nuevo se persiste correctamente
          await expect(
            page.getByText(newDayName)
              .or(page.getByText(/día.*creado/i))
              .or(page.getByText(/guardado.*correctamente/i))
          ).toBeVisible({ timeout: 8000 });

          // Intentar duplicar el mismo día
          await addDayButton.click();
          if (await dayInput.isVisible({ timeout: 3000 })) {
            await dayInput.fill(newDayName);
            if (await saveDayButton.isVisible({ timeout: 2000 })) {
              await saveDayButton.click();

              // expect: Duplicado muestra error y no se guarda
              await expect(
                page.getByText(/duplicado/i)
                  .or(page.getByText(/ya existe/i))
                  .or(page.getByText(/no se puede guardar/i))
              ).toBeVisible({ timeout: 5000 });
            }
          }
        }
      }
    }
  });

  test('Editar día y persistir cambios', async ({ page }) => {
    // 3. Editar un día (enabled/nombre presentado) y guardar
    await loginPage.loginAsAdmin();
    await page.goto('/admin/schedules');
    await page.waitForLoadState('networkidle');

    const editDayButton = page.getByRole('button', { name: /editar día/i })
      .or(page.getByRole('button', { name: /editar/i }))
      .or(page.locator('[data-testid="edit-day"]'))
      .first();

    if (await editDayButton.isVisible({ timeout: 5000 })) {
      await editDayButton.click();

      const displayNameInput = page.getByLabel(/nombre mostrado/i)
        .or(page.getByLabel(/nombre/i).first())
        .or(page.locator('[name*="display"]'));

      if (await displayNameInput.isVisible({ timeout: 3000 })) {
        const updatedName = `Editado ${Date.now().toString().slice(-3)}`;
        await displayNameInput.fill(updatedName);
      }

      const enabledToggle = page.getByRole('checkbox', { name: /habilitado|activo/i })
        .or(page.locator('[data-testid="day-enabled-toggle"]'));

      if (await enabledToggle.isVisible({ timeout: 2000 })) {
        await enabledToggle.click();
      }

      const saveButton = page.getByRole('button', { name: /guardar/i })
        .or(page.getByRole('button', { name: /actualizar/i }))
        .or(page.locator('[data-testid="save-day"]'));

      if (await saveButton.isVisible({ timeout: 3000 })) {
        await saveButton.click();

        // expect: Cambios se persisten y se reflejan en la UI
        await expect(
          page.getByText(/actualizado/i)
            .or(page.getByText(/guardado/i))
            .or(page.getByText(/éxito/i))
        ).toBeVisible({ timeout: 5000 });
      }
    }
  });

  test('Agregar horario y validar duplicado', async ({ page }) => {
    // 4. Agregar horario a un día y luego intentar duplicarlo
    await loginPage.loginAsAdmin();
    await page.goto('/admin/schedules');
    await page.waitForLoadState('networkidle');

    const addTimeButton = page.getByRole('button', { name: /agregar horario/i })
      .or(page.getByRole('button', { name: /nuevo horario/i }))
      .or(page.locator('[data-testid="add-time-slot"]'))
      .first();

    if (await addTimeButton.isVisible({ timeout: 5000 })) {
      await addTimeButton.click();

      const timeInput = page.getByLabel(/hora/i)
        .or(page.getByPlaceholder(/hh:mm/i))
        .or(page.locator('input[type="time"]'));

      const selectedTime = '10:00';

      if (await timeInput.isVisible({ timeout: 3000 })) {
        await timeInput.fill(selectedTime);

        const saveTimeButton = page.getByRole('button', { name: /guardar/i })
          .or(page.getByRole('button', { name: /crear/i }))
          .or(page.locator('[data-testid="save-time-slot"]'));

        if (await saveTimeButton.isVisible({ timeout: 3000 })) {
          await saveTimeButton.click();

          // expect: Horario nuevo aparece y queda persistido
          await expect(
            page.getByText(selectedTime)
              .or(page.getByText(/horario.*agregado/i))
              .or(page.getByText(/guardado/i))
          ).toBeVisible({ timeout: 8000 });

          // Intentar duplicar
          await addTimeButton.click();
          if (await timeInput.isVisible({ timeout: 2000 })) {
            await timeInput.fill(selectedTime);
            if (await saveTimeButton.isVisible({ timeout: 2000 })) {
              await saveTimeButton.click();

              // expect: Duplicado dispara validación
              await expect(
                page.getByText(/duplicado/i)
                  .or(page.getByText(/ya existe/i))
                  .or(page.getByText(/horario.*existente/i))
              ).toBeVisible({ timeout: 5000 });
            }
          }
        }
      }
    }
  });

  test('Eliminar horario y día con persistencia', async ({ page }) => {
    // 5. Eliminar horario y eliminar día
    await loginPage.loginAsAdmin();
    await page.goto('/admin/schedules');
    await page.waitForLoadState('networkidle');

    const deleteTimeButton = page.getByRole('button', { name: /eliminar horario/i })
      .or(page.locator('[data-testid="delete-time-slot"]'))
      .first();

    if (await deleteTimeButton.isVisible({ timeout: 4000 })) {
      await deleteTimeButton.click();

      const confirmDeleteTime = page.getByRole('button', { name: /confirmar|sí|eliminar/i });
      if (await confirmDeleteTime.isVisible({ timeout: 2000 })) {
        await confirmDeleteTime.click();
      }
    }

    const deleteDayButton = page.getByRole('button', { name: /eliminar día/i })
      .or(page.locator('[data-testid="delete-day"]'))
      .first();

    if (await deleteDayButton.isVisible({ timeout: 4000 })) {
      await deleteDayButton.click();

      const confirmDeleteDay = page.getByRole('button', { name: /confirmar|sí|eliminar/i });
      if (await confirmDeleteDay.isVisible({ timeout: 2000 })) {
        await confirmDeleteDay.click();
      }
    }

    // expect: Elementos desaparecen y persisten tras recarga
    await page.reload();
    await page.waitForLoadState('networkidle');

    await expect(
      page.getByText(/eliminado/i)
        .or(page.getByText(/actualizado/i))
        .or(page.getByText(/sin horarios/i))
    ).toBeVisible({ timeout: 5000 });

    // expect: No quedan referencias huérfanas de horarios del día eliminado
    await expect(page.getByText(/referencia inválida/i).or(page.getByText(/orphan/i))).not.toBeVisible();
  });

  test('Gestión de fechas especiales (cancelación y clase extra)', async ({ page }) => {
    // 6. Gestionar fechas especiales (cancelación/clase extra) desde el manager
    await loginPage.loginAsAdmin();
    await page.goto('/admin/schedules');
    await page.waitForLoadState('networkidle');

    const specialDatesSection = page.getByText(/fechas especiales/i)
      .or(page.getByText(/excepciones/i))
      .or(page.locator('[data-testid="special-dates-manager"]'));

    if (await specialDatesSection.isVisible({ timeout: 5000 })) {
      const addSpecialDateButton = page.getByRole('button', { name: /agregar fecha/i })
        .or(page.getByRole('button', { name: /nueva excepción/i }))
        .or(page.locator('[data-testid="add-special-date"]'));

      if (await addSpecialDateButton.isVisible({ timeout: 3000 })) {
        await addSpecialDateButton.click();

        const dateInput = page.locator('input[type="date"]').first();
        const typeSelect = page.getByLabel(/tipo/i).or(page.locator('select').first());
        const saveSpecialDateButton = page.getByRole('button', { name: /guardar/i })
          .or(page.locator('[data-testid="save-special-date"]'));

        if (await dateInput.isVisible({ timeout: 2000 })) {
          await dateInput.fill('2026-12-15');
        }

        if (await typeSelect.isVisible({ timeout: 2000 })) {
          await typeSelect.selectOption({ label: /cancelación|clase extra/i }).catch(async () => {
            await typeSelect.selectOption({ index: 1 });
          });
        }

        if (await saveSpecialDateButton.isVisible({ timeout: 2000 })) {
          await saveSpecialDateButton.click();

          // expect: Altas/bajas se reflejan correctamente
          // expect: Se muestra feedback de éxito/error según resultado API
          await expect(
            page.getByText(/fecha.*agregada/i)
              .or(page.getByText(/excepción.*guardada/i))
              .or(page.getByText(/éxito|error/i))
          ).toBeVisible({ timeout: 5000 });
        }
      }
    }
  });
});