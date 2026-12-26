// Meateorite: a programming language for people who have never seen code.
//
// This file reads a program and checks that it makes sense. It gives back a
// tree of steps. The translators (translate.js, game.js, android.js) turn that
// tree into JavaScript, Python, Lua, C++, C#, Kotlin and so on.
//
// The most important rule: never fill in something the person didn't write.
// If something is missing, stop and show them the line to write.
(function (root) {
  "use strict";

  const COLOURS = ["red", "orange", "yellow", "green", "blue", "purple", "pink", "white", "black", "grey", "brown"];
  const SHAPES = ["circle", "square"];
  const DIRECTIONS = ["left", "right", "up", "down"];
  const KEYS = [..."abcdefghijklmnopqrstuvwxyz0123456789", "space", "enter", "left", "right", "up", "down"];
  const FILLER = ["a", "an", "the"];
  const LANGUAGES = ["javascript", "python", "lua", "cpp", "csharp", "kotlin"];
  const PERMISSIONS = ["notifications", "overlay", "root"];
  const TEXT_SIZES = ["small", "medium", "large", "huge"];
  const BUTTON_STYLES = ["filled", "tonal", "outlined", "plain", "floating"];
  const ICONS = ["add", "alarm", "back", "bell", "camera", "chart", "check", "close", "delete", "down", "edit", "favourite",
    "home", "info", "list", "lock", "menu", "minus", "music", "next", "pause", "person", "phone", "play", "previous",
    "refresh", "search", "send", "settings", "share", "star", "stop", "timer", "up", "volume", "warning"];

  // What goes in, what comes out. n = number, t = text, any list = l
  const FUNCTIONS = {
    length: { takes: ["textOrList"], gives: "number", example: "length of names" },
    uppercase: { takes: ["text"], gives: "text", example: "uppercase of name" },
    lowercase: { takes: ["text"], gives: "text", example: "lowercase of name" },
    number: { takes: ["text"], gives: "number", example: 'number of "12"' },
    pieces: { takes: ["text", "text"], gives: "listOfText", example: 'pieces of "a,b,c" and ","' },
    joined: { takes: ["listOfText", "text"], gives: "text", example: 'joined of names and ", "' },
    swapped: { takes: ["text", "text", "text"], gives: "text", example: 'swapped of line and "old" and "new"' },
    clock: { takes: ["number"], gives: "text", example: "clock of 90" },
    rounded: { takes: ["number"], gives: "number", example: "rounded of 3.7" },
    whole: { takes: ["number"], gives: "number", example: "whole of 3.7" },
    root: { takes: ["number"], gives: "number", example: "root of 9" },
    remainder: { takes: ["number", "number"], gives: "number", example: "remainder of 7 and 2" },
    power: { takes: ["number", "number"], gives: "number", example: "power of 2 and 8" },
    bigger: { takes: ["number", "number"], gives: "number", example: "bigger of score and 10" },
    smaller: { takes: ["number", "number"], gives: "number", example: "smaller of score and 10" },
    sine: { takes: ["number"], gives: "number", example: "sine of 90" },
    cosine: { takes: ["number"], gives: "number", example: "cosine of 90" },
  };

  const ACTIONS = ["create", "set", "add", "subtract", "remove", "sort", "say", "ask", "get", "wait", "if", "repeat", "while", "for",
    "try", "to", "kind", "give", "leave", "stop", "in", "remember", "every", "always", "move", "point", "turn", "keep",
    "resize", "drop", "jump", "land", "show", "hide", "play", "pause", "resume", "go", "open", "close", "choose", "notify",
    "vibrate", "run", "use"];
  // Words that can never be names. Keep this short: every word here is one that a
  // person might try to use. If the place in the line makes the meaning clear, leave it out.
  const RESERVED = new Set([...FILLER, "create", "set", "add", "subtract", "remove", "say", "if", "repeat", "while", "for", "try", "to", "in",
    "every", "always", "give", "each", "from", "as", "at", "by", "is", "not", "more", "less", "least", "most", "than",
    "and", "or", "of", "new", "has", "with", "yes", "no", "now", "random", "touches", "any", "contains", "pressed", "tapped", "otherwise",
    "then", "allowed", "landed", "mouse", "into", "note"]);

  // Which kind of program each word belongs to. Words not listed work everywhere.
  const ONLY = {
    game: ["window", "thing", "move", "moveTo", "point", "turn", "keep", "resize", "drop", "jump", "land", "show", "always", "removeThing"],
    app: ["app", "use", "icon", "page", "popup", "overlay", "tab", "go", "goBack", "open", "close", "showOverlay", "hideOverlay", "choose", "notify",
      "vibrate", "askPermission", "rootRun", "background", "remember", "pauseMusic", "resumeMusic", "seekMusic"],
  };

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
    const pattern = /\s+|"((?:\{(?:[^{}"]|"[^"]*")*\}|[^"])*)"|(\d+(?:\.\d+)?)|([\p{L}_][\p{L}\p{N}_]*)|([-+*\/(),:])/uy;
    while (pattern.lastIndex < text.length) {
      const at = pattern.lastIndex;
      const m = pattern.exec(text);
      if (!m) {
        if (text[at] === '"') throw new Problem(line, 'this text starts with " but never ends. Add another " at the end of it.');
        if (text[at] === "=") throw new Problem(line, 'I don\'t use "=". To store something, write: set score to 5. To compare, write: if score is 5');
        if (text[at] === "<" || text[at] === ">") throw new Problem(line, `instead of "${text[at]}", write: if score is ${text[at] === "<" ? "less" : "more"} than 5`);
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

  // ---------- Understanding one line ----------

  class LineReader {
    constructor(words, line, program) {
      this.words = words; this.line = line; this.program = program; this.at = 0;
    }
    fail(message) { throw new Problem(this.line, message); }
    get next() { return this.words[this.at]; }
    get done() { return this.at >= this.words.length; }
    describe() { return this.done ? "the line ended" : `I found "${this.next.value}"`; }
    peekAt(ahead, ...values) {
      const w = this.words[this.at + ahead];
      return !!w && w.kind !== "text" && values.includes(w.value);
    }
    peek(...values) { return this.peekAt(0, ...values); }
    accept(...values) { return this.peek(...values) ? this.words[this.at++].value : null; }
    expect(value, example) {
      if (!this.accept(value)) this.fail(`I expected "${value}" but ${this.describe()}. Try: ${example}`);
    }
    choose(choices, example) {
      const found = this.accept(...choices);
      if (!found) {
        const hint = this.done ? "" : didYouMean(String(this.next.value), choices);
        this.fail(`I expected one of these: ${choices.join(", ")}, but ${this.describe()}.${hint}${example ? ` Try: ${example}` : ""}`);
      }
      return found;
    }
    isText() { return !this.done && this.next.kind === "text"; }
    text(example) {
      if (!this.isText()) this.fail(`I expected something in "quotes" but ${this.describe()}. Try: ${example}`);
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

    // Maths: + and - are done after * and /
    value() {
      let left = this.product(), op;
      while ((op = this.accept("+", "-"))) left = { is: "maths", op, left, right: this.product(), line: this.line };
      return left;
    }
    product() {
      let left = this.single(), op;
      while ((op = this.accept("*", "/"))) left = { is: "maths", op, left, right: this.single(), line: this.line };
      return left;
    }
    // "a and b and c", when we know how many there should be
    several(count, what) {
      const values = [];
      for (let i = 0; i < count; i++) {
        if (i && !this.accept("and")) this.fail(`${what} needs ${count} things, joined with "and".`);
        values.push(this.value());
      }
      return values;
    }
    single() {
      const { line } = this;
      if (this.accept("-")) return { is: "maths", op: "-", left: { is: "number", value: 0 }, right: this.single(), line };
      if (this.accept("(")) {
        const inside = this.value();
        if (!this.accept(")")) this.fail('there is a "(" without a matching ")".');
        return inside;
      }
      if (this.accept("yes")) return { is: "yesno", value: true };
      if (this.accept("no")) return { is: "yesno", value: false };
      if (this.accept("now")) return { is: "now" };
      if (this.accept("random")) {
        const example = "set dice to random number from 1 to 6";
        this.expect("number", example); this.expect("from", example);
        const low = this.value();
        this.expect("to", example);
        return { is: "random", low, high: this.value(), line };
      }
      if (this.peek("list") && this.peekAt(1, "of")) {
        this.at++;
        const example = 'set names to list of "Ana", "Bo"';
        this.expect("of", example);
        const items = [this.value()];
        while (this.accept(",")) items.push(this.value());
        return { is: "list", items, line };
      }
      if (this.accept("new")) {
        const example = 'new person with "Ana" and 30';
        const kind = this.name(example);
        const fields = this.program.kinds.get(kind);
        if (!fields) this.fail(`I don't know a kind called "${kind}".${didYouMean(kind, this.program.kinds.keys())} Describe it first: kind ${kind} has name and age`);
        this.expect("with", `new ${kind} with ${fields.join(" and ")}`);
        return { is: "new", kind, values: this.several(fields.length, `a new ${kind}`), line };
      }
      if (this.itemComesNext()) {
        this.at++;
        const at = this.whichItem();
        this.expect("of", "item 1 of names");
        return { is: "item", at, list: this.single(), line };
      }
      if (this.peek("music") && this.peekAt(1, "position", "length")) {
        this.at++;
        return { is: "music", what: this.choose(["position", "length"], "set done to music position") };
      }
      if (this.isText()) return this.template(this.words[this.at++].value);
      if (!this.done && this.next.kind === "number") return { is: "number", value: this.words[this.at++].value };
      if (!this.done && this.next.kind === "word") {
        const word = this.next.value;
        if (this.peekAt(1, "of")) {
          if (word in FUNCTIONS) {
            this.at += 2;
            const { takes } = FUNCTIONS[word];
            return { is: "call", name: word, builtin: true, values: this.several(takes.length, `"${word} of"`), line };
          }
          const action = this.program.actions.get(word);
          if (action) {
            this.at += 2;
            return { is: "call", name: word, values: this.several(action.length, `"${word}"`), line };
          }
          if (!RESERVED.has(word)) {
            this.at += 2;
            return { is: "field", field: word, of: this.single(), line };
          }
        }
        if (this.program.actions.get(word)?.length === 0) { this.at++; return { is: "call", name: word, values: [], line }; }
        if (!RESERVED.has(word)) { this.at++; return { is: "name", name: word, line }; }
      }
      this.fail(`I expected a number, a name, or something in "quotes" but ${this.describe()}.`);
    }
    // "item 2 of names" is one thing in a list, but "item" can also be a name: remove item from items
    itemComesNext() {
      const after = this.words[this.at + 1];
      if (!this.peek("item") || !after || after.kind === "text") return false;
      if (after.kind === "number") return true;
      if (after.kind === "symbol") return after.value === "(" || (after.value === "-" && this.words[this.at + 2]?.kind === "number" && this.words.slice(this.at + 3).some(w => w.value === "of"));
      return after.value === "random" || (!RESERVED.has(after.value) && !ACTIONS.includes(after.value) && this.words.slice(this.at + 2).some(w => w.kind === "word" && w.value === "of"));
    }
    // In "item i of names", "i of names" isn't a part of names. It's place i.
    whichItem() {
      const word = this.next?.value;
      const isPart = word in FUNCTIONS || this.program.actions.has(word) || [...this.program.kinds.values()].some(fields => fields.includes(word));
      if (this.next?.kind === "word" && this.peekAt(1, "of") && !isPart && !RESERVED.has(word)) { this.at++; return { is: "name", name: word, line: this.line }; }
      return this.value();
    }
    template(text) {
      const parts = text.split(/\{([^}]*)\}/).map((part, i) => {
        if (i % 2 === 0) return part;
        const inner = new LineReader(splitWords(part, this.line), this.line, this.program);
        const value = inner.value();
        inner.finish();
        return value;
      });
      return { is: "text", parts, line: this.line };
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
      const { line } = this;
      const how = this.accept("pressed", "tapped");
      if (how) {
        if (how === "tapped" && this.accept("button")) return { is: "tappedButton", label: this.text('if tapped button "Add" add 1 to score'), line };
        if (this.accept("mouse")) return { is: how, key: "mouse", line };
        if (how === "tapped" && !this.isText()) return { is: "tappedThing", thing: this.name('if tapped "w" say "Hi"'), line };
        const key = this.text(`if ${how} "w" move guy left at 200 speed`).toLowerCase();
        if (!KEYS.includes(key)) this.fail(`there is no key called "${key}".${didYouMean(key, KEYS)}`);
        return { is: how, key, line };
      }
      if (this.accept("allowed")) return { is: "allowed", what: this.choose(PERMISSIONS, "if allowed notifications"), line };
      if (this.peek("music") && this.peekAt(1, "is")) {
        this.at += 2;
        const not = !!this.accept("not");
        this.expect("playing", "if music is playing");
        return { is: "musicPlaying", not, line };
      }
      if (this.peekAt(1, "touches")) {
        const example = "if guy touches coin add 1 to score";
        const a = this.name(example);
        this.expect("touches", example);
        if (this.accept("edge")) return { is: "touchesEdge", a, line };
        if (this.accept("any")) {
          const each = this.name("if guy touches any coin in coins");
          this.expect("in", "if guy touches any coin in coins");
          return { is: "touchesAny", a, each, group: this.name("if guy touches any coin in coins"), line };
        }
        return { is: "touches", a, b: this.name(example), line };
      }
      if (this.peekAt(1, "is") && (this.peekAt(2, "landed") || (this.peekAt(2, "not") && this.peekAt(3, "landed")))) {
        const a = this.name("if guy is landed");
        this.at++;
        const not = !!this.accept("not");
        this.at++;
        return { is: "landed", a, not, line };
      }
      const left = this.value();
      if (this.accept("contains")) return { is: "contains", left, right: this.value(), line };
      if (!this.accept("is")) {
        if (left.is === "name" && (this.done || this.peek("and", "or"))) this.fail(`say what to check about ${left.name}. Try: if ${left.name} is yes`);
        this.fail(`I don't know what to check here: ${this.describe()}. You can write: if score is more than 5, if names contains "Bo", or if pressed "w"`);
      }
      if (this.accept("more")) { this.expect("than", "if score is more than 5"); return { is: "compare", op: ">", left, right: this.value(), line }; }
      if (this.accept("less")) { this.expect("than", "if score is less than 5"); return { is: "compare", op: "<", left, right: this.value(), line }; }
      if (this.accept("at")) {
        const op = this.choose(["least", "most"], "if score is at least 5") === "least" ? ">=" : "<=";
        return { is: "compare", op, left, right: this.value(), line };
      }
      return { is: "compare", op: this.accept("not") ? "!=" : "==", left, right: this.value(), line };
    }

    finish() {
      if (!this.done) this.fail(`I understood the start of this line, but not "${this.next.value}".`);
    }
  }

  // ---------- Understanding the whole program ----------

  function parse(source) {
    const program = { kinds: new Map(), actions: new Map() };
    // Phones like to type curly quotes. They mean the same thing.
    const lines = source.replace(/[“”„]/g, '"').split(/\r?\n/);
    const rows = [];
    const indentOf = raw => raw.match(/^\s*/)[0].replace(/\t/g, "    ").length;
    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i], line = i + 1;
      if (!raw.trim() || /^\s*note\b/i.test(raw)) continue;
      const native = raw.match(/^\s*in\s+([a-z]+)\s*:?\s*$/i);
      if (native) {
        // Lines under "in python" are Python, so they are kept exactly as written.
        const indent = indentOf(raw), code = [];
        while (i + 1 < lines.length && (!lines[i + 1].trim() || indentOf(lines[i + 1]) > indent)) code.push(lines[++i]);
        while (code.length && !code.at(-1).trim()) code.pop();
        const least = Math.min(...code.filter(c => c.trim()).map(c => c.match(/^\s*/)[0].length));
        rows.push({ line, indent, words: splitWords(raw, line), code: code.map(c => c.slice(least)) });
        continue;
      }
      const words = splitWords(raw, line);
      if (words.length) rows.push({ line, indent: indentOf(raw), words });
    }

    // "to" and "kind" can be used before the line that describes them.
    for (const row of rows) {
      const first = row.words[0];
      if (first.kind !== "word") continue;
      const r = new LineReader(row.words, row.line, program);
      if (r.accept("to")) {
        const example = 'to greet person';
        const gives = !!r.accept("find");
        const name = r.name(example);
        if (ACTIONS.includes(name)) r.fail(`I already know how to "${name}". Pick a different name.`);
        if (name in FUNCTIONS) r.fail(`"${name} of" already does something. Pick a different name.`);
        const inputs = [];
        if (gives ? r.accept("of") : !r.done && !r.peek(":")) do inputs.push(r.name(example)); while (r.accept("and"));
        r.accept(":");
        r.finish();
        if (program.actions.has(name) || program.kinds.has(name)) r.fail(`there is already something called "${name}".`);
        program.actions.set(name, inputs);
      } else if (r.accept("kind")) {
        const example = "kind person has name and age";
        const name = r.name(example);
        r.expect("has", example);
        const fields = [];
        do fields.push(r.name(example)); while (r.accept("and"));
        r.finish();
        if (program.actions.has(name) || program.kinds.has(name)) r.fail(`there is already something called "${name}".`);
        const clash = fields.find(f => f in FUNCTIONS || program.actions.has(f));
        if (clash) r.fail(`"${clash} of" already does something. Pick a different name for that part.`);
        if (new Set(fields).size !== fields.length) r.fail("each part needs its own name.");
        program.kinds.set(name, fields);
      }
    }

    let at = 0;

    // where: "top" at the left edge, "page" among the parts of a page, "do" among actions
    function block(indent, where) {
      const steps = [];
      while (at < rows.length && rows[at].indent >= indent) {
        const row = rows[at];
        if (row.indent > indent) throw new Problem(row.line, "this line has more space in front of it than the line above. Remove the extra spaces.");
        at++;
        const reader = new LineReader(row.words, row.line, program);
        reader.code = row.code;
        const made = step(reader, indent, where);
        reader.finish();
        made.line = row.line;
        steps.push(made);
      }
      return steps;
    }

    // What to do: either the rest of this line, or the indented lines below it.
    function body(reader, indent, where = "do") {
      reader.accept(",", ":", "then");
      if (!reader.done) return [Object.assign(step(reader, indent, where), { line: reader.line })];
      if (at < rows.length && rows[at].indent > indent) return block(rows[at].indent, where);
      reader.fail("I don't know what to do here. Finish the line, or put the actions underneath with spaces in front.");
    }
    function otherwise(indent, where) {
      const row = rows[at];
      if (!row || row.indent !== indent || row.words[0].kind !== "word" || row.words[0].value !== "otherwise") return [];
      at++;
      const reader = new LineReader(row.words, row.line, program);
      reader.accept("otherwise");
      const steps = body(reader, indent, where);
      reader.finish();
      return steps;
    }

    // "at 100, 200", "at random place" or "at guy"
    function spot(r, example) {
      if (r.accept("random")) { r.expect("place", example); return { random: true }; }
      const first = r.value();
      if (r.accept(",")) return { x: first, y: r.value() };
      if (first.is === "name") return { thing: first.name };
      r.fail(`I need two numbers: how far across and how far down. Try: ${example}`);
    }

    function create(r, indent, where) {
      if (where === "page") return part(r, indent);
      // "create page home" makes a page, but "create page as red square ..." makes a thing called page
      const what = word => r.peek(word) && !r.peekAt(1, "as", "from", ...COLOURS) && !!r.accept(word);
      if (r.accept("window")) {
        const example = 'create window "My Game" 640 by 400 in white';
        const title = r.text(example);
        if (r.done || r.peek("in")) r.fail(`how big should the window be? Try: create window "${title}" 640 by 400 in white`);
        const width = r.value(); r.expect("by", example);
        const height = r.value();
        if (r.done) r.fail('what colour should the window be? Add "in white", or another colour, to the end.');
        r.expect("in", example);
        return { do: "window", title, width, height, colour: r.choose(COLOURS, example) };
      }
      if (r.accept("app")) {
        const title = r.text('create app "Timer" in purple with bouncy motion');
        const example = `create app "${title}" in purple with bouncy motion`;
        if (!r.accept("in")) r.fail(`what colour should the app be? Try: ${example} (or "in wallpaper colours" to match the phone)`);
        const colour = r.choose([...COLOURS, "wallpaper"], example);
        if (colour === "wallpaper") r.accept("colours", "colors");
        if (!r.accept("with")) r.fail(`how should things move? Pick bouncy, calm or no motion. Try: ${example}`);
        const motion = r.choose(["bouncy", "calm", "no"], example);
        r.expect("motion", example);
        return { do: "app", title, colour, motion };
      }
      if (what("list")) return { do: "list", name: r.name("create list names") };
      if (what("page")) return { do: "page", name: r.name("create page home"), body: body(r, indent, "page") };
      if (what("popup")) return { do: "popup", name: r.name("create popup confirm"), body: body(r, indent, "page") };
      if (what("overlay")) return { do: "overlay", name: r.name("create overlay bubble"), body: body(r, indent, "page") };
      if (r.accept("tab")) {
        const example = 'create tab "Timer" with icon timer to home';
        const label = r.text(example);
        r.expect("with", example); r.expect("icon", example);
        const icon = r.choose(ICONS, example);
        r.expect("to", example);
        return { do: "tab", label, icon, page: r.name(example) };
      }
      const example = 'create guy from "guy.png" at 320, 200 size 48';
      if (r.peek(...COLOURS) && r.peekAt(1, ...SHAPES)) r.fail(`give it a name first. Try: create coin as ${r.next.value} ${r.words[r.at + 1].value} at 320, 200 size 48`);
      const name = r.name(example);
      const thing = { do: "thing", name };
      let look;
      if (r.accept("from") || r.isText()) { thing.picture = r.text(example); look = `from "${thing.picture}"`; }
      else if (r.accept("as") || r.peek(...COLOURS)) {
        thing.colour = r.choose(COLOURS, "create coin as yellow circle at 100, 100 size 30");
        thing.shape = r.choose(SHAPES, `create ${name} as ${thing.colour} circle at 100, 100 size 30`);
        look = `as ${thing.colour} ${thing.shape}`;
      } else r.fail(`what does ${name} look like? Try: create ${name} from "${name}.png" at 320, 200 size 48 or: create ${name} as yellow circle at 320, 200 size 48`);
      if (!r.accept("at")) r.fail(`where should ${name} start? Try: create ${name} ${look} at 320, 200 size 48`);
      thing.at = spot(r, `create ${name} ${look} at 320, 200 size 48`);
      if (!r.accept("size")) r.fail(`how big should ${name} be? Add "size 48" to the end of this line.`);
      thing.size = r.value();
      if (r.accept("by")) thing.tall = r.value();
      if (r.accept("in")) thing.group = r.name(`create ${name} ${look} at 320, 200 size 48 in ${name}s`);
      return thing;
    }

    // One piece of a page: create large text "Hello"
    function part(r, indent) {
      const kinds = ["title", "text", "button", "textbox", "switch", "slider", "choice", "card", "row", "ring", "bar", "picture", "line", "loading"];
      if (r.peek("text")) r.fail('how big should the text be? Pick small, medium, large or huge. Try: create medium text "Hello"');
      const size = r.accept(...TEXT_SIZES);
      if (size) {
        r.expect("text", `create ${size} text "Hello"`);
        return { do: "text", size, value: r.value() };
      }
      if (r.peek("button")) r.fail('what kind of button? Pick filled, tonal, outlined, plain or floating. Try: create filled button "Start"');
      const style = r.accept(...BUTTON_STYLES);
      if (style) {
        const example = `create ${style} button "Start" with icon play`;
        r.expect("button", example);
        const label = r.text(example);
        let icon = null;
        if (r.accept("with")) { r.expect("icon", example); icon = r.choose(ICONS, example); }
        return { do: "button", style, label, icon };
      }
      const kind = r.choose(kinds, 'create large text "Hello"');
      switch (kind) {
        case "title": return { do: kind, value: r.value() };
        case "loading": case "line": return { do: kind };
        case "picture": {
          const example = 'create picture "cat.png" size 200';
          const picture = r.value();
          if (!r.accept("size")) r.fail(`how big should the picture be? Try: ${example}`);
          return { do: kind, picture, size: r.value() };
        }
        case "textbox": case "switch": {
          const example = kind === "textbox" ? 'create textbox entry "What do you need?"' : 'create switch sound "Play a sound"';
          return { do: kind, name: r.name(example), label: r.text(example) };
        }
        case "slider": {
          const example = 'create slider minutes "Minutes" from 1 to 60';
          const name = r.name(example), label = r.text(example);
          r.expect("from", example);
          const from = r.value();
          r.expect("to", example);
          return { do: kind, name, label, from, to: r.value() };
        }
        case "choice": {
          const example = 'create choice size "Small", "Large"';
          const name = r.name('create choice colour "Red", "Blue"');
          const options = [r.text(example)];
          while (r.accept(",")) options.push(r.text(example));
          if (options.length < 2) r.fail('a choice needs at least two options. Try: create choice mood "Happy", "Sad"');
          return { do: kind, name, options };
        }
        case "ring": case "bar": {
          const example = kind === "ring" ? "create ring at left out of total size 280" : "create bar at done out of total";
          r.expect("at", example);
          const value = r.value();
          r.expect("out", example); r.expect("of", example);
          const total = r.value();
          if (kind === "bar") return { do: kind, value, total };
          if (!r.accept("size")) r.fail(`how big should the ring be? Try: ${example}`);
          const size = r.value();
          const inside = !r.done || (at < rows.length && rows[at].indent > indent) ? body(r, indent, "page") : [];
          return { do: kind, value, total, size, body: inside };
        }
        case "row": {
          const example = "create row in middle";
          let align = r.accept("spread");
          if (!align) {
            if (!r.accept("in")) r.fail(`where should things in the row go? Try: create row in middle, create row in left, or create row spread`);
            align = r.choose(["left", "middle", "right"], example);
          }
          return { do: kind, align, body: body(r, indent, "page") };
        }
        case "card": return { do: kind, body: body(r, indent, "page") };
      }
    }

    function step(r, indent, where) {
      const word = !r.done && r.next.kind === "word" ? r.next.value : null;
      if (word && program.actions.has(word)) {
        r.at++;
        const inputs = program.actions.get(word);
        return { do: "call", name: word, values: r.several(inputs.length, `"${word}"`) };
      }
      const action = r.accept(...ACTIONS);
      if (!action) {
        if (r.accept("otherwise")) r.fail('"otherwise" has to come right after an "if" or "try", lined up with it.');
        const found = String(r.next.value);
        const choices = [...ACTIONS, ...program.actions.keys()];
        r.fail(`I don't know how to "${found}".${didYouMean(found, choices) || ` If you want to teach me, write: to ${word && !RESERVED.has(word) ? word : "greet"}`}`);
      }
      const onlyTop = what => { if (where !== "top") r.fail(`"${what}" can't go inside something else. Move it to the left edge.`); };
      switch (action) {
        case "create": {
          const made = create(r, indent, where);
          if (["window", "app", "page", "popup", "overlay", "tab"].includes(made.do)) onlyTop(`create ${made.do}`);
          return made;
        }
        case "kind": {
          onlyTop("kind");
          const name = r.words[1].value;
          r.at = r.words.length;
          return { do: "kind", name, fields: program.kinds.get(name) };
        }
        case "to": {
          onlyTop("to");
          const gives = !!r.accept("find");
          const name = r.next.value;
          r.at = r.words.length;
          return { do: "define", name, gives, inputs: program.actions.get(name), body: body(r, indent) };
        }
        case "give":
          r.expect("back", "give back total");
          return { do: "give", value: r.value() };
        case "set": {
          const example = "set score to 0";
          if (r.peekAt(1, "of")) {
            const field = r.name(example);
            r.at++;
            const of = r.single();
            r.expect("to", `set ${field} of ${of.name ?? "guy"} to 5`);
            return { do: "setField", field, of, value: r.value() };
          }
          if (r.itemComesNext()) {
            r.at++;
            const place = r.whichItem();
            r.expect("of", "set item 1 of names to \"Ana\"");
            const list = r.name("set item 1 of names to \"Ana\"");
            r.expect("to", "set item 1 of names to \"Ana\"");
            return { do: "setItem", at: place, name: list, value: r.value() };
          }
          const name = r.name(example);
          r.expect("to", example);
          return { do: "set", name, value: r.value() };
        }
        case "add": case "subtract": {
          const link = action === "add" ? "to" : "from";
          const example = `${action} 1 ${link} score`;
          const value = r.value();
          r.expect(link, example);
          if (r.peekAt(1, "of")) {
            const field = r.name(example);
            r.at++;
            const of = r.single();
            return { do: "setField", field, of, value: { is: "maths", op: action === "add" ? "+" : "-", left: { is: "field", field, of, line: r.line }, right: value, line: r.line } };
          }
          return { do: action, value, name: r.name(example) };
        }
        case "sort": return { do: "sort", name: r.name("sort names") };
        case "remove": {
          if (!r.done && r.words.slice(r.at).some(w => w.kind === "word" && w.value === "from")) {
            const example = "remove item 1 from names";
            if (r.itemComesNext()) {
              r.at++;
              const place = r.value();
              r.expect("from", example);
              return { do: "removeAt", at: place, name: r.name(example) };
            }
            const value = r.value();
            r.expect("from", example);
            return { do: "take", value, name: r.name(example) };
          }
          return { do: "removeThing", name: r.name("remove coin") };
        }
        case "say": return { do: "say", value: r.value() };
        case "ask": {
          if (r.accept("permission")) {
            r.expect("for", "ask permission for notifications");
            return { do: "askPermission", what: r.choose(PERMISSIONS, "ask permission for notifications") };
          }
          const example = 'ask "What is your name?" into name';
          const question = r.value();
          r.expect("into", example);
          return { do: "ask", question, name: r.name(example) };
        }
        case "get": {
          const example = 'get "https://example.com" into page';
          const from = r.value();
          r.expect("into", example);
          return { do: "get", from, name: r.name('get "https://example.com" into answer') };
        }
        case "wait": {
          const seconds = r.value();
          if (!r.accept("second", "seconds")) r.fail(`I expected "seconds" but ${r.describe()}. Try: wait 2 seconds`);
          return { do: "wait", seconds };
        }
        case "if": {
          const check = r.condition();
          const next = where === "page" && check.is !== "tappedButton" ? "page" : "do";
          const then = body(r, indent, next);
          return { do: "if", check, then, otherwise: otherwise(indent, next) };
        }
        case "try": {
          const steps = body(r, indent);
          const failed = otherwise(indent, "do");
          if (!failed.length) r.fail('what should happen if it goes wrong? Add "otherwise" after it.');
          return { do: "try", body: steps, otherwise: failed };
        }
        case "repeat": {
          const count = r.value();
          r.expect("times", 'repeat 3 times say "Hi"');
          return { do: "repeat", count, body: body(r, indent) };
        }
        case "while": return { do: "while", check: r.condition(), body: body(r, indent) };
        case "for": {
          const example = "for each name in names";
          r.expect("each", example);
          const name = r.name(example);
          const inner = where === "page" ? "page" : "do";
          if (r.accept("from")) {
            const from = r.value();
            r.expect("to", "for each n from 1 to 10");
            return { do: "count", name, from, to: r.value(), body: body(r, indent, inner) };
          }
          r.expect("in", example);
          return { do: "each", name, list: r.value(), body: body(r, indent, inner) };
        }
        case "leave": r.expect("loop", "leave the loop"); return { do: "leave" };
        case "stop":
          if (r.accept("music")) return { do: "stopMusic" };
          if (r.accept("running")) { r.expect("in", "stop running in background"); r.expect("background", "stop running in background"); return { do: "background", on: false }; }
          return { do: "stop" };
        case "in": {
          const language = r.choose(LANGUAGES, "in python");
          if (!r.code?.length) r.fail(`put the ${language} code underneath, with spaces in front.`);
          return { do: "native", language, code: r.code };
        }
        case "remember": onlyTop("remember"); return { do: "remember", name: r.name("remember score") };
        case "every": {
          onlyTop("every");
          const seconds = r.value();
          if (!r.accept("second", "seconds")) r.fail(`I expected "seconds" but ${r.describe()}. Try: every 2 seconds add 1 to score`);
          return { do: "every", seconds, body: body(r, indent) };
        }
        case "always": onlyTop("always"); return { do: "always", body: body(r, indent) };

        // ----- Games -----
        case "move": {
          if (r.done || r.peek("to", "towards", "forward", ...DIRECTIONS)) r.fail(`move what? Try: move guy ${r.accept(...DIRECTIONS) ?? "left"} at 200 speed`);
          const name = r.name("move guy left at 200 speed");
          if (r.accept("to")) return { do: "moveTo", name, at: spot(r, `move ${name} to 100, 200`) };
          let way, target;
          if (r.accept("towards")) { way = "towards"; target = r.accept("mouse") ?? r.name(`move ${name} towards guy at 100 speed`); }
          else {
            way = r.accept("forward", ...DIRECTIONS);
            if (!way) r.fail(`I don't know where to move. Say left, right, up, down, forward, towards or to.${r.done ? "" : didYouMean(String(r.next.value), [...DIRECTIONS, "forward", "towards"])}`);
          }
          const example = `move ${name} ${way}${target ? " " + target : ""} at 200 speed`;
          if (r.accept("by")) return { do: "move", name, way, target, by: r.value() };
          if (!r.accept("at")) r.fail(`how fast should ${name} move? Try: ${example}`);
          const speed = r.value();
          r.expect("speed", example);
          return { do: "move", name, way, target, speed };
        }
        case "point": {
          const name = r.name("point guy towards coin");
          if (r.accept("towards")) return { do: "point", name, target: r.accept("mouse") ?? r.name(`point ${name} towards coin`) };
          return { do: "point", name, way: r.choose(DIRECTIONS, `point ${name} towards coin`) };
        }
        case "turn": {
          const name = r.name("turn guy right by 90");
          const way = r.choose(["left", "right"], `turn ${name} right by 90`);
          if (r.accept("by")) return { do: "turn", name, way, by: r.value() };
          if (!r.accept("at")) r.fail(`how far should ${name} turn? Try: turn ${name} ${way} by 90`);
          const speed = r.value();
          r.expect("speed", `turn ${name} ${way} at 180 speed`);
          return { do: "turn", name, way, speed };
        }
        case "keep": {
          const name = r.name("keep guy inside window");
          r.expect("inside", `keep ${name} inside window`); r.expect("window", `keep ${name} inside window`);
          return { do: "keep", name };
        }
        case "resize": {
          const name = r.name("resize guy to 100");
          r.expect("to", `resize ${name} to 100`);
          return { do: "resize", name, size: r.value(), tall: r.accept("by") ? r.value() : undefined };
        }
        case "drop": case "jump": {
          const unit = action === "drop" ? "gravity" : "speed", usual = action === "drop" ? 900 : 450;
          const name = r.name(`${action} guy at ${usual} ${unit}`);
          if (!r.accept("at")) r.fail(`how ${action === "drop" ? "strong is the pull" : "high should " + name + " jump"}? Try: ${action} ${name} at ${usual} ${unit}`);
          const value = r.value();
          r.expect(unit, `${action} ${name} at ${usual} ${unit}`);
          return { do: action, name, value };
        }
        case "land": {
          const name = r.name("land guy on floor");
          r.expect("on", `land ${name} on floor`);
          return { do: "land", name, on: r.accept("edge") ?? r.name(`land ${name} on floor`) };
        }
        case "show": {
          if (r.accept("overlay")) {
            const name = r.name("show overlay bubble at 40, 200");
            if (!r.accept("at")) r.fail(`where should it float? Try: show overlay ${name} at 40, 200`);
            const x = r.value();
            r.expect(",", `show overlay ${name} at 40, 200`);
            return { do: "showOverlay", name, x, y: r.value() };
          }
          const example = 'show "Score: {score}" at 20, 40 size 20 in black';
          const value = r.value();
          if (!r.accept("at")) r.fail(`where should the words go? Try: ${example}`);
          const place = spot(r, example);
          if (!r.accept("size")) r.fail(`how big should the words be? Try: ${example}`);
          const size = r.value();
          if (!r.accept("in")) r.fail(`what colour should the words be? Add "in black" to the end of this line.`);
          return { do: "show", value, at: place, size, colour: r.choose(COLOURS, example) };
        }

        // ----- Sound -----
        case "play": {
          const what = r.choose(["sound", "music"], 'play sound "bell.wav"');
          const file = r.value();
          if (what === "sound") return { do: "playSound", file };
          if (!r.accept("called")) r.fail('what is this music called? It shows on the lock screen. Try: play music "song.mp3" called "My song"');
          const title = r.value();
          return { do: "playMusic", file, title, again: !!r.accept("again") && !!(r.expect("and", 'play music "song.mp3" called "My song" again and again'), r.expect("again", 'play music "song.mp3" called "My song" again and again'), true) };
        }
        case "pause": r.expect("music", "pause music"); return { do: "pauseMusic" };
        case "resume": r.expect("music", "resume music"); return { do: "resumeMusic" };

        // ----- Apps -----
        case "use": {
          onlyTop("use");
          if (r.accept("icon")) return { do: "icon", icon: r.choose(ICONS, "use icon star") };
          const theme = r.choose(["light", "dark", "phone"], "use phone theme");
          r.expect("theme", `use ${theme} theme`);
          return { do: "use", theme };
        }
        case "go":
          if (r.accept("back")) return { do: "goBack" };
          if (r.accept("music")) { r.expect("to", "go music to 30"); return { do: "seekMusic", to: r.value() }; }
          r.expect("to", "go to home");
          return { do: "go", page: r.name("go to home") };
        case "open": case "close":
          r.expect("popup", `${action} popup confirm`);
          return { do: action, popup: r.name(`${action} popup confirm`) };
        case "hide": r.expect("overlay", "hide overlay bubble"); return { do: "hideOverlay", name: r.name("hide overlay bubble") };
        case "choose": {
          const what = r.choose(["music", "picture"], "choose music into song");
          r.expect("into", `choose ${what} into song`);
          return { do: "choose", what, name: r.name(`choose ${what} into song`) };
        }
        case "notify": {
          const example = 'notify "Timer" saying "Your tea is ready"';
          const title = r.value();
          r.expect("saying", example);
          return { do: "notify", title, text: r.value() };
        }
        case "vibrate": {
          r.expect("for", "vibrate for 1 seconds");
          const seconds = r.value();
          if (!r.accept("second", "seconds")) r.fail("how long? Try: vibrate for 1 seconds");
          return { do: "vibrate", seconds };
        }
        case "run": {
          if (r.accept("in")) {
            const example = 'run in background saying "Timer is running"';
            r.expect("background", example);
            if (!r.accept("saying")) r.fail(`Android shows a message while an app runs in the background. What should it say? Try: ${example}`);
            return { do: "background", on: true, text: r.value() };
          }
          const example = 'run "id" as root into answer';
          const command = r.value();
          r.expect("as", example); r.expect("root", example); r.expect("into", example);
          return { do: "rootRun", command, name: r.name(example) };
        }
      }
    }

    const steps = rows.length ? block(rows[0].indent, "top") : [];
    if (at < rows.length) throw new Problem(rows[at].line, "this line has less space in front of it than the first line. Line them up.");
    program.steps = steps;
    return program;
  }

  // Calls visit(step, parents) for every step, however deep.
  function eachStep(steps, visit, parents = []) {
    for (const s of steps) {
      visit(s, parents);
      for (const inner of [s.then, s.body, s.otherwise]) if (inner) eachStep(inner, visit, [...parents, s]);
    }
  }
  // Calls visit(value) for every value and check inside one step, but not inside the steps under it.
  function eachValue(part, visit) {
    if (!part || typeof part !== "object") return;
    if (Array.isArray(part)) { part.forEach(p => eachValue(p, visit)); return; }
    if (part.is) visit(part);
    for (const [key, inner] of Object.entries(part)) {
      if (!["then", "body", "otherwise", "code", "type"].includes(key)) eachValue(inner, visit);
    }
  }

  function kindOf(steps) {
    const found = {};
    eachStep(steps, s => {
      for (const kind of ["game", "app"]) if (ONLY[kind].includes(s.do) && !found[kind]) found[kind] = s;
    });
    // "app" on its own is the clearest sign of all.
    const app = steps.find(s => s.do === "app"), window = steps.find(s => s.do === "window");
    if (app && window) throw new Problem(window.line, "a program can be an app or a game, but not both. Remove one of them.");
    if (app || (found.app && !window && !found.game)) {
      if (!app) throw new Problem(found.app.line, 'this is for apps, so start your program with: create app "My App" in purple with bouncy motion');
      if (found.game) throw new Problem(found.game.line, "this is for games, and doesn't work in an app.");
      return "app";
    }
    if (window || found.game) {
      if (!window) throw new Problem(found.game.line, 'this is for games, so start your program with: create window "My Game" 640 by 400 in white');
      if (found.app) throw new Problem(found.app.line, "this is for apps, and doesn't work in a game.");
      return "game";
    }
    return "plain";
  }

  const api = { Problem, parse, kindOf, eachStep, eachValue, didYouMean, FUNCTIONS, ACTIONS, KEYS, COLOURS, LANGUAGES, RESERVED };
  if (typeof module !== "undefined") module.exports = api;
  else root.MeateoriteLanguage = api;
})(globalThis);
