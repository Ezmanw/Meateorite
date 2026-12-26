// Run with: node --test tests/*.test.js
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync, spawnSync } = require("node:child_process");
const { check, translate, TARGETS, Problem } = require("../translate.js");
const { toScript, toLove } = require("../games.js");
const { toProject } = require("../android.js");
const { play, playLua, places } = require("./game-check.js");

const example = name => fs.readFileSync(path.join(__dirname, "../examples", name + ".meat"), "utf8");
const run = (source, input = "") => execFileSync("node", ["-"], { input: translate(source, "javascript") + "\n", encoding: "utf8" }).trimEnd().split("\n");
const problem = (source, pattern) => assert.throws(() => check(source), e => {
  assert.ok(e instanceof Problem, e.stack);
  assert.match(e.message, pattern);
  return true;
}, `should not be allowed:\n${source}`);
const WINDOW = 'create window "T" 640 by 400 in white\n';
const GUY = WINDOW + "create guy as red square at 320, 200 size 40\n";
const APP = 'create app "T" in purple with bouncy motion\nuse phone theme\nuse icon star\n';
const has = command => spawnSync("which", [command]).status === 0;

test("anything left out gets an error with the line to write", () => {
  problem('create window "Hi"', /Try: create window "Hi" 640 by 400 in white/);
  problem('create window "Hi" 640 by 400', /Add "in white"/);
  problem(WINDOW + "create guy", /what does guy look like/);
  problem(WINDOW + "create guy red square", /where should guy start/);
  problem(WINDOW + "create guy red square at 1, 2", /Add "size 48"/);
  problem(GUY + 'if pressed "w" move guy up', /how fast should guy move\? Try: move guy up at 200 speed/);
  problem(GUY + 'if pressed "w" move left', /move what\?/);
  problem(GUY + "drop guy", /how strong is the pull/);
  problem(GUY + "show 5", /where should the words go/);
  problem(GUY + "show 5 at 1, 1 size 20", /what colour/);
  problem('create app "T"', /what colour/);
  problem('create app "T" in purple', /how should things move/);
  problem('create app "T" in purple with calm motion', /light or dark/);
  problem('create app "T" in purple with calm motion\nuse dark theme', /home screen/);
  problem(APP, /needs a page/);
  problem(APP + 'create page home\n    create medium text "Hi"', /needs a title/);
  const page = APP + 'create page home\n    create title "T"\n    ';
  problem(page + 'create text "Hi"', /how big should the text be/);
  problem(page + 'create button "Hi"', /what kind of button/);
  problem(page + 'create filled button "Hi"', /doesn't do anything yet/);
  problem(page + 'create slider volume "V" from 1 to 9', /what should volume start as/i);
  problem(page + 'create row\n        create loading', /where should things in the row go/);
  problem(page + 'create ring at 1 out of 2', /how big should the ring be/);
  problem('say "{score}"', /set score to 0/);
});

test("mistakes are explained", () => {
  problem("score = 5", /set score to 5/);
  problem("if 1 > 2 say 1", /more than/);
  problem('say "hello', /never ends/);
  problem("mvoe left", /Did you mean "move"/);
  problem(GUY + "always move gyu left at 5 speed", /Did you mean "guy"/);
  problem(GUY + 'if pressed "spcae" stop', /Did you mean "space"/);
  problem(GUY + "move guy left at 5 speed", /always move guy left/);
  problem(GUY + "if guy touches edge move guy left at 5 speed", /keep happening/);
  problem(GUY + "wait 2 seconds", /freeze/);
  problem("set a to 1", /I skip the word "a"/);
  problem("say 1 2", /not "2"/);
  problem("say 1\n    say 2", /Line 2: .*extra spaces/);
  problem("otherwise stop", /right after an "if"/);
  problem('say "a" + 1', /To join text/);
  problem('set s to 1\nset s to "x"', /holds a number/);
  problem('if 1 is "x" say 1', /never be the same/);
  problem("if 1 is 1\n    set q to 2\nsay q", /might not have a value yet/);
  problem("create list e", /nothing is ever put in it/);
  problem("to find double of n\n    if n is 1\n        give back 2\nset x1 to double of 1", /doesn't always give something back/);
  problem("to greet n\n    say n\nset q to greet of 1", /to find greet/);
  problem("leave the loop", /inside repeat/);
  problem("in python\n    print(1)\nsay x of 3", /x of|nothing has/);
  problem(GUY + APP, /app or a game/);
  problem("move guy left at 5 speed", /create window/);
  problem(APP + 'set t to 0\ncreate page home\n    create title "T"\n    create small text now', /keeps changing/);
  problem(APP + 'create page home\n    create title "T"\n    create filled button "Go"\n    if tapped button "Og" say 1', /doesn't do anything|no button/);
});

test("everyday sums and text", () => {
  assert.deepEqual(run("say 0.1 + 0.2\nsay (2 + 3) * 4 - -1\nif 0.1 + 0.2 is 0.3 say yes"), ["0.3", "21", "yes"]);
  assert.deepEqual(run('say “Hello {uppercase of “bo”}”'), ["Hello BO"]);
  assert.deepEqual(run("set left to 3\nset up to left + 1\nsay up"), ["4"]);
  assert.deepEqual(run("say item 5 of list of 1, 2\nsay 2"), ["Something went wrong: there is no item 5. The list has 2."]);
});

test("the tour says the same thing in every language installed here", { timeout: 180000 }, () => {
  const result = spawnSync("bash", [path.join(__dirname, "languages.sh"), path.join(__dirname, "../examples/everything.meat")], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stdout + result.stderr);
});

test("code written in another language", () => {
  const source = 'set n to 2\nin python\n    n = n * 10\n    if n:\n        n += 1\nin javascript\n    n = n * 10 + 1;\nsay n';
  assert.deepEqual(run(source), ["21"]);
  assert.match(translate(source, "python"), /n = n \* 10\nif n:\n    n \+= 1/);
  assert.throws(() => translate(source, "lua"), /Add under it: in lua/);
});

test("names that other languages keep for themselves", () => {
  for (const language of Object.keys(TARGETS)) translate('set class to 1\nset print to 2\nset namespace to "x"\nset función to 3\nsay "{class} {print} {namespace} {función}"', language);
  assert.deepEqual(run('set class to 1\nset var to 2\nsay class + var'), ["3"]);
});

test("everyday words can be names", () => {
  const source = `kind point has x and y
set x to 1
set y to 2
set size to 3
set speed to 4
set red to 5
set list to list of 1, 2
set number to number of "7"
set length to length of list
set clock to clock of 61
set check to 6
set run to 1
set play to run
if play is run set run to play + 0
set p to new point with 8 and 9
set items to list of "a", "b"
set names to list of items, items
for each item in items
    if item is "a" remove item from items
set i to 1
say "{x} {y} {size} {speed} {red} {list} {number} {length} {clock} {check} {x of p} {item i of items} {item 1 of item 1 of names}"`;
  assert.deepEqual(run(source), ["1 2 3 4 5 1, 2 7 2 1:01 6 8 b b"]);
  const file = path.join(require("node:os").tmpdir(), `names-${process.pid}.meat`);
  fs.writeFileSync(file, source);
  const result = spawnSync("bash", [path.join(__dirname, "languages.sh"), file], { encoding: "utf8" });
  fs.unlinkSync(file);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  problem("say length", /needs "of" after it/);
  check(GUY + "set x to 3\nset x of guy to x\ncreate page as red square at x of guy, 5 size 4\ncreate list names\nadd 1 to names");
});

test("moving, turning and following", () => {
  const at = (source, name = "guy", events, ticks = 60) => { const t = play(GUY + source, events, ticks).game.things().find(x => x.name === name); return [t.x, t.y, t.angle].map(n => Math.round(n)); };
  assert.deepEqual(at("always move guy left at 100 speed"), [220, 200, 0]);
  assert.deepEqual(at("move guy left by 5"), [315, 200, 0]);
  assert.deepEqual(at("create coin as yellow circle at 320, 100 size 10\npoint guy towards coin\nalways move guy forward at 50 speed"), [320, 150, 270].map((n, i) => i === 2 ? -90 : n));
  assert.deepEqual(at("create coin as yellow circle at 100, 200 size 10\nalways move guy towards coin at 100 speed"), [220, 200, 0]);
  assert.deepEqual(at("always turn guy right at 90 speed"), [320, 200, 90]);
  assert.deepEqual(at("always move guy left at 1000 speed"), [-680, 200, 0]);
  assert.deepEqual(at("keep guy inside window\nalways move guy left at 1000 speed"), [20, 200, 0]);
  assert.deepEqual(at('if pressed "w" move guy up at 60 speed', "guy", [[0, "press", "w"], [30, "release", "w"]]), [320, 170, 0]);
});

test("rules act once, keys keep going", () => {
  const out = play(GUY + 'set n to 0\nevery 1 seconds add 1 to n\nif n is 2 say "two"\nif tapped "space" say "tap"', [[5, "press", "space"]], 200);
  assert.deepEqual(out.said, ["tap", "two"]);
});

test("landing and jumping", () => {
  const events = [[20, "press", "d"], [95, "press", "space"], [110, "release", "space"], [140, "release", "d"]];
  const out = play(example("jump"), events, 400);
  assert.equal(out.problem, null);
  assert.equal(out.game.things().find(t => t.name === "guy").y, 360);
});

test("the coin game can be won", () => {
  const out = play(example("coins"), [], 1);
  const [guy, coin] = ["guy", "coin"].map(n => out.game.things().find(t => t.name === n));
  for (let i = 0; i < 50 && !out.finished; i++) {
    guy.x = coin.x; guy.y = coin.y; out.game.tick();
    guy.x = coin.x > 320 ? 24 : 616; out.game.tick();
  }
  assert.deepEqual(out.said, ["You win!"]);
  assert.equal(out.sounds.length, 5);
});

test("the chase game runs, and shooting works", () => {
  const out = play(example("chase"), [[100, "mouse", [600, 200]], [100, "press", "mouse"]], 101);
  assert.equal(out.problem, null);
  assert.ok(out.game.things().some(t => t.name === "bullet" && t.x > 320));
});

test("LÖVE games end up in the same place", { skip: !has("luajit") }, () => {
  const events = [[20, "press", "d"], [95, "press", "space"], [110, "release", "space"], [140, "release", "d"]];
  assert.equal(playLua(example("jump"), events), places(play(example("jump"), events)));
  const busy = GUY + 'set n to 3\ncreate list xs\nadd 1 to xs\ncreate c1 as red circle at 10, 10 size 9 in dots\ncreate c2 as red circle at 90, 10 size 9 in dots\n'
    + 'always\n    for each d in dots move d towards guy at n * 10 speed\n    try say item 9 of xs\n    otherwise add 0.1 to n\nif guy touches any d in dots remove d\nif length of dots is less than 2 resize guy to 90';
  assert.equal(playLua(busy, [], 900), places(play(busy, [], 900)));
});

test("problems while playing say which line", () => {
  assert.match(play(GUY + "create list xs\nadd 1 to xs\nalways\n    say item 9 of xs").problem, /Line 6: there is no item 9/);
  assert.match(play(GUY + "always\n    repeat 999999999 times move guy left by 1").problem, /Line 4: .*too long|Line 3|Invalid/);
});

test("apps only ask for the permissions they use", () => {
  assert.deepEqual(toProject(example("shopping")).permissions, []);
  assert.ok(toProject(example("timer")).permissions.includes("SYSTEM_ALERT_WINDOW"));
  assert.ok(!Object.keys(toProject(example("shopping")).files).some(f => /Music|Overlay|Background/.test(f)));
});

test("every example is free of mistakes, and the web page has the latest files", () => {
  for (const file of fs.readdirSync(path.join(__dirname, "../examples")).filter(f => f.endsWith(".meat"))) check(example(file.slice(0, -5)));
  assert.equal(fs.readFileSync(path.join(__dirname, "../web-files.js"), "utf8"), require("../bundle.js").text, "run: node bundle.js");
});

test("everything in the booklet works", () => {
  const text = fs.readFileSync(path.join(__dirname, "../BOOKLET.md"), "utf8");
  const start = {
    meateorite: "", app: 'create app "T" in blue with calm motion\nuse light theme\nuse icon star\n',
    game: 'create window "T" 640 by 400 in white\ncreate guy from "guy.png" at 320, 200 size 48\n',
  };
  const blocks = [...text.matchAll(/```(\w+)\n([\s\S]*?)```/g)].filter(m => m[1] !== "out");
  assert.ok(blocks.length > 40);
  for (const [, kind, code] of blocks) {
    let source = start[kind] + code;
    if (kind === "game" && /\bcoin\b/.test(code) && !/create coin/.test(code)) source = source.replace(code, "create coin as yellow circle at 100, 100 size 30\n" + code);
    try {
      const program = check(source);
      if (program.kind === "app") toProject(source);
      else if (program.kind === "game") { assert.equal(play(source, [], 120).problem, null); toLove(source); }
      else for (const language of ["javascript", "python"]) translate(source, language);
    } catch (e) { assert.fail(`${e.message}\n\n${source}`); }
  }
  // The answers in the sums table
  for (const [, sum, answer] of text.matchAll(/^\| `(\w+ of [^`]+)` \| ([\d:.]+) \|$/gm)) assert.deepEqual(run(`say ${sum}`), [answer]);
});
