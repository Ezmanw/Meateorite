// Plays the same game with the same keys in JavaScript and in LÖVE's Lua, and
// checks that everything ends up in the same place.
// Use: node tests/game-check.js examples/jump.meat "20:press d,60:release d"
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const { execFileSync } = require("node:child_process");
const { toScript, toLove } = require("../games.js");

function play(source, events = [], ticks = 300) {
  const out = { said: [], problem: null, finished: false, sounds: [] };
  let game;
  globalThis.MeateoriteHost = {
    say: t => out.said.push(t), window() {}, sound: f => out.sounds.push(f), music() {}, stopMusic() {},
    problem: (line, message) => { out.problem = `Line ${line}: ${message}`; }, finished: () => { out.finished = true; }, play: g => { game = g; },
  };
  new Function(toScript(source))();
  for (let i = 0; i < ticks && game; i++) {
    for (const [at, what, key] of events) if (at === i) { if (what === "mouse") [game.mouse.x, game.mouse.y] = key; else game[what](key); }
    if (!game.tick()) break;
  }
  out.game = game;
  return out;
}

function playLua(source, events = [], ticks = 300) {
  const { "main.lua": main } = toLove(source);
  const test = `love = {event = {quit = function() end}, audio = {newSource = function() local s = {} for _, k in ipairs({"play", "stop", "setLooping"}) do s[k] = function() end end s.clone = function() return s end return s end}}
${main}
print = function() end
love.load()
local events = {${events.map(([at, what, key]) => `{${at}, "${what}", ${Array.isArray(key) ? `{${key}}` : `"${key}"`}}`).join(", ")}}
for i = 0, ${ticks - 1} do
    for _, e in ipairs(events) do if e[1] == i then if e[2] == "mouse" then game.mouse.x, game.mouse.y = e[3][1], e[3][2] else game[e[2]](e[3]) end end end
    if not pcall(game.tick) then break end
end
for _, t in ipairs(game.things()) do if not t.gone then io.write(string.format("%s %.3f %.3f\\n", t.name, t.x, t.y)) end end`;
  const file = path.join(os.tmpdir(), `meateorite-${process.pid}.lua`);
  fs.writeFileSync(file, test);
  try { return execFileSync(process.env.LUA ?? "luajit", [file], { encoding: "utf8" }); } finally { fs.unlinkSync(file); }
}
const places = out => out.game.things().map(t => `${t.name} ${t.x.toFixed(3)} ${t.y.toFixed(3)}\n`).join("");

module.exports = { play, playLua, places };
if (require.main === module) {
  const source = fs.readFileSync(process.argv[2], "utf8");
  const events = (process.argv[3] ?? "").split(",").filter(Boolean).map(e => { const [at, what, key] = e.split(/[: ]/); return [Number(at), what, key]; });
  const js = play(source, events);
  const [a, b] = [places(js), playLua(source, events)];
  console.log(a, js.said, js.problem ?? "", js.finished ? "finished" : "", a === b ? "Lua is the same" : "LUA IS DIFFERENT:\n" + b);
}
