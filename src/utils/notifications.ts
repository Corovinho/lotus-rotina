export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!isNotificationSupported()) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function sendBrowserNotification(title: string, body: string, tag?: string): Promise<void> {
  if (!isNotificationSupported() || Notification.permission !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && reg.showNotification) {
        await reg.showNotification(title, {
          body,
          icon: './lotus-icon.svg',
          badge: './lotus-icon.svg',
          tag: tag || 'lotus-reminder',
        });
        return;
      }
    }
    new Notification(title, {
      body,
      icon: './lotus-icon.svg',
      tag: tag || 'lotus-reminder',
    });
  } catch {
    // Fallback silent if browser blocks notification outside gesture
  }
}
