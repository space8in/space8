// Space8 Billiards Lounge - Desktop & Pop Notification Helper

export const requestNotificationPermission = async () => {
  if (!('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') {
    return 'granted';
  }
  try {
    const perm = await Notification.requestPermission();
    return perm;
  } catch (err) {
    console.warn('[Desktop Notification] Permission request error:', err);
    return 'denied';
  }
};

export const sendDesktopPopNotification = (title, body, tag = 'space8-timer') => {
  if (!('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    const notification = new Notification(title, {
      body,
      tag,
      icon: '/favicon.ico',
      requireInteraction: true // Keeps notification visible until clicked/closed
    });

    notification.onclick = () => {
      window.focus();
      notification.close();
    };
  } catch (err) {
    console.warn('[Desktop Notification] Pop notification failed:', err);
  }
};

