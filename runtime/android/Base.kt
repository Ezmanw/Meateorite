// Made by Meateorite. The parts every app needs.
package app.meateorite

import android.app.Activity
import android.app.Application
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.*
import androidx.compose.runtime.snapshots.Snapshot
import java.math.BigDecimal
import java.math.MathContext
import kotlin.math.*
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

lateinit var phone: Application
var activity: Activity? = null

// Counts up each time the app comes back to the front, so permissions are checked again.
var returns by mutableIntStateOf(0)

class MeateoriteApp : Application() {
    override fun onCreate() {
        super.onCreate()
        phone = this
        // Tells rules about changes even when no page is open.
        val changes = kotlinx.coroutines.channels.Channel<Unit>(1)
        Snapshot.registerGlobalWriteObserver { changes.trySend(Unit) }
        scope.launch { for (change in changes) Snapshot.sendApplyNotifications() }
        safely { startProgram() }
    }
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        activity = this
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent { AppTheme { AppPages() } }
    }

    override fun onResume() {
        super.onResume()
        activity = this
        returns++
    }

    override fun onDestroy() {
        if (activity === this) activity = null
        super.onDestroy()
    }
}

// ----- Doing things -----

class Stopping : RuntimeException()

val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

inline fun safely(action: () -> Unit) {
    try {
        action()
    } catch (problem: CancellationException) {
        throw problem
    } catch (problem: Stopping) {
    } catch (problem: Exception) {
        say("Something went wrong: " + problem.message)
    }
}

fun act(action: suspend CoroutineScope.() -> Unit) { scope.launch { safely { action() } } }

fun repeating(seconds: () -> Double, action: suspend CoroutineScope.() -> Unit) {
    scope.launch {
        var next = System.nanoTime()
        while (true) {
            var gap = 1.0
            safely { gap = seconds(); if (gap <= 0) { gap = 1.0; fail("the number of seconds has to be more than 0.") } }
            next = maxOf(next + (gap * 1e9).toLong(), System.nanoTime() - (gap * 1e9).toLong())
            delay(maxOf(1, (next - System.nanoTime()) / 1_000_000))
            safely { action() }
        }
    }
}

fun whenever(check: () -> Boolean, yes: suspend CoroutineScope.() -> Unit, no: suspend CoroutineScope.() -> Unit) {
    scope.launch {
        snapshotFlow { try { check() } catch (problem: Exception) { false } }.distinctUntilChanged().collect { act(if (it) yes else no) }
    }
}

object Messages {
    val waiting = kotlinx.coroutines.channels.Channel<String>(kotlinx.coroutines.channels.Channel.CONFLATED)
}

fun say(text: String) { Messages.waiting.trySend(text) }
suspend fun wait(seconds: Double) = delay((seconds * 1000).toLong())
suspend fun get(from: String): String = withContext(Dispatchers.IO) { java.net.URI(from).toURL().readText() }

fun stop(): Nothing {
    activity?.finishAndRemoveTask()
    throw Stopping()
}

// ----- Small jobs -----

//SHARED
