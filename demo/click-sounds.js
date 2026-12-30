// src/sounds.ts
var RATE = 48e3;
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = s + 1831565813 >>> 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 2147483648 - 1;
  };
}
function synth(hits, seed) {
  let end = 0;
  for (const h of hits) for (const d of [...(h.noise || []).map((n) => n[3]), ...(h.modes || []).map((m) => m[1])]) end = Math.max(end, h.at + d * 7 + 3);
  const out = new Float32Array(Math.ceil(end / 1e3 * RATE));
  const rnd = seeded(seed);
  for (const h of hits) {
    const attack = (h.soft ?? 0.4) / 1e3 * RATE;
    const start2 = Math.round(h.at / 1e3 * RATE);
    for (const [kind, freq, q, decay, amp] of h.noise || []) {
      const w = 2 * Math.PI * Math.min(freq, RATE * 0.45) / RATE, cos = Math.cos(w), alpha = Math.sin(w) / (2 * q), a0 = 1 + alpha;
      const b0 = (kind === "low" ? (1 - cos) / 2 : alpha) / a0, b1 = (kind === "low" ? 1 - cos : 0) / a0, b2 = (kind === "low" ? (1 - cos) / 2 : -alpha) / a0;
      const a1 = -2 * cos / a0, a2 = (1 - alpha) / a0, tau = decay / 1e3 * RATE;
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let i = 0; i < tau * 7 && start2 + i < out.length; i++) {
        const x = rnd(), y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        x2 = x1;
        x1 = x;
        y2 = y1;
        y1 = y;
        out[start2 + i] += y * amp * Math.min(1, i / attack) * Math.exp(-i / tau);
      }
    }
    for (const [freq, decay, amp] of h.modes || []) {
      const tau = decay / 1e3 * RATE, w = 2 * Math.PI * freq / RATE;
      for (let i = 0; i < tau * 7 && start2 + i < out.length; i++) out[start2 + i] += Math.sin(w * i) * amp * Math.min(1, i / attack) * Math.exp(-i / tau);
    }
  }
  return out;
}
function loudness(d) {
  const n = Math.round(0.012 * RATE), k = Math.exp(-2 * Math.PI * 500 / RATE);
  let low = 0, sum = 0, max = 0;
  const sq = new Float32Array(d.length);
  for (let i = 0; i < d.length; i++) {
    low = (1 - k) * d[i] + k * low;
    const v = d[i] - low * 0.75;
    sq[i] = v * v;
    sum += sq[i];
    if (i >= n) sum -= sq[i - n];
    if (sum > max) max = sum;
  }
  return Math.sqrt(max / n);
}
var MATERIAL = {
  Switch: (at, p, f) => ({ at, noise: [["band", 4300 * p, 1.8, 1.5, f], ["band", 1900 * p, 1.4, 1.6, 0.35 * f]], modes: [[1050 * p, 5, 0.035 * f]] }),
  Wood: (at, p, f) => ({ at, noise: [["band", 1500 * p, 1.4, 1.8, 0.7 * f]], modes: [[720 * p, 8, 0.2 * f], [1830 * p, 4, 0.09 * f], [3350 * p, 2, 0.05 * f]] }),
  Soft: (at, p, f) => ({ at, noise: [["low", 1700 * p, 0.7, 2.6, 0.8 * f]], modes: [[310 * p, 7, 0.09 * f]] }),
  // A fingernail on a thick glass: damped at once, so it taps and does not ring.
  Glass: (at, p, f) => ({ at, noise: [["band", 6200 * p, 1.2, 0.8, 0.5 * f]], modes: [[2140 * p, 6, 0.12 * f], [3890 * p, 3.6, 0.09 * f], [6010 * p, 2.2, 0.05 * f], [420 * p, 5, 0.06 * f]] })
};
var tick = (at, freq, q, decay, level, modes) => ({ at, soft: 0.8, noise: [["band", freq, q, decay, level * Math.exp(0.8 / decay)]], modes });
var NUAGE = {
  press: [tick(0, 5200, 2.5, 0.56, 0.05), tick(20, 4500, 2.2, 1.01, 0.45)],
  check: [tick(0, 3200, 2.5, 0.7, 0.06), tick(18, 2100, 3, 1.23, 0.5, [[1030, 14.2, 0.025]])],
  uncheck: [tick(0, 1700, 3, 1.05, 0.32)],
  select: [tick(0, 4500, 2, 0.84, 0.22), tick(70, 4200, 2, 0.88, 0.16)],
  open: [tick(0, 900, 1.6, 1.72, 0.45, [[408, 12, 0.03]]), tick(4, 3800, 2.5, 0.65, 0.1)],
  close: [tick(0, 3800, 2.5, 0.65, 0.1), tick(30, 900, 1.6, 1.72, 0.4, [[380, 12, 0.03]])],
  slide: [tick(0, 4500, 2.2, 1.01, 0.45)],
  error: [tick(0, 900, 2, 1.72, 0.45, [[330, 12, 0.03]]), tick(88, 780, 2, 1.72, 0.4, [[300, 12, 0.03]])],
  on: [tick(0, 4500, 2.2, 1.02, 0.4), tick(110, 2100, 3, 1.25, 0.45, [[1030, 14.7, 0.02]])],
  off: [tick(0, 1700, 3, 1.05, 0.32)]
};
var GESTURE = {
  press: { hits: [[0, 1.1, 0.12], [11, 1, 1]], level: 1 },
  check: { hits: [[0, 1.05, 0.2], [18, 0.78, 1]], level: 1 },
  uncheck: { hits: [[0, 0.6, 1]], level: 0.75 },
  select: { hits: [[0, 0.8, 0.6], [34, 0.94, 1]], level: 0.85 },
  open: { hits: [[0, 0.52, 0.8], [46, 0.86, 1]], level: 0.9 },
  close: { hits: [[0, 0.86, 0.7], [46, 0.52, 1]], level: 0.8 },
  slide: { hits: [[0, 1.12, 1]], level: 0.38 },
  error: { hits: [[0, 0.44, 1], [88, 0.4, 0.9]], level: 1 },
  on: { hits: [[0, 1.1, 0.8], [96, 0.7, 1]], level: 1 },
  off: { hits: [[0, 0.62, 1]], level: 0.8 }
};
var clack = (p, size = 1) => {
  const f = p / size;
  return [
    { at: 0, noise: [["band", 3250 * p, 0.9, 1.1, 0.4]] },
    { at: 4, noise: [["band", 2160 * f, 0.8, 1.2 * size, 1.2], ["band", 4100 * f, 0.9, 0.65, 0.7]], modes: [[1420 * f, 2.4, 0.07]] },
    { at: 6, noise: [["band", 1650 * f, 0.5, 15, 0.05], ["band", 2500 * f, 0.6, 26, 0.028], ["low", 260 * f, 0.7, 30, 0.1 * size]] },
    { at: 17, noise: [["band", 2300 * f, 0.8, 1.8, 0.11 * size * size], ["low", 420 * f, 0.7, 5, 0.3 * size]] }
  ];
};
var rain = (p, s) => [
  { at: 0, soft: 0.9, noise: [["band", 1450 * p, 0.9, 3 * s, 1], ["low", 480 * p, 0.7, 8 * s, 0.75]] },
  { at: 13 * p * s, soft: 0.8, noise: [["band", 3100 * p, 1, 2.2, 0.17]] },
  { at: 27 * s / p, soft: 0.8, noise: [["band", 3900 / p, 1, 2, 0.11]] },
  { at: 44 * p * s, soft: 0.8, noise: [["band", 2700, 1, 2.4, 0.08]] }
];
var KEYS = {
  // Deep and padded: lubricated switches in a heavy case.
  Thock: {
    down: (p) => [{ at: 0, noise: [["band", 2300 * p, 1, 0.9, 0.22]] }, { at: 5, noise: [["low", 1050 * p, 0.8, 3.4, 1], ["band", 2700 * p, 0.9, 1.1, 0.24]], modes: [[178 * p, 13, 0.3], [365 * p, 9, 0.24], [690 * p, 6, 0.15], [1240 * p, 3.4, 0.06]] }],
    space: [{ at: 0, noise: [["band", 1700, 1, 1, 0.2]] }, { at: 6, noise: [["low", 760, 0.8, 5, 1]], modes: [[128, 18, 0.36], [262, 13, 0.27], [505, 8, 0.14]] }, { at: 14, noise: [["band", 1500, 1.1, 1.6, 0.26]] }],
    enter: [{ at: 0, noise: [["band", 2e3, 1, 1, 0.24]] }, { at: 5, noise: [["low", 900, 0.8, 4.4, 1]], modes: [[150, 16, 0.34], [310, 11, 0.26], [590, 7, 0.16]] }, { at: 12, noise: [["band", 1900, 1.1, 1.4, 0.22]] }],
    back: [{ at: 0, noise: [["band", 2200, 1, 0.9, 0.26]] }, { at: 5, noise: [["low", 980, 0.8, 3.6, 1]], modes: [[162, 13, 0.3], [338, 9, 0.24], [640, 6, 0.16]] }],
    up: [{ at: 0, noise: [["band", 1900, 0.9, 1.4, 0.6]], modes: [[540, 4, 0.1], [980, 2.6, 0.06]] }],
    spaceUp: [{ at: 0, noise: [["band", 1300, 0.9, 2, 0.6]], modes: [[380, 6, 0.12]] }, { at: 8, noise: [["band", 1800, 1, 1, 0.2]] }]
  },
  // Bright and dry: hard plastic keys on a metal plate.
  Clack: {
    down: (p) => clack(p),
    space: clack(0.94, 1.4),
    enter: clack(0.97, 1.22),
    back: clack(1.02, 1.1),
    up: [{ at: 0, noise: [["band", 2600, 0.8, 1.4, 1], ["band", 4700, 0.9, 0.9, 0.4]] }, { at: 1, noise: [["band", 1450, 0.5, 22, 0.06]] }, { at: 15, noise: [["band", 1800, 0.8, 1.5, 0.14]] }],
    spaceUp: [{ at: 0, noise: [["band", 1900, 0.8, 1.9, 1], ["low", 420, 0.7, 6, 0.3]] }, { at: 1, noise: [["band", 1200, 0.5, 26, 0.07]] }, { at: 12, noise: [["band", 2300, 0.8, 1.5, 0.3]] }]
  },
  // Soft: only filtered noise, no note at all, so it stays far from a game sound.
  Rain: { down: (p) => rain(p * p, 1), space: rain(0.78, 1.5), enter: rain(0.86, 1.3), back: rain(1.12, 0.9), up: rain(1.2, 0.6), spaceUp: rain(0.95, 0.8) }
};
var isBoard = (bank) => bank in KEYS;
var KEY_LEVEL = { key1: 1, key2: 1, key3: 1, space: 1.08, enter: 1.1, back: 1, up: 0.4, spaceUp: 0.45 };
var within = (v, min, max, usual) => typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : usual;
function tuned(hits, t) {
  const p = within(t.pitch, 0.25, 4, 1), l = within(t.length, 0.25, 6, 1), s = within(t.softness, 0, 1, 0), b = within(t.body, 0, 4, 1);
  return hits.map((h) => {
    const main = [...h.noise || []].sort((x, y) => y[4] - x[4])[0];
    const modes = (h.modes || []).map(([f, d, a]) => [f * p, d * l, a * b]);
    if (!modes.length && main && b > 1) modes.push([main[1] / 4 * p, 9 * l, main[4] * 0.12 * (b - 1)]);
    return { at: h.at, soft: (h.soft ?? 0.4) + s * 3, noise: (h.noise || []).map(([k, f, q, d, a]) => [k, f * p, q, d * l * (1 + s), a]), modes };
  });
}
function muffle(d, s) {
  const k = Math.exp(-2 * Math.PI * 9e3 * Math.pow(0.08, s) / RATE);
  for (let pass = 0; pass < 2; pass++) {
    let y = 0;
    for (let i = 0; i < d.length; i++) d[i] = y = (1 - k) * d[i] + k * y;
  }
}
var TARGET = 0.075;
var CEILING = 0.5;
var samples = /* @__PURE__ */ new Map();
function sample(bank, name, tuning, own) {
  const id = bank + "/" + name, key = tuning || own ? id + JSON.stringify([tuning, own]) : id;
  const known2 = samples.get(key);
  if (known2) return known2;
  let hits, level;
  if (isBoard(bank)) {
    const set = KEYS[bank], part = name;
    hits = part === "key1" ? set.down(1) : part === "key2" ? set.down(1.035) : part === "key3" ? set.down(0.968) : set[part];
    level = KEY_LEVEL[part] * (bank === "Rain" ? 0.88 : 1);
  } else {
    const g = GESTURE[name];
    hits = bank === "Nuage" ? NUAGE[name] : g.hits.map(([at, p, f]) => MATERIAL[bank](at, p, f));
    level = g.level;
  }
  if (own) hits = own;
  if (tuning) hits = tuned(hits, tuning);
  let seed = 7;
  for (let i = 0; i < id.length; i++) seed = Math.imul(seed, 31) + id.charCodeAt(i);
  const d = synth(hits, seed), soft = within(tuning?.softness, 0, 1, 0);
  if (soft) muffle(d, soft);
  const k = TARGET * level / (loudness(d) || 1);
  for (let i = 0; i < d.length; i++) d[i] = CEILING * Math.tanh(d[i] * k / CEILING);
  samples.set(key, d);
  return d;
}
var CUES = ["press", "check", "uncheck", "select", "open", "close", "slide", "error"];
var PARTS = ["key1", "key2", "key3", "space", "enter", "back", "up", "spaceUp"];

