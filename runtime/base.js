// Made by Meateorite. These helpers do the small jobs your program asks for.
class Stop extends Error {}
function stop() { throw new Stop(); }
const plain = (n, digits) => digits.includes("e") ? (Math.abs(n) >= 1 ? BigInt(Number(digits)).toString() : Number(digits).toFixed(20).replace(/0+$/, "")) : digits;
function show(v) {
  if (Array.isArray(v)) return v.map(show).join(", ");
  if (typeof v === "boolean") return v ? "yes" : "no";
  if (typeof v === "number") return plain(v, String(Number(v.toPrecision(12)) + 0));
  return v;
}
function same(a, b) { return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)); }
function divide(a, b) { if (b === 0) throw new Error("I can't divide by zero."); return a / b; }
function random(low, high) { low = Math.ceil(low); high = Math.floor(high); if (low > high) throw new Error("the first random number has to be the smaller one."); return low + Math.floor(Math.random() * (high - low + 1)); }
function now() { return Date.now() / 1000; }
function check(list, at) { if (at < 1 || at > list.length || at % 1) throw new Error(`there is no item ${show(at)}. The list has ${list.length}.`); return at - 1; }
function item(list, at) { return list[check(list, at)]; }
function place(list, at, v) { list[check(list, at)] = v; }
function add(list, v) { list.push(v); }
function drop(list, at) { list.splice(check(list, at), 1); }
function equal(a, b) { return typeof a === "number" ? same(a, b) : a === b; }
function remove(list, v) { const at = list.findIndex(x => equal(x, v)); if (at >= 0) list.splice(at, 1); }
function sort(list) { list.sort((a, b) => a < b ? -1 : a > b ? 1 : 0); }
function contains(all, part) { return typeof all === "string" ? all.includes(part) : all.some(x => equal(x, part)); }
function every(list) { return [...list]; }
function* times(n) { for (let i = 1; i <= n; i++) yield i; }
function* each(from, to) { if (from <= to) for (let n = from; n <= to; n++) yield n; else for (let n = from; n >= to; n--) yield n; }
function length(v) { return typeof v === "string" ? [...v].length : v.length; }
function uppercase(t) { return t.toUpperCase(); }
function lowercase(t) { return t.toLowerCase(); }
function number(t) { if (!/^\s*-?(\d+\.?\d*|\.\d+)\s*$/.test(t)) throw new Error(`"${t}" isn't a number.`); return Number(t); }
function pieces(t, by) { return by === "" ? [...t] : t.split(by); }
function joined(list, by) { return list.join(by); }
function swapped(t, from, to) { return from === "" ? t : t.split(from).join(to); }
function clock(s) {
  const all = Math.floor(Math.abs(s)), two = n => String(n).padStart(2, "0"), h = Math.floor(all / 3600), m = Math.floor(all / 60) % 60;
  return (s < 0 && all ? "-" : "") + (h ? `${h}:${two(m)}` : m) + ":" + two(all % 60);
}
function rounded(n) { return Math.floor(n + 0.5); }
function whole(n) { return Math.trunc(n); }
function root(n) { if (n < 0) throw new Error("a number below zero has no root."); return Math.sqrt(n); }
function remainder(a, b) { if (b === 0) throw new Error("I can't divide by zero."); return ((a % b) + b) % b; }
function power(a, b) { return a ** b; }
function bigger(a, b) { return Math.max(a, b); }
function smaller(a, b) { return Math.min(a, b); }
function sine(d) { return Math.sin(d * Math.PI / 180); }
function cosine(d) { return Math.cos(d * Math.PI / 180); }
const outside = globalThis.MeateoriteHost;
// Stops a loop that would freeze the page.
const runtime = {
  count: 0, since: Date.now(), line: 0,
  fresh() { this.count = 0; this.since = Date.now(); },
  careful(line) { this.line = line; if (++this.count % 500 === 0 && Date.now() - this.since > 3000) throw new Error("this has been repeating for too long. Does the loop ever end?"); },
};
let input;
function wait(seconds) { return new Promise((done, fail) => setTimeout(() => { runtime.fresh(); outside?.stopped ? fail(new Stop()) : done(); }, seconds * 1000)); }
function say(t) { if (outside) outside.say(t); else console.log(t); }
async function ask(question) {
  if (outside) { const answer = await outside.ask(question); runtime.fresh(); return answer; }
  input ??= require("node:readline").createInterface({ input: process.stdin })[Symbol.asyncIterator]();
  console.log(question);
  const line = await input.next();
  process.stdin.unref?.();
  return line.done ? "" : line.value;
}
async function get(from) { const answer = await fetch(from); if (!answer.ok) throw new Error("the internet said no: " + answer.status); runtime.fresh(); return answer.text(); }

