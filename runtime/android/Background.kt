// Made by Meateorite. Keeps the app working when it isn't on the screen.
package app.meateorite

import android.app.*
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.PowerManager

class BackgroundService : Service() {
    private var awake: PowerManager.WakeLock? = null

    override fun onBind(intent: Intent?) = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val note = Notification.Builder(this, channel("background", "Running in the background", NotificationManager.IMPORTANCE_LOW))
            .setSmallIcon(R.drawable.ic_app).setContentTitle(Background.text).setContentIntent(openApp()).setOngoing(true).setOnlyAlertOnce(true).build()
        if (Build.VERSION.SDK_INT >= 34) startForeground(1, note, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE) else startForeground(1, note)
        // Without this, the phone would sleep and "every" would stop counting.
        if (awake == null) awake = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "meateorite:background").apply { acquire() }
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        awake?.release()
        awake = null
        super.onDestroy()
    }
}

object Background {
    var text = ""
    private var running = false

    fun start(saying: String) {
        if (running && saying == text) return
        text = saying
        running = true
        phone.startForegroundService(Intent(phone, BackgroundService::class.java))
    }

    fun stop() {
        running = false
        phone.stopService(Intent(phone, BackgroundService::class.java))
    }
}
