// Turns a checked program into other programming languages.
// Each language is a class that knows how to write values, checks and steps.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined";
  const { check, real, Problem } = node ? require("./check.js") : root.MeateoriteCheck;
  const L = node ? require("./language.js") : root.MeateoriteLanguage;
  // The helper functions each language needs. In the browser, runtimes.js puts them here.
  const runtime = name => node ? require("node:fs").readFileSync(require("node:path").join(__dirname, "runtime", name), "utf8") : root.MeateoriteRuntimes[name];

  const capital = name => name[0].toUpperCase() + name.slice(1);
  // The names of the helpers in runtime/. A person's own names have to stay out of their way.
  const HELPERS = "show same divide random now check item place add drop equal remove sort contains every times each length uppercase lowercase number pieces joined swapped clock rounded whole root remainder power bigger smaller sine cosine wait say ask get stop plain fail";
  const words = text => new Set(`${HELPERS} ${text}`.split(/\s+/));

  class Translator {
    constructor(program) {
      this.program = program;
      this.names = new Map();
      this.used = new Set();
    }
    // A name that is safe in this language, always the same for the same name.
    safe(id) {
      if (!this.names.has(id)) {
        let name = this.plainName(id);
        while (this.avoid.has(name) || this.used.has(name)) name += "_";
        this.used.add(name);
        this.names.set(id, name);
      }
      return this.names.get(id);
    }
    plainName(id) { return id; }
    symbol(sym) { return this.safe(sym.id); }
    kindName(name) { return capital(this.plainName(name)); }
    fieldName(name) { return this.safe(name); }
    pad(lines) { return lines.map(l => l && "    " + l); }
    helper(name, ...args) { return `${this.prefix}${name}(${args.join(", ")})`; }

    // ----- Values -----
    quote(text) { return '"' + text.replace(/[\\"]/g, "\\$&") + '"'; }
    number(n) { return Number.isInteger(n) ? n + (this.decimals ? ".0" : "") : String(n); }
    yesno(b) { return String(b); }
    value(v) {
      switch (v.is) {
        case "number": return this.number(v.value);
        case "yesno": return this.yesno(v.value);
        case "text": return this.template(v.parts);
        case "name": return this.symbol(v.sym);
        case "now": return this.helper("now");
        case "random": return this.helper("random", this.value(v.low), this.value(v.high));
        case "maths": return this.maths(v);
        case "list": return this.list(v.items.map(i => this.value(i)), v.type);
        case "item": return this.helper("item", this.value(v.list), this.value(v.at));
        case "new": return this.make(v);
        case "field": return this.field(v);
        case "call":
          if (v.builtin) return this.helper(v.name, ...v.values.map(x => this.value(x)));
          return this.callAction(v);
      }
      throw new Problem(v.line, `"${v.is}" doesn't work in ${this.label}.`);
    }
    callAction(v) { return `${this.safe(v.name)}(${v.values.map(x => this.value(x)).join(", ")})`; }
    field(v) { return `${this.value(v.of)}.${this.fieldName(v.field)}`; }
    maths(v) {
      const isMaths = x => x.is === "maths";
      const wrap = (x, when) => when ? `(${this.value(x)})` : this.value(x);
      if (v.op === "-" && v.left.is === "number" && v.left.value === 0) return "-" + wrap(v.right, isMaths(v.right));
      if (v.op === "/" && !(v.right.is === "number" && v.right.value !== 0)) return this.helper("divide", this.value(v.left), this.value(v.right));
      const high = v.op === "*" || v.op === "/";
      const low = x => isMaths(x) && (x.op === "+" || x.op === "-");
      return `${wrap(v.left, high && low(v.left))} ${v.op} ${wrap(v.right, isMaths(v.right) && (high || v.op === "-" || (x => x.left.value === 0)(v.right)))}`;
    }
    // Any value as text
    shown(v) { return real(v.type).k === "text" ? this.value(v) : this.helper("show", this.value(v)); }
    template(parts) {
      const all = parts.filter(p => p !== "").map(p => typeof p === "string" ? this.quote(p) : this.shown(p));
      return all.length ? all.join(` ${this.join} `) : '""';
    }

    // ----- Checks -----
    get and() { return "&&"; }
    get or() { return "||"; }
    not(text) { return `!${text}`; }
    get unequal() { return "!="; }
    check(c) {
      switch (c.is) {
        case "and": case "or": {
          const side = x => x.is === "or" && c.is === "and" ? `(${this.check(x)})` : this.check(x);
          return `${side(c.left)} ${c.is === "and" ? this.and : this.or} ${side(c.right)}`;
        }
        case "contains": return this.helper("contains", this.value(c.left), this.value(c.right));
        case "compare": {
          const a = this.value(c.left), b = this.value(c.right);
          if (c.op === "==" || c.op === "!=") {
            // Hides computer rounding noise, so 0.1 + 0.2 is 0.3
            if (real(c.left.type).k === "number") { const same = this.helper("same", a, b); return c.op === "==" ? same : this.not(same); }
            return `${a} ${c.op === "==" ? this.equal : this.unequal} ${b}`;
          }
          return `${a} ${c.op} ${b}`;
        }
      }
      throw new Problem(c.line, `this check doesn't work in ${this.label}.`);
    }
    get equal() { return "=="; }

    // ----- Steps -----
    steps(list) {
      const out = [];
      for (let i = 0; i < list.length; i++) {
        if (list[i].do === "native") {
          // Blocks for different languages, one after another: use the one that fits.
          const group = [];
          while (list[i]?.do === "native") group.push(list[i++]);
          i--;
          const mine = group.filter(s => s.language === this.language);
          if (!mine.length) throw new Problem(group[0].line, `this part is written in ${group.map(s => s.language).join(" and ")}, so I can't turn it into ${this.label}. Add under it: in ${this.language}`);
          out.push(...mine.flatMap(s => s.code));
        } else out.push(...this.step(list[i]));
      }
      return out;
    }
    line(text) { return [text + this.end]; }
    assign(s, value) { return this.line(`${this.symbol(s.sym)} = ${value}`); }
    step(s) {
      switch (s.do) {
        case "set": return this.assign(s, this.value(s.value));
        case "list": return this.assign(s, this.list([], s.sym.type));
        case "setField": return this.line(`${this.field(s.target)} = ${this.value(s.value)}`);
        case "setItem": return this.line(this.helper("place", this.symbol(s.sym), this.value(s.at), this.value(s.value)));
        case "add": case "subtract":
          if (real(s.sym.type).k === "list") return this.line(this.helper("add", this.symbol(s.sym), this.value(s.value)));
          return this.change(this.symbol(s.sym), s.do === "add" ? "+" : "-", s.value);
        case "take": return this.line(this.helper("remove", this.symbol(s.sym), this.value(s.value)));
        case "removeAt": return this.line(this.helper("drop", this.symbol(s.sym), this.value(s.at)));
        case "sort": return this.line(this.helper("sort", this.symbol(s.sym)));
        case "say": return this.line(this.helper("say", this.shown(s.value)));
        case "ask": return this.assign(s, this.helper("ask", this.value(s.question)));
        case "get": return this.assign(s, this.helper("get", this.value(s.from)));
        case "wait": return this.line(this.helper("wait", this.value(s.seconds)));
        case "call": return this.line(this.callAction(s));
        case "give": return this.give(this.value(s.value));
        case "leave": return this.line("break");
        case "stop": return this.line(this.helper("stop"));
        case "if": return this.ifs(s);
        case "try": return this.trying(s);
        case "repeat": return this.loop(this.safe(s.id), this.helper("times", this.value(s.count)), s);
        case "count": return this.loop(this.symbol(s.sym), this.helper("each", this.value(s.from), this.value(s.to)), s);
        case "each": return this.loop(this.symbol(s.sym), this.helper("every", this.value(s.list)), s);
        case "while": return this.block(this.whileStart(this.check(s.check)), this.steps(s.body));
      }
      throw new Problem(s.line, `"${s.do}" doesn't work in ${this.label}.`);
    }
    change(name, op, v) { return this.line(`${name} ${op}= ${this.value(v)}`); }
    give(value) { return this.line(`return ${value}`); }
    whileStart(check) { return `while (${check}) {`; }
    block(start, inside, end = "}") { return [start, ...this.pad(inside), end]; }
    ifs(s) {
      const out = [`if (${this.check(s.check)}) {`, ...this.pad(this.steps(s.then))];
      let rest = s.otherwise;
      while (rest.length === 1 && rest[0].do === "if") {
        out.push(`} else if (${this.check(rest[0].check)}) {`, ...this.pad(this.steps(rest[0].then)));
        rest = rest[0].otherwise;
      }
      if (rest.length) out.push("} else {", ...this.pad(this.steps(rest)));
      return [...out, "}"];
    }
    get functions() { return [...this.program.functions.values()]; }
    get globals() { return [...this.program.globals.values()]; }
    get kinds() { return [...this.program.fields].map(([name, fields]) => ({ name, fields: [...fields] })); }

    whole() {
      if (this.program.kind !== "plain") {
        throw new Problem(1, this.program.kind === "app"
          ? `apps become Android apps, written in Kotlin with Jetpack Compose. ${this.label} works for programs without a window or pages.`
          : `games become web pages or LÖVE games. ${this.label} works for programs without a window or pages.`);
      }
      return this.file(this.steps(this.program.setup)).flat().join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
    }
  }

  // ---------- JavaScript ----------

  class JavaScript extends Translator {
    language = "javascript"; label = "JavaScript"; prefix = ""; end = ";"; join = "+";
    avoid = words("arguments await break case catch class const continue debugger default delete do else enum eval export extends false finally for function if implements import in instanceof interface let new null package private protected public return static super switch this throw true try typeof var void while with yield undefined async show game runtime console document fetch");
    get equal() { return "==="; }
    get unequal() { return "!=="; }
    template(parts) {
      return parts.length === 1 ? this.quote(parts[0]) : "`" + parts.map(p => typeof p === "string" ? p.replace(/[\\`]|\$(?=\{)/g, "\\$&") : "${" + this.shown(p) + "}").join("") + "`";
    }
    list(items) { return `[${items.join(", ")}]`; }
    make(v) { return `{ ${this.program.kinds.get(v.kind).map((f, i) => `${this.fieldName(f)}: ${this.value(v.values[i])}`).join(", ")} }`; }
    callAction(v) { return (this.program.slow.has(v.name) ? "await " : "") + super.callAction(v); }
    // "await f().x" would wait for the wrong thing
    field(v) { const of = this.value(v.of); return `${of.startsWith("await ") ? `(${of})` : of}.${this.fieldName(v.field)}`; }
    step(s) {
      if (s.do === "ask") return this.assign(s, "await " + this.helper("ask", this.value(s.question)));
      if (s.do === "get") return this.assign(s, "await " + this.helper("get", this.value(s.from)));
      if (s.do === "wait") return this.line("await " + this.helper("wait", this.value(s.seconds)));
      return super.step(s);
    }
    loop(name, over, s) { return this.block(`for (const ${name} of ${over}) {`, [...this.guard(s), ...this.steps(s.body)]); }
    whileStart(check) { return `while (${check}) {`; }
    guard() { return []; }
    trying(s) {
      return ["try {", ...this.pad(this.steps(s.body)), "} catch (problem) {", ...this.pad(["if (problem instanceof Stop) throw problem;", ...this.steps(s.otherwise)]), "}"];
    }
    define(f) {
      const locals = [...f.locals.values()].map(l => this.symbol(l));
      return this.block(`${this.program.slow.has(f.name) ? "async " : ""}function ${this.safe(f.name)}(${f.inputs.map(i => this.symbol(i)).join(", ")}) {`,
        [...(locals.length ? [`let ${locals.join(", ")};`] : []), ...this.steps(f.step.body)]);
    }
    declarations() {
      return [...(this.globals.length ? [`let ${this.globals.map(g => this.symbol(g)).join(", ")};`, ""] : []), ...this.functions.flatMap(f => [...this.define(f), ""])];
    }
    file(main) {
      return [runtime("base.js"), "// ----- Your program -----", "", this.declarations(),
        this.block("async function main() {", main), "main().catch(problem => { if (!(problem instanceof Stop)) say(\"Something went wrong: \" + problem.message); });"];
    }
  }

  // The same JavaScript, but it stops a loop that would freeze the page.
  class SafeJavaScript extends JavaScript {
    guard(s) { return [`runtime.careful(${s.line});`]; }
    step(s) {
      if (s.do === "while") return this.block(this.whileStart(this.check(s.check)), [...this.guard(s), ...this.steps(s.body)]);
      return super.step(s);
    }
    define(f) { const code = super.define(f); code.splice(1, 0, `    runtime.careful(${f.step.line});`); return code; }
  }

  // ---------- Python ----------

  class Python extends Translator {
    language = "python"; label = "Python"; prefix = ""; end = ""; join = "+";
    avoid = words("False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield str len float int round abs print input list range isinstance bool format sorted max min self math time sys random_module urllib show main Exception ValueError");
    yesno(b) { return b ? "True" : "False"; }
    get and() { return "and"; }
    get or() { return "or"; }
    not(text) { return `not ${text}`; }
    helper(name, ...args) { return super.helper({ say: "say", try: "try_" }[name] ?? name, ...args); }
    template(parts) {
      if (parts.length === 1) return this.quote(parts[0]);
      const inner = parts.map(p => typeof p === "string" ? null : this.shown(p));
      if (inner.some(i => i && /["\\{}]/.test(i))) return super.template(parts);
      return 'f"' + parts.map((p, i) => typeof p === "string" ? this.quote(p).slice(1, -1).replace(/[{}]/g, "$&$&") : `{${inner[i]}}`).join("") + '"';
    }
    list(items) { return `[${items.join(", ")}]`; }
    make(v) { return `${this.kindName(v.kind)}(${v.values.map(x => this.value(x)).join(", ")})`; }
    block(start, inside) { return [start, ...this.pad(inside.length ? inside : ["pass"])]; }
    whileStart(check) { return `while ${check}:`; }
    loop(name, over, s) { return this.block(`for ${name} in ${over}:`, this.steps(s.body)); }
    ifs(s) {
      const out = this.block(`if ${this.check(s.check)}:`, this.steps(s.then));
      let rest = s.otherwise;
      while (rest.length === 1 && rest[0].do === "if") { out.push(...this.block(`elif ${this.check(rest[0].check)}:`, this.steps(rest[0].then))); rest = rest[0].otherwise; }
      if (rest.length) out.push(...this.block("else:", this.steps(rest)));
      return out;
    }
    trying(s) { return [...this.block("try:", this.steps(s.body)), ...this.block("except Exception:", this.steps(s.otherwise))]; }
    file(main) {
      const changed = f => {
        const names = new Set();
        L.eachStep(f.step.body, s => { if (s.sym?.is === "global" && ["set", "list", "add", "subtract", "ask", "get"].includes(s.do)) names.add(this.symbol(s.sym)); });
        return [...names];
      };
      return [runtime("base.py"), "# ----- Your program -----", "",
        this.kinds.flatMap(k => [...this.block(`class ${this.kindName(k.name)}:`, this.block(`def __init__(self, ${k.fields.map(([f]) => this.fieldName(f)).join(", ")}):`,
          k.fields.map(([f]) => `self.${this.fieldName(f)} = ${this.fieldName(f)}`))), ""]),
        this.functions.flatMap(f => {
          const names = changed(f);
          return [...this.block(`def ${this.safe(f.name)}(${f.inputs.map(i => this.symbol(i)).join(", ")}):`, [...(names.length ? [`global ${names.join(", ")}`] : []), ...this.steps(f.step.body)]), ""];
        }), main];
    }
  }

  // ---------- Lua ----------

  class Lua extends Translator {
    language = "lua"; label = "Lua"; prefix = ""; end = ""; join = "..";
    avoid = words("and break do else elseif end false for function goto if in local nil not or repeat return then true until while print string table math os io pcall error type tostring tonumber ipairs pairs select utf8 show love runtime game unpack setmetatable require");
    plainName(id) { return id.replace(/[^\x00-\x7f]/gu, c => "u" + c.codePointAt(0).toString(16)); }
    get and() { return "and"; }
    get or() { return "or"; }
    not(text) { return `not ${text}`; }
    get unequal() { return "~="; }
    list(items) { return `{${items.join(", ")}}`; }
    make(v) { return `{${this.program.kinds.get(v.kind).map((f, i) => `${this.fieldName(f)} = ${this.value(v.values[i])}`).join(", ")}}`; }
    // "drop" and "repeat" and so on are fine, but these three are words Lua keeps for itself
    helper(name, ...args) { return super.helper(name, ...args); }
    block(start, inside, end = "end") { return [start, ...this.pad(inside), end]; }
    whileStart(check) { return `while ${check} do`; }
    loop(name, over, s) { return this.block(`for ${name} in ${over} do`, this.inLoop(s.body)); }
    inLoop(body) { const was = this.tryDepth; this.tryDepth = 0; const out = this.steps(body); this.tryDepth = was; return out; }
    tryDepth = 0;
    change(name, op, v) {
      return this.line(`${name} = ${name} ${op} ${op === "-" && v.is === "maths" ? `(${this.value(v)})` : this.value(v)}`);
    }
    step(s) {
      if (s.do === "while") return this.block(this.whileStart(this.check(s.check)), this.inLoop(s.body));
      // A "return" inside pcall only leaves the pcall, so pass the news outside.
      if (s.do === "leave") return [this.tryDepth ? 'do return "leave" end' : "do break end"];
      if (s.do === "get") throw new Problem(s.line, "Lua can't get things from the internet by itself. Add under it: in lua");
      return super.step(s);
    }
    // Loops inside "try" hide "give back" too, so look at every "try" around it.
    tries = 0;
    give(value) { return [this.tries ? `do return "give", ${value} end` : `do return ${value} end`]; }
    ifs(s) {
      const out = [`if ${this.check(s.check)} then`, ...this.pad(this.steps(s.then))];
      let rest = s.otherwise;
      while (rest.length === 1 && rest[0].do === "if") { out.push(`elseif ${this.check(rest[0].check)} then`, ...this.pad(this.steps(rest[0].then))); rest = rest[0].otherwise; }
      if (rest.length) out.push("else", ...this.pad(this.steps(rest)));
      return [...out, "end"];
    }
    trying(s) {
      this.tryDepth++; this.tries++;
      const inside = this.steps(s.body);
      this.tryDepth--; this.tries--;
      let gives = false, leaves = false;
      (function look(list, inLoop) {
        for (const x of list) {
          if (x.do === "give") gives = true;
          if (x.do === "leave" && !inLoop) leaves = true;
          for (const inner of [x.then, x.body, x.otherwise]) if (inner) look(inner, inLoop || ["repeat", "while", "each", "count"].includes(x.do));
        }
      })(s.body, false);
      return ["do", ...this.pad([`local worked${gives || leaves ? ", next, answer" : ""} = pcall(function()`, ...this.pad(inside), "end)",
        "if not worked then", ...this.pad(this.steps(s.otherwise)), "end",
        ...(gives ? ['if worked and next == "give" then', ...this.pad(this.give("answer")), "end"] : []),
        ...(leaves ? ['if worked and next == "leave" then', ...this.pad(this.step({ do: "leave" })), "end"] : [])]), "end"];
    }
    declarations() {
      const names = [...this.globals.map(g => this.symbol(g)), ...this.functions.map(f => this.safe(f.name))];
      return [...(names.length ? [`local ${names.join(", ")}`, ""] : []), ...this.functions.flatMap(f => {
        const locals = [...f.locals.values()].map(l => this.symbol(l));
        return [...this.block(`function ${this.safe(f.name)}(${f.inputs.map(i => this.symbol(i)).join(", ")})`, [...(locals.length ? [`local ${locals.join(", ")}`] : []), ...this.steps(f.step.body)]), ""];
      })];
    }
    file(main) { return [runtime("base.lua"), "-- ----- Your program -----", "", this.declarations(), main]; }
  }

  // ---------- Languages where every name has a type ----------

  class Typed extends Translator {
    decimals = true;
    zero(t) { t = real(t); return t.k === "number" ? "0.0" : t.k === "text" ? '""' : t.k === "yesno" ? "false" : t.k === "list" ? this.list([], t) : this.nothing; }
    declare(sym, start = "") { return this.line(`${start}${this.type(sym.type)} ${this.symbol(sym)} = ${this.zero(sym.type)}`)[0]; }
  }

  class Cpp extends Typed {
    language = "cpp"; label = "C++"; prefix = "mt::"; end = ";"; join = "+"; nothing = "nullptr";
    avoid = words("alignas alignof and and_eq asm auto bitand bitor bool break case catch char class compl concept const constexpr const_cast continue co_await co_return co_yield decltype default delete do double dynamic_cast else enum explicit export extern false float for friend goto if inline int long mutable namespace new noexcept not not_eq nullptr operator or or_eq private protected public register reinterpret_cast requires return short signed sizeof static static_assert static_cast struct switch template this throw true try typedef typeid typename union unsigned using virtual void volatile wchar_t while xor xor_eq std mt main y0 y1 yn j0 j1 jn index time signal abs exp log sin cos tan div gamma select read write link pipe sleep pow exit free");
    type(t) { t = real(t); return { number: "double", text: "std::string", yesno: "bool" }[t.k] ?? (t.k === "list" ? `mt::List<${this.type(t.of)}>` : `std::shared_ptr<${this.kindName(t.name)}>`); }
    list(items, t) { return `mt::list<${this.type(real(t).of)}>({${items.join(", ")}})`; }
    quote(text) { return `std::string(${super.quote(text)})`; }
    template(parts) { return parts.every(p => p === "") ? "std::string()" : super.template(parts); }
    make(v) { const n = this.kindName(v.kind); return `std::make_shared<${n}>(${n}{${v.values.map(x => this.value(x)).join(", ")}})`; }
    field(v) { return `${this.value(v.of)}->${this.fieldName(v.field)}`; }
    loop(name, over, s) { return this.block(`for (auto ${name} : ${over}) {`, this.steps(s.body)); }
    trying(s) { return ["try {", ...this.pad(this.steps(s.body)), "} catch (const std::exception&) {", ...this.pad(this.steps(s.otherwise)), "}"]; }
    step(s) {
      if (s.do === "get") throw new Problem(s.line, "C++ can't get things from the internet by itself. Add under it: in cpp");
      return super.step(s);
    }
    file(main) {
      const head = f => `${f.gives ? this.type(f.result) : "void"} ${this.safe(f.name)}(${f.inputs.map(i => `${this.type(i.type)} ${this.symbol(i)}`).join(", ")})`;
      return [runtime("base.cpp"), "// ----- Your program -----", "",
        this.kinds.map(k => `struct ${this.kindName(k.name)};`),
        this.kinds.flatMap(k => [...this.block(`struct ${this.kindName(k.name)} {`, k.fields.map(([f, t]) => `${this.type(t)} ${this.fieldName(f)};`), "};"), ""]),
        this.globals.map(g => this.declare(g)), "", this.functions.map(f => head(f) + ";"), "",
        this.functions.flatMap(f => [...this.block(head(f) + " {", [...[...f.locals.values()].map(l => this.declare(l)), ...this.steps(f.step.body)]), ""]),
        this.block("int main() {", ["try {", ...this.pad(main), "} catch (const std::exception& problem) {", '    mt::say(std::string("Something went wrong: ") + problem.what());', "    return 1;", "}"])];
    }
  }

  class CSharp extends Typed {
    language = "csharp"; label = "C#"; prefix = "Mt."; end = ";"; join = "+"; nothing = "null";
    avoid = words("abstract as base bool break byte case catch char checked class const continue decimal default delegate do double else enum event explicit extern false finally fixed float for foreach goto if implicit in int interface internal is lock long namespace new null object operator out override params private protected public readonly ref return sbyte sealed short sizeof stackalloc static string struct switch this throw true try typeof uint ulong unchecked unsafe ushort using virtual void volatile while var");
    type(t) { t = real(t); return { number: "double", text: "string", yesno: "bool" }[t.k] ?? (t.k === "list" ? `List<${this.type(t.of)}>` : this.kindName(t.name)); }
    list(items, t) { return `new List<${this.type(real(t).of)}> { ${items.join(", ")} }`; }
    make(v) { return `new ${this.kindName(v.kind)} { ${this.program.kinds.get(v.kind).map((f, i) => `${this.fieldName(f)} = ${this.value(v.values[i])}`).join(", ")} }`; }
    loop(name, over, s) { return this.block(`foreach (var ${name} in ${over}) {`, this.steps(s.body)); }
    trying(s) { return ["try {", ...this.pad(this.steps(s.body)), "} catch (Exception) {", ...this.pad(this.steps(s.otherwise)), "}"]; }
    // C# has to see that nothing comes after stopping.
    step(s) { return s.do === "stop" ? ["throw Mt.stop();"] : super.step(s); }
    file(main) {
      return [runtime("base.cs"), "// ----- Your program -----", "",
        this.kinds.flatMap(k => [...this.block(`class ${this.kindName(k.name)} {`, k.fields.map(([f, t]) => `public ${this.type(t)} ${this.fieldName(f)};`)), ""]),
        this.block("static class Program {", [...this.globals.map(g => this.declare(g, "static ")), "",
          ...this.functions.flatMap(f => [...this.block(`static ${f.gives ? this.type(f.result) : "void"} ${this.safe(f.name)}(${f.inputs.map(i => `${this.type(i.type)} ${this.symbol(i)}`).join(", ")}) {`,
            [...[...f.locals.values()].map(l => this.declare(l)), ...this.steps(f.step.body)]), ""]),
          ...this.block("static void Main() {", ["try {", ...this.pad(main), "} catch (Exception problem) {", '    Mt.say("Something went wrong: " + problem.Message);', "    Environment.Exit(1);", "}"])])];
    }
  }

  class Kotlin extends Typed {
    language = "kotlin"; label = "Kotlin"; prefix = ""; end = ""; join = "+"; nothing = "null";
    avoid = words("as break class continue do else false for fun if in interface is null object package return super this throw true try typealias typeof val var when while it main println field value");
    type(t) { t = real(t); return { number: "Double", text: "String", yesno: "Boolean" }[t.k] ?? (t.k === "list" ? `MutableList<${this.type(t.of)}>` : this.kindName(t.name)); }
    quote(text) { return super.quote(text).replace(/\$/g, "\\$"); }
    template(parts) { return '"' + parts.map(p => typeof p === "string" ? this.quote(p).slice(1, -1) : "${" + this.shown(p) + "}").join("") + '"'; }
    list(items, t) { return `mutableListOf<${this.type(real(t).of)}>(${items.join(", ")})`; }
    make(v) { return `${this.kindName(v.kind)}(${v.values.map(x => this.value(x)).join(", ")})`; }
    loop(name, over, s) { return this.block(`for (${name} in ${over}) {`, this.steps(s.body)); }
    trying(s) { return ["try {", ...this.pad(this.steps(s.body)), "} catch (problem: Exception) {", ...this.pad(this.steps(s.otherwise)), "}"]; }
    declare(sym) {
      return real(sym.type).k === "record" ? `lateinit var ${this.symbol(sym)}: ${this.type(sym.type)}` : `var ${this.symbol(sym)}: ${this.type(sym.type)} = ${this.zero(sym.type)}`;
    }
    kindClass(k) { return this.block(`class ${this.kindName(k.name)}(`, k.fields.map(([f, t]) => `var ${this.fieldName(f)}: ${this.type(t)},`), ")"); }
    define(f, start = "fun") {
      return this.block(`${start} ${this.safe(f.name)}(${f.inputs.map(i => `${this.symbol(i)}: ${this.type(i.type)}`).join(", ")})${f.gives ? ": " + this.type(f.result) : ""} {`,
        [...[...f.locals.values()].map(l => this.declare(l)), ...this.steps(f.step.body)]);
    }
    file(main) {
      return [runtime("base.kt"), "// ----- Your program -----", "", this.kinds.flatMap(k => [...this.kindClass(k), ""]), this.globals.map(g => this.declare(g)), "",
        this.functions.flatMap(f => [...this.define(f), ""]),
        this.block("fun main() {", ["try {", ...this.pad(main), "} catch (problem: Exception) {", '    say("Something went wrong: " + problem.message)', "    exitProcess(1)", "}"])];
    }
  }

  const TARGETS = {
    javascript: { make: JavaScript, file: "program.js" }, python: { make: Python, file: "program.py" }, lua: { make: Lua, file: "program.lua" },
    cpp: { make: Cpp, file: "program.cpp" }, csharp: { make: CSharp, file: "program.cs" }, kotlin: { make: Kotlin, file: "program.kt" },
  };
  function translate(source, language) { return new TARGETS[language].make(check(source)).whole(); }

  const api = { translate, TARGETS, Translator, JavaScript, SafeJavaScript, Lua, Kotlin, runtime, capital, check, real, Problem };
  if (node) module.exports = api;
  else root.MeateoriteTranslate = api;
})(globalThis);
