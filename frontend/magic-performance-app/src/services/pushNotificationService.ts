import { apiService } from './apiService';
import { consoleLog } from '../helpers/consoleLogger';
import { LogType } from '../helpers/constants';

type ApiDataResponse<T> = {
  data: T;
  timestamp: string;
};

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const view = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) {
    view[i] = rawData.charCodeAt(i);
  }
  return view;
}

class PushNotificationService {
  private get vapidPublicKey(): string {
    return import.meta.env.VITE_VAPID_PUBLIC_KEY ?? '';
  }

  isSupported(): boolean {
    return (
      'serviceWorker' in navigator
      && 'PushManager' in window
      && 'Notification' in window
    );
  }

  async isSubscribed(): Promise<boolean> {
    if (!this.isSupported()) {
      return false;
    }

    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      return subscription !== null;
    } catch {
      return false;
    }
  }

  async subscribe(): Promise<boolean> {
    if (!this.isSupported()) {
      consoleLog(LogType.WARN, 'Push notifications are not supported in this browser');
      return false;
    }

    if (!this.vapidPublicKey) {
      consoleLog(LogType.WARN, 'VITE_VAPID_PUBLIC_KEY is not configured');
      return false;
    }

    try {
      if (Notification.permission !== 'granted') {
        consoleLog(LogType.WARN, 'Notification permission not granted');
        return false;
      }

      const registration = await navigator.serviceWorker.ready;

      // Reuse the existing subscription if present — no need to unsubscribe and re-subscribe.
      // This avoids leaving a stale endpoint in the server when the browser keeps the same subscription.
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(this.vapidPublicKey) as BufferSource,
        });
      }

      const p256dhKey = subscription.getKey('p256dh')!;
      const authKey = subscription.getKey('auth')!;

      await apiService.post<ApiDataResponse<{ id: string }>, object>(
        '/push-subscriptions',
        {
          endpoint: subscription.endpoint,
          keys: {
            p256dh: btoa(Array.from(new Uint8Array(p256dhKey), b => String.fromCharCode(b)).join('')),
            auth: btoa(Array.from(new Uint8Array(authKey), b => String.fromCharCode(b)).join('')),
          },
        },
      );

      consoleLog(LogType.INFO, 'Push subscription saved successfully');
      return true;
    } catch (error) {
      consoleLog(LogType.ERROR, 'Failed to subscribe to push notifications', error);
      return false;
    }
  }

  async unsubscribe(): Promise<boolean> {
    if (!this.isSupported()) {
      return false;
    }

    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();

      if (!subscription) {
        return true;
      }

      // Best-effort server-side deletion — do not let a server error stop browser unsubscription
      try {
        await apiService.delete<ApiDataResponse<{ deleted: boolean }>>(
          '/push-subscriptions',
          { data: { endpoint: subscription.endpoint } },
        );
      } catch (apiError) {
        consoleLog(LogType.WARN, 'Server-side push subscription deletion failed (will still unsubscribe locally)', apiError);
      }

      // Always unsubscribe in the browser regardless of whether the API call succeeded
      try {
        await subscription.unsubscribe();
        consoleLog(LogType.INFO, 'Push subscription removed successfully');
      } catch (unsubError) {
        consoleLog(LogType.WARN, 'Browser push unsubscription failed', unsubError);
      }

      return true;
    } catch (error) {
      consoleLog(LogType.ERROR, 'Failed to unsubscribe from push notifications', error);
      return false;
    }
  }
}

export const pushNotificationService = new PushNotificationService();
export { PushNotificationService };
