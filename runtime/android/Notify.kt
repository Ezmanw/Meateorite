// Made by Meateorite. Notifications.
package app.meateorite

import android.app.*
import android.content.Context

fun channel(id: String, name: String, importance: Int): String {
    phone.getSystemService(NotificationManager::class.java).createNotificationChannel(NotificationChannel(id, name, importance))
    return id
}

fun openApp(): PendingIntent =
    PendingIntent.getActivity(phone, 0, phone.packageManager.getLaunchIntentForPackage(phone.packageName), PendingIntent.FLAG_IMMUTABLE)

private var count = 100

fun notify(title: String, text: String) {
    val manager = phone.getSystemService(NotificationManager::class.java)
    if (!manager.areNotificationsEnabled()) fail("this app isn't allowed to send notifications yet. First: ask permission for notifications")
    manager.notify(count++, Notification.Builder(phone, channel("messages", "Messages", NotificationManager.IMPORTANCE_HIGH))
        .setSmallIcon(R.drawable.ic_app).setContentTitle(title).setContentText(text).setContentIntent(openApp()).setAutoCancel(true).build())
}
