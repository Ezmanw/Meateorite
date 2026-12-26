// Made by Meateorite. How Material 3 Expressive draws each piece of a page.
@file:OptIn(ExperimentalMaterial3Api::class, ExperimentalMaterial3ExpressiveApi::class)

package app.meateorite

import android.graphics.BitmapFactory
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.Image
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import kotlin.math.roundToInt
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.receiveAsFlow
//THEME-IMPORT

enum class Motion { Bouncy, Calm, No }
val motion = Motion.MOTION
val gap = 16.dp

// "no motion" means everything jumps straight to where it belongs.
private object Still : MotionScheme {
    override fun <T> defaultSpatialSpec(): FiniteAnimationSpec<T> = snap()
    override fun <T> fastSpatialSpec(): FiniteAnimationSpec<T> = snap()
    override fun <T> slowSpatialSpec(): FiniteAnimationSpec<T> = snap()
    override fun <T> defaultEffectsSpec(): FiniteAnimationSpec<T> = snap()
    override fun <T> fastEffectsSpec(): FiniteAnimationSpec<T> = snap()
    override fun <T> slowEffectsSpec(): FiniteAnimationSpec<T> = snap()
}

@Composable
fun AppTheme(content: @Composable () -> Unit) {
    val dark = DARK
    val colours = COLOURS
    MaterialExpressiveTheme(
        colorScheme = colours,
        motionScheme = when (motion) { Motion.Bouncy -> MotionScheme.expressive(); Motion.Calm -> MotionScheme.standard(); Motion.No -> Still },
        content = content,
    )
}

// ----- Moving between pages -----

class Tab(val label: String, val icon: Int, val page: String)

object Pages {
    val open = mutableStateListOf<String>()
    val popups = mutableStateListOf<String>()
    var forward = true

    fun goTo(page: String, isTab: Boolean) {
        if (page == open.last()) return
        val (from, to) = tabs.indexOfFirst { it.page == open.last() } to tabs.indexOfFirst { it.page == page }
        // Tabs move the way they sit in the bar. Other pages move forward, unless they were open already.
        forward = if (from >= 0 && to >= 0) to > from else page !in open
        if (isTab) { open.clear(); open.add(page) }
        else if (page in open) while (open.last() != page) open.removeAt(open.lastIndex)
        else open.add(page)
    }

    fun back() {
        if (popups.isNotEmpty()) popups.removeAt(popups.lastIndex)
        else if (open.size > 1) { forward = false; open.removeAt(open.lastIndex) }
    }

    fun openPopup(name: String) { if (name !in popups) popups.add(name) }
    fun closePopup(name: String) { popups.remove(name) }
}

// The bar at the bottom stays still. Only the page above it moves.
@Composable
fun PageSwitcher(content: @Composable (String) -> Unit) {
    BackHandler(enabled = Pages.open.size > 1) { Pages.back() }
    val snackbar = remember { SnackbarHostState() }
    LaunchedEffect(Unit) {
        Messages.waiting.receiveAsFlow().collectLatest { snackbar.showSnackbar(it) }
    }
    val slide = MaterialTheme.motionScheme.defaultSpatialSpec<androidx.compose.ui.unit.IntOffset>()
    val fade = MaterialTheme.motionScheme.defaultEffectsSpec<Float>()
    val places = androidx.compose.runtime.saveable.rememberSaveableStateHolder()
    Scaffold(
        snackbarHost = { SnackbarHost(snackbar, if (tabs.isEmpty()) Modifier.navigationBarsPadding() else Modifier) },
        contentWindowInsets = WindowInsets(0),
        bottomBar = {
            if (tabs.isNotEmpty()) NavigationBar(Modifier.fillMaxWidth()) {
                for (tab in tabs) {
                    val chosen = Pages.open.last() == tab.page
                    val big by animateFloatAsState(if (chosen) 1.15f else 1f, MaterialTheme.motionScheme.fastSpatialSpec(), label = "tab")
                    NavigationBarItem(
                        selected = chosen, onClick = { Pages.goTo(tab.page, true) },
                        icon = { Icon(painterResource(tab.icon), null, Modifier.graphicsLayer { scaleX = big; scaleY = big }) }, label = { Text(tab.label) },
                    )
                }
            }
        },
    ) { space ->
        AnimatedContent(Pages.open.last(), Modifier.padding(space).consumeWindowInsets(space).fillMaxSize(), transitionSpec = {
            val way = if (Pages.forward) 1 else -1
            (slideInHorizontally(slide) { it * way } + fadeIn(fade)) togetherWith (slideOutHorizontally(slide) { -it * way } + fadeOut(fade))
        }, label = "page") { page -> places.SaveableStateProvider(page) { content(page) } }
    }
}

