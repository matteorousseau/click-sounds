// Every sound, plain and with extreme settings: finite, not too loud, same loudness whatever the tuning.
import { sample, CUES, PARTS } from "../dist/sounds.js"
const loud = (d) => { const n = 576, k = Math.exp((-2 * Math.PI * 500) / 48000); let low = 0, sum = 0, max = 0; const sq = []; for (let i = 0; i < d.length; i++) { low = (1 - k) * d[i] + k * low; const v = d[i] - low * 0.75; sq.push(v * v); sum += v * v; if (i >= n) sum -= sq[i - n]; max = Math.max(max, sum) } return Math.sqrt(max / n) }
const values = { pitch: [0.5, 1, 2], length: [0.5, 1, 3], softness: [0, 0.5, 1], body: [0, 1, 3] }
let n = 0, bad = 0, lo = 9, hi = 0
for (const [banks, names] of [[["Switch", "Wood", "Soft", "Glass", "Nuage"], [...CUES, "on", "off"]], [["Thock", "Clack", "Rain"], PARTS]]) for (const b of banks) for (const x of names) {
    const plain = loud(sample(b, x))
    for (const pitch of values.pitch) for (const length of values.length) for (const softness of values.softness) for (const body of values.body) {
        const d = sample(b, x, { pitch, length, softness, body }), l = loud(d) / plain, peak = d.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
        n++; lo = Math.min(lo, l); hi = Math.max(hi, l)
        if (!d.every(Number.isFinite) || peak > 0.51 || l < 0.7 || l > 1.4) { if (bad++ < 8) console.log("check", b, x, { pitch, length, softness, body }, "peak", peak.toFixed(2), "loudness ×" + l.toFixed(2)) }
    }
}
console.log(`${n - bad}/${n} settings fine, loudness between ×${lo.toFixed(2)} and ×${hi.toFixed(2)}`); process.exit(bad ? 1 : 0)