// src/index.ts
var VOICES = { switch: "Switch", wood: "Wood", soft: "Soft", glass: "Glass", nuage: "Nuage" };
var BOARDS = { thock: "Thock", clack: "Clack", rain: "Rain" };
var DEFAULTS = { clicks: "switch", keys: "off", keysIn: "fields", volume: 60, keysVolume: 80, controls: "all", startOn: false, storageKey: "click-sounds" };
var options = { ...DEFAULTS };
var inPage = typeof window !== "undefined" && typeof document !== "undefined";
var said = /* @__PURE__ */ new Set();
var warn = (msg, err) => {
  if (!said.has(msg)) {
    said.add(msg);
    console.warn("[click-sounds] " + msg, ...err === void 0 ? [] : [err]);
  }
};
var has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
function sourceOf(v) {
  const { from, cues, ...tuning } = typeof v === "string" ? { from: v } : v;
  return { bank: has(VOICES, from) ? VOICES[from] : BOARDS[from], tuning: Object.keys(tuning).length ? tuning : void 0, cues };
}
var nameOf = (v) => typeof v === "string" ? v : v?.from;
var voice = () => sourceOf(options.clicks);
var isCue = (v) => CUES.includes(v);
var ctx = null;
var master = null;
var playing = 0;
var rest;
var buffers = /* @__PURE__ */ new Map();
function audio() {
  if (ctx || !inPage) return ctx;
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return null;
  ctx = new C({ latencyHint: "interactive" });
  master = ctx.createGain();
  master.connect(ctx.destination);
  return ctx;
}
function fire(c, from, name, how) {
  if (!master || playing > 23) return;
  const { bank, tuning } = from, own = from.cues?.[name] || void 0;
  const id = bank + "/" + name + (tuning || own ? JSON.stringify([tuning, own]) : "");
  let buf = buffers.get(id);
  if (!buf) {
    const d = sample(bank, name, tuning, own);
    buf = c.createBuffer(1, d.length, RATE);
    buf.getChannelData(0).set(d);
    buffers.set(id, buf);
  }
  master.gain.value = Math.min(100, Math.max(0, options.volume)) / 60;
  const force = Math.random() - 0.5;
  const src = c.createBufferSource(), g = c.createGain();
  src.buffer = buf;
  src.playbackRate.value = (how.rate ?? 1) * (1 + force * 0.03);
  g.gain.value = (how.gain ?? 1) * (1 + force * 0.28);
  src.connect(g);
  const pan = how.pan && typeof c.createStereoPanner === "function" ? c.createStereoPanner() : null;
  if (pan) {
    pan.pan.value = how.pan || 0;
    g.connect(pan);
    pan.connect(master);
  } else g.connect(master);
  playing++;
  src.onended = () => {
    playing--;
    g.disconnect();
    pan?.disconnect();
  };
  src.start();
  clearTimeout(rest);
  rest = setTimeout(() => {
    c.suspend().catch((err) => warn("Audio could not pause.", err));
  }, 3e4);
  return { stop: () => {
    g.gain.setTargetAtTime(0, c.currentTime, 1e-3);
    src.stop(c.currentTime + 8e-3);
  } };
}
function sound(from, name, how = {}) {
  if (from.cues?.[name] === false) return { stop() {
  } };
  const c = audio();
  let now, dropped = false;
  if (c?.state === "running") now = fire(c, from, name, how);
  else if (c) {
    const asked2 = Date.now();
    c.resume().then(() => {
      if (!dropped && Date.now() - asked2 < 250) now = fire(c, from, name, how);
    }, (err) => warn("Audio could not start.", err));
  }
  return { stop: () => {
    dropped = true;
    now?.stop();
  } };
}
var auto = null;
var SAME_GESTURE = 40;
var asked = 0;
var automatic = (cue, how) => {
  auto = { at: Date.now(), was: sound(voice(), cue, how) };
};
var replaceAutomatic = () => {
  asked++;
  if (auto && Date.now() - auto.at < SAME_GESTURE) auto.was.stop();
  auto = null;
};
var on = false;
var known = false;
var chosen = false;
var subscribers = /* @__PURE__ */ new Set();
function restore() {
  if (known || !inPage) return;
  known = true;
  let saved = null;
  if (options.storageKey !== false) {
    try {
      saved = localStorage.getItem(options.storageKey);
    } catch (err) {
      warn("The saved choice cannot be read, using the default.", err);
    }
  }
  chosen = saved != null;
  on = saved === "1";
}
function isOn() {
  restore();
  if (!chosen && inPage) on = options.startOn;
  return on;
}
function turn(next) {
  if (!inPage || isOn() === next) return;
  if (next && !running) warn("Sounds are on, but start() was never called: only play() will be heard.");
  on = next;
  chosen = true;
  if (options.storageKey !== false) {
    try {
      localStorage.setItem(options.storageKey, on ? "1" : "0");
    } catch (err) {
      warn("The choice cannot be saved.", err);
    }
  }
  listen();
  replaceAutomatic();
  sound(voice(), on ? "on" : "off");
  subscribers.forEach((fn) => fn(on));
}
function toggle() {
  turn(!isOn());
}
function onChange(fn) {
  subscribers.add(fn);
  return () => {
    subscribers.delete(fn);
  };
}
function play(cue) {
  if (!isCue(cue)) return warn(`There is no sound called "${cue}". Use one of: ${CUES.join(", ")}.`);
  if (!isOn()) return;
  replaceAutomatic();
  sound(voice(), cue);
}
function preview(what, cue = "press") {
  if (!inPage) return;
  const name = nameOf(what);
  if (!has(VOICES, name) && !has(BOARDS, name)) return warn(`There is no sound called "${name}".`);
  if (!isCue(cue)) return warn(`There is no sound called "${cue}". Use one of: ${CUES.join(", ")}.`);
  replaceAutomatic();
  const from = sourceOf(what);
  if (has(VOICES, name)) sound(from, cue);
  else ["key1", "key2", "up"].forEach((part, i) => setTimeout(() => sound(from, part, { gain: options.keysVolume / 100 }), i * 110));
}
function start(next = {}) {
  if (!inPage) return;
  const given = Object.fromEntries(Object.entries(next).filter(([, v]) => v !== void 0));
  if (given.clicks && !has(VOICES, nameOf(given.clicks))) {
    warn(`clicks: "${nameOf(given.clicks)}" does not exist. Use ${Object.keys(VOICES).join(", ")}.`);
    delete given.clicks;
  }
  if (given.keys && given.keys !== "off" && !has(BOARDS, nameOf(given.keys))) {
    warn(`keys: "${nameOf(given.keys)}" does not exist. Use ${Object.keys(BOARDS).join(", ")}, off.`);
    delete given.keys;
  }
  if (given.storageKey !== void 0 && given.storageKey !== options.storageKey) known = false;
  options = { ...options, ...given };
  running = true;
  const before = on;
  isOn();
  listen();
  if (before !== on) subscribers.forEach((fn) => fn(on));
}
function stop() {
  running = false;
  listen();
  options = { ...DEFAULTS };
  known = false;
}
var INTERACTIVE = "a[href], button, [role=button], [role=tab], [role=switch], [role=checkbox], [role=radio], [role=menuitem], [role=menuitemcheckbox], [role=menuitemradio], [role=option], summary, input, select, label, [tabindex]";
var SELECTORS = {
  all: "a[href], button, [role=button], [role=tab], [role=switch], [role=checkbox], [role=radio], [role=menuitem], [role=menuitemcheckbox], [role=menuitemradio], [role=option], summary, input[type=checkbox], input[type=radio], input[type=submit], input[type=button], input[type=range], select",
  buttons: "button, [role=button], [role=tab], [role=switch], input[type=submit], input[type=button]"
};
function controlSelector() {
  const c = options.controls;
  if (has(SELECTORS, c)) return SELECTORS[c];
  try {
    document.createDocumentFragment().querySelector(c);
    return c;
  } catch {
    warn(`controls: "${c}" is not a valid CSS selector, using "all".`);
    return SELECTORS.all;
  }
}
var target = (e) => e.composedPath()[0] ?? e.target;
var asElement = (t) => t instanceof Element ? t : null;
function mark(el) {
  const v = el?.closest("[data-click-sounds]")?.getAttribute("data-click-sounds");
  if (!v) return;
  if (v === "off" || isCue(v)) return v;
  warn(`data-click-sounds="${v}" does not exist. Use off, or one of: ${CUES.join(", ")}.`);
}
var lastKey = 0;
function clickListeners(selector) {
  const find = (e) => {
    const el = asElement(target(e))?.closest(selector) ?? null;
    return el && el.matches(INTERACTIVE) && !el.closest("[aria-disabled=true]") && mark(el) !== "off" ? el : null;
  };
  const stateOf = (el) => ({ el, expanded: el.getAttribute("aria-expanded"), checked: el.getAttribute("aria-checked"), done: false });
  let slid = 0, wrong = 0, lastClick = 0;
  let down = null;
  const pointerdown = (e) => {
    const el = find(e), before = down = el && stateOf(el), count = asked;
    if (before?.expanded) setTimeout(() => {
      const now = before.el.getAttribute("aria-expanded");
      if (now === before.expanded || before.done) return;
      before.done = true;
      if (asked === count) automatic(mark(before.el) ?? (now === "true" ? "open" : "close"));
    }, 0);
  };
  const pointerup = (e) => {
    const el = find(e), before = down, count = asked;
    if (!el || el !== before?.el) return;
    const role = el.getAttribute("role");
    if (role === "option" || role?.startsWith("menuitem")) setTimeout(() => {
      if (down !== before || before.el.isConnected) return;
      down = null;
      if (asked === count) automatic(mark(before.el) ?? (role === "option" ? "select" : "press"));
    }, 0);
  };
  const click = (e) => {
    const el = find(e);
    const state = el && (down?.el === el ? down : stateOf(el));
    down = null;
    if (!el || !state || state.done) return;
    state.done = true;
    const now = Date.now();
    if (e.detail === 0 && now - lastKey < 60) return;
    if (now - lastClick < 25 || el instanceof HTMLSelectElement || el.control) return;
    if (el instanceof HTMLInputElement && el.type === "range") return;
    lastClick = now;
    const role = el.getAttribute("role"), wanted = mark(el);
    if (wanted && wanted !== "off") automatic(wanted);
    else if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) automatic(el.checked ? "check" : "uncheck");
    else if (role === "radio" || role === "menuitemradio") automatic("check");
    else if (role === "switch" || role === "checkbox" || role === "menuitemcheckbox") automatic(state.checked === "true" ? "uncheck" : "check");
    else if (role === "option") automatic("select");
    else if (el.tagName === "SUMMARY") automatic(el.parentElement?.open ? "close" : "open");
    else if (state.expanded) automatic(state.expanded === "true" ? "close" : "open");
    else automatic("press");
  };
  const input = (e) => {
    const el = target(e);
    if (!(el instanceof HTMLInputElement) || el.type !== "range" || !el.matches(selector) || mark(el) === "off") return;
    const now = Date.now();
    if (now - slid < 26) return;
    slid = now;
    const min = Number(el.min || 0), max = Number(el.max || 100);
    automatic("slide", { rate: 0.86 + 0.36 * (max > min ? (Number(el.value) - min) / (max - min) : 0.5) });
  };
  const change = (e) => {
    const el = target(e);
    if (el instanceof HTMLSelectElement && el.matches(selector) && mark(el) !== "off") automatic("select");
  };
  const invalid = (e) => {
    const now = Date.now();
    if (now - wrong > 400 && mark(asElement(target(e))) !== "off") {
      wrong = now;
      replaceAutomatic();
      sound(voice(), "error");
    }
  };
  return { pointerdown, pointerup, click, input, change, invalid };
}
var ROWS = ["Backquote Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal Backspace", "Tab KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight Backslash", "CapsLock KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote _ Enter", "ShiftLeft KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash _ _ ShiftRight"].map((r) => r.split(" "));
function placeOf(code) {
  for (let row = 0; row < ROWS.length; row++) {
    const col = ROWS[row].indexOf(code);
    if (col >= 0) return { row, col };
  }
  return { row: 2, col: 6.5 };
}
var TEXT_TYPES = /^(text|search|email|url|tel|number|password|date|time|month|week|datetime-local)$/;
var isField = (t) => t instanceof HTMLTextAreaElement ? !t.readOnly : t instanceof HTMLInputElement ? TEXT_TYPES.test(t.type) && !t.readOnly : t instanceof HTMLElement && t.isContentEditable;
var isSecret = (t) => t instanceof HTMLInputElement && (t.type === "password" || /password|one-time-code|cc-/.test(t.autocomplete || ""));
function keyListeners(board, everywhere) {
  const held = /* @__PURE__ */ new Map();
  let alt = 0;
  const share = () => options.keysVolume / 100;
  const strike = (code, secret) => {
    lastKey = Date.now();
    const gain = share();
    if (secret) return void sound(board, "key1", { gain });
    const { row, col } = placeOf(code), pan = (col - 6.5) / 6.5 * 0.28;
    if (code === "Space") return void sound(board, "space", { gain });
    if (code === "Enter" || code === "NumpadEnter") return void sound(board, "enter", { gain, pan });
    if (code === "Backspace" || code === "Delete") return void sound(board, "back", { gain, pan });
    const quiet = /^(Shift|Caps|Tab|Arrow|Escape)/.test(code);
    alt = (alt + 1 + Math.floor(Math.random() * 2)) % 3;
    sound(board, ["key1", "key2", "key3"][alt], { rate: (1.05 - row * 0.033) * (1 + ((col * 7 + row * 3) % 5 - 2) * 8e-3), gain: gain * (quiet ? 0.7 : 1), pan });
  };
  const keydown = (ev) => {
    const e = ev, t = target(e);
    if (e.repeat || (e.ctrlKey || e.metaKey) && !e.getModifierState?.("AltGraph") || /^(Control|Meta|Alt)/.test(e.key)) return;
    if (!e.code || e.key === "Unidentified") return;
    const field = isField(t);
    if (!field && !everywhere) return;
    if (!field && (e.code === "Enter" || e.code === "Space") && asElement(t)?.matches(INTERACTIVE)) return;
    if (mark(asElement(t)) === "off") return;
    const secret = isSecret(t);
    held.set(e.code, secret);
    strike(e.code, secret);
  };
  const keyup = (ev) => {
    const code = ev.code, secret = held.get(code);
    if (secret === void 0) return;
    held.delete(code);
    const space = code === "Space" && !secret;
    sound(board, space ? "spaceUp" : "up", { gain: share(), pan: space || secret ? 0 : (placeOf(code).col - 6.5) / 6.5 * 0.28 });
  };
  const beforeinput = (ev) => {
    const e = ev, t = target(e);
    if (!isField(t) || Date.now() - lastKey < 40 || mark(asElement(t)) === "off") return;
    const line = e.inputType === "insertLineBreak" || e.inputType === "insertParagraph", back = e.inputType === "deleteContentBackward";
    if (!line && !back && e.inputType !== "insertText" && e.inputType !== "insertCompositionText") return;
    const char = (e.data || "").slice(-1).toUpperCase();
    strike(line ? "Enter" : back ? "Backspace" : char === " " ? "Space" : /[A-Z]/.test(char) ? "Key" + char : "", isSecret(t));
  };
  return { keydown, keyup, beforeinput };
}
var running = false;
var unlisten = null;
function listen() {
  unlisten?.();
  unlisten = null;
  if (!running || !on) return;
  const root = options.root ?? document, clicks = voice(), board = options.keys === "off" ? null : sourceOf(options.keys);
  const all = Object.entries({ ...clickListeners(controlSelector()), ...board ? keyListeners(board, options.keysIn === "page") : {} });
  const how = { capture: true, passive: true };
  all.forEach(([type, fn]) => root.addEventListener(type, fn, how));
  const todo = [...CUES.map((c) => () => {
    sample(clicks.bank, c, clicks.tuning, clicks.cues?.[c] || void 0);
  }), ...board ? PARTS.map((p) => () => {
    sample(board.bank, p, board.tuning);
  }) : []];
  let timer;
  const next = () => {
    todo.shift()?.();
    if (todo.length) timer = setTimeout(next, 16);
  };
  timer = setTimeout(next, 200);
  const wake = () => {
    const c = audio();
    if (c && c.state !== "running") c.resume().catch((err) => warn("Audio could not start.", err));
  };
  root.addEventListener("pointerup", wake, { ...how, once: true });
  unlisten = () => {
    clearTimeout(timer);
    all.forEach(([type, fn]) => root.removeEventListener(type, fn, how));
    root.removeEventListener("pointerup", wake, how);
  };
}
function bindToggle(button) {
  const show = () => button.setAttribute("aria-pressed", String(isOn()));
  show();
  button.addEventListener("click", toggle);
  const off = onChange(show);
  return () => {
    button.removeEventListener("click", toggle);
    off();
  };
}
export {
  bindToggle,
  isOn,
  onChange,
  play,
  preview,
  start,
  stop,
  toggle,
  turn
};
