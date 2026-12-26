// Made by Meateorite. Asking the person: permissions, and choosing files.
package app.meateorite

import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContract
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.*
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

private suspend fun <I, O> launch(kind: ActivityResultContract<I, O>, input: I): O {
    val screen = activity as? ComponentActivity ?: fail("the app has to be open to ask that.")
    val answer = CompletableDeferred<O>()
    val asking = screen.activityResultRegistry.register("ask" + System.nanoTime(), kind) { answer.complete(it) }
    try { asking.launch(input); return answer.await() } finally { asking.unregister() }
}

object Root { var allowed by mutableStateOf(false) }

fun allowed(what: String): Boolean {
    returns // look again each time the app comes back
    return when (what) {
        "overlay" -> Settings.canDrawOverlays(phone)
        "root" -> Root.allowed
        else -> phone.getSystemService(android.app.NotificationManager::class.java).areNotificationsEnabled()
    }
}

suspend fun askPermission(what: String) {
    if (allowed(what)) return
    when (what) {
        "notifications" -> {
            if (android.os.Build.VERSION.SDK_INT >= 33) launch(ActivityResultContracts.RequestPermission(), "android.permission.POST_NOTIFICATIONS")
            returns++
        }
        "overlay" -> {
            launch(ActivityResultContracts.StartActivityForResult(), Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + phone.packageName)))
            returns++
        }
        // A rooted phone shows its own question here. Other phones simply have no "su".
        "root" -> Root.allowed = runCatching { runAsRoot("id") }.getOrDefault("").contains("uid=0")
    }
}

suspend fun runAsRoot(command: String): String = withContext(Dispatchers.IO) {
    val run = try { ProcessBuilder("su", "-c", command).redirectErrorStream(true).start() } catch (problem: java.io.IOException) { fail("this phone isn't rooted.") }
    val answer = run.inputStream.bufferedReader().readText().trim()
    if (run.waitFor() != 0) fail("root said no. $answer")
    answer
}

suspend fun choose(what: String, before: String): String {
    val file = launch(ActivityResultContracts.OpenDocument(), arrayOf(if (what == "music") "audio/*" else "image/*")) ?: return before
    runCatching { phone.contentResolver.takePersistableUriPermission(file, Intent.FLAG_GRANT_READ_URI_PERMISSION) }
    return file.toString()
}
