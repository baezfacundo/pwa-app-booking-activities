import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PushNotificationService } from '../../services/pushNotificationService';

// ── Mock apiService ─────────────────────────────────────────────────────────

vi.mock('../../services/apiService', () => ({
  apiService: {
    post: vi.fn(async () => ({ data: { id: 'mock-id' } })),
    delete: vi.fn(async () => ({ data: { deleted: true } })),
  },
}));

import { apiService } from '../../services/apiService';
const mockPost = vi.mocked(apiService.post);
const mockDelete = vi.mocked(apiService.delete);

type WindowWithPushAndNotification = Window & {
  PushManager?: typeof PushManager;
  Notification?: typeof Notification;
};

// ── Helpers ──────────────────────────────────────────────────────────────────

function makeMockSubscription(endpoint = 'https://push.example.com/sub/1') {
  const buf = new ArrayBuffer(32);
  return {
    endpoint,
    getKey: vi.fn(() => buf),
    unsubscribe: vi.fn(async () => true),
  } as unknown as PushSubscription;
}

function makePushManager(subscription: PushSubscription | null = null) {
  return {
    getSubscription: vi.fn(async () => subscription),
    subscribe: vi.fn(async () => makeMockSubscription()),
  } as unknown as PushManager;
}

function stubServiceWorker(pushManager: PushManager) {
  Object.defineProperty(navigator, 'serviceWorker', {
    value: { ready: Promise.resolve({ pushManager }) },
    configurable: true,
    writable: true,
  });
}

// ── Tests ────────────────────────────────────────────────────────────────────

