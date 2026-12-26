// Made by Meateorite. Little windows that float on top of other apps.
package app.meateorite

import android.graphics.PixelFormat
import android.provider.Settings
import android.view.Gravity
import android.view.WindowManager
import android.view.WindowManager.LayoutParams
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.ComposeView
import androidx.compose.ui.unit.dp
import androidx.lifecycle.*
import androidx.savedstate.*
import kotlin.math.roundToInt

// Compose needs to know when a window is alive. Pages get this from Android; overlays bring their own.
private class Alive : SavedStateRegistryOwner, ViewModelStoreOwner {
    override val lifecycle = LifecycleRegistry(this)
    private val saved = SavedStateRegistryController.create(this)
    override val savedStateRegistry get() = saved.savedStateRegistry
    override val viewModelStore = ViewModelStore()
    init { saved.performRestore(null); lifecycle.currentState = Lifecycle.State.RESUMED }
    fun end() { lifecycle.currentState = Lifecycle.State.DESTROYED; viewModelStore.clear() }
}

object Overlays {
    private val open = mutableMapOf<String, Pair<ComposeView, Alive>>()
    private val windows get() = phone.getSystemService(WindowManager::class.java)

    fun show(name: String, x: Double, y: Double, content: @Composable ColumnScope.() -> Unit) {
        if (name in open) return
        if (!Settings.canDrawOverlays(phone)) fail("this app isn't allowed to float on top of others yet. First: ask permission for overlay")
        val alive = Alive()
        val place = LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT, LayoutParams.TYPE_APPLICATION_OVERLAY, LayoutParams.FLAG_NOT_FOCUSABLE, PixelFormat.TRANSLUCENT)
        place.gravity = Gravity.TOP or Gravity.START
        val dot = phone.resources.displayMetrics.density
        place.x = (x * dot).roundToInt()
        place.y = (y * dot).roundToInt()
        val view = ComposeView(phone)
        view.setViewTreeLifecycleOwner(alive)
        view.setViewTreeViewModelStoreOwner(alive)
        view.setViewTreeSavedStateRegistryOwner(alive)
        view.setContent {
            AppTheme {
                Surface(
                    Modifier.padding(8.dp).pointerInput(Unit) {
                        detectDragGestures { change, moved ->
                            change.consume()
                            place.x += moved.x.roundToInt()
                            place.y += moved.y.roundToInt()
                            windows.updateViewLayout(view, place)
                        }
                    },
                    shape = MaterialTheme.shapes.extraLarge, color = MaterialTheme.colorScheme.primaryContainer, shadowElevation = 6.dp,
                ) { Column(Modifier.width(IntrinsicSize.Max).padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp), content = content) }
            }
        }
        windows.addView(view, place)
        open[name] = view to alive
    }

    fun hide(name: String) {
        val (view, alive) = open.remove(name) ?: return
        windows.removeView(view)
        alive.end()
    }
}
