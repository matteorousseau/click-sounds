// Click Sounds: small mechanical sounds for the controls of a page and for typing, made in the
// browser with no audio file. One page has one Click Sounds: start() listens to the page, and
// nothing is heard until the visitor turns sounds on.
import { CUES, PARTS, RATE, sample, type Board, type Cue as AnyCue, type Hit, type KeyPart, type Tuning, type Voice } from "./sounds.js"

/** What a click is made of. */
export type Clicks = "switch" | "wood" | "soft" | "glass" | "nuage"
/** The keyboard heard while typing. */
export type Keys = "thock" | "clack" | "rain"
/** What just happened on the page. */
export type Cue = "press" | "check" | "uncheck" | "select" | "open" | "close" | "slide" | "error"

export type { Hit, Mode, Noise, Tuning } from "./sounds.js"
/** Your own clicks, starting from a material. */
export interface CustomClicks extends Tuning {
    from: Clicks
    /** Rewrites one cue, or silences it with false. The other cues stay as they are. */
    cues?: Partial<Record<Cue | "on" | "off", Hit[] | false>>
}
/** Your own keyboard, starting from one of the three. */
export interface CustomKeys extends Tuning { from: Keys }

export interface Options {
    /** Material of the clicks, or your own: { from: "nuage", pitch: 0.9 }. Default "switch". */
    clicks?: Clicks | CustomClicks
    /** Typing sounds. Default "off": turn them on only where typing is the point of the page. */
    keys?: Keys | CustomKeys | "off"
    /** "fields": only while typing in a text field. "page": any key. Default "fields". */
    keysIn?: "fields" | "page"
    /** 0 to 100. Default 60. */
    volume?: number
    /** Volume of the keys next to the clicks, in percent. Default 80. */
    keysVolume?: number
    /** Which controls sound: "all", "buttons" (no links, no form controls), or a CSS selector that narrows the list. Default "all". */
    controls?: "all" | "buttons" | (string & {})
    /** Listens only inside this element. Default: the whole page. */
    root?: Document | Element
    /** On for a visitor who has not chosen yet. Default false. */
    startOn?: boolean
    /** localStorage key of the visitor's choice, or false to forget it. Default "click-sounds". */
    storageKey?: string | false
}

const VOICES: Record<Clicks, Voice> = { switch: "Switch", wood: "Wood", soft: "Soft", glass: "Glass", nuage: "Nuage" }
const BOARDS: Record<Keys, Board> = { thock: "Thock", clack: "Clack", rain: "Rain" }
const DEFAULTS = { clicks: "switch", keys: "off", keysIn: "fields", volume: 60, keysVolume: 80, controls: "all", startOn: false, storageKey: "click-sounds" } as const
let options: Omit<Required<Options>, "root"> & { root?: Document | Element } = { ...DEFAULTS }

const inPage = typeof window !== "undefined" && typeof document !== "undefined"
// A wrong name makes no error on screen and no sound: say it in the console, once.
const said = new Set<string>()
const warn = (msg: string, err?: unknown) => { if (!said.has(msg)) { said.add(msg); console.warn("[click-sounds] " + msg, ...(err === undefined ? [] : [err])) } }
const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k)
/** A sound to play: which table, and what is changed in it. */
interface Source { bank: Voice | Board; tuning?: Tuning; cues?: CustomClicks["cues"] }
function sourceOf(v: Clicks | Keys | CustomClicks | CustomKeys): Source {
    const { from, cues, ...tuning } = (typeof v === "string" ? { from: v } : v) as CustomClicks
    return { bank: has(VOICES, from) ? VOICES[from] : BOARDS[from as unknown as Keys], tuning: Object.keys(tuning).length ? tuning : undefined, cues }
}
const nameOf = (v: Clicks | Keys | CustomClicks | CustomKeys) => (typeof v === "string" ? v : v?.from)
const voice = () => sourceOf(options.clicks)
const isCue = (v: string): v is Cue => (CUES as string[]).includes(v)

