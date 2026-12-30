// The sounds of Click Sounds, computed as plain samples. Nothing here touches the page or the
// audio system, so it runs anywhere. Same tables and same seeds as the Framer component: the
// two versions sound identical (test/same-as-framer.mjs compares them sample by sample).
// Every sound is a few "hits": a burst of filtered noise for the contact, and a few short
// resonances for the object being struck. The volume is evened out at the end, so changing a
// table changes the character of a sound and never its loudness.

export type Voice = "Switch" | "Wood" | "Soft" | "Glass" | "Nuage"
export type Board = "Thock" | "Clack" | "Rain"
export type Cue = "press" | "check" | "uncheck" | "select" | "open" | "close" | "slide" | "error" | "on" | "off"
export type KeyPart = "key1" | "key2" | "key3" | "space" | "enter" | "back" | "up" | "spaceUp"

// Noise: [filter, frequency in Hz, Q, decay in ms, level]. Mode: [frequency in Hz, decay in ms, level].
export type Noise = ["low" | "band", number, number, number, number]
export type Mode = [number, number, number]
// soft: how long a hit takes to start, in ms. A hard contact needs almost nothing.
export interface Hit { at: number; soft?: number; noise?: Noise[]; modes?: Mode[] }

export const RATE = 48000
// Same seed, same sound: what a visitor hears does not depend on the page load.
function seeded(seed: number) {
    let s = seed >>> 0
    return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1 }
}
function synth(hits: Hit[], seed: number): Float32Array {
    let end = 0
    for (const h of hits) for (const d of [...(h.noise || []).map((n) => n[3]), ...(h.modes || []).map((m) => m[1])]) end = Math.max(end, h.at + d * 7 + 3)
    const out = new Float32Array(Math.ceil((end / 1000) * RATE))
    const rnd = seeded(seed)
    for (const h of hits) {
        const attack = ((h.soft ?? 0.4) / 1000) * RATE
        const start = Math.round((h.at / 1000) * RATE)
        for (const [kind, freq, q, decay, amp] of h.noise || []) {
            const w = (2 * Math.PI * Math.min(freq, RATE * 0.45)) / RATE, cos = Math.cos(w), alpha = Math.sin(w) / (2 * q), a0 = 1 + alpha
            const b0 = (kind === "low" ? (1 - cos) / 2 : alpha) / a0, b1 = (kind === "low" ? 1 - cos : 0) / a0, b2 = (kind === "low" ? (1 - cos) / 2 : -alpha) / a0
            const a1 = (-2 * cos) / a0, a2 = (1 - alpha) / a0, tau = (decay / 1000) * RATE
            let x1 = 0, x2 = 0, y1 = 0, y2 = 0
            for (let i = 0; i < tau * 7 && start + i < out.length; i++) {
                const x = rnd(), y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
                x2 = x1; x1 = x; y2 = y1; y1 = y
                out[start + i] += y * amp * Math.min(1, i / attack) * Math.exp(-i / tau)
            }
        }
        for (const [freq, decay, amp] of h.modes || []) {
            const tau = (decay / 1000) * RATE, w = (2 * Math.PI * freq) / RATE
            for (let i = 0; i < tau * 7 && start + i < out.length; i++) out[start + i] += Math.sin(w * i) * amp * Math.min(1, i / attack) * Math.exp(-i / tau)
        }
    }
    return out
}
// Loudest 12 ms once the lows, which the ear hears less, are held back.
function loudness(d: Float32Array): number {
    const n = Math.round(0.012 * RATE), k = Math.exp((-2 * Math.PI * 500) / RATE)
    let low = 0, sum = 0, max = 0
    const sq = new Float32Array(d.length)
    for (let i = 0; i < d.length; i++) {
        low = (1 - k) * d[i] + k * low
        const v = d[i] - low * 0.75
        sq[i] = v * v; sum += sq[i]
        if (i >= n) sum -= sq[i - n]
        if (sum > max) max = sum
    }
    return Math.sqrt(max / n)
}

