import webpush from 'web-push';
import { settings } from './settings';

let initialized = false;

export function initWebPush(): void {
  if (initialized) {
    return;
  }

  if (!settings.VAPID_PUBLIC_KEY || !settings.VAPID_PRIVATE_KEY) {
    throw new Error('VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY environment variables must be set');
  }

  webpush.setVapidDetails(
    settings.VAPID_SUBJECT,
    settings.VAPID_PUBLIC_KEY,
    settings.VAPID_PRIVATE_KEY,
  );

  initialized = true;
}

export { webpush };
