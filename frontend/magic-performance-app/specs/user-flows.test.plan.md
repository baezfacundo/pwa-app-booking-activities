# Plan de Pruebas - Páginas y Flujos de Usuario

## Application Overview

Plan integral para validar páginas y flujos de usuario (member y admin) en estado limpio/fresco. Cubre happy path, validaciones, errores y control de acceso para autenticación, navegación, reservas, calendario, perfil, configuración y panel administrativo.

## Test Scenarios

### 1. Autenticación y Control de Acceso

**Seed:** `seed.spec.ts`

#### 1.1. Carga inicial y redirección a login para usuario no autenticado

**File:** `frontend/magic-performance-app/tests/auth/initial-redirect.spec.ts`

**Steps:**
  1. Abrir la raíz de la aplicación en una sesión limpia (sin cookies ni storage).
    - expect: Se redirige a /login.
    - expect: Se muestra el formulario con campos Email y Contraseña.
    - expect: No se visualizan header ni bottom navigation de la app autenticada.
  2. Intentar navegar manualmente a /home y /activity.
    - expect: Ambas rutas redirigen nuevamente a /login.
    - expect: No se expone contenido protegido.

#### 1.2. Login exitoso como member y navegación base

**File:** `frontend/magic-performance-app/tests/auth/member-login-happy-path.spec.ts`

**Steps:**
  1. Ingresar credenciales válidas de usuario member y enviar formulario.
    - expect: El botón de submit entra en estado de carga durante la petición.
    - expect: La app navega a /home tras autenticar.
    - expect: Se renderizan header y bottom navigation.
  2. Refrescar la página.
    - expect: La sesión se mantiene activa.
    - expect: Permanece en una ruta protegida sin volver a /login.

#### 1.3. Validaciones y errores de login

**File:** `frontend/magic-performance-app/tests/auth/login-validations-and-errors.spec.ts`

**Steps:**
  1. Intentar enviar el formulario vacío.
    - expect: Se muestran mensajes de validación para email/contraseña.
    - expect: No se dispara navegación.
  2. Ingresar email inválido y contraseña corta, luego enviar.
    - expect: Se muestran errores de formato y/o longitud mínima.
    - expect: El login no se completa.
  3. Ingresar credenciales inválidas (usuario inexistente o password incorrecta).
    - expect: Se muestra feedback de error global (toast/mensaje).
    - expect: La ruta sigue siendo /login.
  4. Usar el ícono de visibilidad de contraseña dos veces.
    - expect: El input alterna entre modo password y text.
    - expect: El contenido vuelve a ocultarse en el segundo toggle.

#### 1.4. Control de acceso por rol admin/member

**File:** `frontend/magic-performance-app/tests/auth/role-based-routing.spec.ts`

**Steps:**
  1. Iniciar sesión como member y abrir /admin, /admin/home, /admin/users, /admin/schedules.
    - expect: El usuario member no accede a vistas admin.
    - expect: La app redirige a /home (o ruta permitida).
  2. Iniciar sesión como admin y abrir /admin/home.
    - expect: La vista admin se carga correctamente.
    - expect: No hay redirecciones por falta de permisos.

### 2. Flujos de Usuario Member

**Seed:** `seed.spec.ts`

#### 2.1. Home: ver próximos entrenamientos y gestionar reserva

**File:** `frontend/magic-performance-app/tests/member/home-booking-flow.spec.ts`

**Steps:**
  1. Iniciar sesión como member y abrir /home.
    - expect: Se muestra sección de próximos entrenamientos.
    - expect: Se visualiza estado de carga inicial y luego listado o estado vacío.
  2. Crear una reserva desde BookingSystem (día, horario, confirmar).
    - expect: La nueva reserva aparece en la lista de próximos entrenamientos.
    - expect: No se muestran errores.
  3. Cancelar una reserva existente.
    - expect: Se muestra confirmación de cancelación exitosa.
    - expect: La reserva se actualiza/remueve del listado según reglas de negocio.

#### 2.2. Activity (member): calendario mensual y cancelaciones

**File:** `frontend/magic-performance-app/tests/member/activity-calendar.spec.ts`

