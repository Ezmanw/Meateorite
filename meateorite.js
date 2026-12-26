// Meateorite: a programming language for people who have never seen code.
// This file reads a program and runs it. It knows nothing about the web page,
// so the same code runs in the browser and in the tests.
(function (root) {
  "use strict";

  const WIDTH = 640, HEIGHT = 400, SIZE = 48, STEP = 4, TICKS_PER_SECOND = 60;
  const MAX_ACTIONS_PER_TICK = 100000;
  const DIRECTIONS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
  const COLOURS = ["red", "orange", "yellow", "green", "blue", "purple", "pink", "white", "black", "grey", "brown"];
  const SHAPES = ["circle", "square"];
  const KEYS = [..."abcdefghijklmnopqrstuvwxyz0123456789", "space", "enter", "left", "right", "up", "down"];
  const ACTIONS = ["create", "set", "add", "subtract", "move", "say", "show", "remove", "stop", "repeat", "every", "if"];
  const FILLER = ["a", "an", "the"];
  const RESERVED = new Set([...ACTIONS, ...FILLER, ...Object.keys(DIRECTIONS), "window", "from", "as", "to", "by",
    "is", "not", "more", "less", "than", "and", "or", "touches", "pressed", "tapped", "otherwise", "then",
    "times", "second", "seconds", "random", "number", "place", "note"]);

  class Problem extends Error {
    constructor(line, message) {
      super(`Line ${line}: ${message}`);
      this.line = line;
    }
  }

  function distance(a, b) {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) {
        next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      row = next;
    }
    return row[b.length];
  }

  function didYouMean(word, choices) {
    const best = [...choices].map(c => [distance(word, c), c]).sort((x, y) => x[0] - y[0])[0];
    return best && best[0] <= 2 && best[0] < word.length ? ` Did you mean "${best[1]}"?` : "";
  }

  // ---------- Reading: text -> words ----------

  function splitWords(text, line) {
    const words = [];
    let skipped = null; // the "a", "an" or "the" just before a word, kept for clearer errors
    const pattern = /\s+|"([^"]*)"|(\d+(?:\.\d+)?)|([\p{L}_][\p{L}\p{N}_]*)|([-+*\/(),:])/uy;
    while (pattern.lastIndex < text.length) {
      const at = pattern.lastIndex;
      const m = pattern.exec(text);
      if (!m) {
        if (text[at] === '"') throw new Problem(line, 'this text starts with " but never ends. Add another " at the end of it.');
        if (text[at] === "=") throw new Problem(line, 'I don\'t use "=". To store something, write: set score to 5. To compare, write: if score is 5');
        throw new Problem(line, `I don't know what "${text[at]}" means here.`);
      }
      if (m[1] !== undefined) words.push({ kind: "text", value: m[1] });
      else if (m[2] !== undefined) words.push({ kind: "number", value: Number(m[2]) });
      else if (m[3] !== undefined) {
        const word = m[3].toLowerCase();
        if (FILLER.includes(word)) skipped = word;
        else { words.push({ kind: "word", value: word, skipped }); skipped = null; }
      } else if (m[4] !== undefined) words.push({ kind: "symbol", value: m[4] });
    }
    words.skippedAtEnd = skipped;
    return words;
  }

  // ---------- Understanding: words -> steps ----------

  class LineReader {
    constructor(words, line, uses) {
      this.words = words; this.line = line; this.uses = uses; this.at = 0;
    }
    fail(message) { throw new Problem(this.line, message); }
    get next() { return this.words[this.at]; }
    get done() { return this.at >= this.words.length; }
    describe() { return this.done ? "the line ended" : `I found "${this.next.value}"`; }
    peek(...values) {
      return !this.done && this.next.kind !== "text" && values.includes(this.next.value);
    }
    accept(...values) { return this.peek(...values) ? this.words[this.at++].value : null; }
    expect(value, example) {
      if (!this.accept(value)) this.fail(`I expected "${value}" but ${this.describe()}. Try: ${example}`);
    }
    text(example) {
      if (this.done || this.next.kind !== "text") this.fail(`I expected something in "quotes" but ${this.describe()}. Try: ${example}`);
      return this.words[this.at++].value;
    }
    name(example) {
      const skipped = this.done ? this.words.skippedAtEnd : RESERVED.has(this.next.value) && this.next.skipped;
      if (skipped) this.fail(`I skip the word "${skipped}", so it can't be a name. Pick a longer name. Try: ${example}`);
      if (this.done || this.next.kind !== "word") this.fail(`I expected a name but ${this.describe()}. Try: ${example}`);
      const word = this.next.value;
      if (RESERVED.has(word)) this.fail(`"${word}" already means something to me, so it can't be a name here. Try: ${example}`);
      this.at++;
      return word;
    }
    useName(kind, example) {
      const name = this.name(example);
      this.uses.push({ name, kind, line: this.line });
      return name;
    }

    // Maths: + and - are done after * and /
    value() {
      let left = this.product();
      let op;
      while ((op = this.accept("+", "-"))) left = { is: "maths", op, left, right: this.product() };
      return left;
    }
    product() {
      let left = this.single();
      let op;
      while ((op = this.accept("*", "/"))) left = { is: "maths", op, left, right: this.single() };
      return left;
    }
    single() {
      if (this.accept("-")) return { is: "maths", op: "-", left: { is: "number", value: 0 }, right: this.single() };
      if (this.accept("(")) {
        const inside = this.value();
        if (!this.accept(")")) this.fail('there is a "(" without a matching ")".');
        return inside;
      }
      if (this.accept("random")) {
        const example = "set dice to random number from 1 to 6";
        this.expect("number", example); this.expect("from", example);
        const low = this.value();
        this.expect("to", example);
        return { is: "random", low, high: this.value() };
      }
      if (!this.done && this.next.kind === "number") return { is: "number", value: this.words[this.at++].value };
      if (!this.done && this.next.kind === "text") return this.template(this.words[this.at++].value);
      if (!this.done && this.next.kind === "word" && !RESERVED.has(this.next.value)) {
        return { is: "name", name: this.useName("value") };
      }
      this.fail(`I expected a number, a name, or something in "quotes" but ${this.describe()}.`);
    }
    template(text) {
      const parts = text.split(/\{([^}]*)\}/).map((part, i) => {
        if (i % 2 === 0) return part;
        const inner = new LineReader(splitWords(part, this.line), this.line, this.uses);
        const value = inner.value();
        inner.finish();
        return value;
      });
      return { is: "text", parts };
    }

    condition() {
      let left = this.bothConditions();
      while (this.accept("or")) left = { is: "or", left, right: this.bothConditions() };
      return left;
    }
    bothConditions() {
      let left = this.check();
      while (this.accept("and")) left = { is: "and", left, right: this.check() };
      return left;
    }
    check() {
      const how = this.accept("pressed", "tapped");
      if (how) {
        const key = this.text(`if ${how} "w" move left`).toLowerCase();
        if (!KEYS.includes(key)) this.fail(`there is no key called "${key}".${didYouMean(key, KEYS)}`);
        return { is: how, key };
      }
      if (this.words[this.at + 1]?.kind === "word" && this.words[this.at + 1].value === "touches") {
        const example = "if guy touches coin add 1 to score";
        const a = this.useName("thing", example);
        this.expect("touches", example);
        return { is: "touches", a, b: this.useName("thing", example) };
      }
      const left = this.value();
      if (!this.accept("is")) {
        this.fail(`I don't know what to check here: ${this.describe()}. You can write: if pressed "w", if guy touches coin, or if score is more than 5`);
      }
      const compare = this.accept("not", "more", "less") || "same";
      if (compare === "more" || compare === "less") this.expect("than", `if score is ${compare} than 5 say "Wow"`);
      return { is: "compare", compare, left, right: this.value() };
    }

    finish() {
      if (!this.done) this.fail(`I understood the start of this line, but not "${this.next.value}".`);
    }
  }

  function read(source) {
    const uses = [];
    const made = new Map(); // name -> "thing" or "value"

    // Phones like to type curly quotes. They mean the same thing.
    const rows = source.replace(/[“”„]/g, '"').split(/\r?\n/).map((raw, i) => ({ raw, line: i + 1 }))
      .filter(r => r.raw.trim() && !/^\s*note\b/i.test(r.raw))
      .map(r => ({
        line: r.line,
        indent: r.raw.match(/^\s*/)[0].replace(/\t/g, "    ").length,
        words: splitWords(r.raw, r.line),
      }))
      .filter(r => r.words.length);
    let at = 0;

    function make(reader, name, kind) {
      const before = made.get(name);
      if (before && before !== kind) {
        reader.fail(`"${name}" can't be both a thing on the screen and a stored value. Pick a different name for one of them.`);
      }
      made.set(name, kind);
    }

    function block(indent, inside) {
      const steps = [];
      while (at < rows.length && rows[at].indent >= indent) {
        const row = rows[at];
        if (row.indent > indent) {
          throw new Problem(row.line, "this line has more space in front of it than the line above. Remove the extra spaces.");
        }
        at++;
        const reader = new LineReader(row.words, row.line, uses);
        steps.push(step(reader, indent, inside));
        reader.finish();
      }
      return steps;
    }

    // What to do: either the rest of this line, or the indented lines below it.
    function body(reader, indent) {
      reader.accept(",", ":", "then");
      if (!reader.done) return [step(reader, indent, true)];
      if (at < rows.length && rows[at].indent > indent) return block(rows[at].indent, true);
      reader.fail("I don't know what to do here. Finish the line, or put the actions underneath with spaces in front.");
    }

    function step(reader, indent, inside) {
      const line = reader.line;
      const action = reader.accept(...ACTIONS);
      if (!action) {
        if (reader.accept("otherwise")) reader.fail('"otherwise" has to come right after an "if", lined up with it.');
        const word = String(reader.next.value);
        const hint = didYouMean(word, ACTIONS);
        reader.fail(`I don't know how to "${word}".${hint || ` Things I can do: ${ACTIONS.join(", ")}.`}`);
      }
      switch (action) {
        case "create": {
          if (reader.accept("window")) {
            return { do: "window", line, title: !reader.done && reader.next.kind === "text" ? reader.text() : "" };
          }
          const example = 'create guy from "guy.png"';
          const name = reader.name(example);
          make(reader, name, "thing");
          if (reader.accept("from")) return { do: "create", line, name, picture: reader.text(example) };
          if (!reader.accept("as")) {
            reader.fail(`I need to know what ${name} looks like. Try: create ${name} from "${name}.png" or: create ${name} as a yellow circle`);
          }
          const pick = choices => {
            const found = reader.accept(...choices);
            if (!found) {
              const hint = reader.done ? "" : didYouMean(String(reader.next.value), choices);
              reader.fail(`I expected one of these: ${choices.join(", ")}, but ${reader.describe()}.${hint}`);
            }
            return found;
          };
          return { do: "create", line, name, colour: pick(COLOURS), shape: pick(SHAPES) };
        }
        case "set": {
          const example = "set score to 0";
          const name = reader.name(example);
          make(reader, name, "value");
          reader.expect("to", example);
          return { do: "set", line, name, value: reader.value() };
        }
        case "add":
        case "subtract": {
          const link = action === "add" ? "to" : "from";
          const example = `${action} 1 ${link} score`;
          const value = reader.value();
          reader.expect(link, example);
          return { do: "change", line, op: action === "add" ? "+" : "-", value, name: reader.useName("value", example) };
        }
        case "move": {
          // "move left" with no name moves the first thing that was created.
          const named = !reader.done && !reader.peek("to", ...Object.keys(DIRECTIONS));
          const name = named ? reader.useName("thing", "move guy left") : null;
          if (reader.accept("to")) {
            if (reader.accept("random")) {
              reader.expect("place", "move coin to a random place");
              return { do: "moveRandom", line, name };
            }
            const x = reader.value();
            reader.expect(",", "move guy to 100, 200");
            return { do: "moveTo", line, name, x, y: reader.value() };
          }
          const direction = reader.accept(...Object.keys(DIRECTIONS));
          if (!direction) {
            const hint = reader.done ? "" : didYouMean(String(reader.next.value), Object.keys(DIRECTIONS));
            reader.fail(`I don't know where to move. Say left, right, up or down.${hint}`);
          }
          return { do: "move", line, name, direction, by: reader.accept("by") ? reader.value() : null };
        }
        case "say":
        case "show":
          return { do: action, line, value: reader.value() };
        case "remove":
          return { do: "remove", line, name: reader.useName("thing", "remove coin") };
        case "stop":
          return { do: "stop", line };
        case "repeat": {
          const count = reader.value();
          reader.expect("times", 'repeat 3 times say "Hi"');
          return { do: "repeat", line, count, body: body(reader, indent) };
        }
        case "every": {
          if (inside) reader.fail('"every" can\'t go inside something else. Move it to the left edge.');
          const seconds = reader.peek("second") ? { is: "number", value: 1 } : reader.value();
          if (!reader.accept("second", "seconds")) reader.fail(`I expected "seconds" but ${reader.describe()}. Try: every 2 seconds add 1 to score`);
          return { do: "every", line, seconds, body: body(reader, indent) };
        }
        case "if": {
          const check = reader.condition();
          const then = body(reader, indent);
          let otherwise = [];
          const row = rows[at];
          if (row && row.indent === indent && row.words[0].kind === "word" && row.words[0].value === "otherwise") {
            at++;
            const other = new LineReader(row.words, row.line, uses);
            other.accept("otherwise");
            otherwise = body(other, indent);
            other.finish();
          }
          return { do: "if", line, check, then, otherwise };
        }
      }
    }

    const steps = rows.length ? block(rows[0].indent, false) : [];
    if (at < rows.length) throw new Problem(rows[at].line, "this line has less space in front of it than the first line. Line them up.");

    for (const { name, kind, line } of uses.sort((a, b) => a.line - b.line)) {
      if (!made.has(name)) {
        const alike = [...made].filter(([, k]) => k === kind).map(([n]) => n);
        const how = kind === "thing" ? `create ${name} from "${name}.png"` : `set ${name} to 0`;
        throw new Problem(line, `I don't know what "${name}" is.${didYouMean(name, alike) || ` You can make it first with: ${how}`}`);
      }
      if (made.get(name) !== kind) {
        throw new Problem(line, kind === "thing"
          ? `"${name}" is a stored value, not a thing on the screen.`
          : `"${name}" is a thing on the screen, so it has no number or text to use here.`);
      }
    }
    return steps;
  }

  // ---------- Doing: running the steps ----------

  // Hides computer rounding noise, so 0.1 + 0.2 is 0.3
  const tidy = n => Number(n.toPrecision(12));

  const usesKeys = c => c.is === "pressed" || c.is === "tapped" ||
    ((c.is === "and" || c.is === "or") && (usesKeys(c.left) || usesKeys(c.right)));

  // Every key the program listens for, so the page can offer buttons for them.
  function keysIn(part, found = new Set()) {
    if (part && typeof part === "object") {
      if (part.is === "pressed" || part.is === "tapped") found.add(part.key);
      Object.values(part).forEach(p => keysIn(p, found));
    }
    return found;
  }

  class Game {
    constructor(source) {
      this.title = "";
      this.things = new Map();
      this.values = new Map();
      this.labels = [];   // "show" lines: always up to date
      this.message = "";  // the latest "say"
      this.said = [];
      this.stopped = false;
      this.held = new Set();
      this.tapped = new Set();
      this.rules = [];
      this.actions = 0;
      const steps = read(source);
      this.keys = keysIn(steps);
      for (const step of steps) {
        if (this.stopped) break;
        // An "if" or "every" at the left edge is a rule: it keeps being checked.
        if (step.do === "if") this.rules.push({ step, was: undefined });
        else if (step.do === "every") this.rules.push({ step, passed: 0 });
        else this.run(step);
      }
    }

    press(key) { if (!this.held.has(key)) this.tapped.add(key); this.held.add(key); }
    release(key) { this.held.delete(key); }

    tick() {
      if (this.stopped) return;
      this.actions = 0;
      for (const rule of this.rules) {
        if (this.stopped) break;
        const { step } = rule;
        if (step.do === "every") {
          const wait = this.number(step.seconds, step.line) * TICKS_PER_SECOND;
          if (wait <= 0) throw new Problem(step.line, "the number of seconds has to be more than 0.");
          if (++rule.passed >= wait) { rule.passed = 0; this.runAll(step.body); }
          continue;
        }
        // Key rules act for as long as the key is down.
        // Other rules act once, at the moment they become true.
        const now = this.check(step.check, step.line);
        if (usesKeys(step.check) || now !== rule.was) this.runAll(now ? step.then : step.otherwise);
        rule.was = now;
      }
      this.tapped.clear();
    }

    thing(name, line) {
      const key = name ?? this.things.keys().next().value;
      const thing = this.things.get(key);
      if (!thing) throw new Problem(line, name ? `"${name}" isn't on the screen right now.` : "there is nothing to move yet. Create something first.");
      return thing;
    }

    value(v, line) {
      switch (v.is) {
        case "number": return v.value;
        case "text": return v.parts.map(p => typeof p === "string" ? p : this.value(p, line)).join("");
        case "name":
          if (!this.values.has(v.name)) throw new Problem(line, `"${v.name}" doesn't have a value yet. Set it earlier in your program.`);
          return this.values.get(v.name);
        case "random": {
          const low = Math.ceil(this.number(v.low, line)), high = Math.floor(this.number(v.high, line));
          if (low > high) throw new Problem(line, "the first number has to be the smaller one.");
          return low + Math.floor(Math.random() * (high - low + 1));
        }
        case "maths": return this.maths(v.op, this.number(v.left, line), this.number(v.right, line), line);
      }
    }
    maths(op, a, b, line) {
      if (op === "/" && b === 0) throw new Problem(line, "I can't divide by zero.");
      return tidy(op === "+" ? a + b : op === "-" ? a - b : op === "*" ? a * b : a / b);
    }
    number(v, line) {
      const value = this.value(v, line);
      if (typeof value !== "number") throw new Problem(line, `I need a number here, but "${value}" is text.`);
      return value;
    }

    check(c, line) {
      switch (c.is) {
        case "and": return this.check(c.left, line) && this.check(c.right, line);
        case "or": return this.check(c.left, line) || this.check(c.right, line);
        case "pressed": return this.held.has(c.key) || this.tapped.has(c.key);
        case "tapped": return this.tapped.has(c.key);
        case "touches": {
          const a = this.things.get(c.a), b = this.things.get(c.b);
          return !!a && !!b && Math.abs(a.x - b.x) < SIZE && Math.abs(a.y - b.y) < SIZE;
        }
        case "compare": {
          if (c.compare === "more") return this.number(c.left, line) > this.number(c.right, line);
          if (c.compare === "less") return this.number(c.left, line) < this.number(c.right, line);
          return (this.value(c.left, line) === this.value(c.right, line)) === (c.compare === "same");
        }
      }
    }

    runAll(steps) {
      for (const step of steps) {
        if (this.stopped) return;
        this.run(step);
      }
    }

    place(thing, x, y) {
      thing.x = Math.max(SIZE / 2, Math.min(WIDTH - SIZE / 2, x));
      thing.y = Math.max(SIZE / 2, Math.min(HEIGHT - SIZE / 2, y));
    }

    run(step) {
      const { line } = step;
      if (++this.actions > MAX_ACTIONS_PER_TICK) throw new Problem(line, "this is repeating too many times. Try a smaller number.");
      switch (step.do) {
        case "window": this.title = step.title; break;
        case "create":
          this.things.set(step.name, { name: step.name, picture: step.picture, colour: step.colour, shape: step.shape, x: WIDTH / 2, y: HEIGHT / 2 });
          break;
        case "set": this.values.set(step.name, this.value(step.value, line)); break;
        case "change": {
          const now = this.number({ is: "name", name: step.name }, line);
          this.values.set(step.name, this.maths(step.op, now, this.number(step.value, line), line));
          break;
        }
        case "move": {
          const thing = this.thing(step.name, line);
          const by = step.by ? this.number(step.by, line) : STEP;
          const [dx, dy] = DIRECTIONS[step.direction];
          this.place(thing, thing.x + dx * by, thing.y + dy * by);
          break;
        }
        case "moveTo": this.place(this.thing(step.name, line), this.number(step.x, line), this.number(step.y, line)); break;
        case "moveRandom": this.place(this.thing(step.name, line), Math.random() * WIDTH, Math.random() * HEIGHT); break;
        case "say":
          this.message = String(this.value(step.value, line));
          this.said.push(this.message);
          if (this.said.length > 100) this.said.shift();
          break;
        case "show": if (!this.labels.includes(step)) this.labels.push(step); break;
        case "remove": this.things.delete(step.name); break;
        case "stop": this.stopped = true; break;
        case "repeat": {
          const count = this.number(step.count, line);
          for (let i = 0; i < count && !this.stopped; i++) {
            if (++this.actions > MAX_ACTIONS_PER_TICK) throw new Problem(line, "this is repeating too many times. Try a smaller number.");
            this.runAll(step.body);
          }
          break;
        }
        case "if": this.runAll(this.check(step.check, line) ? step.then : step.otherwise); break;
      }
    }

    shown() { return this.labels.map(l => String(this.value(l.value, l.line))); }
  }

  const api = { Game, Problem, read, ACTIONS, WIDTH, HEIGHT, SIZE, KEYS, TICKS_PER_SECOND };
  if (typeof module !== "undefined") module.exports = api;
  else root.Meateorite = api;
})(globalThis);
