// Made by Meateorite. Remembering things after the app closes.
package app.meateorite

import android.content.Context
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.toMutableStateList
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import org.json.*

fun remember(name: String, write: () -> Any, read: (Any) -> Unit) {
    val saved = phone.getSharedPreferences("remember", Context.MODE_PRIVATE)
    saved.getString(name, null)?.let { runCatching { read(JSONArray(it)[0]) } }
    scope.launch {
        snapshotFlow { JSONArray().put(write()).toString() }.distinctUntilChanged().drop(1).collect { saved.edit().putString(name, it).apply() }
    }
}

fun <T> writeList(all: List<T>, write: (T) -> Any) = JSONArray(all.map(write))
fun <T> readList(from: Any, read: (Any) -> T): MutableList<T> = (from as JSONArray).let { all -> (0 until all.length()).map { read(all[it]) }.toMutableStateList() }