// ---------------------------------------------------------------- playing

let ctx: AudioContext | null = null
let master: GainNode | null = null
let playing = 0
let rest: ReturnType<typeof setTimeout> | undefined
const buffers = new Map<string, AudioBuffer>()
interface How { rate?: number; gain?: number; pan?: number }
interface Playing { stop(): void }

function audio(): AudioContext | null {
    if (ctx || !inPage) return ctx
    const C: typeof AudioContext | undefined = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!C) return null
    ctx = new C({ latencyHint: "interactive" })
    master = ctx.createGain()
    master.connect(ctx.destination)
    return ctx
}
function fire(c: AudioContext, from: Source, name: AnyCue | KeyPart, how: How): Playing | undefined {
    if (!master || playing > 23) return
    const { bank, tuning } = from, own = from.cues?.[name as Cue] || undefined
    const id = bank + "/" + name + (tuning || own ? JSON.stringify([tuning, own]) : "")
    let buf = buffers.get(id)
    if (!buf) { const d = sample(bank, name, tuning, own); buf = c.createBuffer(1, d.length, RATE); buf.getChannelData(0).set(d); buffers.set(id, buf) }
    master.gain.value = Math.min(100, Math.max(0, options.volume)) / 60
    // A harder press is both louder and a little brighter.
    const force = Math.random() - 0.5
    const src = c.createBufferSource(), g = c.createGain()
    src.buffer = buf
    src.playbackRate.value = (how.rate ?? 1) * (1 + force * 0.03)
    g.gain.value = (how.gain ?? 1) * (1 + force * 0.28)
    src.connect(g)
    const pan = how.pan && typeof c.createStereoPanner === "function" ? c.createStereoPanner() : null
    if (pan) { pan.pan.value = how.pan || 0; g.connect(pan); pan.connect(master) } else g.connect(master)
    playing++
    src.onended = () => { playing--; g.disconnect(); pan?.disconnect() }
    src.start()
    // An audio context left running keeps the sound card awake: let it rest after half a minute.
    clearTimeout(rest)
    rest = setTimeout(() => { c.suspend().catch((err: unknown) => warn("Audio could not pause.", err)) }, 30000)
    return { stop: () => { g.gain.setTargetAtTime(0, c.currentTime, 0.001); src.stop(c.currentTime + 0.008) } }
}
function sound(from: Source, name: AnyCue | KeyPart, how: How = {}): Playing {
    if (from.cues?.[name as Cue] === false) return { stop() {} }
    const c = audio()
    let now: Playing | undefined, dropped = false
    if (c?.state === "running") now = fire(c, from, name, how)
    else if (c) {
        // Browsers keep audio suspended until a gesture. If it wakes too late, the sound is dropped rather than played after the fact.
        const asked = Date.now()
        c.resume().then(() => { if (!dropped && Date.now() - asked < 250) now = fire(c, from, name, how) }, (err: unknown) => warn("Audio could not start.", err))
    }
    return { stop: () => { dropped = true; now?.stop() } }
}

// The sound a click made by itself. When the page asks for another one in the same gesture, it takes
// its place: one gesture, one sound. The first 11 ms of a press are almost silent, so nothing is cut.
let auto: { at: number; was: Playing } | null = null
const SAME_GESTURE = 40
let asked = 0 // how many sounds the page asked for itself
const automatic = (cue: Cue, how?: How) => { auto = { at: Date.now(), was: sound(voice(), cue, how) } }
const replaceAutomatic = () => { asked++; if (auto && Date.now() - auto.at < SAME_GESTURE) auto.was.stop(); auto = null }

// ---------------------------------------------------------------- on and off

