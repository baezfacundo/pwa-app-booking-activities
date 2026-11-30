# Guía de Testing con Playwright

Este directorio contiene la infraestructura para tests end-to-end (E2E) de Magic Performance.

## Estructura

```
tests/
├── playwright.config.ts          # Configuración de Playwright
├── fixtures.ts                   # Datos compartidos y utilidades
├── page-objects/                 # Page Objects reutilizables
│   ├── index.ts
│   ├── BasePage.ts               # Clase base con métodos comunes
│   └── LoginPage.ts              # Page Object para login
├── login.spec.ts                 # Test original (puede eliminarse)
├── login.improved.spec.ts        # Tests mejorados con Page Objects
└── screenshots/                  # Capturas generadas por tests
```

## Instalación y Setup

### 1. Instalar dependencias del frontend
```bash
cd frontend/magic-performance-app
npm install
```

### 2. Instalar navegadores de Playwright
```bash
npm run e2e:install
```

### 3. Corregir el backend para Windows
```bash
cd api
npm install  # Para que se instale la dependencia 'copyfiles'
```

### 4. Configurar credenciales E2E

Usá Node.js 22 y cuentas exclusivas de un entorno de pruebas con datos ficticios.
Desde `frontend/magic-performance-app`, copiá la plantilla:

```powershell
Copy-Item .env.e2e.example .env.e2e.local
```

Completá `.env.e2e.local` con tus valores. Este archivo está excluido de Git;
la plantilla `.env.e2e.example` se publica con valores vacíos.
Playwright carga el archivo automáticamente, independientemente del directorio
desde el que se invoque su configuración. Las variables ya definidas en la
terminal o en CI tienen prioridad.

| Variable | Uso |
|---|---|
| `E2E_MEMBER_EMAIL` | Email de la cuenta member |
| `E2E_MEMBER_PASSWORD` | Contraseña actual de la cuenta member |
| `E2E_ADMIN_EMAIL` | Email de la cuenta administradora de pruebas |
| `E2E_ADMIN_PASSWORD` | Contraseña de la cuenta administradora de pruebas |
| `E2E_MEMBER_NEW_PASSWORD` | Nueva contraseña, distinta de la actual; solo para el test de cambio de contraseña |

No hay credenciales por defecto. Si falta una variable o está vacía, el test que
la usa falla con un mensaje que indica su nombre, sin mostrar su valor.
Los tests que no usan credenciales y el listado `npm run e2e -- --list` pueden
ejecutarse sin configurarlas.

El test **Cambio de contraseña** modifica realmente la contraseña si la API está
conectada y no la restablece automáticamente. Prepará una cuenta descartable o
restablecé su contraseña original antes de volver a ejecutar otros tests que la
usen. No ejecutes ese flujo en paralelo con tests que compartan la misma cuenta.

No uses el prefijo `VITE_` para estas variables, porque las variables con ese
prefijo pueden incorporarse al código del navegador. No publiques el archivo
local ni traces, reportes o capturas que puedan contener datos de sesión.
Si las credenciales anteriores se usaron en un entorno real o se publicaron,
cambiá esas contraseñas: retirarlas del código no las invalida.

### GitHub Actions

Guardá las cinco variables anteriores como secrets del repositorio o del
environment de pruebas. En un job que ya tenga Node.js 22, dependencias,
navegadores y la API de pruebas disponibles, pasalas al paso E2E:

```yaml
- name: Ejecutar E2E
  working-directory: frontend/magic-performance-app
  env:
    E2E_MEMBER_EMAIL: ${{ secrets.E2E_MEMBER_EMAIL }}
    E2E_MEMBER_PASSWORD: ${{ secrets.E2E_MEMBER_PASSWORD }}
    E2E_ADMIN_EMAIL: ${{ secrets.E2E_ADMIN_EMAIL }}
    E2E_ADMIN_PASSWORD: ${{ secrets.E2E_ADMIN_PASSWORD }}
    E2E_MEMBER_NEW_PASSWORD: ${{ secrets.E2E_MEMBER_NEW_PASSWORD }}
  run: npm run e2e
```

Playwright inicia el frontend local; su proxy `/api` espera el backend en
`http://localhost:7071`. Las cuentas deben existir en ese backend.
No imprimas los secrets ni los expongas a ejecuciones de código no confiable.

## Uso

### Ejecutar todos los tests
```bash
npm run e2e
```

### Ejecutar tests en modo "headed" (ver el navegador)
```bash
npm run e2e:headed
```

### Ejecutar tests en modo UI interactivo
```bash
npm run e2e:ui
```

