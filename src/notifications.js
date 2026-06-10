// Notification management using standard browser web app APIs

export async function requestNotificationPermissions() {
  if (!('Notification' in window)) {
    console.warn("This device does not support desktop push notifications.");
    return false;
  }

  if (Notification.permission === 'granted') {
    return true;
  }

  const permission = await Notification.requestPermission();
  return permission === 'granted';
}

// Push local notification
export function pushLocalNotification(title, body, iconUrl = null) {
  if (!('Notification' in window) || Notification.permission !== 'granted') {
    return;
  }

  try {
    const notification = new Notification(title, {
      body,
      icon: iconUrl || 'https://api.dicebear.com/7.x/identicon/svg?seed=GenChat',
      badge: iconUrl
    });

    notification.onclick = () => {
      window.focus();
    };
  } catch (err) {
    console.error("Local notification delivery failed", err);
  }
}

// Schedule custom return reminder
export function scheduleReplyReminder(messageText, senderName, delayHours) {
  const currentPermission = Notification.permission;
  if (currentPermission !== 'granted') {
    requestNotificationPermissions();
  }

  // Convert hours to milliseconds
  const delayMs = delayHours * 60 * 60 * 1000;
  
  console.log(`Reminder scheduled in ${delayHours} hours for: "${messageText}"`);

  setTimeout(() => {
    pushLocalNotification(
      `GenChat Reminder`,
      `Remember to reply to ${senderName}: "${messageText.substring(0, 45)}..."`
    );
  }, delayMs);
}
