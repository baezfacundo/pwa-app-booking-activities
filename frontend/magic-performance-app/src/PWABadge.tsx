import './PWABadge.css'

import { useRegisterSW } from 'virtual:pwa-register/react'
import { useEffect } from 'react'
import { consoleLog } from './helpers/consoleLogger'
import { LogType } from './helpers/constants'

function PWABadge() {
  // check for updates every hour
  const period = 60 * 60 * 1000

  const {
    
    needRefresh,
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(swUrl, r) {
      if (period <= 0) return
      if (r?.active?.state === 'activated') {
        registerPeriodicSync(period, swUrl, r)
      }
      else if (r?.installing) {
        r.installing.addEventListener('statechange', (e) => {
          const sw = e.target as ServiceWorker
          if (sw.state === 'activated')
            registerPeriodicSync(period, swUrl, r)
        })
      }
    },
    onRegisterError(error) {
      consoleLog(LogType.WARN, 'Service Worker registration failed', error);
    },
  })

  // Automatically update when new content is available
  useEffect(() => {
    if (needRefresh) {
      consoleLog(LogType.INFO, 'New PWA version available, updating automatically...');
      // Update service worker and reload the page automatically
      updateServiceWorker(true);
    }
  }, [needRefresh, updateServiceWorker])

  // No UI needed since updates are automatic
  return null
}

export default PWABadge

/**
 * This function will register a periodic sync check every hour, you can modify the interval as needed.
 */
function registerPeriodicSync(period: number, swUrl: string, r: ServiceWorkerRegistration) {
  if (period <= 0) return

  setInterval(async () => {
    if ('onLine' in navigator && !navigator.onLine)
      return

    const resp = await fetch(swUrl, {
      cache: 'no-store',
      headers: {
        'cache': 'no-store',
        'cache-control': 'no-cache',
      },
    })

    if (resp?.status === 200)
      await r.update()
  }, period)
}
