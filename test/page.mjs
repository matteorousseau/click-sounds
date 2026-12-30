// Real gestures in Chromium on a React page with Radix controls. Every sound is recognised by its samples. CHROME=path to use another browser.
import { mkdirSync, writeFileSync } from "node:fs"
import { createServer } from "node:http"
import { buildSync } from "esbuild"
import { chromium } from "playwright"
import { sample, CUES, PARTS } from "../dist/sounds.js"
const js = buildSync({ entryPoints: ["test/app.tsx"], bundle: true, write: false, jsx: "automatic", alias: { "click-sounds": "./dist/index.js", "click-sounds/react": "./dist/react.js" }, define: { "process.env.NODE_ENV": '"development"' } }).outputFiles[0].text
const srv = createServer((q, r) => { r.setHeader("content-type", q.url === "/m.js" ? "text/javascript" : "text/html"); r.end(q.url === "/m.js" ? js : '<!doctype html><meta name=viewport content="width=device-width"><style>main>*{margin:6px}</style><div id=app></div><script src=/m.js></script>') }).listen(0)
const url = `http://localhost:${srv.address().port}/`
const prints = {}; const print = (d) => d.length + ":" + d.slice(40, 90).reduce((a, v) => a + v, 0).toFixed(4)
for (const [bs, ns] of [[["Switch", "Wood", "Soft", "Glass", "Nuage"], [...CUES, "on", "off"]], [["Thock", "Clack", "Rain"], PARTS]]) for (const b of bs) for (const n of ns) prints[print(sample(b, n))] = b + "/" + n
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined })
let n = 0, bad = 0
const ok = (what, got, want) => { n++; const g = JSON.stringify(got), w = JSON.stringify(want); if (g !== w) bad++; console.log(g === w ? "ok    " + what : `FAIL  ${what}: got ${g}, wanted ${w}`) }
const open = async (saved, opt = {}) => {
    const c = await b.newContext(opt), p = await c.newPage(); p.setDefaultTimeout(3000); p.logs = []
    p.on("console", (m) => /error|warning/.test(m.type()) && !/favicon/.test(m.text()) && p.logs.push(m.text())); p.on("pageerror", (e) => p.logs.push(e.message))
    await p.addInitScript((saved) => {
        if (saved != null) localStorage.setItem("click-sounds", saved)
        const L = (window.__s = []), st = AudioBufferSourceNode.prototype.start, sp = AudioBufferSourceNode.prototype.stop
        AudioBufferSourceNode.prototype.start = function (...a) { const d = this.buffer.getChannelData(0); L.push(this.__r = { id: d.length + ":" + d.slice(40, 90).reduce((x, v) => x + v, 0).toFixed(4), at: performance.now() }); return st.apply(this, a) }
        AudioBufferSourceNode.prototype.stop = function (...a) { this.__r.cut = performance.now() - this.__r.at; return sp.apply(this, a) }
    }, saved)
    await p.goto(url); await p.waitForTimeout(400)
    p.heard = async (ms = 120) => { await p.waitForTimeout(ms); const l = await p.evaluate(() => window.__s.splice(0)); p.cuts = l.filter((s) => s.cut != null).map((s) => s.cut); return l.filter((s) => s.cut == null).map((s) => prints[s.id] ?? s.id) }
    p.tap = async (id) => { await p.locator("#" + id).click({ force: /dis/.test(id), timeout: 3000 }); return p.heard() }
    return p
}
const sw = (...l) => l.map((x) => "Switch/" + x), th = (...l) => l.map((x) => "Thock/" + x)
{ const p = await open(null)
  ok("off at first: silent", await p.tap("b"), [])
  ok("turning on says it once", await p.tap("t1"), sw("on"))
  ok("both toggles agree", await p.locator("[aria-pressed=true]").count(), 2)
  for (const [id, want, what] of [["b", ["press"], "button"], ["a", ["press"], "link"], ["adis", [], "aria-disabled is silent"], ["stop", ["press"], "stopPropagation does not hide a click"], ["gone", ["press"], "a button that removes itself"], ["copy", ["check"], "play() in the handler replaces the press"], ["aria", ["open"], "aria-expanded opens"], ["aria", ["close"], "aria-expanded closes"], ["plain", ["press"], "no aria-expanded: only a press"], ["marked", ["open"], "data-click-sounds=open"], ["typo", ["press"], "unknown name falls back"], ["quiet", [], "data-click-sounds=off"], ["card", [], "a div with onClick is not a control"], ["cbl", ["check"], "label of a checkbox"], ["cb", ["uncheck"], "checkbox"], ["dt0", ["open"], "Radix dialog, nothing wired"], ["dc0", ["press"], "its close button"], ["dt", ["open"], "Radix dialog with onOpenChange: once"], ["dc", ["close"], "its close button: once"], ["sw", ["check"], "Radix switch"], ["sw", ["uncheck"], "Radix switch back"], ["rcb", ["check"], "Radix checkbox"], ["r1", ["check"], "Radix radio"], ["tab2", ["press"], "Radix tab"], ["acc", ["open"], "Radix accordion"], ["acc", ["close"], "Radix accordion back"], ["sum", ["open"], "details"], ["sum", ["close"], "details back"], ["send", ["error"], "invalid form: the error replaces the press"]]) ok(what, await p.tap(id), sw(...want))
  await p.locator("#copy").click(); await p.heard(); ok("the replaced press was cut before it could be heard (< 11 ms)", p.cuts.length === 1 && p.cuts[0] < 11, true)
  await p.locator("#late").click(); ok("a result that comes later has its own sound", await p.heard(500), sw("press", "error"))
  await p.locator("#dt0").click(); await p.heard(); await p.keyboard.press("Escape"); ok("Escape, nothing wired: silent", await p.heard(), [])
  await p.locator("#dt").click(); await p.heard(); await p.keyboard.press("Escape"); ok("Escape, wired on onOpenChange", await p.heard(), sw("close"))
  ok("Radix menu, nothing wired", await p.tap("mt"), sw("open")); ok("its item", await p.tap("mi"), sw("press"))
  ok("Radix menu wired", await p.tap("mt2"), sw("open")); ok("its item, wired", await p.tap("mi2"), sw("close"))
  ok("Radix select, nothing wired", await p.tap("st"), sw("open")); ok("its option", await p.tap("sb"), sw("select"))
  await p.locator("#mt").focus(); await p.keyboard.press("Enter"); ok("Radix menu opened with Enter, nothing wired: silent", await p.heard(), []); await p.keyboard.press("Escape"); await p.heard()
  await p.locator("#mt2").focus(); await p.keyboard.press("Enter"); ok("opened with Enter, wired", await p.heard(), sw("open")); await p.keyboard.press("Escape"); ok("and closed with Escape", await p.heard(), sw("close"))
  await p.locator("#b").focus(); await p.keyboard.press("Enter"); ok("Enter on a button", await p.heard(), sw("press"))
  await p.locator("x-shadow #in").click(); ok("button in a web component", await p.heard(), sw("press"))
  await p.locator("#f").click(); await p.heard(); await p.keyboard.press("a", { delay: 20 }); const s = await p.heard(); ok("a letter: down, up", [/^Thock\/key/.test(s[0]), s[1], s.length], [true, "Thock/up", 2])
  await p.keyboard.press("Space", { delay: 20 }); ok("space", await p.heard(), th("space", "spaceUp"))
  await p.keyboard.press("Control+a"); ok("shortcut silent", await p.heard(), [])
  await p.locator("#pw").click(); await p.heard(); await p.keyboard.type("aP p"); ok("password: every key the same", [...new Set(await p.heard())], th("key1", "up"))
  await p.locator("#quietf").click(); await p.heard(); await p.keyboard.type("abc"); ok("typing in a silenced area", await p.heard(), [])
  await p.locator("#req").click(); await p.heard(); await p.keyboard.press("Enter", { delay: 20 }); ok("Enter on an invalid field", (await p.heard()).sort(), [...sw("error"), ...th("enter", "up")].sort())
  await p.evaluate(() => cs.start({ clicks: "wood", keys: "off" })); ok("options change live", await p.tap("b"), ["Wood/press"])
  await p.locator("#f").click(); await p.keyboard.type("ab"); ok("keys off", await p.heard(), [])
  await p.evaluate(() => { cs.start({ clicks: "marble" }); cs.play("sucess") }); ok("a wrong name keeps the last good one", await p.tap("b"), ["Wood/press"])
  ok("wrong names are told in the console", p.logs.filter((l) => /\[click-sounds\]/.test(l)).length, 3)
  ok("nothing else in the console", p.logs.filter((l) => !/\[click-sounds\]/.test(l)), [])
  const custom = async (clicks, id = "b") => { await p.evaluate((clicks) => cs.start({ clicks }), clicks); return p.tap(id) }
  ok("nuage", await custom("nuage"), ["Nuage/press"])
  const low = await custom({ from: "nuage", pitch: 0.8, body: 2 }); ok("a tuned sound is heard, and is not the original", [low.length, prints[low[0]] ?? /^Nuage/.test(low[0])], [1, false])
  ok("a cue set to false is silent", await custom({ from: "nuage", cues: { press: false } }), []); ok("the others are not", await p.tap("sum"), ["Nuage/open"]); await p.tap("sum")
  const own = await custom({ from: "nuage", cues: { press: [{ at: 0, noise: [["low", 800, 0.7, 4, 1]] }] } }); ok("a cue written by hand", [own.length, /^Nuage/.test(own[0])], [1, false])
  ok("an unknown from keeps the last good one", (await custom({ from: "cloud" })).join() === own.join(), true)
  await p.evaluate(() => cs.start({ clicks: "wood" }))
  await p.locator("#t2").click(); ok("turning off says it once", await p.heard(), ["Wood/off"]); ok("then silent", await p.tap("b"), [])
  await p.evaluate(() => cs.preview("glass")); ok("preview is heard while off", await p.heard(), ["Glass/press"])
  ok("the choice is saved", await p.evaluate(() => localStorage.getItem("click-sounds")), "0")
  await p.evaluate(() => { const b = document.createElement("button"); b.id = "own"; b.textContent = "own"; document.querySelector("main").prepend(b); cs.bindToggle(b) })
  ok("bindToggle", await p.tap("own"), ["Wood/on"]); ok("aria-pressed", await p.locator("#own").getAttribute("aria-pressed"), "true") }
{ const p = await open("1"); ok("a visitor who comes back hears the first click", await p.tap("b"), sw("press")) }
{ const p = await open(null); await p.evaluate(() => cs.start({ startOn: true })); ok("startOn", [await p.locator("#state").textContent(), ...(await p.tap("b"))], ["true", ...sw("press")]) }
{ const p = await open("1", { ...{ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true } }); await p.locator("#b").tap(); ok("tap on a phone", await p.heard(), sw("press")); await p.locator("#mt").tap(); ok("Radix menu on a phone", await p.heard(), sw("open")) }
console.log(`${n - bad}/${n}`); await b.close(); srv.close(); process.exit(bad ? 1 : 0)
