/// <reference lib="webworker" />
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { clientsClaim } from 'workbox-core'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import { SW_MESSAGE_TYPES } from './helpers/constants'

declare let self: ServiceWorkerGlobalScope

// self.__WB_MANIFEST is the default injection point
precacheAndRoute(self.__WB_MANIFEST)

// clean old assets
cleanupOutdatedCaches()

let allowlist: RegExp[] | undefined
// in dev mode, we disable precaching to avoid caching issues
if (import.meta.env.DEV)
  allowlist = [/^\/$/]

// to allow work offline
registerRoute(new NavigationRoute(
  createHandlerBoundToURL('index.html'),
  { allowlist },
))

// Immediately activate new service worker and claim clients
self.addEventListener('install', () => {
  // Force skip waiting to activate immediately when update is available
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  // Claim all clients immediately so the new service worker takes control
  event.waitUntil(Promise.resolve(clientsClaim()))
})

// Handle incoming push notifications from the server
self.addEventListener('push', (event: PushEvent) => {
  let title = 'Magic Performance'
  let body = ''
  let type = 'announcement'

  try {
    if (event.data) {
      const data = event.data.json() as { title?: string; body?: string; type?: string }
      title = data.title ?? title
      body = data.body ?? body
      type = data.type ?? type
    }
  } catch {
    body = event.data?.text() ?? ''
  }

  const icon = '/mp-192x192.png'
  const badge = '/mp-64x64.png'

  const showNotificationPromise = self.registration.showNotification(title, {
    body,
    icon,
    badge,
    tag: `mp-${type}-${Date.now()}`,
    data: { type },
  })

  const notifyClientsPromise = self.clients
    .matchAll({ type: 'window', includeUncontrolled: true })
    .then(clientList => {
      clientList.forEach(client => {
        client.postMessage({ type: SW_MESSAGE_TYPES.PUSH_NOTIFICATION_RECEIVED })
      })
    })

  event.waitUntil(Promise.all([showNotificationPromise, notifyClientsPromise.catch(() => {})]))
})

// Open the app when a notification is clicked
self.addEventListener('notificationclick', (event: NotificationEvent) => {
  event.notification.close()

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clientList => {
      if (clientList.length > 0) {
        return clientList[0].focus()
      }
      return self.clients.openWindow('/')
    })
  )
})
