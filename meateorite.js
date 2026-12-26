#!/usr/bin/env node
// The command line: turns a program into something you can run.
// Use: node meateorite.js program.meat <what> [folder]
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { translate, TARGETS, check, Problem } = require("./translate.js");
const { toScript, toLove, filesUsed } = require("./games.js");
const { writeProject } = require("./android.js");

const WHAT = `
  run         run it here (programs without a window or pages)
  html        a web page that works by itself (programs and games)
  love        a LÖVE game, written in Lua (games)
  android     an Android Studio project, written in Kotlin (apps)
  apk         the same, built into an app for your phone (needs Gradle 9 and the Android SDK)
  ${Object.keys(TARGETS).join(", ")}
              the program in that language (programs without a window or pages)`;
const TYPES = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", wav: "audio/wav", mp3: "audio/mpeg", ogg: "audio/ogg" };

function toPage(source, folder) {
  const program = check(source);
  const files = {};
  for (const name of program.kind === "game" ? filesUsed(source) : []) {
    const file = path.join(folder, name);
    if (!fs.existsSync(file)) throw new Problem(source.split("\n").findIndex(l => l.includes(`"${name}"`)) + 1, `I can't find the file "${name}". Put it in the same folder as your program.`);
    files[name] = `data:${TYPES[name.split(".").pop().toLowerCase()]};base64,${fs.readFileSync(file).toString("base64")}`;
  }
  const inScript = text => text.replace(/<\/(script)/gi, "<\\/$1").replace(/<!--/g, "<\\!--");
  const title = (program.steps.find(s => s.do === "window")?.title ?? "My program").replace(/[&<>]/g, c => `&#${c.charCodeAt(0)};`);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style id="look">
  :root { color-scheme: light; } * { box-sizing: border-box; }
  body { margin: 0 auto; padding: 16px; max-width: 900px; font: 16px/1.5 system-ui, sans-serif; background: #f6f3ee; color: #2a2522; }
  h2 { font-size: 20px; margin: 0 0 8px; } h2:empty { display: none; }
</style>
</head>
<body>
<div id="stage"></div>
<p><button id="again" type="button">Start</button></p>
<script>
${inScript(fs.readFileSync(path.join(__dirname, "player.js"), "utf8"))}
</script>
<script>
const files = ${inScript(JSON.stringify(files))};
const program = ${inScript(JSON.stringify(toScript(source)))};
document.getElementById("look").append(MeateoritePlayer.STYLE);
const stage = MeateoritePlayer.player(document.getElementById("stage"), name => files[name] ?? name, (line, message) => {
  document.querySelector(".words").textContent = "Something went wrong: " + message;
});
document.getElementById("again").onclick = () => { document.getElementById("again").textContent = "Start again"; stage.run(program); };
</script>
</body>
</html>
`;
}

function main([programFile, what, folder = "build"]) {
  if (!programFile || !what) { console.log(`Use: node meateorite.js program.meat <what> [folder]\n${WHAT}`); process.exit(1); }
  const source = fs.readFileSync(programFile, "utf8");
  const here = path.dirname(programFile);
  const write = (name, text) => {
    const file = path.join(folder, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
    console.log(`Made ${file}`);
  };
  if (what === "run") {
    const script = translate(source, "javascript");
    new Function("require", script)(require);
  } else if (what === "html") write(path.basename(programFile, ".meat") + ".html", toPage(source, here));
  else if (what === "love") {
    for (const [name, text] of Object.entries(toLove(source))) write(name, text);
    for (const name of filesUsed(source)) write(name, fs.readFileSync(path.join(here, name)));
    console.log(`Play it with: love ${folder}`);
  } else if (what === "android" || what === "apk") {
    const { permissions } = writeProject(programFile, folder);
    console.log(`Made an Android project in ${folder}\nPermissions your program uses: ${permissions.join(", ") || "none"}`);
    if (what === "apk") {
      execFileSync(process.env.GRADLE ?? "gradle", ["-p", folder, "assembleRelease", "--console=plain", "-q"], { stdio: "inherit" });
      console.log(`Your app: ${path.join(folder, "app/build/outputs/apk/release/app-release.apk")}`);
    }
  } else if (TARGETS[what]) write(TARGETS[what].file, translate(source, what));
  else { console.log(`I can't make "${what}". I can make:\n${WHAT}`); process.exit(1); }
}

if (require.main === module) {
  try { main(process.argv.slice(2)); } catch (error) {
    if (!(error instanceof Problem) && error.code !== "ENOENT") throw error;
    console.error(error.code === "ENOENT" ? `I can't find ${error.path}` : error.message);
    process.exit(1);
  }
}
module.exports = { toPage };