let on = false
let known = false
// Until the visitor chooses, startOn decides, even if it is given after the first read.
let chosen = false
const subscribers = new Set<(on: boolean) => void>()
function restore() {
    if (known || !inPage) return
    known = true
    let saved: string | null = null
    if (options.storageKey !== false) { try { saved = localStorage.getItem(options.storageKey) } catch (err) { warn("The saved choice cannot be read, using the default.", err) } }
    chosen = saved != null
    on = saved === "1"
}
/** Whether the visitor has sounds on. Always false on the server. */
export function isOn(): boolean { restore(); if (!chosen && inPage) on = options.startOn; return on }

/** Turns sounds on or off, and remembers it. Call it from a click or a key press: browsers refuse to start audio anywhere else. */
export function turn(next: boolean): void {
    if (!inPage || isOn() === next) return
    if (next && !running) warn("Sounds are on, but start() was never called: only play() will be heard.")
    on = next
    chosen = true
    if (options.storageKey !== false) { try { localStorage.setItem(options.storageKey, on ? "1" : "0") } catch (err) { warn("The choice cannot be saved.", err) } }
    listen()
    replaceAutomatic()
    sound(voice(), on ? "on" : "off")
    subscribers.forEach((fn) => fn(on))
}
export function toggle(): void { turn(!isOn()) }

/** Calls fn each time sounds are turned on or off. Returns a function that stops it. */
export function onChange(fn: (on: boolean) => void): () => void { subscribers.add(fn); return () => { subscribers.delete(fn) } }

/** Plays a cue when sounds are on. In the same gesture as a click, it replaces the sound of that click. */
export function play(cue: Cue): void {
    if (!isCue(cue)) return warn(`There is no sound called "${cue}". Use one of: ${CUES.join(", ")}.`)
    if (!isOn()) return
    replaceAutomatic()
    sound(voice(), cue)
}

/** Lets someone hear a material or a keyboard before choosing it, even while sounds are off. */
export function preview(what: Clicks | Keys | CustomClicks | CustomKeys, cue: Cue = "press"): void {
    if (!inPage) return
    const name = nameOf(what)
    if (!has(VOICES, name) && !has(BOARDS, name)) return warn(`There is no sound called "${name}".`)
    if (!isCue(cue)) return warn(`There is no sound called "${cue}". Use one of: ${CUES.join(", ")}.`)
    replaceAutomatic()
    const from = sourceOf(what)
    if (has(VOICES, name)) sound(from, cue)
    else (["key1", "key2", "up"] as const).forEach((part, i) => setTimeout(() => sound(from, part, { gain: options.keysVolume / 100 }), i * 110))
}

/** Listens to the page. Call it once, in the browser; call it again to change options. Does nothing on the server. */
export function start(next: Options = {}): void {
    if (!inPage) return
    const given = Object.fromEntries(Object.entries(next).filter(([, v]) => v !== undefined)) as Options
    if (given.clicks && !has(VOICES, nameOf(given.clicks))) { warn(`clicks: "${nameOf(given.clicks)}" does not exist. Use ${Object.keys(VOICES).join(", ")}.`); delete given.clicks }
    if (given.keys && given.keys !== "off" && !has(BOARDS, nameOf(given.keys))) { warn(`keys: "${nameOf(given.keys)}" does not exist. Use ${Object.keys(BOARDS).join(", ")}, off.`); delete given.keys }
    if (given.storageKey !== undefined && given.storageKey !== options.storageKey) known = false
    options = { ...options, ...given }
    running = true
    const before = on
    isOn()
    listen()
    if (before !== on) subscribers.forEach((fn) => fn(on))
}
/** Stops listening and goes back to the default options. The visitor's choice stays saved. */
export function stop(): void { running = false; listen(); options = { ...DEFAULTS }; known = false }

// ---------------------------------------------------------------- listening