describe('PushNotificationService', () => {
  let service: PushNotificationService;

  beforeEach(() => {
    service = new PushNotificationService();
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    // Stub Notification globally with granted permission
    vi.stubGlobal('Notification', {
      permission: 'granted' as NotificationPermission,
      requestPermission: vi.fn(async () => 'granted' as NotificationPermission),
    });
    // Stub PushManager so 'PushManager' in window is true
    vi.stubGlobal('PushManager', {});
    // Ensure serviceWorker is defined
    Object.defineProperty(navigator, 'serviceWorker', {
      value: { ready: Promise.resolve({ pushManager: makePushManager() }) },
      configurable: true,
      writable: true,
    });
    // Provide a VAPID key so vapidPublicKey check passes
    vi.stubEnv('VITE_VAPID_PUBLIC_KEY', 'BNcRdreA' + 'A'.repeat(83));
  });

  // ── isSupported ──────────────────────────────────────────────────────────

  describe('isSupported', () => {
    it('returns false when PushManager is not available', () => {
      Reflect.deleteProperty(window as WindowWithPushAndNotification, 'PushManager');
      expect(service.isSupported()).toBe(false);
    });

    it('returns false when Notification is not available', () => {
      Reflect.deleteProperty(window as WindowWithPushAndNotification, 'Notification');
      expect(service.isSupported()).toBe(false);
    });

    it('returns true when all APIs are available', () => {
      expect(service.isSupported()).toBe(true);
    });
  });

  // ── isSubscribed ─────────────────────────────────────────────────────────

  describe('isSubscribed', () => {
    it('returns false when isSupported() is false', async () => {
      vi.spyOn(service, 'isSupported').mockReturnValue(false);
      expect(await service.isSubscribed()).toBe(false);
    });

    it('returns false when no subscription exists', async () => {
      stubServiceWorker(makePushManager(null));
      expect(await service.isSubscribed()).toBe(false);
    });

    it('returns true when a subscription exists', async () => {
      stubServiceWorker(makePushManager(makeMockSubscription()));
      expect(await service.isSubscribed()).toBe(true);
    });

    it('returns false if serviceWorker.ready rejects', async () => {
      Object.defineProperty(navigator, 'serviceWorker', {
        value: { ready: Promise.reject(new Error('SW error')) },
        configurable: true,
        writable: true,
      });
      expect(await service.isSubscribed()).toBe(false);
    });
  });

  // ── subscribe ────────────────────────────────────────────────────────────

  describe('subscribe', () => {
    it('returns false when isSupported() is false', async () => {
      vi.spyOn(service, 'isSupported').mockReturnValue(false);
      expect(await service.subscribe()).toBe(false);
    });

    it('returns false when VAPID key is missing', async () => {
      vi.stubEnv('VITE_VAPID_PUBLIC_KEY', '');
      expect(await service.subscribe()).toBe(false);
    });

    it('returns false when Notification permission is denied', async () => {
      vi.stubGlobal('Notification', {
        permission: 'denied' as NotificationPermission,
        requestPermission: vi.fn(async () => 'denied' as NotificationPermission),
      });
      stubServiceWorker(makePushManager(null));
      expect(await service.subscribe()).toBe(false);
    });

    it('returns false when Notification permission is default', async () => {
      const pushManager = makePushManager(null);
      vi.stubGlobal('Notification', {
        permission: 'default' as NotificationPermission,
        requestPermission: vi.fn(async () => 'default' as NotificationPermission),
      });
      stubServiceWorker(pushManager);

      expect(await service.subscribe()).toBe(false);
      expect(pushManager.subscribe).not.toHaveBeenCalled();
      expect(mockPost).not.toHaveBeenCalled();
    });

    it('reuses existing subscription without calling pushManager.subscribe', async () => {
      const existingSub = makeMockSubscription();
      const pushManager = makePushManager(existingSub);
      stubServiceWorker(pushManager);

      const result = await service.subscribe();
      expect(result).toBe(true);
      expect(pushManager.subscribe).not.toHaveBeenCalled();
      expect(mockPost).toHaveBeenCalledWith(
        '/push-subscriptions',
        expect.objectContaining({ endpoint: existingSub.endpoint }),
      );
    });

    it('creates a new subscription when none exists', async () => {
      const newSub = makeMockSubscription('https://push.example.com/sub/new');
      const pushManager = makePushManager(null);
      (pushManager.subscribe as ReturnType<typeof vi.fn>).mockResolvedValue(newSub);
      stubServiceWorker(pushManager);

      const result = await service.subscribe();
      expect(result).toBe(true);
      expect(pushManager.subscribe).toHaveBeenCalled();
      expect(pushManager.subscribe).toHaveBeenCalledWith(
        expect.objectContaining({
          userVisibleOnly: true,
          applicationServerKey: expect.any(Uint8Array),
        }),
      );
      expect(mockPost).toHaveBeenCalledWith(
        '/push-subscriptions',
        expect.objectContaining({ endpoint: newSub.endpoint }),
      );
    });

    it('returns false when apiService.post throws', async () => {
      const pushManager = makePushManager(null);
      (pushManager.subscribe as ReturnType<typeof vi.fn>).mockResolvedValue(makeMockSubscription());
      stubServiceWorker(pushManager);
      mockPost.mockRejectedValueOnce(new Error('Network error'));

      expect(await service.subscribe()).toBe(false);
    });
  });

  // ── unsubscribe ──────────────────────────────────────────────────────────

  describe('unsubscribe', () => {
    it('returns false when isSupported() is false', async () => {
      vi.spyOn(service, 'isSupported').mockReturnValue(false);
      expect(await service.unsubscribe()).toBe(false);
    });

    it('returns true immediately when no subscription exists', async () => {
      stubServiceWorker(makePushManager(null));
      expect(await service.unsubscribe()).toBe(true);
      expect(mockDelete).not.toHaveBeenCalled();
    });

    it('calls the API delete and unsubscribes the browser', async () => {
      const sub = makeMockSubscription();
      stubServiceWorker(makePushManager(sub));

      const result = await service.unsubscribe();
      expect(result).toBe(true);
      expect(mockDelete).toHaveBeenCalledWith(
        '/push-subscriptions',
        expect.objectContaining({ data: { endpoint: sub.endpoint } }),
      );
      expect(sub.unsubscribe).toHaveBeenCalled();
    });

    it('still unsubscribes the browser even when API delete fails', async () => {
      const sub = makeMockSubscription();
      stubServiceWorker(makePushManager(sub));
      mockDelete.mockRejectedValueOnce(new Error('API error'));

      const result = await service.unsubscribe();
      expect(result).toBe(true);
      expect(sub.unsubscribe).toHaveBeenCalled();
    });

    it('returns false when serviceWorker.ready rejects', async () => {
      Object.defineProperty(navigator, 'serviceWorker', {
        value: { ready: Promise.reject(new Error('SW error')) },
        configurable: true,
        writable: true,
      });
      expect(await service.unsubscribe()).toBe(false);
    });
  });
});