// One contact in each material. p moves its pitch, f its force.
const MATERIAL: Record<Exclude<Voice, "Nuage">, (at: number, p: number, f: number) => Hit> = {
    Switch: (at, p, f) => ({ at, noise: [["band", 4300 * p, 1.8, 1.5, f], ["band", 1900 * p, 1.4, 1.6, 0.35 * f]], modes: [[1050 * p, 5, 0.035 * f]] }),
    Wood: (at, p, f) => ({ at, noise: [["band", 1500 * p, 1.4, 1.8, 0.7 * f]], modes: [[720 * p, 8, 0.2 * f], [1830 * p, 4, 0.09 * f], [3350 * p, 2, 0.05 * f]] }),
    Soft: (at, p, f) => ({ at, noise: [["low", 1700 * p, 0.7, 2.6, 0.8 * f]], modes: [[310 * p, 7, 0.09 * f]] }),
    // A fingernail on a thick glass: damped at once, so it taps and does not ring.
    Glass: (at, p, f) => ({ at, noise: [["band", 6200 * p, 1.2, 0.8, 0.5 * f]], modes: [[2140 * p, 6, 0.12 * f], [3890 * p, 3.6, 0.09 * f], [6010 * p, 2.2, 0.05 * f], [420 * p, 5, 0.06 * f]] }),
}
// The sounds of nuage-design.com. check, uncheck, open, on and press (its "copy") use the site's own
// frequencies, levels and lengths. The site has no sound for the others: select comes from its "reply",
// close is open played backwards, off is uncheck, slide and error are built from the same ticks.
const tick = (at: number, freq: number, q: number, decay: number, level: number, modes?: Mode[]): Hit => ({ at, soft: 0.8, noise: [["band", freq, q, decay, level * Math.exp(0.8 / decay)]], modes })
const NUAGE: Record<Cue, Hit[]> = {
    press: [tick(0, 5200, 2.5, 0.56, 0.05), tick(20, 4500, 2.2, 1.01, 0.45)],
    check: [tick(0, 3200, 2.5, 0.7, 0.06), tick(18, 2100, 3, 1.23, 0.5, [[1030, 14.2, 0.025]])],
    uncheck: [tick(0, 1700, 3, 1.05, 0.32)],
    select: [tick(0, 4500, 2, 0.84, 0.22), tick(70, 4200, 2, 0.88, 0.16)],
    open: [tick(0, 900, 1.6, 1.72, 0.45, [[408, 12, 0.03]]), tick(4, 3800, 2.5, 0.65, 0.1)],
    close: [tick(0, 3800, 2.5, 0.65, 0.1), tick(30, 900, 1.6, 1.72, 0.4, [[380, 12, 0.03]])],
    slide: [tick(0, 4500, 2.2, 1.01, 0.45)],
    error: [tick(0, 900, 2, 1.72, 0.45, [[330, 12, 0.03]]), tick(88, 780, 2, 1.72, 0.4, [[300, 12, 0.03]])],
    on: [tick(0, 4500, 2.2, 1.02, 0.4), tick(110, 2100, 3, 1.25, 0.45, [[1030, 14.7, 0.02]])],
    off: [tick(0, 1700, 3, 1.05, 0.32)],
}
// The gestures are the same in every material: [delay in ms, pitch, force], then the level of the whole.
const GESTURE: Record<Cue, { hits: [number, number, number][]; level: number }> = {
    press: { hits: [[0, 1.1, 0.12], [11, 1, 1]], level: 1 },
    check: { hits: [[0, 1.05, 0.2], [18, 0.78, 1]], level: 1 },
    uncheck: { hits: [[0, 0.6, 1]], level: 0.75 },
    select: { hits: [[0, 0.8, 0.6], [34, 0.94, 1]], level: 0.85 },
    open: { hits: [[0, 0.52, 0.8], [46, 0.86, 1]], level: 0.9 },
    close: { hits: [[0, 0.86, 0.7], [46, 0.52, 1]], level: 0.8 },
    slide: { hits: [[0, 1.12, 1]], level: 0.38 },
    error: { hits: [[0, 0.44, 1], [88, 0.4, 0.9]], level: 1 },
    on: { hits: [[0, 1.1, 0.8], [96, 0.7, 1]], level: 1 },
    off: { hits: [[0, 0.62, 1]], level: 0.8 },
}

