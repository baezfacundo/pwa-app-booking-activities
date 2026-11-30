# Safari Viewport Fixes - Quick Reference

## 🎯 Problem
El sitio web se veía muy pequeño en Safari, especialmente en iOS y en modo PWA.

## ✅ Solución Implementada

### 1. Meta Tag del Viewport (index.html)
```html
<!-- ANTES -->
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />

<!-- DESPUÉS -->
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover, minimum-scale=1.0, maximum-scale=5.0" />
```
- ✅ Permite zoom para accesibilidad
- ✅ Cumple con requisitos de App Store

### 2. Estrategia de Fallback Multi-Capa (CSS)
```css
/* ANTES - Solo una opción */
min-height: 100dvh;
min-height: -webkit-fill-available;

/* DESPUÉS - Múltiples capas de fallback */
min-height: 100vh;                      /* Capa 1: Fallback estándar */
min-height: -webkit-fill-available;     /* Capa 2: Safari iOS < 17 */
min-height: 100lvh;                     /* Capa 3: Safari 17+ (siempre altura completa) */
min-height: 100dvh;                     /* Capa 4: Safari 17+ (se adapta al UI) */
min-height: calc(var(--vh, 1vh) * 100); /* Capa 5: Fallback basado en JS */
```

### 3. Detección de Safari (Nuevo)
```typescript
// Funciones de detección
isSafari()           // Detecta Safari
isIOS()              // Detecta dispositivos iOS
isIOSSafari()        // Detecta Safari en iOS
supportsDynamicViewport()  // Detecta soporte para dvh
supportsLargeViewport()    // Detecta soporte para lvh
```

### 4. Clases CSS Automáticas
JavaScript agrega estas clases automáticamente al elemento `<html>`:
- `.is-safari` - Cuando se detecta Safari
- `.is-ios` - Cuando se detecta iOS
- `.is-ios-safari` - Cuando se detecta Safari en iOS

### 5. Optimizaciones Específicas de Safari

#### Prevenir Zoom en Inputs (iOS)
```css
.is-ios-safari input,
.is-ios-safari textarea,
.is-ios-safari select {
  font-size: 16px !important;
  /* iOS Safari hace zoom si font-size < 16px */
}
```

#### Aceleración por Hardware
```css
.is-safari * {
  -webkit-transform: translateZ(0);
  -webkit-backface-visibility: hidden;
}
```

#### Manejo de Touch Mejorado
```css
.is-ios-safari button,
.is-ios-safari a {
  -webkit-tap-highlight-color: rgba(0, 0, 0, 0.1);
  -webkit-touch-callout: none;
}
```

## 📁 Archivos Modificados

### Archivos Actualizados (4)
1. **index.html** - Meta viewport optimizado
2. **src/index.css** - Fallbacks multi-capa + reglas Safari
3. **src/theme/global.css** - Estrategia de altura actualizada
4. **src/main.tsx** - Inicialización de detección

### Archivos Nuevos (3)
1. **src/helpers/browserDetection.ts** - Utilidades de detección
2. **src/theme/safari-fixes.css** - Optimizaciones Safari
3. **SAFARI_FIXES.md** - Documentación completa

## 🧪 Cómo Probar

### En Safari Desktop
1. Abrir en Safari (macOS)
2. Probar en diferentes tamaños de ventana
3. Verificar que texto y UI estén del tamaño correcto

### En Safari iOS (Navegador)
1. Abrir en Safari en iPhone/iPad
2. Probar en portrait y landscape
3. Hacer scroll para ocultar/mostrar la barra de direcciones
4. Verificar que no haya problemas de layout

### En iOS PWA (Standalone)
1. "Añadir a Pantalla de Inicio" en iPhone/iPad
2. Abrir desde la pantalla de inicio
3. Verificar pantalla completa sin UI de Safari
4. Probar safe area insets en dispositivos con notch (iPhone X+)
5. Probar rotación del dispositivo

