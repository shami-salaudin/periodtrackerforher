const NOTIF_PREF_KEY = 'thuli_notif_enabled_v1';

export interface NotificationExtras {
  requireInteraction?: boolean;
  renotify?: boolean;
  vibrate?: number[];
  url?: string;
}

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPref(): boolean {
  if (!isNotificationSupported()) return false;
  try {
    return Notification.permission === 'granted' && localStorage.getItem(NOTIF_PREF_KEY) !== 'off';
  } catch {
    return Notification.permission === 'granted';
  }
}

export async function requestNotificationPermission(): Promise<'granted' | 'denied' | 'unsupported'> {
  if (!isNotificationSupported()) return 'unsupported';
  try {
    const result = await Notification.requestPermission();
    if (result === 'granted') {
      localStorage.setItem(NOTIF_PREF_KEY, 'on');
      return 'granted';
    }
    return 'denied';
  } catch {
    return 'denied';
  }
}

export function setNotificationPref(enabled: boolean): void {
  try {
    localStorage.setItem(NOTIF_PREF_KEY, enabled ? 'on' : 'off');
  } catch {
    // Ignore storage errors
  }
}

export function sendLocalNotification(
  title: string,
  body: string,
  tag?: string,
  extras?: NotificationExtras,
): void {
  if (!isNotificationSupported()) return;
  if (Notification.permission !== 'granted') return;
  if (!getNotificationPref()) return;

  const notifTag = tag || 'thuli-alert';
  const baseOptions: NotificationOptions & {
    vibrate?: number[];
    renotify?: boolean;
  } = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: notifTag,
    silent: false,
    requireInteraction: extras?.requireInteraction ?? false,
    renotify: extras?.renotify ?? true,
    vibrate: extras?.vibrate ?? [200, 100, 200],
    data: { url: extras?.url || '/' },
  };

  try {
    if ('serviceWorker' in navigator && navigator.serviceWorker?.ready) {
      void navigator.serviceWorker.ready
        .then((reg) => reg.showNotification(title, baseOptions))
        .catch(() => {
          new Notification(title, baseOptions);
        });
    } else {
      new Notification(title, baseOptions);
    }
  } catch {
    // Quietly ignore blocked notifications in preview iframes
  }
}

export function clearNotificationsByTag(tag: string): void {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    void navigator.serviceWorker.ready
      .then((reg) => reg.getNotifications({ tag }))
      .then((items) => items.forEach((n) => n.close()))
      .catch(() => {
        // Ignore if unsupported
      });
  } catch {
    // Ignore
  }
}

export function setAppBadgeCount(count: number): void {
  if (typeof navigator === 'undefined') return;
  const nav = navigator as Navigator & {
    setAppBadge?: (n?: number) => Promise<void>;
    clearAppBadge?: () => Promise<void>;
  };
  try {
    if (count > 0 && typeof nav.setAppBadge === 'function') {
      void nav.setAppBadge(count).catch(() => {
        // Ignore unsupported badge rejections
      });
    } else if (typeof nav.clearAppBadge === 'function') {
      void nav.clearAppBadge().catch(() => {
        // Ignore unsupported badge rejections
      });
    }
  } catch {
    // Ignore
  }
}
