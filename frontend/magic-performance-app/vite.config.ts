import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import viteCompression from 'vite-plugin-compression'
import packageJson from './package.json'

// Maximum file size to cache in service worker (3MB in bytes)
const MAX_CACHE_SIZE_BYTES = 3000000;

// https://vitejs.dev/config/
export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(packageJson.version),
  },
  test: {
    globals: true,
    environment: 'jsdom',
    pool: 'threads',
    setupFiles: ['./src/__tests__/setup.ts'],
    include: ['src/__tests__/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/helpers/**', 'src/services/**'],
    },
  },
  build: {
    target: 'es2017', // Mejor compatibilidad con iOS Safari
    minify: 'esbuild',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/date-fns')) return 'utils';
          if (id.includes('node_modules/axios')) return 'utils';
          if (id.includes('node_modules/react-router-dom') || id.includes('node_modules/react-router/') || id.includes('node_modules/@remix-run/')) return 'router';
          // @emotion and @mui must be bundled together with React to avoid TDZ/undefined initialization errors
          if (
            id.includes('node_modules/@emotion/') ||
            id.includes('node_modules/@mui/') ||
            id.includes('node_modules/react-dom') ||
            id.includes('node_modules/react/')
          ) return 'vendor';
        },
      }
    }
  },
  server: {
    host: true,
    proxy: {
      '/api': {
        target: 'http://localhost:7071',
        changeOrigin: true,
      },
    },
  },
  plugins: [
    react({
      babel: {
        // Required for Emotion CSS-in-JS optimizations and features such as better labels and smaller compiled output.
        plugins: ['@emotion/babel-plugin'],
      },
    }),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      injectRegister: false,
      pwaAssets: {
        disabled: true,
      },
      manifest: {
        id: '/v1',
        name: 'Magic Performance',
        short_name: 'Magic Performance',
        description: 'Reserva y gestiona tus actividades deportivas de manera fácil y rápida con Magic Performance.',
        theme_color: '#2A4D7A',
        background_color: '#ffffff',
        start_url: '/',
        display: 'standalone',
        orientation: 'any',
        prefer_related_applications: false,
        launch_handler: { client_mode: 'auto' },
        lang: 'es',
        dir: 'ltr',
        display_override: [ 'standalone', 'window-controls-overlay', 'browser' ],
        categories: ['fitness', 'health', 'lifestyle'],
        shortcuts:[
          {
                name: 'Principal',
                short_name: 'Principal',
                url: '/home',
                description: 'Ir a la página principal de Magic Performance'           
          },
          {
                name: 'Actividad',
                short_name: 'Actividad',
                url: '/activity',
                description: 'Ver historial de actividades'          
          },
          {
                name: 'Perfil',
                short_name: 'Perfil',
                url: '/profile',
                description: 'Ver y editar perfil de usuario'          
          },
          {
                name: 'Ajustes',
                short_name: 'Ajustes',
                url: '/settings',
                description: 'Configurar preferencias de la aplicación'         
          },
          {
                name: 'Administración',
                short_name: 'Admin',
                url: '/admin',
                description: 'Acceder a las herramientas de administración'    
          },
          {
                name: 'Administración de Usuarios',
                short_name: 'Admin Usuarios',
                url: '/admin/users',
                description: 'Gestionar usuarios de la aplicación'
          },
          {
                name: 'Administración de Horarios',
                short_name: 'Admin Horarios',
                url: '/admin/schedules',
                description: 'Gestionar horarios de la aplicación'
          },
        ],
        icons: [
          {
            src: 'mp-64x64.png',
            sizes: '64x64',
            type: 'image/png',
            purpose: 'maskable'
          },
          {
            src: 'mp-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable'
          },
          {
            src: 'mp-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          },
          {
            src: 'mp-64x64.png',
            sizes: '64x64',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'mp-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'mp-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
        ]
      },
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        maximumFileSizeToCacheInBytes: MAX_CACHE_SIZE_BYTES,
      },
      devOptions: {
        enabled: true,
        navigateFallback: 'index.html',
        suppressWarnings: true,
        type: 'module',
      },
    }),
    // Gzip compression for static assets
    viteCompression({
      verbose: true,
      disable: false,
      threshold: 10240, // Only compress files larger than 10KB
      algorithm: 'gzip',
      ext: '.gz',
      deleteOriginFile: false,
    }),
    // Brotli compression for static assets (better than gzip)
    viteCompression({
      verbose: true,
      disable: false,
      threshold: 10240,
      algorithm: 'brotliCompress',
      ext: '.br',
      deleteOriginFile: false,
    }),
  ],
})
