// Checks that a program makes sense before it runs, and works out what every
// name holds (a number, text, a list...). The person never writes types; the
// translators need them for languages such as C++ and Kotlin.
(function (root) {
  "use strict";
  const L = typeof module !== "undefined" ? require("./language.js") : root.MeateoriteLanguage;
  const { Problem, eachStep, eachValue, didYouMean, FUNCTIONS } = L;

  const NUMBER = { k: "number" }, TEXT = { k: "text" }, YESNO = { k: "yesno" };
  const unknown = () => ({ k: "?" });
  const listOf = of => ({ k: "list", of });
  const real = t => { while (t.ref) t = t.ref; return t; };
  const describe = t => {
    t = real(t);
    return t.k === "number" ? "a number" : t.k === "text" ? "text" : t.k === "yesno" ? "yes or no"
      : t.k === "list" ? "a list" : t.k === "record" ? `a ${t.name}` : "something";
  };

  function check(source) {
    const program = L.parse(source);
    const { steps, kinds } = program;
    const kind = program.kind = L.kindOf(steps);

    // ---------- Working out types ----------

    function same(a, b) {
      a = real(a); b = real(b);
      if (a === b) return true;
      if (a.k === "?") { a.ref = b; return true; }
      if (b.k === "?") { b.ref = a; return true; }
      if (a.k !== b.k) return false;
      if (a.k === "list") return same(a.of, b.of);
      return a.k !== "record" || a.name === b.name;
    }
    function need(node, type, line, what) {
      if (!same(node.type, type)) throw new Problem(line, `${what} needs ${describe(type)}, but this is ${describe(node.type)}.`);
    }
    const later = []; // questions that can only be answered once more is known
    const record = name => ({ k: "record", name });
    program.fields = new Map([...kinds].map(([name, fields]) => [name, new Map(fields.map(f => [f, unknown()]))]));

    // ---------- Names ----------

    const globals = new Map(), things = new Map(), groups = new Map(), pages = new Map(), popups = new Map(), overlays = new Map();
    const functions = new Map(); // name -> { inputs: [symbol], gives, result, locals, step }
    let ids = new Map();
    const newId = name => {
      const n = (ids.get(name) ?? 0) + 1;
      ids.set(name, n);
      return n === 1 ? name : `${name}_${n}`;
    };
    const taken = (name, line, mine) => {
      const where = [[globals, "a stored value"], [things, "a thing on the screen"], [groups, "a group"], [functions, "an action"], [kinds, "a kind"]]
        .find(([map]) => map !== mine && map.has(name));
      if (where) throw new Problem(line, `"${name}" is already the name of ${where[1]}. Pick a different name for one of them.`);
    };
    const unique = (map, s, what) => {
      if (map.has(s.name)) throw new Problem(s.line, `there is already ${what} called "${s.name}".`);
      map.set(s.name, s);
    };

    const setters = s => ["set", "ask", "get", "rootRun", "choose", "list"].includes(s.do) ? [s.name] : [];
    eachStep(steps, (s, parents) => {
      const inAction = parents[0]?.do === "define";
      if (s.do === "thing") {
        if (s.group) { taken(s.group, s.line, groups); groups.set(s.group, s); }
        else { taken(s.name, s.line, things); things.set(s.name, { is: "thing", name: s.name, id: s.name }); }
      }
      if (!inAction) for (const name of setters(s)) {
        taken(name, s.line, globals);
        if (!globals.has(name)) globals.set(name, { is: "global", name, id: name, type: unknown() });
      }
      if (s.do === "page") unique(pages, s, "a page");
      if (s.do === "popup") unique(popups, s, "a popup");
      if (s.do === "overlay") unique(overlays, s, "an overlay");
    });
    for (const s of steps.filter(s => s.do === "define")) {
      taken(s.name, s.line, functions);
      functions.set(s.name, {
        step: s, name: s.name, gives: s.gives, result: unknown(), locals: new Map(),
        inputs: s.inputs.map(name => ({ is: "input", name, id: name, type: unknown() })),
      });
      if (new Set(s.inputs).size !== s.inputs.length) throw new Problem(s.line, "each input needs its own name.");
      for (const name of s.inputs) taken(name, s.line);
    }
    for (const s of steps.filter(s => s.do === "thing" && s.group)) if (things.has(s.name)) throw new Problem(s.line, `"${s.name}" is already a thing on its own. Pick a different name.`);
    for (const name of globals.keys()) ids.set(name, 1);
    for (const name of things.keys()) ids.set(name, 1);

    // ctx: { fn, scope: Map of extra names, assigned: Set, moving, at }
    const inner = ctx => ({ ...ctx, scope: new Map(ctx.scope) });

    function find(name, ctx) {
      return ctx.scope.get(name) ?? ctx.fn?.locals.get(name) ?? globals.get(name) ?? things.get(name);
    }
    function allNames(ctx) {
      return [...ctx.scope.keys(), ...(ctx.fn?.locals.keys() ?? []), ...globals.keys(), ...things.keys()];
    }
    function valueName(name, line, ctx) {
      const sym = find(name, ctx);
      if (!sym) {
        if (groups.has(name)) throw new Problem(line, `"${name}" is a group of things. You can write: for each ${groups.get(name).name} in ${name}`);
        if (name in FUNCTIONS) throw new Problem(line, `"${name}" needs "of" after it. Try: ${FUNCTIONS[name].example}`);
        throw new Problem(line, `I don't know what "${name}" is.${didYouMean(name, allNames(ctx)) || ` Give it a value first: set ${name} to 0`}`);
      }
      if (sym.is === "thing") throw new Problem(line, `"${name}" is a thing on the screen, so it isn't a number or text. You can write: x of ${name}`);
      if ((sym.is === "global" || sym.is === "local") && !ctx.assigned.has(name)) {
        throw new Problem(line, `"${name}" might not have a value yet. ${kind === "plain" ? "Set it" : "Set it at the left edge"} before this line: set ${name} to 0`);
      }
      return sym;
    }
    function thingName(name, line, ctx) {
      const sym = find(name, ctx);
      if (sym?.is === "thing") return sym;
      if (sym) throw new Problem(line, `"${name}" is a stored value, not a thing on the screen.`);
      if (groups.has(name)) throw new Problem(line, `"${name}" is a whole group. Try: for each ${groups.get(name).name} in ${name}`);
      const names = [...ctx.scope.values(), ...things.values()].filter(s => s.is === "thing").map(s => s.name);
      throw new Problem(line, `I don't know what "${name}" is.${didYouMean(name, names) || ` You can make it first with: create ${name} from "${name}.png" at 320, 200 size 48`}`);
    }

    // ---------- Values ----------

    function value(v, ctx, line = v.line) {
      v.line ??= line;
      line = v.line;
      const number = (node, what) => { value(node, ctx, line); need(node, NUMBER, line, what); };
      switch (v.is) {
        case "number": v.type = NUMBER; break;
        case "yesno": v.type = YESNO; break;
        case "now": v.type = NUMBER; break;
        case "text":
          v.type = TEXT;
          v.parts.forEach(p => { if (typeof p !== "string") { value(p, ctx, line); showable(p, line); } });
          break;
        case "name": v.sym = valueName(v.name, line, ctx); v.type = v.sym.type; break;
        case "random": number(v.low, "a random number"); number(v.high, "a random number"); v.type = NUMBER; break;
        case "maths":
          for (const side of [v.left, v.right]) {
            value(side, ctx, line);
            if (real(side.type).k === "text") throw new Problem(line, `"${v.op}" is for numbers, but this is text. To join text, write: "{first} {second}"`);
            need(side, NUMBER, line, `"${v.op}"`);
          }
          v.type = NUMBER;
          break;
        case "list": {
          const of = unknown();
          for (const item of v.items) {
            value(item, ctx, line);
            if (!same(item.type, of)) throw new Problem(line, `everything in a list has to be the same sort of thing, but this has ${describe(of)} and ${describe(item.type)}.`);
          }
          v.type = listOf(of);
          break;
        }
        case "item": {
          number(v.at, '"item"');
          value(v.list, ctx, line);
          const of = unknown();
          need(v.list, listOf(of), line, '"item"');
          v.type = of;
          break;
        }
        case "new": {
          const fields = [...program.fields.get(v.kind).entries()];
          v.values.forEach((x, i) => { value(x, ctx, line); need(x, fields[i][1], line, `the ${fields[i][0]} of a ${v.kind}`); });
          v.type = record(v.kind);
          break;
        }
        case "field": field(v, ctx, line); break;
        case "call": call(v, ctx, line, true); break;
        case "music":
          if (kind !== "app") throw new Problem(line, `"music ${v.what}" only works in apps.`);
          v.type = NUMBER;
          break;
      }
      return v.type;
    }
    function showable(node, line) {
      later.push(() => {
        const t = real(node.type);
        if (t.k === "?") return false;
        if (t.k === "record") throw new Problem(line, `this is a whole ${t.name}. Pick one part of it, like: {${[...program.fields.get(t.name).keys()][0]} of ${node.name ?? "it"}}`);
        if (t.k === "list" && ["list", "record"].includes(real(t.of).k)) throw new Problem(line, "this list is too complicated to show all at once. Use: for each");
        return true;
      });
    }
    const owners = field => [...program.fields].filter(([, fields]) => fields.has(field)).map(([name]) => name);
    function field(v, ctx, line) {
      const isThing = v.of.is === "name" && (v.of.name === "mouse" || find(v.of.name, ctx)?.is === "thing" || !owners(v.field).length);
      if ((v.field === "x" || v.field === "y") && isThing) {
        if (v.of.name === "mouse") v.of = { is: "mouse" }; else v.sym = thingName(v.of.name, line, ctx);
        v.type = NUMBER;
        if (kind !== "game") throw new Problem(line, `"${v.field} of" is for games.`);
        return;
      }
      value(v.of, ctx, line);
      v.type = unknown();
      const having = owners(v.field);
      if (!having.length) {
        const all = [...program.fields.values()].flatMap(f => [...f.keys()]);
        throw new Problem(line, `nothing has a "${v.field}".${didYouMean(v.field, [...all, ...Object.keys(FUNCTIONS), ...functions.keys()]) || ` You can describe it: kind person has ${v.field}`}`);
      }
      later.push(() => {
        let t = real(v.of.type);
        if (t.k === "?") {
          if (having.length > 1) return false;
          same(t, record(having[0]));
          t = real(t);
        }
        if (t.k !== "record" || !program.fields.get(t.name).has(v.field)) throw new Problem(line, `this is ${describe(t)}, and that has no "${v.field}".`);
        same(v.type, program.fields.get(t.name).get(v.field));
        return true;
      });
    }
    function call(v, ctx, line, wantsAnswer) {
      if (v.builtin) {
        const f = FUNCTIONS[v.name];
        v.values.forEach((x, i) => {
          const takes = f.takes[i];
          if (v.name === "length" && x.is === "name" && groups.has(x.name) && !find(x.name, ctx)) { x.group = true; x.type = listOf(NUMBER); return; }
          value(x, ctx, line);
          if (takes === "number") need(x, NUMBER, line, `"${v.name} of"`);
          else if (takes === "text") need(x, TEXT, line, `"${v.name} of"`);
          else if (takes === "listOfText") need(x, listOf(TEXT), line, `"${v.name} of"`);
          else later.push(() => {
            const { k } = real(x.type);
            if (k === "?") return false;
            if (k !== "text" && k !== "list") throw new Problem(line, `"${v.name} of" needs text or a list, but this is ${describe(x.type)}.`);
            return true;
          });
        });
        v.type = { number: NUMBER, text: TEXT, listOfText: listOf(TEXT) }[f.gives];
        return;
      }
      const f = v.fn = functions.get(v.name);
      if (wantsAnswer && !f.gives) throw new Problem(line, `"${v.name}" does something, but it doesn't give anything back. To make it give an answer, start it with: to find ${v.name}`);
      if (!wantsAnswer && f.gives) throw new Problem(line, `"${v.name}" finds an answer, so do something with it. Try: set answer to ${v.name}${f.inputs.length ? " of ..." : ""}`);
      v.values.forEach((x, i) => { value(x, ctx, line); need(x, f.inputs[i].type, line, `the ${f.inputs[i].name} of "${v.name}"`); });
      v.type = f.result;
    }

    // ---------- Checks after "if" ----------

    const usesKeys = c => ["pressed", "tapped", "tappedThing"].includes(c.is) || ((c.is === "and" || c.is === "or") && (usesKeys(c.left) || usesKeys(c.right)));

    function condition(c, ctx) {
      const { line } = c;
      const only = (where, example) => { if (kind !== where) throw new Problem(line, `this check is only for ${where}s.${example ? ` Here, try: ${example}` : ""}`); };
      switch (c.is) {
        case "and": case "or": condition(c.left, ctx); condition(c.right, ctx); return;
        case "pressed": only("game", kind === "app" ? 'if tapped button "Start"' : ""); return;
        case "tapped": only("game", kind === "app" ? `if tapped button "Start"` : ""); return;
        case "tappedThing": only("game"); c.sym = thingName(c.thing, line, ctx); return;
        case "touches": only("game"); c.a = thingName(c.a, line, ctx); c.b = thingName(c.b, line, ctx); return;
        case "touchesEdge": only("game"); c.a = thingName(c.a, line, ctx); return;
        case "landed": only("game"); c.a = thingName(c.a, line, ctx); return;
        case "touchesAny": throw new Problem(line, '"touches any" has to be the only thing after "if".');
        case "tappedButton": throw new Problem(line, kind === "app" ? '"tapped button" has to be the only thing after "if", at the left edge or in a page.' : "buttons are only for apps.");
        case "musicPlaying": case "allowed": only("app"); return;
        case "contains":
          value(c.left, ctx, line); value(c.right, ctx, line);
          later.push(() => {
            const t = real(c.left.type);
            if (t.k === "?") return false;
            if (t.k === "list") { need(c.right, t.of, line, '"contains"'); comparable(c.right, line); }
            else if (t.k === "text") need(c.right, TEXT, line, '"contains"');
            else throw new Problem(line, `"contains" works with text or a list, but this is ${describe(t)}.`);
            return true;
          });
          return;
        case "compare":
          value(c.left, ctx, line); value(c.right, ctx, line);
          if (c.op === "==" || c.op === "!=") {
            if (!same(c.left.type, c.right.type)) throw new Problem(line, `one side is ${describe(c.left.type)} and the other is ${describe(c.right.type)}, so they can never be the same.`);
            comparable(c.left, line);
          } else {
            need(c.left, NUMBER, line, '"more" and "less"'); need(c.right, NUMBER, line, '"more" and "less"');
          }
      }
    }
    function comparable(node, line) {
      later.push(() => {
        const t = real(node.type);
        if (t.k === "?") return false;
        if (t.k === "list" || t.k === "record") throw new Problem(line, `I can only compare numbers, text, and yes or no. This is ${describe(t)}.`);
        return true;
      });
    }

    // ---------- Steps ----------

    const speedProblem = (s, way) => new Problem(s.line, `moving at a speed takes time, so it has to keep happening. Write: always ${way}, or put it under: if pressed "w"`);
    const anywhere = new Set(["kind", "define"]);

    function store(s, name, type, ctx) {
      let sym = ctx.scope.get(name);
      if (sym) throw new Problem(s.line, `"${name}" can't be changed here, because it belongs to the ${sym.is === "input" ? "action" : "loop"} around it. Use a different name.`);
      if (ctx.fn && !globals.has(name)) {
        if (things.has(name) || functions.has(name)) taken(name, s.line);
        if (!ctx.fn.locals.has(name)) ctx.fn.locals.set(name, { is: "local", name, id: name, type: unknown() });
        sym = ctx.fn.locals.get(name);
      } else sym = globals.get(name);
      if (!same(sym.type, type)) throw new Problem(s.line, `"${name}" holds ${describe(sym.type)} somewhere else, so it can't hold ${describe(type)} here.`);
      ctx.assigned.add(name);
      s.sym = sym;
    }
    function listName(s, ctx) {
      s.sym = valueName(s.name, s.line, ctx);
      const of = unknown();
      if (!same(s.sym.type, listOf(of))) throw new Problem(s.line, `"${s.name}" is ${describe(s.sym.type)}, not a list.`);
      return of;
    }
    function bind(ctx, name, sym, line) {
      if (find(name, ctx) || functions.has(name) || kinds.has(name)) throw new Problem(line, `"${name}" is already in use, so pick a different name for this loop.`);
      sym.id = newId(name);
      const next = inner(ctx);
      next.scope.set(name, sym);
      return next;
    }
    function place(at, s, ctx) {
      if (at.random) return;
      if (at.thing) { at.sym = thingName(at.thing, s.line, ctx); return; }
      for (const v of [at.x, at.y]) { value(v, ctx, s.line); need(v, NUMBER, s.line, "a place"); }
    }

    // Runs through steps in order. ctx.assigned grows as names get values.
    function run(list, ctx) {
      for (const s of list) step(s, ctx);
    }
    function branch(list, ctx, extra = ctx) {
      const next = inner(extra);
      next.assigned = new Set(ctx.assigned);
      run(list, next);
      return next.assigned;
    }
    const merge = (ctx, a, b) => { for (const n of a) if (b.has(n)) ctx.assigned.add(n); };

    function step(s, ctx) {
      const { line } = s;
      const number = (v, what) => { value(v, ctx, line); need(v, NUMBER, line, what); };
      const text = (v, what) => { value(v, ctx, line); need(v, TEXT, line, what); };
      const thing = () => { s.sym = thingName(s.name, line, ctx); };
      if (ctx.noWaiting && ["wait", "ask", "get"].includes(s.do) && kind === "game") throw new Problem(line, `a game can't stop to "${s.do}", because everything would freeze. ${s.do === "wait" ? "Try: every 2 seconds" : ""}`);
      switch (s.do) {
        case "kind": case "define": case "native": case "leave": case "stop": case "goBack": case "loop":
          if (s.do === "leave" && !ctx.loop) throw new Problem(line, '"leave the loop" has to be inside repeat, while or for each.');
          return;
        case "set": value(s.value, ctx, line); store(s, s.name, s.value.type, ctx); return;
        case "list": store(s, s.name, listOf(unknown()), ctx); return;
        case "setField": {
          const target = { is: "field", field: s.field, of: s.of, line };
          value(target, ctx, line);
          s.target = target;
          value(s.value, ctx, line); need(s.value, target.type, line, `the ${s.field}`);
          return;
        }
        case "setItem": {
          number(s.at, '"item"');
          const of = listName(s, ctx);
          value(s.value, ctx, line); need(s.value, of, line, `"${s.name}"`);
          return;
        }
        case "add": case "subtract": {
          value(s.value, ctx, line);
          s.sym = valueName(s.name, line, ctx);
          if (["input", "loop"].includes(s.sym.is)) {
            later.push(() => {
              if (real(s.sym.type).k === "?") return false;
              if (real(s.sym.type).k !== "list") throw new Problem(line, `"${s.name}" can't be changed here. Store it under a new name first: set total to ${s.name}`);
              return true;
            });
          }
          later.push(lastTry => {
            const { k } = real(s.sym.type);
            if (k === "?" && !lastTry) return false;
            if (k === "list" && s.do === "add") need(s.value, real(s.sym.type).of, line, `"${s.name}"`);
            else if (k === "list") throw new Problem(line, `"${s.name}" is a list. Try: remove ... from ${s.name}`);
            else {
              if (!same(s.sym.type, NUMBER)) throw new Problem(line, `"${s.name}" holds ${describe(s.sym.type)}, so I can't ${s.do} a number. ${k === "text" ? `Try: set ${s.name} to "{${s.name}} more"` : ""}`);
              need(s.value, NUMBER, line, `"${s.do}"`);
            }
            return true;
          });
          return;
        }
        case "take": { value(s.value, ctx, line); need(s.value, listName(s, ctx), line, `"${s.name}"`); comparableOrRecord(s.value, line); return; }
        case "removeAt": number(s.at, '"item"'); listName(s, ctx); return;
        case "sort": {
          const of = listName(s, ctx);
          later.push(() => {
            if (real(of).k === "?") return false;
            if (!["number", "text"].includes(real(of).k)) throw new Problem(line, "I can only sort numbers or text.");
            return true;
          });
          return;
        }
        case "say": value(s.value, ctx, line); showable(s.value, line); return;
        case "ask":
          if (kind === "app") throw new Problem(line, 'in an app, ask with a textbox: create textbox entry "What is your name?"');
          text(s.question, '"ask"'); store(s, s.name, TEXT, ctx); return;
        case "get": text(s.from, '"get"'); store(s, s.name, TEXT, ctx); return;
        case "wait": number(s.seconds, '"wait"'); return;
        case "call": call(s, ctx, line, false); return;
        case "give":
          if (!ctx.fn?.gives) throw new Problem(line, '"give back" only works in an action that starts with: to find');
          value(s.value, ctx, line);
          need(s.value, ctx.fn.result, line, `"${ctx.fn.name}"`);
          return;
        case "if": {
          if (s.check.is === "touchesAny") { touchesAny(s, ctx); return; }
          condition(s.check, ctx);
          const a = branch(s.then, ctx), b = branch(s.otherwise, ctx);
          merge(ctx, returns(s.then) ? b : a, returns(s.otherwise) ? a : b);
          return;
        }
        case "try": {
          const a = branch(s.body, ctx), b = branch(s.otherwise, ctx);
          merge(ctx, a, returns(s.otherwise) ? a : b);
          return;
        }
        case "repeat": number(s.count, '"repeat"'); branch(s.body, ctx, { ...ctx, loop: true }); s.id = newId("turn"); return;
        case "while": condition(s.check, ctx); branch(s.body, ctx, { ...ctx, loop: true }); return;
        case "count": {
          number(s.from, "counting"); number(s.to, "counting");
          s.sym = { is: "loop", name: s.name, type: NUMBER };
          branch(s.body, ctx, { ...bind(ctx, s.name, s.sym, line), loop: true });
          return;
        }
        case "each": {
          if (s.list.is === "name" && groups.has(s.list.name) && !find(s.list.name, ctx)) {
            s.group = s.list.name;
            s.sym = { is: "thing", name: s.name };
          } else {
            const of = unknown();
            value(s.list, ctx, line); need(s.list, listOf(of), line, '"for each"');
            s.sym = { is: "loop", name: s.name, type: of };
          }
          branch(s.body, ctx, { ...bind(ctx, s.name, s.sym, line), loop: true });
          return;
        }

        // ----- Games -----
        case "window":
          for (const v of [s.width, s.height]) if (v.is !== "number" || v.value < 50 || v.value > 4000) throw new Problem(line, "the window size has to be two plain numbers from 50 to 4000.");
          return;
        case "thing":
          place(s.at, s, ctx); number(s.size, "the size"); if (s.tall) number(s.tall, "the size");
          if (s.group) { s.sym = { is: "thing", name: s.name, id: newId(s.name) }; ctx.scope.set(s.name, s.sym); }
          else s.sym = things.get(s.name);
          return;
        case "removeThing": thing(); return;
        case "move":
          thing();
          if (s.target && s.target !== "mouse") s.targetSym = thingName(s.target, line, ctx);
          number(s.by ?? s.speed, "moving");
          if (s.speed && !ctx.moving) throw speedProblem(s, `move ${s.name} ${s.way}${s.target ? " " + s.target : ""} at 200 speed`);
          return;
        case "moveTo": thing(); place(s.at, s, ctx); return;
        case "point": thing(); if (s.target && s.target !== "mouse") s.targetSym = thingName(s.target, line, ctx); return;
        case "turn":
          thing(); number(s.by ?? s.speed, "turning");
          if (s.speed && !ctx.moving) throw speedProblem(s, `turn ${s.name} ${s.way} at 180 speed`);
          return;
        case "keep": thing(); return;
        case "resize": thing(); number(s.size, "the size"); if (s.tall) number(s.tall, "the size"); return;
        case "drop": case "jump": thing(); number(s.value, `"${s.do}"`); return;
        case "land":
          thing();
          if (s.on !== "edge") { if (groups.has(s.on)) s.onGroup = s.on; else s.onSym = thingName(s.on, line, ctx); }
          return;
        case "show":
          if (ctx.at !== "setup") throw new Problem(line, '"show" keeps words on the screen the whole time, so it goes at the left edge.');
          value(s.value, ctx, line); showable(s.value, line); place(s.at, s, ctx); number(s.size, "the size");
          return;

        // ----- Sound -----
        case "playSound": case "playMusic": case "stopMusic":
          if (kind === "plain") throw new Problem(line, "sound works in games and apps.");
          if (s.file) text(s.file, '"play"');
          if (s.title) text(s.title, "the name of the music");
          return;

        // ----- Apps -----
        case "pauseMusic": case "resumeMusic": return;
        case "seekMusic": number(s.to, '"go music to"'); return;
        case "go": known(pages, s.page, line, "page"); return;
        case "open": case "close": known(popups, s.popup, line, "popup"); return;
        case "showOverlay": number(s.x, "a place"); number(s.y, "a place");
        // falls through
        case "hideOverlay": known(overlays, s.name, line, "overlay"); return;
        case "choose": store(s, s.name, TEXT, ctx); return;
        case "notify": text(s.title, '"notify"'); text(s.text, '"notify"'); return;
        case "vibrate": number(s.seconds, '"vibrate"'); return;
        case "askPermission": return;
        case "background": if (s.on) text(s.text, '"run in background"'); return;
        case "rootRun": text(s.command, '"run"'); store(s, s.name, TEXT, ctx); return;
        case "every": case "always": throw new Problem(line, `"${s.do}" only works in games and apps.`);
        case "app": case "use": case "icon": case "page": case "popup": case "overlay": case "tab": case "remember": return;
      }
      throw new Problem(line, `"${s.do}" belongs in a page of an app.`);
    }
    function comparableOrRecord(node, line) {
      later.push(() => {
        const { k } = real(node.type);
        if (k === "?") return false;
        if (k === "list") throw new Problem(line, "I can't remove a whole list from a list.");
        return true;
      });
    }
    function known(map, name, line, what) {
      if (!map.has(name)) throw new Problem(line, `there is no ${what} called "${name}".${didYouMean(name, map.keys()) || ` Make it with: create ${what} ${name}`}`);
    }
    function touchesAny(s, ctx) {
      const c = s.check;
      if (kind !== "game") throw new Problem(c.line, "this check is only for games.");
      if (s.otherwise.length) throw new Problem(s.line, '"otherwise" doesn\'t work with "touches any".');
      c.a = thingName(c.a, c.line, ctx);
      known(groups, c.group, c.line, "group");
      c.sym = { is: "thing", name: c.each };
      branch(s.then, ctx, bind(ctx, c.each, c.sym, c.line));
    }

    // Does this list of steps always finish with "give back"?
    function returns(list) {
      const last = list.at(-1);
      if (!last) return false;
      if (last.do === "give" || last.do === "stop" || last.do === "leave") return true;
      return (last.do === "if" || last.do === "try") && returns(last.then ?? last.body) && returns(last.otherwise);
    }

    // ---------- Pages ----------

    const isRule = s => s.do === "if" && s.check.is === "tappedButton";
    const buttons = [], rules = [];

    function parts(list, ctx, outer) {
      const mine = list.filter(isRule);
      rules.push(...mine);
      const near = [...mine, ...outer];
      for (const s of list) {
        const { line } = s;
        const number = (v, what) => { value(v, ctx, line); need(v, NUMBER, line, what); };
        const holds = (type, start) => {
          const sym = globals.get(s.name);
          if (!sym || !ctx.assigned.has(s.name)) throw new Problem(line, `what should ${s.name} start as? Add this at the left edge: set ${s.name} to ${start}`);
          if (!same(sym.type, type)) throw new Problem(line, `a ${s.do} holds ${describe(type)}, but "${s.name}" holds ${describe(sym.type)}.`);
          s.sym = sym;
        };
        if (isRule(s)) {
          if (s.otherwise.length) throw new Problem(line, '"otherwise" doesn\'t work with a button.');
          branch(s.then, ctx, { ...ctx, at: "tap" });
          continue;
        }
        switch (s.do) {
          case "title": case "text": value(s.value, ctx, line); showable(s.value, line); break;
          case "button":
            buttons.push(s);
            s.rules = near.filter(r => r.check.label === s.label);
            if (!s.rules.length) throw new Problem(line, `the button "${s.label}" doesn't do anything yet. Add: if tapped button "${s.label}" say "Hello"`);
            break;
          case "textbox": holds(TEXT, '""'); break;
          case "switch": holds(YESNO, "no"); break;
          case "slider": number(s.from, "a slider"); number(s.to, "a slider"); holds(NUMBER, s.from.value ?? 1); break;
          case "choice": holds(TEXT, `"${s.options[0]}"`); break;
          case "picture": value(s.picture, ctx, line); need(s.picture, TEXT, line, "a picture"); number(s.size, "the size"); break;
          case "ring": number(s.size, "the size");
          // falls through
          case "bar": number(s.value, `a ${s.do}`); number(s.total, `a ${s.do}`); if (s.body) parts(s.body, ctx, near); break;
          case "row": case "card": parts(s.body, ctx, near); break;
          case "line": case "loading": break;
          case "if": condition(s.check, ctx); parts(s.then, ctx, near); parts(s.otherwise, ctx, near); break;
          case "each": case "count": {
            if (s.do === "each") {
              const of = unknown();
              value(s.list, ctx, line); need(s.list, listOf(of), line, '"for each"');
              s.sym = { is: "loop", name: s.name, type: of };
            } else {
              number(s.from, "counting"); number(s.to, "counting");
              s.sym = { is: "loop", name: s.name, type: NUMBER };
            }
            parts(s.body, bind(ctx, s.name, s.sym, line), near);
            break;
          }
          default: throw new Problem(line, `this is an action, so it needs to know when. Put it under something like: if tapped button "Start"`);
        }
      }
    }

    // ---------- Going through the program ----------

    const live = kind !== "plain"; // games and apps keep running, so some lines are rules
    const isLive = s => live && (["every", "always", "page", "popup", "overlay"].includes(s.do) || s.do === "if");
    const setup = { fn: null, scope: new Map(), assigned: new Set(), moving: false, at: "setup", loop: false, noWaiting: true };
    program.setup = steps.filter(s => !isLive(s) && !anywhere.has(s.do));
    program.rules = steps.filter(isLive);

    const first = program.setup[0];
    if (kind === "game" && first?.do !== "window") throw new Problem(steps.find(s => s.do === "window").line, "create the window first, before everything else.");
    if (kind === "app") {
      const app = steps.find(s => s.do === "app");
      if (!steps.some(s => s.do === "use")) throw new Problem(app.line, 'should the app be light or dark? Add under this line: use phone theme (or light, or dark)');
      if (!steps.some(s => s.do === "icon")) throw new Problem(app.line, 'what picture should the app have on the home screen? Add under this line: use icon star');
      if (!pages.size) throw new Problem(app.line, "an app needs a page to show. Try: create page home");
    }
    for (const what of ["app", "window", "use", "icon"]) {
      const again = steps.filter(s => s.do === what)[1];
      if (again) throw new Problem(again.line, `there can only be one of these in a program.`);
    }

    run(program.setup, setup);
    for (const [name, sym] of setup.scope) if (sym.is === "thing") setup.scope.delete(name);
    const ready = setup.assigned;
    const fresh = extra => ({ fn: null, scope: new Map(), assigned: new Set(ready), moving: false, at: "rule", loop: false, noWaiting: true, ...extra });

    for (const f of functions.values()) {
      const ctx = fresh({ fn: f, moving: true, at: "action" });
      for (const input of f.inputs) ctx.scope.set(input.name, input);
      run(f.step.body, ctx);
      if (f.gives && !returns(f.step.body)) throw new Problem(f.step.line, `"${f.name}" doesn't always give something back. Finish it with: give back 0`);
    }
    const topRules = program.rules.filter(isRule);
    for (const s of program.rules) {
      if (s.do === "every") { const ctx = fresh(); value(s.seconds, ctx, s.line); need(s.seconds, NUMBER, s.line, '"every"'); run(s.body, ctx); }
      else if (s.do === "always") {
        if (kind === "app") throw new Problem(s.line, '"always" is for games. In an app, try: every 1 seconds');
        run(s.body, fresh({ moving: true }));
      } else if (isRule(s)) {
        if (kind !== "app") throw new Problem(s.line, "buttons are only for apps.");
        if (s.otherwise.length) throw new Problem(s.line, '"otherwise" doesn\'t work with a button.');
        rules.push(s);
        run(s.then, fresh({ at: "tap" }));
      } else if (s.do === "if") {
        if (kind === "app") eachValue(s.check, v => { if (v.is === "now") throw new Problem(s.line, '"now" keeps changing, so put this check inside: every 1 seconds'); });
        s.keeps = kind === "game" && usesKeys(s.check); // acts the whole time, not only when it becomes true
        step(s, fresh({ moving: s.keeps }));
      } else {
        if (s.do === "page" && s.body[0]?.do !== "title") throw new Problem(s.line, `this page needs a title first. Add under it: create title "${s.name}"`);
        if (s.do === "popup" && s.body[0]?.do !== "title") throw new Problem(s.line, `this popup needs a title first. Add under it: create title "${s.name}"`);
        const late = s.body.slice(s.do === "overlay" ? 0 : 1);
        eachStep(late, x => { if (x.do === "title") throw new Problem(x.line, "a title goes straight under the name of its page. For other words, try: create large text"); });
        parts(s.body, fresh({ at: "page" }), topRules);
      }
    }
    for (const r of rules) {
      const labels = buttons.map(b => b.label);
      if (!buttons.some(b => b.rules.includes(r))) {
        throw new Problem(r.line, `there is no button "${r.check.label}" here.${didYouMean(r.check.label, labels) || ` Create it in a page: create filled button "${r.check.label}"`}`);
      }
    }
    for (const s of steps) {
      if (s.do === "tab") known(pages, s.page, s.line, "page");
      if (s.do === "remember") {
        s.sym = globals.get(s.name);
        if (!s.sym || !ready.has(s.name)) throw new Problem(s.line, `what should ${s.name} be the very first time? Add this first: set ${s.name} to 0`);
      }
    }

    // ---------- Answering the leftover questions ----------

    let waiting = later.splice(0);
    for (let progress = true; waiting.length && progress;) {
      const left = waiting.filter(ask => !ask());
      left.push(...later.splice(0));
      progress = left.length < waiting.length;
      waiting = left;
    }
    waiting.forEach(ask => ask(true));
    const settled = (t, seen = 0) => { t = real(t); return t.k !== "?" && (t.k !== "list" || settled(t.of)); };
    const symbols = [...globals.values(), ...[...functions.values()].flatMap(f => [...f.locals.values()])];
    for (const sym of symbols) {
      if (!settled(sym.type)) {
        let line = 1;
        eachStep(steps, s => { if (s.sym === sym && line === 1) line = s.line; });
        throw new Problem(line, `I can't tell what "${sym.name}" is for, because nothing is ever put in it.`);
      }
    }
    for (const f of functions.values()) for (const input of f.inputs) {
      if (!settled(input.type)) throw new Problem(f.step.line, `I can't tell what "${input.name}" is, because "${f.name}" is never used, or never uses it.`);
    }
    for (const [name, fields] of program.fields) for (const [fieldName, t] of fields) {
      if (!settled(t)) throw new Problem(steps.find(s => s.do === "kind" && s.name === name).line, `I can't tell what the ${fieldName} of a ${name} is, because you never make one. Try: new ${name} with ...`);
    }

    if (kind === "app") for (const s of steps) if (["wait", "get", "rootRun", "choose", "askPermission"].includes(s.do)) {
      throw new Problem(s.line, 'this takes time, so it needs to know when. Put it under something like: if tapped button "Start"');
    }

    // ---------- Which actions take time (wait, ask, get)? ----------

    const slow = program.slow = new Set();
    const SLOW = ["wait", "ask", "get", "rootRun", "choose", "askPermission"];
    const isSlow = list => {
      let found = false;
      eachStep(list, s => {
        if (SLOW.includes(s.do) || (s.do === "call" && slow.has(s.name))) found = true;
        eachValue(s, v => { if (v.is === "call" && slow.has(v.name)) found = true; });
      });
      return found;
    };
    for (let size = -1; size !== slow.size;) {
      size = slow.size;
      for (const f of functions.values()) if (isSlow(f.step.body)) slow.add(f.name);
    }
    program.isSlow = isSlow;
    for (const s of program.rules.filter(s => ["page", "popup", "overlay"].includes(s.do))) {
      eachStep(s.body, (x, parents) => {
        if (parents.some(isRule) || isRule(x)) return;
        eachValue(x, v => {
          if (v.is === "now" || v.is === "random") throw new Problem(x.line, `"${v.is === "now" ? "now" : "random number"}" keeps changing, so a page can't show it by itself. Store it first, like: every 1 seconds set time to ${v.is === "now" ? "now" : "random number from 1 to 6"}`);
        });
        eachValue(x, v => { if (v.is === "call" && slow.has(v.name)) throw new Problem(x.line, `"${v.name}" takes time, so a page can't wait for it. Store the answer first, then show it.`); });
      });
    }

    return Object.assign(program, { globals, things, groups, functions, pages, popups, overlays, usesKeys, isRule });
  }

  const api = { check, real, Problem };
  if (typeof module !== "undefined") module.exports = api;
  else root.MeateoriteCheck = api;
})(globalThis);