**Steps:**
  1. Navegar a /activity como member.
    - expect: Se muestra el calendario de entrenamientos del usuario.
    - expect: Los datos se cargan para el mes actual.
  2. Cambiar al mes siguiente y al anterior.
    - expect: Se solicitan/cargan eventos del mes seleccionado.
    - expect: El calendario refleja correctamente el nuevo rango mensual.
  3. Cancelar una reserva desde el calendario.
    - expect: Se informa éxito de cancelación.
    - expect: El evento cambia de estado o desaparece según corresponda.

#### 2.3. Profile: edición de datos, cambio de contraseña y avatar

**File:** `frontend/magic-performance-app/tests/member/profile-management.spec.ts`

**Steps:**
  1. Abrir /profile y activar edición de perfil.
    - expect: Se habilitan campos editables (nombre, apellido, fecha).
    - expect: Se mantiene email/rol como no editables si aplica.
  2. Guardar con datos válidos.
    - expect: Se persisten los cambios.
    - expect: Se muestra mensaje de éxito y los datos actualizados en la vista.
  3. Intentar guardar con datos inválidos (vacíos o menor de edad).
    - expect: Se muestran errores de validación por campo.
    - expect: No se guardan cambios inválidos.
  4. Iniciar flujo de cambio de contraseña (actual, nueva, confirmación).
    - expect: Con datos válidos, se muestra éxito y se limpian campos.
    - expect: Con datos inválidos o mismatch, se muestran errores y no se guarda.
  5. Subir avatar con archivo válido y luego probar archivo no permitido/grande.
    - expect: Archivo válido actualiza avatar.
    - expect: Archivo inválido muestra error y no cambia avatar.

#### 2.4. Settings: tema y notificaciones push

**File:** `frontend/magic-performance-app/tests/member/settings-preferences.spec.ts`

**Steps:**
  1. Abrir /settings y alternar tema claro/oscuro.
    - expect: El tema visual cambia inmediatamente.
    - expect: La preferencia persiste tras recarga.
  2. Intentar habilitar notificaciones con permiso default.
    - expect: Se solicita permiso del navegador.
    - expect: Si se concede, se activa switch y se intenta suscripción push.
  3. Simular rechazo o fallo de suscripción push.
    - expect: La UI revierte el estado de activación.
    - expect: Se muestra mensaje de error claro.
  4. Deshabilitar notificaciones cuando están activas.
    - expect: Se ejecuta desuscripción push.
    - expect: El switch queda desactivado y persiste.

#### 2.5. Navegación global member: header, drawer y bottom nav

**File:** `frontend/magic-performance-app/tests/member/global-navigation.spec.ts`

**Steps:**
  1. Recorrer tabs del bottom nav (Home, Activity, Profile, Settings).
    - expect: Cada tab navega a su ruta correspondiente.
    - expect: El tab activo coincide con la ruta actual.
  2. Abrir el drawer de notificaciones desde el header.
    - expect: El panel se abre y lista notificaciones del día (si hay).
    - expect: Cerrar el drawer vuelve al estado anterior sin romper navegación.
  3. Ir a una ruta inexistente estando autenticado.
    - expect: La app redirige a la ruta inicial según rol.
    - expect: No se muestra pantalla rota.

### 3. Flujos de Administración

**Seed:** `seed.spec.ts`

#### 3.1. Admin Home: agenda próxima y métricas

**File:** `frontend/magic-performance-app/tests/admin/admin-home-overview.spec.ts`

**Steps:**
  1. Iniciar sesión como admin y abrir /admin/home.
    - expect: Se cargan días/horarios configurados.
    - expect: Se muestran sesiones próximas agrupadas por día con sus cupos/inscriptos.
  2. Expandir acordeones de días/sesiones.
    - expect: Se visualiza detalle de alumnos por franja horaria.
    - expect: La información mantiene orden por fecha y hora.
  3. Forzar fallo de carga de configuración.
    - expect: Se muestra estado de error amigable o fallback.
    - expect: La pantalla no colapsa.

#### 3.2. Admin Dashboard: navegación y envío de notificaciones

**File:** `frontend/magic-performance-app/tests/admin/admin-dashboard-actions.spec.ts`

**Steps:**
  1. Abrir /admin y usar tarjeta Gestión de Usuarios.
    - expect: Navega a /admin/users.
  2. Volver y usar tarjeta Gestión de Horarios.
    - expect: Navega a /admin/schedules.
  3. Enviar notificación con mensaje vacío y luego con mensaje válido.
    - expect: Con mensaje vacío aparece validación.
    - expect: Con mensaje válido se envía, limpia input y muestra éxito.