### Ejecutar solo un archivo de test
```bash
npm run e2e -- tests/login.improved.spec.ts
```

### Ejecutar un test específico
```bash
npm run e2e -- -g "Debe cargar la página de login correctamente"
```

## Estructura de Tests

### Usar Page Objects

Para crear tests consistentes, usa Page Objects que heredan de `BasePage`:

```typescript
import { test } from '@playwright/test';
import { LoginPage } from './page-objects/LoginPage';

test('Mi primer test', async ({ page }) => {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.verifyLoginPageLoaded();
  await loginPage.loginAsMember();
});
```

### Compartir datos de prueba

Usa el archivo `fixtures.ts` para datos reutilizables:

```typescript
import { TEST_USERS, ROUTES, TIMEOUTS } from './fixtures';

// Usar datos de prueba
await loginPage.login(TEST_USERS.admin.email, TEST_USERS.admin.password);

// Usar rutas
await page.goto(ROUTES.HOME);

// Usar timeouts
await page.waitForTimeout(TIMEOUTS.LONG);
```

## Crear un nuevo Page Object

### 1. Crear archivo en `page-objects/`
```typescript
// page-objects/HomePage.ts
import { Page } from '@playwright/test';
import { BasePage } from './BasePage';

export class HomePage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  // Locators
  private welcomeText = () => this.page.getByText(/bienvenido|welcome/i);

  // Métodos
  async goto() {
    await super.goto('/home');
    await this.waitForPageReady();
  }

  async verifyHomePageLoaded() {
    await this.waitForElement(this.welcomeText());
  }
}
```

### 2. Exportar en `page-objects/index.ts`
```typescript
export { HomePage } from './HomePage';
```

### 3. Usar en tests
```typescript
import { test } from '@playwright/test';
import { HomePage } from './page-objects';

test('test de home', async ({ page }) => {
  const homePage = new HomePage(page);
  await homePage.goto();
  await homePage.verifyHomePageLoaded();
});
```

## Métodos disponibles en BasePage

- `goto(path)` - Navega a una ruta
- `waitForPageReady()` - Espera a que la página cargue
- `fillInputByLabel(label, value)` - Rellena un input por label
- `clickButtonByName(name)` - Hace clic en un botón por nombre
- `isElementVisible(locator)` - Verifica si un elemento es visible
- `waitForElement(locator, timeout)` - Espera a que un elemento sea visible
- `getCurrentRoute()` - Obtiene la ruta actual
- `takeScreenshot(name)` - Captura un screenshot

## Datos de prueba

En `fixtures.ts` puedes encontrar:

- `TEST_USERS.member` - Credenciales de usuario regular desde variables `E2E_MEMBER_*`
- `TEST_USERS.admin` - Credenciales de administrador desde variables `E2E_ADMIN_*`
- `ROUTES` - URLs principales de la app
- `TIMEOUTS` - Tiempos comunes
- `TestHelpers` - Utilidades compartidas

## Configuración de Playwright

El archivo `playwright.config.ts` incluye:

- **baseURL**: `http://127.0.0.1:4173` (se levanta automáticamente)
- **webServer**: Inicia el frontend antes de correr tests
- **timeout**: 30 segundos por test
- **reporter**: Modo 'list' para salida clara
- **trace**: Graba trazas en fallos para debugging

## Troubleshooting

### Los tests no encuentran elementos
1. Verifica que el selector es correcto: usa `page.getByLabel()`, `page.getByRole()`, etc.
2. Corre con `--headed` para ver qué está pasando: `npm run e2e:headed`
3. Usa `--debug` para pausa interactiva: `npx playwright test --debug`

### El frontend no inicia
1. Verifica que `npm install` completó sin errores
2. Chequea que el puerto 4173 esté libre
3. Ejecuta manualmente: `npm run dev -- --host 127.0.0.1 --port 4173`

### API retorna 401 o 404
1. Asegúrate que el backend está corriendo
2. Verifica las variables `E2E_*` en tu terminal o `.env.e2e.local` y que las cuentas existan en la API de pruebas
3. Chequea que la URL de la API es correcta en `vite.config.ts`

## Tips

- Usa `--headed` mientras desarrollas tests para ver qué está pasando
- Usa `--debug` si algo falla para parar y inspeccionar interactivamente
- Escribe tests pequeños y enfocados (una cosa por test)
- Reutiliza Page Objects en lugar de duplicar selectores
- Usa `page.pause()` para pausas manuales durante debug

## Referencias

- [Documentación oficial de Playwright](https://playwright.dev)
- [Best practices](https://playwright.dev/docs/best-practices)
- [Debugging](https://playwright.dev/docs/debug)