// Only real controls can sound: a custom selector narrows this list, it never widens it.
const INTERACTIVE = "a[href], button, [role=button], [role=tab], [role=switch], [role=checkbox], [role=radio], [role=menuitem], [role=menuitemcheckbox], [role=menuitemradio], [role=option], summary, input, select, label, [tabindex]"
const SELECTORS: Record<string, string> = {
    all: "a[href], button, [role=button], [role=tab], [role=switch], [role=checkbox], [role=radio], [role=menuitem], [role=menuitemcheckbox], [role=menuitemradio], [role=option], summary, input[type=checkbox], input[type=radio], input[type=submit], input[type=button], input[type=range], select",
    buttons: "button, [role=button], [role=tab], [role=switch], input[type=submit], input[type=button]",
}
function controlSelector(): string {
    const c = options.controls
    if (has(SELECTORS, c)) return SELECTORS[c]
    try { document.createDocumentFragment().querySelector(c); return c }
    catch { warn(`controls: "${c}" is not a valid CSS selector, using "all".`); return SELECTORS.all }
}
// The real target, also inside a web component.
const target = (e: Event) => (e.composedPath()[0] ?? e.target) as EventTarget | null
const asElement = (t: EventTarget | null) => (t instanceof Element ? t : null)
/** What the nearest data-click-sounds says: "off", a cue, or nothing. */
function mark(el: Element | null): "off" | Cue | undefined {
    const v = el?.closest("[data-click-sounds]")?.getAttribute("data-click-sounds")
    if (!v) return
    if (v === "off" || isCue(v)) return v
    warn(`data-click-sounds="${v}" does not exist. Use off, or one of: ${CUES.join(", ")}.`)
}
let lastKey = 0

function clickListeners(selector: string) {
    const find = (e: Event) => {
        const el = asElement(target(e))?.closest<HTMLElement>(selector) ?? null
        return el && el.matches(INTERACTIVE) && !el.closest("[aria-disabled=true]") && mark(el) !== "off" ? el : null
    }
    const stateOf = (el: Element) => ({ el, expanded: el.getAttribute("aria-expanded"), checked: el.getAttribute("aria-checked"), done: false })
    let slid = 0, wrong = 0, lastClick = 0
    let down: ReturnType<typeof stateOf> | null = null
    // Menus and selects of component libraries often act before the click, which then lands elsewhere or never
    // comes. Their state is read as the finger lands, then again once the page has reacted.
    const pointerdown = (e: Event) => {
        const el = find(e), before = (down = el && stateOf(el)), count = asked
        if (before?.expanded) setTimeout(() => {
            const now = before.el.getAttribute("aria-expanded")
            if (now === before.expanded || before.done) return
            before.done = true
            if (asked === count) automatic(mark(before.el) as Cue | undefined ?? (now === "true" ? "open" : "close"))
        }, 0)
    }
    const pointerup = (e: Event) => {
        const el = find(e), before = down, count = asked
        if (!el || el !== before?.el) return
        const role = el.getAttribute("role")
        if (role === "option" || role?.startsWith("menuitem")) setTimeout(() => {
            if (down !== before || before.el.isConnected) return
            down = null
            if (asked === count) automatic(mark(before.el) as Cue | undefined ?? (role === "option" ? "select" : "press"))
        }, 0)
    }
    // Heard on the way down, before the page reacts: attributes still hold the state being left.
    const click = (e: Event) => {
        const el = find(e)
        const state = el && (down?.el === el ? down : stateOf(el))
        down = null
        if (!el || !state || state.done) return
        state.done = true
        const now = Date.now()
        // Enter in a field also clicks the submit button: the key has already sounded.
        if ((e as MouseEvent).detail === 0 && now - lastKey < 60) return
        if (now - lastClick < 25 || el instanceof HTMLSelectElement || (el as HTMLLabelElement).control) return
        if (el instanceof HTMLInputElement && el.type === "range") return
        lastClick = now
        const role = el.getAttribute("role"), wanted = mark(el)
        if (wanted && wanted !== "off") automatic(wanted)
        else if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) automatic(el.checked ? "check" : "uncheck")
        else if (role === "radio" || role === "menuitemradio") automatic("check")
        else if (role === "switch" || role === "checkbox" || role === "menuitemcheckbox") automatic(state.checked === "true" ? "uncheck" : "check")
        else if (role === "option") automatic("select")
        else if (el.tagName === "SUMMARY") automatic((el.parentElement as HTMLDetailsElement | null)?.open ? "close" : "open")
        else if (state.expanded) automatic(state.expanded === "true" ? "close" : "open")
        else automatic("press")
    }
    const input = (e: Event) => {
        const el = target(e)
        if (!(el instanceof HTMLInputElement) || el.type !== "range" || !el.matches(selector) || mark(el) === "off") return
        const now = Date.now()
        if (now - slid < 26) return
        slid = now
        const min = Number(el.min || 0), max = Number(el.max || 100)
        automatic("slide", { rate: 0.86 + 0.36 * (max > min ? (Number(el.value) - min) / (max - min) : 0.5) })
    }
    const change = (e: Event) => { const el = target(e); if (el instanceof HTMLSelectElement && el.matches(selector) && mark(el) !== "off") automatic("select") }
    // One form can report many wrong fields at once.
    const invalid = (e: Event) => { const now = Date.now(); if (now - wrong > 400 && mark(asElement(target(e))) !== "off") { wrong = now; replaceAutomatic(); sound(voice(), "error") } }
    return { pointerdown, pointerup, click, input, change, invalid }
}

