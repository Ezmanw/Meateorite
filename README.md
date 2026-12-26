# Meateorite

A programming language for people who have never seen code. You write what
should happen, in plain words, and it happens.

```
create window "My Game" 640 by 400 in white
create guy from "guy.png" at 320, 200 size 48

if pressed "w" move guy up at 200 speed
if pressed "s" move guy down at 200 speed
```

- **Nothing is hidden.** If you leave something out, it doesn't guess. It tells
  you the line to write.
- **No AI.** The same words always do the same thing.
- **One small language, many places.** Programs become JavaScript, Python, Lua,
  C++, C# or Kotlin. Games become web pages or LÖVE games. Apps become real
  Android apps in Kotlin, Jetpack Compose and Material 3 Expressive.

Learn the whole language in [BOOKLET.md](BOOKLET.md) (25 small pages).

## Try it

Open `index.html` in a web browser and press **Play**. Nothing to install.

## Get an Android app without a computer

1. On GitHub, add or change a `.meat` file in the `apps` folder.
2. Open the **Actions** tab and wait a few minutes for the build.
3. Open the finished build, download **android-apps**, unzip it, and tap the APK.

Pictures and sounds go in the `apps` folder too.

## On a computer

With [Node.js](https://nodejs.org):

```
node meateorite.js examples/everything.meat run
node meateorite.js examples/everything.meat cpp
node meateorite.js examples/chase.meat html
node meateorite.js examples/jump.meat love my-game
node meateorite.js examples/timer.meat android my-app
node meateorite.js examples/timer.meat apk my-app
```

`apk` needs Java 17 or newer, Gradle 9 and the Android SDK. `android` makes a
project you can open in Android Studio.

## Limits

- C++ and Lua can't `get` things from the internet by themselves.
- In Lua, `now` counts whole seconds, and capital letters only change A to Z
  (C++ too).
- Apps are for Android. They don't run on iPhones or on the web page.
- APKs are signed with a debug key: fine for your own phone, but the Play Store
  needs your own key.

## For people working on Meateorite

| File | What it does |
| --- | --- |
| `language.js` | reads a program and explains mistakes |
| `check.js` | checks it makes sense and works out types |
| `translate.js` | JavaScript, Python, Lua, C++, C#, Kotlin |
| `games.js` | web and LÖVE games |
| `android.js` | Android projects |
| `runtime/` | helper code that is copied into finished programs |
| `player.js`, `index.html` | the web page |
| `web-files.js` | made by `node bundle.js`; run that after changing `runtime/`, `examples/` or the booklet |

Run the tests with `node --test tests/*.test.js`. They run the same program in
every language installed on your computer and compare the answers.
`tests/android` has tests that tap through the timer app; copy them into a
project made with `android` to run them.

Icons are Google's Material Symbols (Apache License 2.0).