// Hard plastic on a metal plate. The contact is over in 3 ms; what makes it a keyboard is the rest: the
// switch settling 13 ms later, and a case that keeps rustling for about 80 ms. size enlarges the key.
const clack = (p: number, size = 1): Hit[] => {
    const f = p / size
    return [
        { at: 0, noise: [["band", 3250 * p, 0.9, 1.1, 0.4]] },
        { at: 4, noise: [["band", 2160 * f, 0.8, 1.2 * size, 1.2], ["band", 4100 * f, 0.9, 0.65, 0.7]], modes: [[1420 * f, 2.4, 0.07]] },
        { at: 6, noise: [["band", 1650 * f, 0.5, 15, 0.05], ["band", 2500 * f, 0.6, 26, 0.028], ["low", 260 * f, 0.7, 30, 0.1 * size]] },
        { at: 17, noise: [["band", 2300 * f, 0.8, 1.8, 0.11 * size * size], ["low", 420 * f, 0.7, 5, 0.3 * size]] },
    ]
}
// A raindrop on a canvas awning: a small pat, then what splashes off it. p moves the colour, s the size of the drop.
const rain = (p: number, s: number): Hit[] => [
    { at: 0, soft: 0.9, noise: [["band", 1450 * p, 0.9, 3 * s, 1], ["low", 480 * p, 0.7, 8 * s, 0.75]] },
    { at: 13 * p * s, soft: 0.8, noise: [["band", 3100 * p, 1, 2.2, 0.17]] }, { at: 27 * s / p, soft: 0.8, noise: [["band", 3900 / p, 1, 2, 0.11]] }, { at: 44 * p * s, soft: 0.8, noise: [["band", 2700, 1, 2.4, 0.08]] },
]
// p moves the pitch of the case, so that the three versions of a letter key differ a little.
export const KEYS: Record<Board, { down: (p: number) => Hit[]; space: Hit[]; enter: Hit[]; back: Hit[]; up: Hit[]; spaceUp: Hit[] }> = {
    // Deep and padded: lubricated switches in a heavy case.
    Thock: {
        down: (p) => [{ at: 0, noise: [["band", 2300 * p, 1, 0.9, 0.22]] }, { at: 5, noise: [["low", 1050 * p, 0.8, 3.4, 1], ["band", 2700 * p, 0.9, 1.1, 0.24]], modes: [[178 * p, 13, 0.3], [365 * p, 9, 0.24], [690 * p, 6, 0.15], [1240 * p, 3.4, 0.06]] }],
        space: [{ at: 0, noise: [["band", 1700, 1, 1, 0.2]] }, { at: 6, noise: [["low", 760, 0.8, 5, 1]], modes: [[128, 18, 0.36], [262, 13, 0.27], [505, 8, 0.14]] }, { at: 14, noise: [["band", 1500, 1.1, 1.6, 0.26]] }],
        enter: [{ at: 0, noise: [["band", 2000, 1, 1, 0.24]] }, { at: 5, noise: [["low", 900, 0.8, 4.4, 1]], modes: [[150, 16, 0.34], [310, 11, 0.26], [590, 7, 0.16]] }, { at: 12, noise: [["band", 1900, 1.1, 1.4, 0.22]] }],
        back: [{ at: 0, noise: [["band", 2200, 1, 0.9, 0.26]] }, { at: 5, noise: [["low", 980, 0.8, 3.6, 1]], modes: [[162, 13, 0.3], [338, 9, 0.24], [640, 6, 0.16]] }],
        up: [{ at: 0, noise: [["band", 1900, 0.9, 1.4, 0.6]], modes: [[540, 4, 0.1], [980, 2.6, 0.06]] }],
        spaceUp: [{ at: 0, noise: [["band", 1300, 0.9, 2, 0.6]], modes: [[380, 6, 0.12]] }, { at: 8, noise: [["band", 1800, 1, 1, 0.2]] }],
    },
    // Bright and dry: hard plastic keys on a metal plate.
    Clack: {
        down: (p) => clack(p),
        space: clack(0.94, 1.4),
        enter: clack(0.97, 1.22),
        back: clack(1.02, 1.1),
        up: [{ at: 0, noise: [["band", 2600, 0.8, 1.4, 1], ["band", 4700, 0.9, 0.9, 0.4]] }, { at: 1, noise: [["band", 1450, 0.5, 22, 0.06]] }, { at: 15, noise: [["band", 1800, 0.8, 1.5, 0.14]] }],
        spaceUp: [{ at: 0, noise: [["band", 1900, 0.8, 1.9, 1], ["low", 420, 0.7, 6, 0.3]] }, { at: 1, noise: [["band", 1200, 0.5, 26, 0.07]] }, { at: 12, noise: [["band", 2300, 0.8, 1.5, 0.3]] }],
    },
    // Soft: only filtered noise, no note at all, so it stays far from a game sound.
    Rain: { down: (p) => rain(p * p, 1), space: rain(0.78, 1.5), enter: rain(0.86, 1.3), back: rain(1.12, 0.9), up: rain(1.2, 0.6), spaceUp: rain(0.95, 0.8) },
}
const isBoard = (bank: Voice | Board): bank is Board => bank in KEYS
const KEY_LEVEL: Record<KeyPart, number> = { key1: 1, key2: 1, key3: 1, space: 1.08, enter: 1.1, back: 1, up: 0.4, spaceUp: 0.45 }

