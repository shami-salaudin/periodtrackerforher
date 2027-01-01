const NOTIF_PREF_KEY = 'thuli_notif_enabled_v1';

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

export function sendLocalNotification(title: string, body: string, tag?: string): void {
  if (!isNotificationSupported()) return;
  if (Notification.permission !== 'granted') return;
  if (!getNotificationPref()) return;
  try {
    if (navigator.serviceWorker?.controller) {
      void navigator.serviceWorker.ready.then((reg) => {
        reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: tag || 'thuli-alert',
        });
      });
    } else {
      new Notification(title, {
        body,
        icon: '/pwa-192x192.png',
        tag: tag || 'thuli-alert',
      });
    }
  } catch {
    // Quietly ignore blocked notifications in preview iframes
  }
}
