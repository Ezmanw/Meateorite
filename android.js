// Turns an app into a real Android project: Kotlin, Jetpack Compose and
// Material 3 Expressive. It only includes the parts, permissions and libraries
// that the program really uses.
(function (root) {
"use strict";
const node = typeof module !== "undefined";
const { Kotlin, runtime, capital, check, real, Problem } = node ? require("./translate.js") : root.MeateoriteTranslate;
const { eachStep, eachValue } = node ? require("./language.js") : root.MeateoriteLanguage;
const ICON_PATHS = JSON.parse(runtime("icons.json"));

const SEEDS = { red: "B3261E", orange: "E8710A", yellow: "F9C80E", green: "2E7D32", blue: "1565C0", purple: "6750A4", pink: "D81B60", white: "FFFFFF", black: "000000", grey: "757575", brown: "795548" };
const FILE = /^[^/{}]+\.(mp3|wav|ogg|m4a|flac|png|jpe?g|webp)$/i;

class Compose extends Kotlin {
  label = "Android"; decimals = true;
  icons = new Set();
  symbol(sym) { return (sym.is === "global" ? "Data." : "") + this.safe(sym.id); }
  callAction(v) { return "Actions." + super.callAction(v); }
  kindName(name) { return "Data." + capital(name); }
  list(items, t) { return `mutableStateListOf<${this.type(real(t).of)}>(${items.join(", ")})`; }
  // Lists from "pieces of" have to be ones that pages can watch.
  value(v) {
    if (v.is === "music") return `Music.${v.what}`;
    const code = super.value(v);
    return v.is === "call" && v.name === "pieces" && v.builtin ? code + ".toMutableStateList()" : code;
  }
  check(c) {
    if (c.is === "musicPlaying") return (c.not ? "!" : "") + "Music.playing";
    if (c.is === "allowed") return `allowed(${this.quote(c.what)})`;
    return super.check(c);
  }
  trying(s) {
    return ["try {", ...this.pad(this.steps(s.body)), "} catch (problem: Exception) {",
      ...this.pad(["if (problem is Stopping || problem is kotlinx.coroutines.CancellationException) throw problem", ...this.steps(s.otherwise)]), "}"];
  }
  icon(name) { this.icons.add(name); return `R.drawable.ic_${name}`; }

  step(s) {
    const v = x => this.value(x);
    switch (s.do) {
      case "go": return [`Pages.goTo(${this.quote(s.page)}, ${this.tabs.some(t => t.page === s.page)})`];
      case "goBack": return ["Pages.back()"];
      case "open": return [`Pages.openPopup(${this.quote(s.popup)})`];
      case "close": return [`Pages.closePopup(${this.quote(s.popup)})`];
      case "notify": return [`notify(${v(s.title)}, ${v(s.text)})`];
      case "vibrate": return [`vibrate(${v(s.seconds)})`];
      case "playSound": return [`playSound(${v(s.file)})`];
      case "playMusic": return [`Music.play(${v(s.file)}, ${v(s.title)}, again = ${s.again})`];
      case "pauseMusic": return ["Music.pause()"];
      case "resumeMusic": return ["Music.resume()"];
      case "stopMusic": return ["Music.stop()"];
      case "seekMusic": return [`Music.goTo(${v(s.to)})`];
      case "background": return [s.on ? `Background.start(${v(s.text)})` : "Background.stop()"];
      case "askPermission": return [`askPermission(${this.quote(s.what)})`];
      case "rootRun": return this.assign(s, `runAsRoot(${v(s.command)})`);
      case "choose": return this.assign(s, `choose(${this.quote(s.what)}, ${this.symbol(s.sym)})`);
      case "showOverlay": return [`Overlays.show(${this.quote(s.name)}, ${v(s.x)}, ${v(s.y)}) { ${capital(s.name)}Overlay() }`];
      case "hideOverlay": return [`Overlays.hide(${this.quote(s.name)})`];
      case "remember": return [`remember(${this.quote(s.name)}, { ${this.write(this.symbol(s.sym), s.sym.type)} }) { ${this.symbol(s.sym)} = ${this.read("it", s.sym.type)} }`];
      case "app": case "use": case "icon": case "tab": return [];
    }
    return super.step(s);
  }

  // Remembered things are saved as JSON.
  write(name, t, depth = 0) {
    t = real(t);
    if (t.k === "list") return `writeList(${name}) { v${depth} -> ${this.write("v" + depth, t.of, depth + 1)} }`;
    if (t.k === "record") return `org.json.JSONObject()${[...this.program.fields.get(t.name)].map(([f, type]) => `.put(${this.quote(f)}, ${this.write(`${name}.${this.fieldName(f)}`, type, depth)})`).join("")}`;
    return name;
  }
  read(name, t, depth = 0) {
    t = real(t);
    if (t.k === "number") return `(${name} as Number).toDouble()`;
    if (t.k === "text") return `${name} as String`;
    if (t.k === "yesno") return `${name} as Boolean`;
    if (t.k === "list") return `readList(${name}) { v${depth} -> ${this.read("v" + depth, t.of, depth + 1)} }`;
    return `(${name} as org.json.JSONObject).let { o${depth} -> ${this.kindName(t.name)}(${[...this.program.fields.get(t.name)].map(([f, type]) => this.read(`o${depth}[${this.quote(f)}]`, type, depth + 1)).join(", ")}) }`;
  }

  // ----- Pages -----
  wrap(open, inside, close = "}") { return [open, ...this.pad(inside), close]; }
  parts(list, where = "column") {
    const modifier = where === "row" ? "Modifier.weight(1f, fill = false)" : null;
    const also = (...args) => args.filter(Boolean).join(", ");
    return list.filter(s => !this.program.isRule(s)).flatMap(s => {
      switch (s.do) {
        case "text": return [`Words(${also(this.quote(s.size), modifier)}) { ${this.shown(s.value)} }`];
        case "button": return this.wrap(`PushButton(${also(this.quote(s.style), this.quote(s.label), s.icon && this.icon(s.icon))}) {`, s.rules.flatMap(r => this.steps(r.then)));
        case "textbox": return [`TextBox(${also(this.quote(s.label), this.symbol(s.sym), where === "row" && "Modifier.weight(1f)")}) { ${this.symbol(s.sym)} = it }`];
        case "switch": return [`OnOff(${also(this.quote(s.label), this.symbol(s.sym), where === "row" && "Modifier.weight(1f)")}) { ${this.symbol(s.sym)} = it }`];
        case "slider": return [`Slide(${also(this.quote(s.label), this.symbol(s.sym), this.value(s.from), this.value(s.to), where === "row" && "Modifier.weight(1f)")}) { ${this.symbol(s.sym)} = it }`];
        case "choice": return [`Choice(${also(`listOf(${s.options.map(o => this.quote(o)).join(", ")})`, this.symbol(s.sym), where === "row" && "Modifier.weight(1f)")}) { ${this.symbol(s.sym)} = it }`];
        case "ring": return this.wrap(`Ring({ ${this.value(s.value)} }, { ${this.value(s.total)} }, { ${this.value(s.size)} }) {`, this.parts(s.body));
        case "bar": return [`Bar(${also(`{ ${this.value(s.value)} }`, `{ ${this.value(s.total)} }`, where === "row" && "Modifier.weight(1f)")})`];
        case "loading": return ["Loading()"];
        case "line": return [where === "row" ? "VerticalDivider(Modifier.height(24.dp))" : "HorizontalDivider()"];
        case "picture": return [`Picture({ ${this.value(s.size)} }) { ${this.value(s.picture)} }`];
        case "card": return this.wrap(`InCard(${where === "row" ? "Modifier.weight(1f)" : ""}) {`.replace("InCard() {", "InCard {"), this.parts(s.body));
        case "row": {
          // Buttons move to the next line when the phone is too narrow. Things that stretch stay side by side.
          const stretches = s.body.some(x => ["text", "textbox", "switch", "slider", "choice", "bar", "card"].includes(x.do));
          return this.wrap(`InRow(${this.quote(s.align)}${stretches ? ", wraps = false" : ""}) {`, this.parts(s.body, "row"));
        }
        case "if": {
          const side = steps => this.wrap(where === "row" ? "Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {" : "Column(verticalArrangement = Arrangement.spacedBy(gap)) {", this.parts(steps, where));
          return this.wrap(s.otherwise.length ? `Swap({ ${this.check(s.check)} }, no = {` : `Swap({ ${this.check(s.check)} }) {`,
            s.otherwise.length ? side(s.otherwise) : side(s.then), "}").concat(s.otherwise.length ? this.wrap(") {", side(s.then)) : [])
            .reduce((out, l) => { if (l === ") {" && out.at(-1) === "}") out[out.length - 1] = "}) {"; else out.push(l); return out; }, []);
        }
        case "each": case "count": {
          const name = this.symbol(s.sym);
          const over = s.do === "each" ? `every(${this.value(s.list)})` : `each(${this.value(s.from)}, ${this.value(s.to)})`;
          const inside = this.parts(s.body, where);
          return this.wrap(`for (${name} in ${over}) key(${name}) {`, where === "row" ? inside : this.wrap("Appear {", this.wrap("Column(verticalArrangement = Arrangement.spacedBy(gap)) {", inside)));
        }
      }
      throw new Problem(s.line, `"${s.do}" doesn't work in a page.`);
    });
  }

  observed(sym, start = "") {
    const name = this.safe(sym.id), type = this.type(sym.type);
    if (real(sym.type).k !== "record") return [`${start}var ${name}: ${type} by mutableStateOf(${this.zero(sym.type)})`];
    return [`private val ${name}State = mutableStateOf<${type}?>(null)`, `var ${name}: ${type}`, `    get() = ${name}State.value!!`, `    set(new) { ${name}State.value = new }`];
  }

  programText() {
    const { program } = this;
    this.tabs = program.steps.filter(s => s.do === "tab");
    const setup = this.steps(program.setup);
    const rules = program.rules.flatMap(s => {
      if (s.do === "every") return this.wrap(`repeating({ ${this.value(s.seconds)} }) {`, this.steps(s.body));
      if (s.do === "if" && !program.isRule(s)) return [`whenever({ ${this.check(s.check)} }, yes = {`, ...this.pad(this.steps(s.then)), "}, no = {", ...this.pad(this.steps(s.otherwise)), "})"];
      return [];
    });
    const tabs = `listOf(${this.tabs.map(t => `Tab(${this.quote(t.label)}, ${this.icon(t.icon)}, ${this.quote(t.page)})`).join(", ")})`;
    const pages = [...program.pages.values()].flatMap(p => {
      const [title, ...rest] = p.body;
      const floating = rest.filter(s => s.do === "button" && s.style === "floating");
      if (floating.length > 1) throw new Problem(floating[1].line, "a page can only have one floating button. Try: create filled button");
      const others = rest.filter(s => !floating.includes(s));
      return ["@Composable", ...this.wrap(`fun ${capital(this.safe(p.name))}Page() {`,
        this.wrap(`Page(title = { ${this.shown(title.value)} }${floating.length ? ", floating = {" : ") {"}`, this.parts(floating.length ? floating : others), floating.length ? "}) {" : "}")
          .concat(floating.length ? [...this.pad(this.parts(others)), "}"] : [])), ""];
    });
    const popups = [...program.popups.values()].flatMap(p => ["@Composable", ...this.wrap(`fun ${capital(this.safe(p.name))}Popup() {`,
      this.wrap(`Popup(${this.quote(p.name)}, title = { ${this.shown(p.body[0].value)} }) {`, this.parts(p.body.slice(1)))), ""]);
    const overlays = [...program.overlays.values()].flatMap(p => ["@Composable", ...this.wrap(`fun ColumnScope.${capital(this.safe(p.name))}Overlay() {`, this.parts(p.body)), ""]);
    const functions = this.functions.flatMap(f => [...this.define(f, program.slow.has(f.name) ? "suspend fun" : "fun"), ""]);
    const first = [...program.pages.keys()][0];
    return ["// Made by Meateorite. This is your program.", "package app.meateorite", "",
      "import androidx.compose.foundation.layout.*", "import androidx.compose.material3.*", "import androidx.compose.runtime.*",
      "import androidx.compose.ui.Alignment", "import androidx.compose.ui.Modifier", "import androidx.compose.ui.unit.dp", "",
      "// Everything your program stores.", ...this.wrap("object Data {", [
        ...this.kinds.flatMap(k => [...this.wrap(`class ${capital(k.name)}(${k.fields.map(([f, t]) => `${this.fieldName(f)}: ${this.type(t)}`).join(", ")}) {`,
          k.fields.map(([f, t]) => `var ${this.fieldName(f)}: ${this.type(t)} by mutableStateOf(${this.fieldName(f)})`)), ""]),
        ...this.globals.flatMap(g => this.observed(g))]), "",
      ...(functions.length ? ["// The actions you made with \"to\".", ...this.wrap("object Actions {", functions), ""] : []),
      "// Runs once, when the app starts.", ...this.wrap("fun startProgram() {", [`Pages.open.add(${this.quote(first)})`, ...setup, ...rules]), "",
      `val tabs: List<Tab> = ${tabs}`, "",
      "@Composable", ...this.wrap("fun AppPages() {", [
        ...this.wrap("PageSwitcher { page ->", this.wrap("when (page) {", [...program.pages.keys()].map(p => `${this.quote(p)} -> ${capital(this.safe(p))}Page()`))),
        ...(program.popups.size ? this.wrap("for (popup in Pages.popups.toList()) when (popup) {", [...program.popups.keys()].map(p => `${this.quote(p)} -> ${capital(this.safe(p))}Popup()`)) : [])]), "",
      ...pages, ...popups, ...overlays].join("\n");
  }
}

function toProject(source) {
  const program = check(source);
  if (program.kind !== "app") throw new Problem(1, 'only apps can become Android apps. Start with: create app "My App" in purple with bouncy motion');
  const app = program.steps.find(s => s.do === "app");
  const theme = program.steps.find(s => s.do === "use").theme;
  const appIcon = program.steps.find(s => s.do === "icon").icon;
  const maker = new Compose(program);
  const programText = maker.programText();

  // ----- What does the program really use? -----
  const uses = new Set(), assets = new Map();
  let internet = false;
  const lookAt = s => {
    uses.add(s.do);
    if (s.do === "get") internet = true;
    eachValue(s, v => {
      if (v.is === "music" || v.is === "musicPlaying") uses.add("playMusic");
      if (v.is === "allowed") { uses.add("askPermission"); uses.add("allowed " + v.what); }
      if (v.is === "text" && v.parts.length === 1 && FILE.test(v.parts[0]) && !assets.has(v.parts[0])) assets.set(v.parts[0], { name: v.parts[0], line: v.line ?? s.line, needed: false });
    });
    const file = s.do === "picture" ? s.picture : ["playSound", "playMusic"].includes(s.do) ? s.file : null;
    if (file?.is === "text" && file.parts.length === 1 && !/^https?:/.test(file.parts[0])) assets.set(file.parts[0], { name: file.parts[0], line: s.line, needed: true });
    if (s.do === "playMusic" && !(file.is === "text" && FILE.test(file.parts[0]))) internet = true;
    if (s.do === "askPermission") uses.add("allowed " + s.what);
  };
  eachStep(program.steps, lookAt);
  const any = (...names) => names.some(n => uses.has(n));
  const parts = {
    Sound: any("playSound"), Music: any("playMusic", "pauseMusic", "resumeMusic", "stopMusic", "seekMusic"),
    Notify: any("notify", "background"), Vibrate: any("vibrate"), Background: any("background"),
    Overlay: any("overlay"), Ask: any("askPermission", "choose", "rootRun"), Remember: any("remember"),
  };
  const permissions = [
    internet && "INTERNET", parts.Notify && "POST_NOTIFICATIONS", !parts.Notify && uses.has("allowed notifications") && "POST_NOTIFICATIONS", parts.Vibrate && "VIBRATE",
    (parts.Background || parts.Music) && "FOREGROUND_SERVICE", parts.Background && "FOREGROUND_SERVICE_SPECIAL_USE", parts.Music && "FOREGROUND_SERVICE_MEDIA_PLAYBACK",
    (parts.Background || parts.Music) && "WAKE_LOCK", (parts.Overlay || uses.has("allowed overlay")) && "SYSTEM_ALERT_WINDOW",
  ].filter(Boolean);

  // ----- How it looks -----
  const wallpaper = app.colour === "wallpaper";
  const seed = SEEDS[app.colour] ?? "FFFFFF";
  const dark = { light: "false", dark: "true", phone: "isSystemInDarkTheme()" }[theme];
  const look = runtime("android/Look.kt").replace("Motion.MOTION", `Motion.${{ bouncy: "Bouncy", calm: "Calm", no: "No" }[app.motion]}`)
    .replace("= DARK", `= ${dark}`)
    .replace("//THEME-IMPORT", wallpaper ? "import androidx.compose.ui.platform.LocalContext" : "import com.materialkolor.rememberDynamicColorScheme")
    .replace("= COLOURS", wallpaper ? "= LocalContext.current.let { if (dark) dynamicDarkColorScheme(it) else dynamicLightColorScheme(it) }" : `= rememberDynamicColorScheme(seedColor = Color(0xFF${seed}), isDark = dark)`);
  const shared = runtime("base.kt").split("//SHARED\n")[1].split("//END")[0];
  const bright = parseInt(seed.slice(0, 2), 16) * 0.3 + parseInt(seed.slice(2, 4), 16) * 0.59 + parseInt(seed.slice(4, 6), 16) * 0.11 > 150;
  const vector = (name, size, view, x, y, colour) => `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="${size}dp" android:height="${size}dp" android:viewportWidth="${view}" android:viewportHeight="${view}">
    <group android:translateX="${x}" android:translateY="${y}">
        <path android:fillColor="${colour}" android:pathData="${ICON_PATHS[name]}" />
    </group>
</vector>
`;
  maker.icons.add(appIcon);
  const id = "app.meateorite." + (app.title.toLowerCase().replace(/[^a-z0-9]/g, "").replace(/^\d+/, "") || "my") + "app";
  const xml = app.title.replace(/[&<>"'\\]/g, c => `&#${c.charCodeAt(0)};`);
  const src = "app/src/main/", java = src + "java/app/meateorite/", res = src + "res/";
  const service = (name, type, extra = "") => `        <service android:name=".${name}" android:exported="${extra ? "true" : "false"}" android:foregroundServiceType="${type}">${extra}
`;
  const files = {
    "settings.gradle.kts": `pluginManagement { repositories { google(); mavenCentral(); gradlePluginPortal() } }
dependencyResolutionManagement { repositories { google(); mavenCentral() } }
rootProject.name = "MeateoriteApp"
include(":app")
`,
    "build.gradle.kts": `plugins {
    id("com.android.application") version "9.5.3" apply false
    id("org.jetbrains.kotlin.plugin.compose") version "2.4.21" apply false
}
`,
    "gradle.properties": "android.useAndroidX=true\norg.gradle.jvmargs=-Xmx4g\norg.gradle.caching=true\norg.gradle.parallel=true\n",
    "gradle/wrapper/gradle-wrapper.properties": "distributionBase=GRADLE_USER_HOME\ndistributionPath=wrapper/dists\ndistributionUrl=https\\://services.gradle.org/distributions/gradle-9.9.4-bin.zip\nzipStoreBase=GRADLE_USER_HOME\nzipStorePath=wrapper/dists\n",
    "app/build.gradle.kts": `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "app.meateorite"
    compileSdk { version = release(37) { minorApiLevel = 2 } }
    defaultConfig {
        applicationId = "${id}"
        minSdk = ${wallpaper ? 31 : 26}
        targetSdk = 36
        versionCode = 1
        versionName = "1.0"
    }
    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            // Good for your own phone. The Play Store needs your own signing key here.
            signingConfig = signingConfigs.getByName("debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildFeatures { compose = true }
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2026.12.00"))
    implementation("androidx.compose.material3:material3")
    implementation("androidx.activity:activity-compose:1.13.1")
${wallpaper ? "" : '    implementation("com.materialkolor:material-kolor:5.0.1")\n'}${parts.Music ? '    implementation("androidx.media3:media3-exoplayer:1.11.2")\n    implementation("androidx.media3:media3-session:1.11.2")\n' : ""}}
`,
    [src + "AndroidManifest.xml"]: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
${permissions.map(p => `    <uses-permission android:name="android.permission.${p}" />\n`).join("")}
    <application android:name=".MeateoriteApp" android:label="${xml}" android:icon="@mipmap/ic_launcher" android:theme="@style/App">
        <activity android:name=".MainActivity" android:exported="true" android:launchMode="singleTask" android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
${parts.Background ? service("BackgroundService", "specialUse") + `            <property android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE" android:value="Keeps this app's own timers and rules running, started by the person using it" />
        </service>
` : ""}${parts.Music ? service("MusicService", "mediaPlayback", `
            <intent-filter>
                <action android:name="androidx.media3.session.MediaSessionService" />
            </intent-filter>`) + "        </service>\n" : ""}    </application>
</manifest>
`,
    [res + "values/styles.xml"]: `<resources>
    <style name="App" parent="@android:style/Theme.Material.Light.NoActionBar">
        <item name="android:windowBackground">${theme === "dark" ? "@android:color/black" : theme === "light" ? "@android:color/white" : "@color/start"}</item>
    </style>
    <color name="start">#FFFFFF</color>
    <color name="icon">#${seed}</color>
</resources>
`,
    [res + "values-night/colors.xml"]: `<resources><color name="start">#000000</color></resources>\n`,
    [res + "mipmap-anydpi/ic_launcher.xml"]: `<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/icon" />
    <foreground android:drawable="@drawable/ic_launcher_front" />
    <monochrome android:drawable="@drawable/ic_launcher_front" />
</adaptive-icon>
`,
    [res + "drawable/ic_launcher_front.xml"]: vector(appIcon, 108, 2160, 600, 1560, bright ? "#000000" : "#FFFFFF"),
    [res + "drawable/ic_app.xml"]: vector(appIcon, 24, 960, 0, 960, "#FFFFFF"),
    [java + "Program.kt"]: programText + "\n",
    [java + "Look.kt"]: look,
    [java + "Base.kt"]: runtime("android/Base.kt").replace("//SHARED\n", () => shared),
  };
  for (const icon of maker.icons) files[`${res}drawable/ic_${icon}.xml`] = vector(icon, 24, 960, 0, 960, "#000000");
  for (const [name, used] of Object.entries(parts)) if (used) files[`${java}${name}.kt`] = runtime(`android/${name}.kt`);
  return { files, program: programText, assets: [...assets.values()], id, permissions, title: app.title };
}

// Writes the whole project, with the sounds and pictures that sit next to the program.
function writeProject(programFile, folder) {
  const fs = require("node:fs"), path = require("node:path");
  const project = toProject(fs.readFileSync(programFile, "utf8"));
  for (const [name, text] of Object.entries(project.files)) {
    fs.mkdirSync(path.dirname(path.join(folder, name)), { recursive: true });
    fs.writeFileSync(path.join(folder, name), text);
  }
  for (const { name, line, needed } of project.assets) {
    const from = path.join(path.dirname(programFile), name);
    if (fs.existsSync(from)) {
      fs.mkdirSync(path.join(folder, "app/src/main/assets"), { recursive: true });
      fs.copyFileSync(from, path.join(folder, "app/src/main/assets", name));
    } else if (needed) throw new Problem(line, `I can't find the file "${name}". Put it in the same folder as your program.`);
  }
  return project;
}

const api = { toProject, writeProject };
if (node) module.exports = api;
else root.MeateoriteAndroid = api;
})(globalThis);
