// Runs the real timer app in a pretend Android phone, taps through it, and saves pictures.
package app.meateorite

import android.graphics.Bitmap
import android.graphics.Canvas
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.v2.createEmptyComposeRule
import androidx.test.core.app.ActivityScenario
import java.io.File
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w412dp-h892dp-xhdpi")
class TimerTest {
    @get:Rule val page = createEmptyComposeRule()

    private fun picture(name: String) {
        val view = activity!!.window.decorView
        val image = Bitmap.createBitmap(view.width, view.height, Bitmap.Config.ARGB_8888)
        page.runOnUiThread { view.draw(Canvas(image)) }
        File("build/pictures").mkdirs()
        File("build/pictures/$name.png").outputStream().use { image.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }

    private fun tap(label: String) { page.onNode(hasText(label) and hasClickAction()).performClick(); page.waitForIdle() }

    @Test fun wholeApp() {
        Shadows.shadowOf(org.robolectric.RuntimeEnvironment.getApplication()).grantPermissions("android.permission.POST_NOTIFICATIONS")
        // The pretend phone has no speaker, so tell it how long each sound is.
        org.robolectric.shadows.ShadowMediaPlayer.setMediaInfoProvider { org.robolectric.shadows.ShadowMediaPlayer.MediaInfo(2400, 0) }
        ActivityScenario.launch(MainActivity::class.java)
        page.waitForIdle()
        assertEquals("ready", Data.state)
        picture("1-ready")

        tap("Start")
        assertEquals("running", Data.state)
        assertEquals(300.0, Data.left, 2.0)
        picture("2-running")
        tap("+1 min")
        assertEquals(360.0, Data.left, 3.0)
        page.runOnUiThread { Data.total = 600.0 }
        page.mainClock.advanceTimeBy(2000)
        picture("2-running")
        tap("Pause")
        assertEquals("paused", Data.state)
        tap("Carry on")
        assertEquals("running", Data.state)

        // Pretend the time is up, and let "every 0.1 seconds" notice.
        page.runOnUiThread { Data.ends = now() - 1 }
        repeat(20) { Shadows.shadowOf(android.os.Looper.getMainLooper()).idleFor(java.time.Duration.ofMillis(100)); page.mainClock.advanceTimeBy(100) }
        page.waitForIdle()
        assertEquals("ready", Data.state)
        assertEquals("a message: " + Messages.waiting.tryReceive().getOrNull(), 1, Data.history.size)
        page.onNodeWithText("Time's up!").assertExists()
        tap("Nice")

        tap("Presets")
        page.onNodeWithText("Tea, 3 min").assertExists()
        picture("3-presets")
        tap("New preset")
        page.onNodeWithText("Name").performTextInput("Eggs")
        tap("Save")
        page.waitForIdle()
        assertEquals(3, Data.presets.size)
        assertEquals("Eggs", Data.presets[2].name)

        tap("Music")
        tap("Calm tune")
        assertEquals("Calm tune", Data.tune)
        picture("4-music")
        tap("Settings")
        page.onNodeWithText("Finished timers: 1").assertExists()
        tap("Ask for root")
        repeat(5) { Thread.sleep(100); page.waitForIdle() }
        // Root is really asked for: yes on a computer that has "su", no on one that doesn't.
        val rooted = runCatching { ProcessBuilder("su", "-c", "id").start().waitFor() == 0 }.getOrDefault(false)
        assertEquals(rooted, Root.allowed)
        if (rooted) assertTrue(Data.answer.contains("uid=0"))
        picture("5-settings")

        // Remembered for next time
        Shadows.shadowOf(android.os.Looper.getMainLooper()).idle()
        val saved = phone.getSharedPreferences("remember", 0)
        assertEquals("[\"Calm tune\"]", saved.getString("tune", null))
        assertTrue(saved.getString("presets", "")!!.contains("Eggs"))
    }

    // Floating, running in the background and the lively ring
    @Test fun overOtherApps() {
        val app = org.robolectric.RuntimeEnvironment.getApplication()
        val screen = ActivityScenario.launch(MainActivity::class.java)
        page.waitForIdle()
        org.robolectric.shadows.ShadowSettings.setCanDrawOverlays(true)
        returns++
        page.runOnUiThread { Data.float = true; Actions.begin(100.0); Data.total = 200.0 }
        page.waitForIdle()

        val service = Shadows.shadowOf(app).nextStartedService
        assertEquals("app.meateorite.BackgroundService", service.component!!.className)
        val running = org.robolectric.Robolectric.buildService(BackgroundService::class.java, service).create().startCommand(0, 1)
        val note = Shadows.shadowOf(running.get()).lastForegroundNotification
        assertTrue(Shadows.shadowOf(note).contentTitle.toString(), Shadows.shadowOf(note).contentTitle.endsWith("left") || Shadows.shadowOf(note).contentTitle == "Timer is running")

        for (i in 1..40) { page.mainClock.advanceTimeByFrame(); Shadows.shadowOf(android.os.Looper.getMainLooper()).idleFor(java.time.Duration.ofMillis(16)) }
        picture("6-ring")

        // The bubble keeps working after the app leaves the screen.
        screen.moveToState(androidx.lifecycle.Lifecycle.State.CREATED)
        page.onNode(hasText("Stop") and hasClickAction()).assertExists().performClick()
        page.waitForIdle()
        assertEquals("ready", Data.state)
        page.onNode(hasText("Stop") and hasClickAction()).assertDoesNotExist()
        running.destroy()
    }
}