// Where a key sits on the keyboard, by its physical place: the same on AZERTY and QWERTY.
const ROWS = ["Backquote Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal Backspace", "Tab KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight Backslash", "CapsLock KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote _ Enter", "ShiftLeft KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash _ _ ShiftRight"].map((r) => r.split(" "))
function placeOf(code: string): { row: number; col: number } {
    for (let row = 0; row < ROWS.length; row++) { const col = ROWS[row].indexOf(code); if (col >= 0) return { row, col } }
    return { row: 2, col: 6.5 }
}
const TEXT_TYPES = /^(text|search|email|url|tel|number|password|date|time|month|week|datetime-local)$/
const isField = (t: EventTarget | null) =>
    t instanceof HTMLTextAreaElement ? !t.readOnly : t instanceof HTMLInputElement ? TEXT_TYPES.test(t.type) && !t.readOnly : t instanceof HTMLElement && t.isContentEditable
// In fields that hold a secret every key sounds the same, so that the sound says nothing about what is typed.
const isSecret = (t: EventTarget | null) => t instanceof HTMLInputElement && (t.type === "password" || /password|one-time-code|cc-/.test(t.autocomplete || ""))

function keyListeners(board: Source, everywhere: boolean) {
    const held = new Map<string, boolean>()
    let alt = 0
    const share = () => options.keysVolume / 100
    const strike = (code: string, secret: boolean) => {
        lastKey = Date.now()
        const gain = share()
        if (secret) return void sound(board, "key1", { gain })
        const { row, col } = placeOf(code), pan = ((col - 6.5) / 6.5) * 0.28
        if (code === "Space") return void sound(board, "space", { gain })
        if (code === "Enter" || code === "NumpadEnter") return void sound(board, "enter", { gain, pan })
        if (code === "Backspace" || code === "Delete") return void sound(board, "back", { gain, pan })
        const quiet = /^(Shift|Caps|Tab|Arrow|Escape)/.test(code)
        alt = (alt + 1 + Math.floor(Math.random() * 2)) % 3
        // Rows nearer the visitor sound a little lower, and each key keeps its own small difference.
        sound(board, (["key1", "key2", "key3"] as const)[alt], { rate: (1.05 - row * 0.033) * (1 + (((col * 7 + row * 3) % 5) - 2) * 0.008), gain: gain * (quiet ? 0.7 : 1), pan })
    }
    const keydown = (ev: Event) => {
        const e = ev as KeyboardEvent, t = target(e)
        // Held keys repeat on screen, but a real key is only pressed once. Shortcuts stay silent (AltGr types characters).
        if (e.repeat || ((e.ctrlKey || e.metaKey) && !e.getModifierState?.("AltGraph")) || /^(Control|Meta|Alt)/.test(e.key)) return
        // On-screen keyboards do not say which key it was: they are heard through "beforeinput" below.
        if (!e.code || e.key === "Unidentified") return
        const field = isField(t)
        if (!field && !everywhere) return
        // On a button, Enter and Space already make it click.
        if (!field && (e.code === "Enter" || e.code === "Space") && asElement(t)?.matches(INTERACTIVE)) return
        if (mark(asElement(t)) === "off") return
        const secret = isSecret(t)
        held.set(e.code, secret)
        strike(e.code, secret)
    }
    const keyup = (ev: Event) => {
        const code = (ev as KeyboardEvent).code, secret = held.get(code)
        if (secret === undefined) return
        held.delete(code)
        const space = code === "Space" && !secret
        sound(board, space ? "spaceUp" : "up", { gain: share(), pan: space || secret ? 0 : ((placeOf(code).col - 6.5) / 6.5) * 0.28 })
    }
    const beforeinput = (ev: Event) => {
        const e = ev as InputEvent, t = target(e)
        if (!isField(t) || Date.now() - lastKey < 40 || mark(asElement(t)) === "off") return
        const line = e.inputType === "insertLineBreak" || e.inputType === "insertParagraph", back = e.inputType === "deleteContentBackward"
        if (!line && !back && e.inputType !== "insertText" && e.inputType !== "insertCompositionText") return
        const char = (e.data || "").slice(-1).toUpperCase()
        strike(line ? "Enter" : back ? "Backspace" : char === " " ? "Space" : /[A-Z]/.test(char) ? "Key" + char : "", isSecret(t))
    }
    return { keydown, keyup, beforeinput }
}

