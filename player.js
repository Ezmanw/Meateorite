// Runs translated programs on a web page: draws the game, shows what the
// program says, and gives phones buttons for the keys it uses.
(function (root) {
  "use strict";
  const NAMES = { up: "↑", left: "←", down: "↓", right: "→" };
  const PADS = [["w", "a", "s", "d"], ["up", "left", "down", "right"]];
  const PLACES = ["1 / 2", "2 / 1", "2 / 2", "2 / 3"]; // row / column
  const KEYS = new Set([..."abcdefghijklmnopqrstuvwxyz0123456789", "space", "enter", "left", "right", "up", "down"]);
  const make = (tag, className = "", text = "") => Object.assign(document.createElement(tag), { className, textContent: text });

  // stage: an empty element. fileAddress(name): where a picture or sound is.
  function player(stage, fileAddress, onProblem) {
    const title = make("h2"), canvas = make("canvas"), keys = make("div", "keys"), words = make("div", "words"), form = make("form");
    words.setAttribute("role", "log");
    canvas.tabIndex = 0;
    canvas.setAttribute("aria-label", "Your game");
    stage.replaceChildren(title, canvas, keys, words, form);
    const pen = canvas.getContext("2d"), pictures = new Map(), sounds = new Set();
    let game = null, last = 0, owed = 0, host = null, song = null;

    function picture(name) {
      if (!pictures.has(name)) {
        const image = new Image();
        image.onerror = () => { image.missing = true; };
        image.src = fileAddress(name);
        pictures.set(name, image);
      }
      return pictures.get(name);
    }
    function tell(text) { words.textContent = text; }
    function log(text) { words.append(make("p", "", text)); while (words.childElementCount > 500) words.firstChild.remove(); words.scrollTop = words.scrollHeight; }

    function draw() {
      pen.fillStyle = game.background;
      pen.fillRect(0, 0, canvas.width, canvas.height);
      const missing = [];
      for (const t of game.things()) {
        pen.save();
        pen.translate(t.x, t.y);
        pen.rotate(t.angle * Math.PI / 180);
        const image = t.picture && picture(t.picture);
        if (image) {
          if (image.complete && image.naturalWidth) pen.drawImage(image, -t.w / 2, -t.h / 2, t.w, t.h);
          else if (image.missing) missing.push(t.picture);
        } else {
          pen.fillStyle = t.colour;
          pen.beginPath();
          if (t.shape === "circle") pen.ellipse(0, 0, t.w / 2, t.h / 2, 0, 0, Math.PI * 2); else pen.rect(-t.w / 2, -t.h / 2, t.w, t.h);
          pen.fill();
        }
        pen.restore();
      }
      pen.textBaseline = "top";
      for (const l of game.labels()) { pen.fillStyle = l.colour; pen.font = `bold ${l.size}px system-ui, sans-serif`; pen.fillText(l.text, l.x, l.y); }
      if (missing.length) stop(() => onProblem(null, `I can't find the picture "${missing[0]}". Use "Add file" to give it to me.`));
    }

    function frame(now) {
      if (!game) return;
      owed = Math.min(owed + (now - last) / 1000 * 60, 10);
      last = now;
      while (owed >= 1 && game) { owed--; game.tick(); }
      if (game) game.safely(draw);
      if (game) requestAnimationFrame(frame);
    }

    function stop(then) {
      if (host) host.stopped = true;
      game = null;
      song?.pause();
      song = null;
      for (const s of sounds) s.pause();
      sounds.clear();
      keys.replaceChildren();
      form.replaceChildren();
      then?.();
    }

    function playFile(name, again) {
      const sound = new Audio(fileAddress(name));
      sound.loop = again;
      sound.onerror = () => { if (!host.stopped) stop(() => onProblem(null, `I can't find the sound "${name}". Use "Add file" to give it to me.`)); };
      sounds.add(sound);
      sound.onended = () => sounds.delete(sound);
      sound.play().catch(() => {});
      return sound;
    }

    function drawKeys(used) {
      const button = (key, place = "") => {
        const b = make("button", "", NAMES[key] ?? (key.length === 1 ? key.toUpperCase() : key));
        b.type = "button";
        b.setAttribute("aria-label", key);
        b.style.gridArea = place;
        const up = () => { b.classList.remove("down"); game?.release(key); };
        b.onpointerdown = e => { b.setPointerCapture(e.pointerId); b.classList.add("down"); game?.press(key); };
        b.onpointerup = b.onpointercancel = b.onlostpointercapture = up;
        b.onmousedown = b.oncontextmenu = e => e.preventDefault(); // keep the game focused, no long-press menu
        return b;
      };
      const group = (name, buttons) => { const div = make("div", name); div.append(...buttons); return div; };
      const groups = PADS.filter(pad => pad.some(k => used.includes(k)))
        .map(pad => group("pad", pad.flatMap((k, i) => used.includes(k) ? [button(k, PLACES[i])] : [])));
      const others = used.filter(k => !PADS.flat().includes(k));
      if (others.length) groups.push(group("others", others.map(k => button(k))));
      keys.replaceChildren(...groups);
    }

    const keyName = e => { const key = e.key === " " ? "space" : e.key.toLowerCase().replace("arrow", ""); return KEYS.has(key) ? key : null; };
    canvas.addEventListener("keydown", e => {
      const key = keyName(e);
      if (!game || !key || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (!e.repeat) game.press(key);
    });
    addEventListener("keyup", e => { const key = keyName(e); if (game && key) game.release(key); });
    canvas.addEventListener("blur", () => game?.releaseAll());
    const aim = e => {
      if (!game) return;
      const box = canvas.getBoundingClientRect();
      game.mouse.x = (e.clientX - box.left) / box.width * canvas.width;
      game.mouse.y = (e.clientY - box.top) / box.height * canvas.height;
    };
    canvas.onpointermove = aim;
    canvas.onpointerdown = e => { aim(e); game?.press("mouse"); };
    canvas.onpointerup = canvas.onpointercancel = canvas.onpointerleave = () => game?.release("mouse");

    function clear() { stop(); tell(""); title.textContent = ""; canvas.hidden = true; }
    canvas.hidden = true;

    return {
      stop,
      clear,
      // code: JavaScript made by games.js
      run(code) {
        clear();
        pictures.clear();
        let isGame = false;
        host = {
          stopped: false,
          window(name, w, h) { isGame = true; title.textContent = name; canvas.width = w; canvas.height = h; canvas.hidden = false; },
          say(text) { if (this.stopped) return; if (isGame) tell(text); else log(text); },
          ask(question) {
            log(question);
            return new Promise(answer => {
              const box = make("input"), ok = make("button", "", "OK");
              box.setAttribute("aria-label", question);
              form.replaceChildren(box, ok);
              form.onsubmit = e => { e.preventDefault(); log("> " + box.value); form.replaceChildren(); answer(box.value); };
              box.focus();
            });
          },
          sound(name) { playFile(name, false); },
          music(name, again) { song?.pause(); song = playFile(name, again); },
          stopMusic() { song?.pause(); song = null; },
          play(made, used) {
            game = made;
            drawKeys(used);
            canvas.focus({ preventScroll: true });
            last = performance.now(); owed = 0;
            requestAnimationFrame(frame);
          },
          finished() { const g = game; if (g) { try { draw(); } catch {} } stop(); },
          problem(line, message) { if (!this.stopped) stop(() => onProblem(line, message)); },
        };
        root.MeateoriteHost = host;
        const script = make("script");
        script.textContent = code;
        document.body.append(script);
        script.remove();
      },
    };
  }

  const STYLE = `
  canvas { width: 100%; max-height: 75vh; object-fit: contain; display: block; border: 1px solid #b9aea2; border-radius: 6px; touch-action: none; }
  canvas[hidden] { display: none; }
  .words { min-height: 28px; margin: 10px 0; font-size: 18px; white-space: pre-wrap; max-height: 60vh; overflow-y: auto; overflow-wrap: anywhere; }
  .words p { margin: 0; }
  form { display: flex; gap: 8px; } form input { flex: 1; min-width: 0; font: inherit; padding: 8px 12px; border: 1px solid #b9aea2; border-radius: 6px; background: #fff; color: inherit; }
  .keys { display: none; justify-content: space-between; align-items: end; gap: 16px; margin-top: 12px; }
  @media (any-pointer: coarse) { .keys { display: flex; } }
  .pad { display: grid; grid-template-columns: repeat(3, 60px); gap: 6px; }
  .others { display: flex; flex-wrap: wrap; gap: 6px; }
  .keys button { min-width: 60px; height: 56px; padding: 0 10px; font: inherit; color: inherit; background: #fff; border: 1px solid #b9aea2; border-radius: 6px; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  .keys button.down { background: #e3d9cc; }`;
  root.MeateoritePlayer = { player, STYLE };
})(globalThis);
