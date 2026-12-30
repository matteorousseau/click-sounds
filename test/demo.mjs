// The demo page, which follows the skill: each gesture and the sounds a visitor hears.
import { createServer } from "node:http"
import { readFileSync } from "node:fs"
import { chromium } from "playwright"
import { sample, CUES } from "../dist/sounds.js"
const print = (d) => d.length + ":" + d.slice(40, 90).reduce((a, v) => a + v, 0).toFixed(4), prints = Object.fromEntries([...CUES, "on", "off"].map((c) => [print(sample("Nuage", c)), c]))
const srv = createServer((q, r) => { try { const f = q.url === "/" ? "/index.html" : q.url; r.setHeader("content-type", /js$/.test(f) ? "text/javascript" : /jpg$/.test(f) ? "image/jpeg" : "text/html"); r.end(readFileSync("demo" + f)) } catch { r.statusCode = 404; r.end() } }).listen(0)
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined })
let bad = 0
const run = async (opt, shot) => {
    const p = await (await b.newContext(opt)).newPage(); p.setDefaultTimeout(3000); const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => /\[click-sounds\]/.test(m.text()) && errs.push(m.text()))
    await p.addInitScript(() => { const L = (window.__s = []), P = AudioBufferSourceNode.prototype, st = P.start, sp = P.stop; P.start = function (...a) { const d = this.buffer.getChannelData(0); L.push(this.__r = { id: d.length + ":" + d.slice(40, 90).reduce((x, v) => x + v, 0).toFixed(4) }); return st.apply(this, a) }; P.stop = function (...a) { this.__r.cut = 1; return sp.apply(this, a) } })
    await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForTimeout(400)
    if (shot && process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${shot}.png` })
    for (const [what, act, want] of [
        ["sounds on", () => p.click("#sounds"), "on"], ["paper", () => p.selectOption("#paper", { index: 1 }), "select"], ["size", () => p.getByText("60 × 75").first().click(), "check"],
        ["frame off", () => p.click("#frame"), "uncheck"], ["frame on", () => p.click("#frame"), "check"], ["copies", async () => { await p.click("#more"); await p.click("#more") }, ""],
        ["guide opens", () => p.click("#guide-open"), "open"], ["guide closes", () => p.click("#guide-close"), "close"], ["guide again", () => p.click("#guide-open"), "open"], ["closed with Escape", () => p.keyboard.press("Escape"), "close"],
        ["note", () => p.click("summary"), "open"], ["order without a name", () => p.click(".send"), "error"], ["typing the name", () => p.keyboard.type("Ada"), ""], ["order", () => p.click(".send"), "press"],
    ]) { await act(); await p.waitForTimeout(150); const got = (await p.evaluate(() => window.__s.splice(0))).filter((s) => !s.cut).map((s) => prints[s.id] ?? "?").join(); if (got !== want) bad++; console.log(got === want ? "ok    " + what : `FAIL  ${what}: ${got}, wanted ${want}`) }
    const say = (what, got, want) => { if (got !== want) bad++; console.log(got === want ? "ok    " + what : `FAIL  ${what}: ${got}, wanted ${want}`) }
    const heard = async () => { await p.waitForTimeout(150); return (await p.evaluate(() => window.__s.splice(0))).filter((s) => !s.cut).map((s) => prints[s.id] ?? "other").join() }
    await p.click("#adjust"); say("panel opens", await heard(), "open")
    await p.locator("#d-pitch").focus(); await p.keyboard.press("ArrowLeft"); await p.keyboard.press("ArrowLeft"); say("a dial is heard at each step", await heard(), "other,other")
    say("the code follows", await p.textContent("#code"), 'start({ clicks: { from: "nuage", pitch: 0.9 } })')
    await p.getByText("Glass", { exact: true }).click(); say("a material is heard once", await heard(), "other"); say("and keeps the dials", await p.textContent("#code"), 'start({ clicks: { from: "glass", pitch: 0.9 } })')
    if (shot && process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${shot}-panel.png` })
    await p.getByText("Nuage", { exact: true }).click(); await p.click("#reset"); await heard(); say("reset", await p.textContent("#code"), 'start({ clicks: "nuage" })')
    await p.click("#adjust"); say("panel closes", await heard(), "close")
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (wide > 0 || errs.length) bad++, console.log("FAIL", wide, errs)
    if (shot && process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${shot}-end.png` })
}
await Promise.all([run({ viewport: { width: 1280, height: 860 } }, "desk"), run({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, "phone")])
await b.close(); srv.close(); console.log(bad ? bad + " wrong" : "all right"); process.exit(bad ? 1 : 0)