@Composable
fun Page(title: () -> String, floating: (@Composable () -> Unit)? = null, content: @Composable ColumnScope.() -> Unit) {
    Scaffold(
        topBar = { TopAppBar(title = { Text(lastGood { title() }) }) },
        floatingActionButton = { floating?.invoke() },
    ) { space ->
        Column(
            Modifier.padding(space).consumeWindowInsets(space).imePadding().fillMaxSize().verticalScroll(rememberScrollState())
                .padding(gap).animateContentSize(MaterialTheme.motionScheme.defaultSpatialSpec()),
            verticalArrangement = Arrangement.spacedBy(gap),
            content = content,
        )
    }
}

@Composable
fun Popup(name: String, title: () -> String, content: @Composable ColumnScope.() -> Unit) {
    BasicAlertDialog(onDismissRequest = { Pages.closePopup(name) }) {
        Surface(shape = AlertDialogDefaults.shape, color = AlertDialogDefaults.containerColor, tonalElevation = AlertDialogDefaults.TonalElevation) {
            Column(Modifier.padding(24.dp).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(gap)) {
                Text(lastGood { title() }, style = MaterialTheme.typography.headlineSmall)
                content()
            }
        }
    }
}

// ----- Pieces of a page -----

// While something animates away, what it shows may already be gone. Keep the last good answer.
@Composable
fun <T : Any> lastGood(value: () -> T): T {
    val last = remember { arrayOfNulls<Any>(1) }
    val result = runCatching(value)
    result.onSuccess { last[0] = it }
    @Suppress("UNCHECKED_CAST")
    return result.getOrNull() ?: last[0] as T? ?: result.getOrThrow()
}

@Composable
fun textStyle(size: String): TextStyle = when (size) {
    "small" -> MaterialTheme.typography.bodyLarge
    "medium" -> MaterialTheme.typography.titleLarge
    "large" -> MaterialTheme.typography.headlineLargeEmphasized
    else -> MaterialTheme.typography.displayLargeEmphasized
}

@Composable
fun Words(size: String, modifier: Modifier = Modifier, text: () -> String) {
    val words = lastGood(text)
    val style = textStyle(size)
    // Large words that change roll over, one letter at a time.
    if (motion == Motion.No || size == "small" || size == "medium" || words.length > 12) { Text(words, modifier, style = style); return }
    val slide = MaterialTheme.motionScheme.fastSpatialSpec<androidx.compose.ui.unit.IntOffset>()
    val fade = MaterialTheme.motionScheme.fastEffectsSpec<Float>()
    Row(modifier.clearAndSetSemantics { contentDescription = words }) {
        words.forEachIndexed { i, letter ->
            // Counted from the end, so "9" to "10" keeps its last place.
            key(words.length - i) {
                AnimatedContent(letter, transitionSpec = {
                    (slideInVertically(slide) { it / 2 } + fadeIn(fade)) togetherWith (slideOutVertically(slide) { -it / 2 } + fadeOut(fade)) using SizeTransform(clip = false)
                }, label = "letter") { Text(it.toString(), style = style.copy(fontFeatureSettings = "tnum")) }
            }
        }
    }
}

