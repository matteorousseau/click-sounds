// Compares every sound with the Framer component, sample by sample: node test/same-as-framer.mjs path/to/ClickSounds.tsx
import { readFileSync } from "node:fs"
import { transformSync } from "esbuild"
import { sample, CUES, PARTS } from "../dist/sounds.js"
const src = readFileSync(process.argv[2], "utf8").split("// ---------------------------------------------------------------- playing them")[0].replace(/^import .*$/gm, "")
const framer = await import("data:text/javascript," + encodeURIComponent(transformSync(src + "\nexport { sample }", { loader: "tsx" }).code))
let n = 0, bad = 0
for (const [banks, names] of [[["Switch", "Wood", "Soft", "Glass"], [...CUES, "on", "off"]], [["Thock", "Clack", "Rain"], PARTS]]) for (const b of banks) for (const x of names) {
    const a = sample(b, x), f = framer.sample(b, x)
    n++; if (a.length !== f.length || a.some((v, i) => v !== f[i])) { bad++; console.log("differs", b, x) }
}
console.log(`${n - bad}/${n} sounds identical`); process.exit(bad ? 1 : 0)