#### 3.3. Gestión de Usuarios: CRUD, búsqueda y estado activo

**File:** `frontend/magic-performance-app/tests/admin/user-management.spec.ts`

**Steps:**
  1. Abrir /admin/users y validar carga inicial de tabla.
    - expect: Se listan usuarios o estado vacío controlado.
    - expect: No se muestran errores de render.
  2. Buscar por nombre, apellido y email.
    - expect: El filtro reduce resultados de forma consistente.
    - expect: Limpiar búsqueda restaura el listado completo.
  3. Crear usuario con datos válidos.
    - expect: El nuevo usuario aparece en la tabla.
    - expect: Se muestra mensaje de éxito.
  4. Intentar crear usuario con datos faltantes o límite semanal fuera de rango.
    - expect: Se muestran mensajes de error.
    - expect: No se crea el usuario.
  5. Editar un usuario y guardar cambios.
    - expect: La fila se actualiza con los nuevos datos.
    - expect: Se confirma éxito.
  6. Desactivar/reactivar usuario y luego eliminar usuario.
    - expect: Cambio de estado se refleja visualmente.
    - expect: Eliminar quita la fila de manera permanente tras confirmación.

#### 3.4. Gestión de Horarios: días, franjas y fechas especiales

**File:** `frontend/magic-performance-app/tests/admin/schedule-management.spec.ts`

**Steps:**
  1. Abrir /admin/schedules y validar carga de días/horas.
    - expect: Se muestran configuraciones actuales.
    - expect: Estado loading desaparece al terminar fetch.
  2. Agregar un día válido y luego intentar agregar un día duplicado.
    - expect: Día nuevo se persiste correctamente.
    - expect: Duplicado muestra error y no se guarda.
  3. Editar un día (enabled/nombre presentado) y guardar.
    - expect: Cambios se persisten y se reflejan en la UI.
  4. Agregar horario a un día y luego intentar duplicarlo.
    - expect: Horario nuevo aparece y queda persistido.
    - expect: Duplicado dispara validación.
  5. Eliminar horario y eliminar día.
    - expect: Elementos desaparecen y persisten tras recarga.
    - expect: No quedan referencias huérfanas de horarios del día eliminado.
  6. Gestionar fechas especiales (cancelación/clase extra) desde el manager.
    - expect: Altas/bajas se reflejan correctamente.
    - expect: Se muestra feedback de éxito/error según resultado API.

### 4. Resiliencia, UX transversal y PWA

**Seed:** `seed.spec.ts`

#### 4.1. Manejo de errores de red y feedback al usuario

**File:** `frontend/magic-performance-app/tests/cross/error-handling-and-feedback.spec.ts`

**Steps:**
  1. Simular fallos 5xx/timeout en endpoints clave (login, bookings, users, weekly-slots).
    - expect: Cada pantalla muestra mensaje de error entendible.
    - expect: No quedan loaders infinitos ni UI bloqueada.
  2. Reintentar acción luego de error.
    - expect: La acción puede recuperarse al normalizar red.
    - expect: Los mensajes de éxito/error no se superponen indebidamente.

#### 4.2. Compatibilidad responsive y navegación móvil

**File:** `frontend/magic-performance-app/tests/cross/responsive-and-mobile-nav.spec.ts`

**Steps:**
  1. Ejecutar flujos críticos en viewport móvil y desktop.
    - expect: Layout no se rompe en formularios, tablas y cards.
    - expect: Bottom nav y drawer son operables en móvil.
  2. Validar apertura/cierre de diálogos en mobile.
    - expect: Contenido es usable sin desbordes críticos.
    - expect: Botones de acción permanecen accesibles.

#### 4.3. Instalación PWA y elementos de shell

**File:** `frontend/magic-performance-app/tests/cross/pwa-shell.spec.ts`

**Steps:**
  1. Navegar por páginas autenticadas y observar shell (header, badge, banner instalación).
    - expect: Elementos de shell aparecen cuando corresponde.
    - expect: En login no se muestra navegación de app autenticada.
  2. Disparar condiciones de instalación PWA cuando aplique.
    - expect: El banner se muestra de forma controlada.
    - expect: Aceptar o descartar no rompe navegación ni estado de sesión.
