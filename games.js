// Turns games into web pages (JavaScript) and LÖVE games (Lua).
(function (root) {
  "use strict";
  const node = typeof module !== "undefined";
  const T = node ? require("./translate.js") : root.MeateoriteTranslate;
  const { SafeJavaScript, Lua, runtime, check, Problem } = T;

  // Both languages call the same helpers with the same names, so they share this.
  const withGames = Base => class extends Base {
    at(at) {
      if (at.random) return "game.anywhere()";
      if (at.thing) return `game.where(${this.symbol(at.sym)})`;
      return `game.at(${this.value(at.x)}, ${this.value(at.y)})`;
    }
    field(v) {
      if (v.of.is === "mouse") return `game.mouse.${v.field}`;
      if (v.sym) return `game.look(${this.symbol(v.sym)}).${v.field}`;
      return super.field(v);
    }
    value(v) {
      if (v.is === "call" && v.builtin && v.values[0]?.group) return `game.count(${this.quote(v.values[0].name)})`;
      return super.value(v);
    }
    check(c) {
      const q = x => this.quote(x), s = x => this.symbol(x);
      switch (c.is) {
        case "pressed": return `game.pressed(${q(c.key)})`;
        case "tapped": return `game.tapped(${q(c.key)})`;
        case "tappedThing": return `game.tappedOn(${s(c.sym)})`;
        case "touches": return `game.touches(${s(c.a)}, ${s(c.b)})`;
        case "touchesEdge": return `game.touchesEdge(${s(c.a)})`;
        case "landed": return c.not ? this.not(`game.landed(${s(c.a)})`) : `game.landed(${s(c.a)})`;
      }
      return super.check(c);
    }
    step(s) {
      const v = x => this.value(x), q = x => this.quote(x), me = s.sym && this.symbol(s.sym);
      const call = (name, ...args) => this.line(`game.${name}(${args.join(", ")})`);
      switch (s.do) {
        case "window": return call("window", q(s.title), v(s.width), v(s.height), q(s.colour));
        case "thing": {
          const made = `game.thing(${[q(s.name), s.picture ? q(s.picture) : this.nothing, q(s.colour ?? ""), q(s.shape ?? ""), this.at(s.at), v(s.size), s.tall ? v(s.tall) : v(s.size), ...(s.group ? [q(s.group)] : [])].join(", ")})`;
          return this.line(`${s.group ? this.local + " " : ""}${me} = ${made}`);
        }
        case "removeThing": return call("remove", me);
        case "move": {
          const target = s.target ? (s.target === "mouse" ? "game.mouse" : this.symbol(s.targetSym)) : this.nothing;
          return s.speed ? call("move", me, q(s.way), target, v(s.speed)) : call("moveBy", me, q(s.way), target, v(s.by));
        }
        case "moveTo": return call("moveTo", me, this.at(s.at));
        case "point": return s.way ? call("point", me, q(s.way)) : call("pointAt", me, s.target === "mouse" ? "game.mouse" : this.symbol(s.targetSym));
        case "turn": return call(s.speed ? "turn" : "turnBy", me, q(s.way), v(s.speed ?? s.by));
        case "keep": return call("keep", me);
        case "resize": return call("resize", me, v(s.size), s.tall ? v(s.tall) : v(s.size));
        case "drop": return call("drop", me, v(s.value));
        case "jump": return call("jump", me, v(s.value));
        case "land": return call("land", me, s.on === "edge" ? q("edge") : s.onGroup ? q(s.onGroup) : this.symbol(s.onSym));
        case "show": return call("show", this.answer(this.shown(s.value)), this.answer(this.at(s.at)), this.answer(v(s.size)), q(s.colour));
        case "playSound": return call("sound", v(s.file));
        case "playMusic": return call("music", v(s.file), String(s.again));
        case "stopMusic": return call("stopMusic");
        case "setField": if (s.target.sym) return call("put", me ?? this.symbol(s.target.sym), q(s.field), v(s.value)); break;
        case "each": if (s.group) return this.loop(me, `game.group(${q(s.group)})`, s); break;
        case "if": if (s.check.is === "touchesAny") return this.loop(this.symbol(s.check.sym), `game.touchingAny(${this.symbol(s.check.a)}, ${q(s.check.group)})`, { ...s, body: s.then }); break;
      }
      return super.step(s);
    }
    rules() {
      return this.program.rules.flatMap(s => {
        if (s.do === "always") return this.call("game.always", [this.action(s.body)]);
        if (s.do === "every") return this.call("game.every", [[this.answer(this.value(s.seconds))], this.action(s.body)]);
        if (s.check.is === "touchesAny") {
          return this.call("game.whenTouching", [[this.answer(this.symbol(s.check.a))], [this.quote(s.check.group)], this.action(s.then, this.symbol(s.check.sym))]);
        }
        return this.call(s.keeps ? "game.during" : "game.when", [[this.answer(this.check(s.check))], this.action(s.then), this.action(s.otherwise)]);
      });
    }
    // name(first, function...) with each part a list of lines
    call(name, args) {
      const out = [`${name}(`];
      args.forEach((lines, i) => {
        out[out.length - 1] += lines[0];
        out.push(...lines.slice(1));
        out[out.length - 1] += i < args.length - 1 ? ", " : ")" + this.end;
      });
      return out;
    }
    get thingNames() { return [...this.program.things.values()].map(t => this.symbol(t)); }
    keysUsed() {
      const found = new Set();
      const { eachStep, eachValue } = node ? require("./language.js") : root.MeateoriteLanguage;
      eachStep(this.program.steps, s => eachValue(s, c => { if ((c.is === "pressed" || c.is === "tapped") && c.key !== "mouse") found.add(c.key); }));
      return [...found];
    }
  };

  // ---------- Web pages ----------

  class GameScript extends withGames(SafeJavaScript) {
    nothing = "null"; local = "const";
    answer(code) { return `() => ${code.startsWith("{") ? `(${code})` : code}`; }
    action(steps, input = "") { return [`(${input}) => {`, ...this.pad(this.steps(steps)), "}"]; }
    // Remember which line is running, so a problem can say where it was.
    steps(list) {
      const out = [];
      for (let i = 0; i < list.length; i++) {
        const group = [list[i]];
        while (list[i].do === "native" && list[i + 1]?.do === "native") group.push(list[++i]);
        out.push(`runtime.line = ${group[0].line};`, ...super.steps(group));
      }
      return out;
    }
    text() {
      const { program } = this;
      if (program.kind === "app") throw new Problem(program.steps.find(s => s.do === "app").line, "apps run on a phone, not on a web page.");
      const isGame = program.kind === "game";
      const setup = this.steps(program.setup);
      return ["(function () {", '"use strict";', runtime("base.js"), ...(isGame ? [runtime("game.js")] : []), "// ----- Your program -----", "",
        ...(isGame && this.thingNames.length ? [`let ${this.thingNames.join(", ")};`] : []), ...this.declarations(),
        ...this.block(`${isGame ? "" : "async "}function main() {`, [...setup, ...(isGame ? [...this.rules(), `game.start(${JSON.stringify(this.keysUsed())});`] : [])]), "",
        isGame ? "game.safely(main);" : "main().then(() => outside.finished(), problem => problem instanceof Stop ? outside.finished() : outside.problem(runtime.line, problem.message));", "})();"].join("\n");
    }
  }
  // JavaScript that a page with player.js can run
  const toScript = source => new GameScript(check(source)).text();

  // ---------- LÖVE ----------

  class GameLua extends withGames(Lua) {
    nothing = "nil"; local = "local";
    answer(code) { return `function() return ${code} end`; }
    action(steps, input = "") { return [`function(${input})`, ...this.pad(this.steps(steps)), "end"]; }
    text() {
      const { program } = this;
      if (program.kind !== "game") throw new Problem(1, 'only games can become LÖVE games. Start with: create window "My Game" 640 by 400 in white');
      const setup = this.steps(program.setup);
      const names = this.thingNames;
      return [runtime("base.lua"), runtime("game.lua"), "-- ----- Your program -----", "", ...(names.length ? [`local ${names.join(", ")}`] : []), ...this.declarations(),
        ...this.block("function love.load()", [...setup, ...this.rules()]), ""].join("\n");
    }
    settings() {
      const w = this.program.steps.find(s => s.do === "window");
      return `function love.conf(t)\n    t.window.title = ${this.quote(w.title)}\n    t.window.width = ${w.width.value}\n    t.window.height = ${w.height.value}\nend\n`;
    }
  }
  const toLove = source => { const lua = new GameLua(check(source)); return { "main.lua": lua.text(), "conf.lua": lua.settings() }; };

  // Sounds and pictures the program names, so they can be packed with it.
  function filesUsed(source) {
    return [...new Set([...source.matchAll(/"([^"{}\/]+\.(?:mp3|wav|ogg|png|jpe?g|webp))"/gi)].map(m => m[1]))];
  }

  const api = { toScript, toLove, filesUsed, GameScript };
  if (node) module.exports = api;
  else root.MeateoriteGames = api;
})(globalThis);
