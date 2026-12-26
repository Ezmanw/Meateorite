// Made by Meateorite. The part that makes games move.
const game = (() => {
  const TICK = 1 / 60;
  const WAYS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
  const ANGLES = { right: 0, down: 90, left: 180, up: 270 };
  const all = [], groups = {}, rules = [], labels = [], held = new Set(), hit = new Set();
  const mouse = { x: 0, y: 0 };
  let width, height, colour, running = false;

  const look = thing => { if (!thing) throw new Error("that isn't on the screen yet. Create it first."); return thing; };
  const size = n => { if (n < 1 || n > 4000) throw new Error("sizes have to be from 1 to 4000."); return n; };
  const overlap = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
  function fit(t) {
    if (!t.kept) return;
    t.x = Math.max(t.w / 2, Math.min(width - t.w / 2, t.x));
    const y = Math.max(t.h / 2, Math.min(height - t.h / 2, t.y));
    if (y !== t.y) { t.y = y; t.fall = 0; }
  }
  function settle(t, spot) {
    if (spot.random) {
      t.x = t.w / 2 + Math.random() * Math.max(0, width - t.w);
      t.y = t.h / 2 + Math.random() * Math.max(0, height - t.h);
    } else { t.x = spot.x; t.y = spot.y; }
    fit(t);
  }
  function go(t, way, target, far) {
    look(t);
    if (way === "towards") {
      look(target);
      const dx = target.x - t.x, dy = target.y - t.y, away = Math.hypot(dx, dy);
      if (away <= far) { t.x = target.x; t.y = target.y; } else { t.x += dx / away * far; t.y += dy / away * far; }
    } else {
      const [dx, dy] = way === "forward" ? [Math.cos(t.angle * Math.PI / 180), Math.sin(t.angle * Math.PI / 180)] : WAYS[way];
      t.x += dx * far; t.y += dy * far;
    }
    fit(t);
  }
  function fall(t) {
    const before = t.y + t.h / 2;
    t.fall += t.gravity * TICK;
    t.y += t.fall * TICK;
    t.landed = false;
    for (const on of t.floors) {
      const tops = on === "edge" ? [height] : (typeof on === "string" ? api.group(on) : [on])
        .filter(f => !f.gone && f !== t && Math.abs(f.x - t.x) < (f.w + t.w) / 2).map(f => f.y - f.h / 2);
      for (const top of tops) if (t.fall >= 0 && before <= top + 1 && t.y + t.h / 2 >= top) { t.y = top - t.h / 2; t.fall = 0; t.landed = true; }
    }
    fit(t);
  }

  const api = {
    mouse, look,
    window(title, w, h, c) { width = w; height = h; colour = c; outside.window(title, w, h, c); },
    at: (x, y) => ({ x, y }),
    anywhere: () => ({ random: true }),
    where: t => ({ x: look(t).x, y: t.y }),
    thing(name, picture, c, shape, spot, w, h, group) {
      const t = { name, picture, colour: c, shape, w: size(w), h: size(h), x: 0, y: 0, angle: 0, fall: 0, gravity: 0, floors: [], landed: false, kept: false, gone: false };
      settle(t, spot);
      all.push(t);
      if (group) (groups[group] ??= []).push(t);
      if (all.length > 5000) throw new Error("there are too many things on the screen. Remove some.");
      return t;
    },
    group: name => (groups[name] ?? []).filter(t => !t.gone),
    count: name => api.group(name).length,
    remove(t) { look(t).gone = true; },
    move(t, way, target, speed) { go(t, way, target, speed * TICK); },
    moveBy: go,
    moveTo(t, spot) { look(t); settle(t, spot); },
    put(t, field, v) { look(t)[field] = v; fit(t); },
    point(t, way) { look(t).angle = ANGLES[way]; },
    pointAt(t, target) { look(t).angle = Math.atan2(look(target).y - t.y, target.x - t.x) * 180 / Math.PI; },
    turn(t, way, speed) { api.turnBy(t, way, speed * TICK); },
    turnBy(t, way, by) { look(t).angle += way === "right" ? by : -by; },
    keep(t) { look(t).kept = true; fit(t); },
    resize(t, w, h) { look(t).w = size(w); t.h = size(h); fit(t); },
    drop(t, gravity) { look(t).gravity = gravity; },
    jump(t, speed) { look(t).fall = -speed; t.landed = false; },
    land(t, on) { look(t).floors.push(on); },
    show(text, at, big, c) { labels.push({ text, at, big, c }); },
    sound(file) { outside.sound(file); },
    music(file, again) { outside.music(file, again); },
    stopMusic() { outside.stopMusic(); },
    pressed: key => held.has(key) || hit.has(key),
    tapped: key => hit.has(key),
    tappedOn: t => hit.has("mouse") && !!t && !t.gone && overlap(t, { ...mouse, w: 0, h: 0 }),
    touches: (a, b) => !!a && !!b && !a.gone && !b.gone && overlap(a, b),
    touchingAny: (a, group) => api.group(group).filter(b => b !== a && api.touches(a, b)),
    touchesEdge: t => !!t && !t.gone && (t.x - t.w / 2 <= 0 || t.y - t.h / 2 <= 0 || t.x + t.w / 2 >= width || t.y + t.h / 2 >= height),
    landed: t => !!t && t.landed,

    always(action) { rules.push(action); },
    every(seconds, action) {
      let passed = 0;
      rules.push(() => {
        const gap = seconds();
        if (gap <= 0) throw new Error("the number of seconds has to be more than 0.");
        passed += TICK;
        if (passed + 1e-9 >= gap) { passed = 0; action(); }
      });
    },
    during(check, yes, no) { rules.push(() => check() ? yes() : no()); },
    when(check, yes, no) {
      let was;
      rules.push(() => { const is = check(); if (is !== was) { was = is; is ? yes() : no(); } });
    },
    whenTouching(thing, group, action) {
      let before = new Set();
      rules.push(() => {
        const touching = api.touchingAny(thing(), group), fresh = touching.filter(t => !before.has(t));
        before = new Set(touching);
        for (const t of fresh) if (!t.gone) action(t);
      });
    },

    // Runs something, and tells the page if it goes wrong.
    safely(action) {
      try { action(); return true; } catch (problem) {
        running = false;
        if (problem instanceof Stop) outside.finished();
        else outside.problem(runtime.line, problem.message);
        return false;
      }
    },
    start(keys) { running = true; outside.play(api, keys); },
    tick() {
      if (!running) return false;
      runtime.fresh();
      const fine = api.safely(() => {
        for (const rule of rules) rule();
        for (const t of all) if (!t.gone && t.gravity) fall(t);
      });
      hit.clear();
      for (let i = all.length; i--;) if (all[i].gone) all.splice(i, 1);
      for (const name in groups) groups[name] = api.group(name);
      return fine;
    },
    press(key) { if (!held.has(key)) hit.add(key); held.add(key); },
    release(key) { held.delete(key); },
    releaseAll() { held.clear(); },
    things: () => all.filter(t => !t.gone),
    labels: () => labels.map(l => ({ text: l.text(), ...(({ random, ...at }) => at)(l.at()), size: l.big(), colour: l.c })),
    get background() { return colour; },
  };
  return api;
})();