/** Changes to a sound. Left out, a number changes nothing. */
export interface Tuning {
    /** 1 is unchanged, 0.5 an octave lower, 2 an octave higher. */
    pitch?: number
    /** How long each contact rings: 0.5 is drier, 3 is longer. */
    length?: number
    /** 0 is unchanged, 1 is a muffled, padded contact. */
    softness?: number
    /** The object behind the contact: 0 keeps only the tick, 1 is unchanged, 3 is a fuller knock. */
    body?: number
}
const within = (v: unknown, min: number, max: number, usual: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : usual)
function tuned(hits: Hit[], t: Tuning): Hit[] {
    const p = within(t.pitch, 0.25, 4, 1), l = within(t.length, 0.25, 6, 1), s = within(t.softness, 0, 1, 0), b = within(t.body, 0, 4, 1)
    return hits.map((h) => {
        const main = [...(h.noise || [])].sort((x, y) => y[4] - x[4])[0]
        const modes: Mode[] = (h.modes || []).map(([f, d, a]) => [f * p, d * l, a * b])
        // A contact without any body gets one, two octaves under its tick.
        if (!modes.length && main && b > 1) modes.push([(main[1] / 4) * p, 9 * l, main[4] * 0.12 * (b - 1)])
        return { at: h.at, soft: (h.soft ?? 0.4) + s * 3, noise: (h.noise || []).map(([k, f, q, d, a]): Noise => [k, f * p, q, d * l * (1 + s), a]), modes }
    })
}
// Takes the edge off: a gentle low-pass that comes down as softness goes up.
function muffle(d: Float32Array, s: number) {
    const k = Math.exp((-2 * Math.PI * 9000 * Math.pow(0.08, s)) / RATE)
    for (let pass = 0; pass < 2; pass++) { let y = 0; for (let i = 0; i < d.length; i++) d[i] = y = (1 - k) * d[i] + k * y }
}

// Common loudness of a press, so that changing the sound does not change the volume. The very
// first instant of a hit can be much louder than the rest: it is rounded off below CEILING.
const TARGET = 0.075
const CEILING = 0.5
const samples = new Map<string, Float32Array>()
export function sample(bank: Voice | Board, name: Cue | KeyPart, tuning?: Tuning, own?: Hit[]): Float32Array {
    const id = bank + "/" + name, key = tuning || own ? id + JSON.stringify([tuning, own]) : id
    const known = samples.get(key)
    if (known) return known
    let hits: Hit[], level: number
    if (isBoard(bank)) {
        const set = KEYS[bank], part = name as KeyPart
        hits = part === "key1" ? set.down(1) : part === "key2" ? set.down(1.035) : part === "key3" ? set.down(0.968) : set[part]
        level = KEY_LEVEL[part] * (bank === "Rain" ? 0.88 : 1)
    } else {
        const g = GESTURE[name as Cue]
        hits = bank === "Nuage" ? NUAGE[name as Cue] : g.hits.map(([at, p, f]) => MATERIAL[bank](at, p, f))
        level = g.level
    }
    if (own) hits = own
    if (tuning) hits = tuned(hits, tuning)
    let seed = 7
    for (let i = 0; i < id.length; i++) seed = Math.imul(seed, 31) + id.charCodeAt(i)
    const d = synth(hits, seed), soft = within(tuning?.softness, 0, 1, 0)
    if (soft) muffle(d, soft)
    const k = (TARGET * level) / (loudness(d) || 1)
    for (let i = 0; i < d.length; i++) d[i] = CEILING * Math.tanh((d[i] * k) / CEILING)
    samples.set(key, d)
    return d
}
export const CUES: Cue[] = ["press", "check", "uncheck", "select", "open", "close", "slide", "error"]
export const PARTS: KeyPart[] = ["key1", "key2", "key3", "space", "enter", "back", "up", "spaceUp"]