@Composable
fun PushButton(style: String, label: String, icon: Int? = null, modifier: Modifier = Modifier, action: suspend kotlinx.coroutines.CoroutineScope.() -> Unit) {
    val tap = { act(action) }
    val inside: @Composable RowScope.() -> Unit = {
        if (icon != null) {
            Icon(painterResource(icon), null, Modifier.size(ButtonDefaults.IconSize))
            Spacer(Modifier.width(ButtonDefaults.IconSpacing))
        }
        Text(label)
    }
    // With shapes, the button changes shape while it is pressed.
    val shapes = ButtonDefaults.shapes()
    when (style) {
        "floating" -> ExtendedFloatingActionButton(onClick = { tap() }, modifier = modifier) { inside() }
        "tonal" -> FilledTonalButton(onClick = { tap() }, shapes = shapes, modifier = modifier, content = inside)
        "outlined" -> OutlinedButton(onClick = { tap() }, shapes = shapes, modifier = modifier, content = inside)
        "plain" -> TextButton(onClick = { tap() }, shapes = shapes, modifier = modifier, content = inside)
        else -> Button(onClick = { tap() }, shapes = shapes, modifier = modifier, content = inside)
    }
}

@Composable
fun TextBox(label: String, value: String, modifier: Modifier = Modifier, change: (String) -> Unit) {
    OutlinedTextField(value, change, modifier.fillMaxWidth(), label = { Text(label) })
}

@Composable
fun OnOff(label: String, value: Boolean, modifier: Modifier = Modifier, change: (Boolean) -> Unit) {
    Row(modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Text(label, Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge)
        Switch(value, change, Modifier.semantics { contentDescription = label })
    }
}

@Composable
fun Slide(label: String, value: Double, from: Double, to: Double, modifier: Modifier = Modifier, change: (Double) -> Unit) {
    val wholeSteps = from % 1 == 0.0 && to % 1 == 0.0
    Column(modifier.fillMaxWidth()) {
        Text("$label: ${show(value)}", style = MaterialTheme.typography.bodyLarge)
        Slider(
            value = value.toFloat(), valueRange = from.toFloat()..to.toFloat(), modifier = Modifier.semantics { contentDescription = label },
            onValueChange = { change(if (wholeSteps) it.roundToInt().toDouble() else (it * 100).roundToInt() / 100.0) },
        )
    }
}

@Composable
fun Choice(options: List<String>, value: String, modifier: Modifier = Modifier, change: (String) -> Unit) {
    Row(modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(ButtonGroupDefaults.ConnectedSpaceBetween)) {
        options.forEachIndexed { i, option ->
            ToggleButton(
                checked = option == value, onCheckedChange = { change(option) }, modifier = Modifier.weight(1f).semantics { role = Role.RadioButton },
                shapes = when (i) {
                    0 -> ButtonGroupDefaults.connectedLeadingButtonShapes()
                    options.lastIndex -> ButtonGroupDefaults.connectedTrailingButtonShapes()
                    else -> ButtonGroupDefaults.connectedMiddleButtonShapes()
                },
            ) { Text(option, maxLines = 1) }
        }
    }
}

@Composable
private fun part(value: () -> Double, total: () -> Double): State<Float> {
    val target = lastGood { total().let { if (it == 0.0) 0.0 else value() / it } }.coerceIn(0.0, 1.0).toFloat()
    return animateFloatAsState(target, MaterialTheme.motionScheme.defaultEffectsSpec(), label = "progress")
}

@Composable
fun Ring(value: () -> Double, total: () -> Double, size: () -> Double, content: @Composable ColumnScope.() -> Unit) {
    val progress by part(value, total)
    val across = lastGood(size).dp
    val thick = with(LocalDensity.current) { Stroke((across / 20).toPx(), cap = StrokeCap.Round) }
    Box(Modifier.size(across), contentAlignment = Alignment.Center) {
        if (motion == Motion.Bouncy) {
            CircularWavyProgressIndicator({ progress }, Modifier.fillMaxSize(), stroke = thick, trackStroke = thick, wavelength = across / 6)
        } else CircularProgressIndicator({ progress }, Modifier.fillMaxSize(), strokeWidth = across / 20)
        Column(Modifier.padding(across / 8), horizontalAlignment = Alignment.CenterHorizontally, content = content)
    }
}