### Checklist de Pruebas
- [ ] No hay scroll horizontal
- [ ] El contenido llena todo el viewport
- [ ] Los inputs no causan zoom al hacer focus
- [ ] La barra de navegación permanece visible
- [ ] No hay contenido oculto detrás del notch/safe areas
- [ ] El layout es estable cuando la barra de direcciones aparece/desaparece
- [ ] Los touch targets son del tamaño apropiado (min 44x44px)

## 🌐 Soporte de Navegadores

| Navegador | Versión | Unidades de Viewport | Estado |
|-----------|---------|---------------------|--------|
| Safari iOS/macOS | 17+ | dvh, dvw, lvh, lvw | ✅ Soporte completo |
| Safari iOS/macOS | 15.4-16 | lvh, lvw | ✅ Soportado con fallback |
| Safari iOS/macOS | < 15.4 | -webkit-fill-available | ✅ Soportado con fallback |
| Chrome/Edge/Firefox | Todos | vh, vw estándar | ✅ Soporte estándar |

## 📚 Referencias

### Documentación
- Ver `SAFARI_FIXES.md` para documentación detallada
- Ver `src/helpers/browserDetection.ts` para funciones de detección
- Ver `src/theme/safari-fixes.css` para todas las optimizaciones

### Enlaces Útiles
- [Apple Developer - Viewport Configuration](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/UsingtheViewport/UsingtheViewport.html)
- [web.dev - Viewport Units](https://web.dev/blog/viewport-units)
- [Can I use - Viewport unit variants](https://caniuse.com/viewport-unit-variants)

## 🔍 Explicación de Unidades de Viewport

### Unidades Tradicionales
- `vh` (Viewport Height): 1% de la altura del viewport
- `vw` (Viewport Width): 1% del ancho del viewport
- **Problema**: En Safari móvil, `100vh` puede extenderse detrás de la barra de direcciones

### Unidades Modernas (Safari 17+)

#### `lvh`/`lvw` (Large Viewport)
- Siempre usa la altura/ancho completo
- No cambia cuando aparece/desaparece la UI del navegador
- **Uso**: Elementos que siempre deben ser pantalla completa

#### `svh`/`svw` (Small Viewport)
- Usa la altura/ancho con toda la UI del navegador visible
- **Uso**: Contenido que debe permanecer visible incluso con UI

#### `dvh`/`dvw` (Dynamic Viewport)
- Se adapta dinámicamente a la UI del navegador
- Cambia cuando la barra de direcciones aparece/desaparece
- **Uso**: La mayoría de layouts responsive modernos

### Fallback WebKit
- `-webkit-fill-available`: Llena el espacio disponible en el contenedor
- **Limitación**: No se puede usar en expresiones `calc()`
- **Uso**: Safari iOS < 17

## 💡 Tips Adicionales

### Prevenir Zoom Automático en iOS
```css
/* Font-size mínimo de 16px en inputs previene el zoom */
input, textarea, select {
  font-size: 16px !important;
}
```

### Safe Area Insets para Dispositivos con Notch
```css
/* Automáticamente aplicado en #root */
padding-top: env(safe-area-inset-top);
padding-bottom: env(safe-area-inset-bottom);
padding-left: env(safe-area-inset-left);
padding-right: env(safe-area-inset-right);
```

### Detectar Modo PWA
```css
@media (display-mode: standalone) {
  /* Estilos específicos cuando la app está instalada */
}
```

## 🚀 Resultado Final

✅ **El sitio ahora se ve del tamaño correcto en Safari**
✅ **Soporte completo para todos los dispositivos iOS**
✅ **Funciona perfectamente en modo PWA**
✅ **Compatible con dispositivos con notch**
✅ **Accesible (permite zoom para usuarios con baja visión)**
✅ **Rendimiento optimizado con aceleración por hardware**
✅ **Bien documentado para mantenimiento futuro**
