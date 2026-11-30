# Actualización Automática de PWA

Este documento explica cómo funciona el sistema de actualización automática de la PWA de Magic Performance.

## Resumen

La aplicación PWA ahora se actualiza automáticamente sin intervención del usuario cuando hay una nueva versión disponible. Esto garantiza que los usuarios siempre tengan la última versión de la aplicación con las últimas características y correcciones de errores.

## Funcionamiento

### 1. Verificación Periódica de Actualizaciones

- **Frecuencia**: Cada 60 minutos (configurable en `PWABadge.tsx`)
- **Condición**: Solo verifica si el navegador está en línea
- **Método**: Hace una petición al service worker para verificar si hay una nueva versión

### 2. Detección de Actualización

Cuando se detecta una nueva versión:
1. El service worker descarga y prepara la nueva versión
2. React detecta que hay una actualización disponible (`needRefresh` se vuelve `true`)
3. El `useEffect` en `PWABadge.tsx` se activa automáticamente

### 3. Aplicación Automática

El proceso de actualización es completamente automático:
1. Se llama a `updateServiceWorker(true)` automáticamente
2. El service worker ejecuta `skipWaiting()` para activarse inmediatamente
3. La página se recarga automáticamente
4. El usuario ve la nueva versión sin necesidad de hacer nada

## Configuración

### Frecuencia de Verificación

Para cambiar la frecuencia de verificación, modifica el valor en `PWABadge.tsx`:

```typescript
// Verificar cada hora (valor actual)
const period = 60 * 60 * 1000

// Ejemplos de otras frecuencias:
// Cada 30 minutos: 30 * 60 * 1000
// Cada 2 horas: 2 * 60 * 60 * 1000
```

### Deshabilitar Actualización Automática (No Recomendado)

Si por alguna razón necesitas deshabilitar la actualización automática, puedes comentar el `useEffect` en `PWABadge.tsx` y restaurar el UI manual de actualización.

## Archivos Modificados

### `src/sw.ts` (Service Worker)

**Cambio Principal**: Habilitado `skipWaiting()` en producción

**Antes**:
```typescript
self.addEventListener('install', () => {
  if (import.meta.env.DEV) {
    self.skipWaiting()
  }
})
```

**Después**:
```typescript
self.addEventListener('install', () => {
  self.skipWaiting()
})
```

**Por qué**: Permite que el nuevo service worker se active inmediatamente sin esperar a que todas las pestañas se cierren.

### `src/PWABadge.tsx` (Componente React)

**Cambio Principal**: Actualización automática mediante `useEffect`

**Antes**:
- Mostraba un banner con botones "Reload" y "Close"
- Requería que el usuario haga clic en "Reload"

**Después**:
- Detecta automáticamente cuando hay una actualización
- Aplica la actualización sin mostrar ningún UI
- El componente retorna `null` (no renderiza nada)

```typescript
useEffect(() => {
  if (needRefresh) {
    console.log('New version available, updating automatically...');
    updateServiceWorker(true);
  }
}, [needRefresh, updateServiceWorker])
```

## Comportamiento Esperado

### En Desarrollo
- Las actualizaciones se aplican inmediatamente cuando se detectan
- Útil para ver los cambios rápidamente durante el desarrollo

### En Producción
1. La aplicación verifica actualizaciones cada hora
2. Cuando hay una actualización:
   - Se descarga en segundo plano
   - Se activa automáticamente
   - La página se recarga
   - El usuario ve la nueva versión
3. El usuario no necesita hacer nada, todo es automático

## Consideraciones de UX

### Ventajas
✅ Los usuarios siempre tienen la última versión
✅ No requiere intervención manual
✅ Las correcciones de errores se aplican rápidamente
✅ Mejora la seguridad al mantener la app actualizada

### Posibles Mejoras Futuras
- Agregar una notificación discreta indicando que se aplicó una actualización
- Esperar a que el usuario esté inactivo antes de recargar
- Guardar el estado de la aplicación antes de recargar

## Pruebas

### Cómo Probar Localmente

1. **Primera Instalación**:
   ```bash
   npm run build
   npm run preview
   ```
   
2. **Hacer un Cambio**:
   - Modifica algún archivo (por ejemplo, cambia un texto en `HomePage.tsx`)
   - Reconstruye: `npm run build`

3. **Verificar Actualización**:
   - La aplicación debería detectar la actualización en la próxima verificación
   - O puedes forzar una verificación recargando la página después del build
   - La página se recargará automáticamente con los cambios

### Verificar en Consola (Solo en Desarrollo)

Cuando se detecta una actualización, deberías ver en la consola del navegador (solo en modo desarrollo):
```
ℹ️ New PWA version available, updating automatically...
```

Nota: Los logs solo aparecen en modo desarrollo. En producción, las actualizaciones ocurren de forma silenciosa.

## Solución de Problemas

### La Aplicación No Se Actualiza

1. **Verificar que hay cambios reales**:
   - Asegúrate de que realmente haya archivos modificados
   - El service worker debe detectar cambios en el manifest

2. **Verificar la consola del navegador**:
   - Busca errores del service worker
   - Verifica los logs de actualización

3. **Limpiar caché manualmente**:
   - Abre DevTools → Application → Service Workers
   - Click en "Unregister" para el service worker
   - Recarga la página

4. **Verificar que no estés en desarrollo**:
   - En desarrollo, usa `npm run dev` (no usa service worker)
   - Para probar actualizaciones, usa `npm run preview` después de `npm run build`

## Seguridad

- El sistema verifica actualizaciones solo desde el origen de la aplicación
- Las actualizaciones usan HTTPS en producción
- No hay riesgo de código malicioso si el servidor está seguro

## Referencias

- [Workbox Documentation](https://developers.google.com/web/tools/workbox)
- [Service Worker Lifecycle](https://developers.google.com/web/fundamentals/primers/service-workers/lifecycle)
- [PWA Update Patterns](https://developers.google.com/web/fundamentals/instant-and-offline/progressive-web-apps)