@Composable
fun Bar(value: () -> Double, total: () -> Double, modifier: Modifier = Modifier) {
    val progress by part(value, total)
    if (motion == Motion.Bouncy) LinearWavyProgressIndicator({ progress }, modifier.fillMaxWidth())
    else LinearProgressIndicator({ progress }, modifier.fillMaxWidth())
}

@Composable
fun Loading() { if (motion == Motion.No) CircularProgressIndicator() else LoadingIndicator() }

@Composable
fun Picture(size: () -> Double, name: () -> String) {
    val file = lastGood(name)
    val picture by produceState<androidx.compose.ui.graphics.ImageBitmap?>(null, file) {
        value = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
            runCatching {
                val stream = if (file.startsWith("content:")) phone.contentResolver.openInputStream(Uri.parse(file))!! else phone.assets.open(file)
                stream.use { BitmapFactory.decodeStream(it).asImageBitmap() }
            }.getOrNull()
        }
        if (value == null && file != "") say("I can't find the picture \"$file\".")
    }
    Box(Modifier.size(lastGood(size).dp).clip(MaterialTheme.shapes.large)) {
        picture?.let { Image(it, null, Modifier.fillMaxSize(), contentScale = ContentScale.Fit) }
    }
}

@Composable
fun InCard(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {
    Card(modifier.fillMaxWidth(), shape = MaterialTheme.shapes.extraLarge) {
        Column(Modifier.padding(gap).animateContentSize(MaterialTheme.motionScheme.defaultSpatialSpec()), verticalArrangement = Arrangement.spacedBy(gap), content = content)
    }
}

@Composable
fun InRow(align: String, wraps: Boolean = true, content: @Composable RowScope.() -> Unit) {
    val across = when (align) {
        "spread" -> Arrangement.SpaceBetween
        "left" -> Arrangement.spacedBy(12.dp, Alignment.Start)
        "right" -> Arrangement.spacedBy(12.dp, Alignment.End)
        else -> Arrangement.spacedBy(12.dp, Alignment.CenterHorizontally)
    }
    if (wraps) FlowRow(Modifier.fillMaxWidth(), across, itemVerticalAlignment = Alignment.CenterVertically) { content() }
    else Row(Modifier.fillMaxWidth(), across, Alignment.CenterVertically, content)
}

// Shows one thing or another, and moves smoothly between them.
@Composable
fun Swap(check: () -> Boolean, no: (@Composable () -> Unit)? = null, yes: @Composable () -> Unit) {
    val size = MaterialTheme.motionScheme.defaultSpatialSpec<androidx.compose.ui.unit.IntSize>()
    val grow = MaterialTheme.motionScheme.defaultSpatialSpec<Float>()
    val fade = MaterialTheme.motionScheme.defaultEffectsSpec<Float>()
    AnimatedContent(lastGood(check), transitionSpec = {
        (fadeIn(fade) + scaleIn(grow, 0.85f)) togetherWith (fadeOut(fade) + scaleOut(grow, 0.85f)) using SizeTransform(clip = false) { _, _ -> size }
    }, contentAlignment = Alignment.Center, label = "if") { if (it) yes() else no?.invoke() }
}

// Each new thing in a list grows into place.
@Composable
fun Appear(content: @Composable () -> Unit) {
    val state = remember { MutableTransitionState(motion == Motion.No).apply { targetState = true } }
    AnimatedVisibility(
        state, enter = expandVertically(MaterialTheme.motionScheme.defaultSpatialSpec()) + fadeIn(MaterialTheme.motionScheme.defaultEffectsSpec()) +
            scaleIn(MaterialTheme.motionScheme.defaultSpatialSpec(), 0.8f),
    ) { content() }
}
