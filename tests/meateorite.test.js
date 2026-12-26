const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { Game, Problem, read, filledIn } = require("../meateorite.js");

const ticks = (game, n) => { for (let i = 0; i < n; i++) game.tick(); };
const said = source => new Game(source).said;
const problem = (source, pattern) => assert.throws(() => ticks(new Game(source), 2), e => {
  assert.ok(e instanceof Problem, e.stack);
  assert.match(e.message, pattern);
  return true;
});

test("the original idea works word for word", () => {
  const game = new Game('create window\ncreate guy from "guy.png"\nif pressed "w" move left');
  const guy = game.things.get("guy");
  ticks(game, 3);
  assert.equal(guy.x, 320);
  game.press("w"); ticks(game, 3);
  assert.equal(guy.x, 308);
  game.release("w"); ticks(game, 3);
  assert.equal(guy.x, 308);
});

test("things only stop at the edge when the program says so", () => {
  const x = source => new Game(source).things.get("box").x;
  assert.equal(x("create box as a red square\nmove box left by 1000"), -680);
  assert.equal(x("create box as a red square\nkeep box inside the window\nmove box left by 1000"), 24);
  assert.equal(x("create box as a red square\nmove box left by 1000\nkeep box inside window\nresize box to 100"), 50);
});

test("window size and colour, and leaving out as and from", () => {
  const game = new Game('create window "Hi" 300 by 200 in black\ncreate box red square\ncreate guy "guy.png"');
  assert.deepEqual([game.title, game.width, game.height, game.colour], ["Hi", 300, 200, "black"]);
  assert.equal(game.things.get("box").x, 150);
  assert.equal(game.things.get("guy").picture, "guy.png");
});

test("the listed middle matches your window size", () => {
  const list = filledIn(read('create window "Hi" 300 by 200 in white\ncreate box red square'));
  assert.ok(list.some(i => i.write === "move box to 150, 100"));
});

test("size changes what touches", () => {
  const source = "create big as a red square\ncreate dot as a blue circle\nmove dot to 400, 200\n";
  const rule = '\nif big touches dot say "yes"';
  const small = new Game(source + rule), large = new Game(source + "resize big to 200" + rule);
  small.tick(); large.tick();
  assert.deepEqual([small.said, large.said], [[], ["yes"]]);
});

test("everything left out is listed, and writing it changes nothing but the list", () => {
  const short = 'create guy "guy.png"\nif pressed "w" move guy left';
  const lines = filledIn(read(short)).map(i => i.write).filter(Boolean);
  assert.deepEqual(lines, ['create window "My Game" 640 by 400 in white', "move guy to 320, 200", "resize guy to 48", "move guy left by 4", "keep guy inside window"]);
  const full = `${lines[0]}\ncreate guy "guy.png"\n${lines[1]}\n${lines[2]}\nif pressed "w" ${lines[3]}`;
  assert.deepEqual(filledIn(read(full)).map(i => i.write).filter(Boolean), [lines[4]]);
  const [a, b] = [short, full].map(source => { const g = new Game(source); g.press("w"); ticks(g, 9); return [g.width, g.height, g.colour, g.things.get("guy")]; });
  assert.deepEqual(a, b);
});

test("curly quotes from phones work", () => {
  assert.deepEqual(said("say “Hello”"), ["Hello"]);
});

test("the game knows which keys it uses", () => {
  const game = new Game('create box as a red square\nif pressed "w" move up\nif 1 is 1\n    if tapped "space" or pressed "a" move left');
  assert.deepEqual([...game.keys], ["w", "space", "a"]);
});

test("maths", () => {
  assert.deepEqual(said("say 0.1 + 0.2\nsay 2 + 3 * 4\nsay (2 + 3) * 4\nsay -5 + 1"), ["0.3", "14", "20", "-4"]);
  assert.deepEqual(said('set score to 3\nadd 2 to score\nsubtract 1 from score\nsay "Got {score * 10}!"'), ["Got 40!"]);
});

test("repeat, nested if and otherwise", () => {
  assert.deepEqual(said('set n to 0\nrepeat 3 times\n    add 1 to n\n    if n is more than 2\n        say "big"\n    otherwise\n        say "small"'),
    ["small", "small", "big"]);
});

test("tapped acts once, pressed keeps going", () => {
  const game = new Game('set taps to 0\nset holds to 0\nif tapped "space" add 1 to taps\nif pressed "space" add 1 to holds');
  game.press("space"); ticks(game, 5);
  assert.deepEqual([...game.values.values()], [1, 5]);
});

test("other rules act once when they become true", () => {
  const game = new Game('set n to 0\nevery 1 second add 1 to n\nif n is 2 say "two"');
  ticks(game, 170);
  assert.deepEqual(game.said, ["two"]);
});

test("the coin example can be won", () => {
  const game = new Game(fs.readFileSync(path.join(__dirname, "../examples/coins.meat"), "utf8"));
  for (let i = 0; i < 50 && !game.stopped; i++) {
    const guy = game.things.get("guy"), coin = game.things.get("coin");
    guy.x = coin.x; guy.y = coin.y; game.tick();
    guy.x = coin.x > 320 ? 24 : 616; game.tick();
  }
  assert.deepEqual(game.said, ["You win!"]);
  assert.deepEqual(game.shown(), ["Coins: 5"]);
});

test("the web page starts with the coin example", () => {
  const page = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
  assert.ok(page.includes(fs.readFileSync(path.join(__dirname, "../examples/coins.meat"), "utf8")));
});

test("problems are explained", () => {
  problem("create guy as a red circle\nmove gyu left", /Line 2: I don't know what "gyu" is\. Did you mean "guy"\?/);
  problem("create box red square\ncreate window", /window first/);
  problem("create box red square\nresize box to 0", /from 1 to 2000/);
  problem("mvoe left", /Did you mean "move"/);
  problem('if pressed "spcae" stop', /Did you mean "space"/);
  problem('say "hello', /never ends/);
  problem("score = 5", /set score to 5/);
  problem("create guy", /looks like/);
  problem("say 1 / 0", /divide by zero/);
  problem('say "a" + 1', /need a number/);
  problem("move left", /nothing to move/);
  problem("repeat 999999999 times say 1", /too many times/);
  problem("repeat 9999999999 times\n    repeat 0 times say 1", /too many times/);
  problem('if pressed "w"', /what to do/);
  problem("otherwise stop", /right after an "if"/);
  problem("say 1 2", /not "2"/);
  problem("say 1\n    say 2", /Line 2: .*extra spaces/);
  problem("set a to 1", /I skip the word "a"/);
  problem("set b to 1\nadd 1 to a", /I skip the word "a"/);
  problem("create box as a red circle\nadd 1 to box", /thing on the screen/);
});