let running = false
let unlisten: (() => void) | null = null
// The page is only listened to while sounds are on.
function listen() {
    unlisten?.()
    unlisten = null
    if (!running || !on) return
    const root = options.root ?? document, clicks = voice(), board = options.keys === "off" ? null : sourceOf(options.keys)
    const all = Object.entries({ ...clickListeners(controlSelector()), ...(board ? keyListeners(board, options.keysIn === "page") : {}) }) as [string, (e: Event) => void][]
    const how = { capture: true, passive: true }
    all.forEach(([type, fn]) => root.addEventListener(type, fn, how))
    // Prepares the sounds between two frames, so the first press is not the one that computes them.
    const todo = [...CUES.map((c) => () => { sample(clicks.bank, c, clicks.tuning, clicks.cues?.[c] || undefined) }), ...(board ? PARTS.map((p) => () => { sample(board.bank, p, board.tuning) }) : [])]
    let timer: ReturnType<typeof setTimeout>
    const next = () => { todo.shift()?.(); if (todo.length) timer = setTimeout(next, 16) }
    timer = setTimeout(next, 200)
    // When sounds start on, the first tap wakes the audio.
    const wake = () => { const c = audio(); if (c && c.state !== "running") c.resume().catch((err: unknown) => warn("Audio could not start.", err)) }
    root.addEventListener("pointerup", wake, { ...how, once: true })
    unlisten = () => {
        clearTimeout(timer)
        all.forEach(([type, fn]) => root.removeEventListener(type, fn, how))
        root.removeEventListener("pointerup", wake, how)
    }
}

/** Makes any button turn sounds on and off, and keeps its aria-pressed right. Returns a function that undoes it. */
export function bindToggle(button: HTMLElement): () => void {
    const show = () => button.setAttribute("aria-pressed", String(isOn()))
    show()
    button.addEventListener("click", toggle)
    const off = onChange(show)
    return () => { button.removeEventListener("click", toggle); off() }
}
