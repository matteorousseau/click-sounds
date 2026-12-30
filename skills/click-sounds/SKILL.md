---
name: click-sounds
description: Add small mechanical sounds to the buttons, links, form controls and typing of a website or web app with the click-sounds package. Use when a project depends on click-sounds or contains data-click-sounds, and when someone asks for click sounds, button sounds, UI sounds, keyboard or typing sounds, a sound toggle or a mute button, or says that such a sound is missing, doubled, late or annoying. Also use it to decide which actions should sound and which should stay silent.
---

# Click Sounds

Click Sounds makes a page sound like an object: a switch, a piece of wood, a pane of glass, a keyboard. It listens to the whole page, so controls need no markup, and works out from each one what happened: a press, a box being checked, a panel opening. The sounds are computed in the browser, with no audio file. Nothing is heard until the visitor turns sounds on.

| Import | What is there |
| --- | --- |
| `click-sounds` | `start`, `stop`, `turn`, `toggle`, `isOn`, `onChange`, `play`, `preview`, `bindToggle` |
| `click-sounds/react` | `SoundToggle`, `useSoundOn` |

Written for click-sounds 0.1. For names and types, trust the installed package: `node_modules/click-sounds/dist/*.d.ts`. This file covers what types cannot say: what deserves a sound, and what goes wrong without an error.

## Set up

If the project does not have the package yet: `npm install github:matteorousseau/click-sounds`. The name `click-sounds` alone may not be on npm yet, so do not install it from there without checking that it is this project.

Two things are needed: one `start()`, and a button that turns sounds on. Without the button nobody will ever hear anything, because sounds are off by default.

React and Next.js. `SoundToggle` calls `start()` itself and is already a client component:

```tsx
import { SoundToggle } from "click-sounds/react"

<SoundToggle options={{ clicks: "wood" }} className="icon-button" />
```

It comes without any style other than its icon, which follows the text color. Give it the class of the icon buttons next to it, and at least 40 by 40 px. If the header has one for desktop and one for phones, pass the same `options` to both.

Anything else, once, in the browser:

```ts
import { start, bindToggle } from "click-sounds"

start({ clicks: "wood" })
bindToggle(document.querySelector("#sounds")) // <button type="button" id="sounds">Sounds</button>
```

`bindToggle` maintains `aria-pressed`, so the name of the button must not change with its state: "Sounds", never "Turn sounds on" and then "Turn sounds off". In Vue or Svelte, call both when the component mounts, and call the function `bindToggle` returns when it unmounts.

Put the toggle where people look for settings that affect the whole site: the header, the footer, or the settings page if the app has one. Keep it out of banners and pop-ups.

## Choose the material

One material for the whole site. Mixing them breaks the illusion that the page is one object.

| `clicks` | What it is | Suits |
| --- | --- | --- |
| `switch` | bright, dry, very short | tools, dashboards, technical products. The default |
| `wood` | warmer and rounder | editorial sites, craft, hospitality, portfolios |
| `soft` | a muffled tap | calm products, and pages with a lot of clicking |
| `nuage` | light, dry ticks, like a pencil on card | studios, portfolios, quiet interfaces |
| `glass` | a fingernail on a thick pane | photography, fashion, objects, dark interfaces |

| `keys` | What it is | Suits |
| --- | --- | --- |
| `off` | the default | almost every site |
| `thock` | deep, padded | writing tools, long sessions |
| `clack` | bright, hard plastic | code, terminals, games of speed |
| `rain` | drops on canvas, no note at all | journals, quiet writing |

All of them are set to the same loudness, so choose on character. Tell the person which one you chose and why, in a sentence: they can hear it and you cannot.

## Make the sounds your own

Only when the person asks for it, or describes a sound none of the materials has. Start from the closest material and move one number at a time:

```ts
start({ clicks: { from: "nuage", pitch: 0.85, softness: 0.3 } })
```

| Setting | Range that makes sense | Words it answers |
| --- | --- | --- |
| `pitch` | 0.5 to 2, unchanged at 1 | lower, heavier, bigger; higher, lighter, smaller |
| `length` | 0.5 to 3, unchanged at 1 | drier, shorter; rounder, longer |
| `softness` | 0 to 1, unchanged at 0 | softer, muffled, padded, less sharp |
| `body` | 0 to 3, unchanged at 1 | just a tick; fuller, more wooden, more solid |

`keys` takes the same four: `keys: { from: "rain", softness: 0.4 }`. Loudness is evened out again after each change, so "quieter" is `volume`, never `softness`. Stay within about 20 % of the start for a nuance. Beyond that, another material is usually the better answer.

`cues` changes a single action. `false` silences it everywhere, which is the clean way to drop one kind of sound:

```ts
start({ clicks: { from: "nuage", cues: { slide: false } } })
```

A cue can also be written by hand, as a list of contacts (type `Hit`):

```ts
error: [
  { at: 0, noise: [["band", 900, 2, 1.7, 0.45]], modes: [[330, 12, 0.03]] },
  { at: 88, noise: [["band", 780, 2, 1.7, 0.4]] },
]
```

`noise` is `[filter, Hz, Q, decay in ms, level]` and `modes` are short resonances, `[Hz, decay in ms, level]`. Keep noise dominant, resonances under 15 ms and the whole under about 120 ms. With a longer resonance or a rising pitch, the sound becomes a note, and an interface that plays notes sounds like a video game. Never publish a hand-written cue nobody has listened to: use `preview({ from: "nuage", cues: { error } }, "error")` on a button and let the person judge.

## Decide what stays silent

The package gives a sound to every real control. Your work is mostly to remove some.

**Keep** the actions people do on purpose and not very often: submit, save, add, switch, check, open, choose.

**Silence** these with `data-click-sounds="off"`, which covers everything inside the element:

- Controls pressed many times in a row: steppers, calendar days, pagination, carousel arrows, the keys of a calculator.
- Anything that has its own audio: players, video calls, recorders, piano keys. A click over someone's voice is a defect.
- Lists of links people skim: tables of contents, footers, long menus. On a mostly editorial site, `controls: "buttons"` does it in one go.
- Moments where a cheerful little noise is out of place: deleting an account, a refused payment, health results, condolences.

**Leave silent** what the package does not play: hover, scroll, focus, page load, messages that arrive on their own, progress. Do not add them with `play()`. The person did nothing, so a sound there is an interruption.

**Typing is off for a reason.** It is the most frequent sound a page can make. Turn `keys` on only if writing is what the page is for (an editor, a chat, a typing game, one large search field). A contact form does not qualify. If only one part of the page is for writing, put `data-click-sounds="off"` on the other fields' containers.

**There is no success sound, and that is deliberate.** The press already answered the finger. When the request succeeds, show it on screen. Do not reuse `check` as a reward, and do not bring in a chime from elsewhere.

## Say what the page cannot show

These are recognised without help: native and ARIA checkboxes, radios and switches, `details`, `select`, range inputs, anything with `aria-expanded`, and a form the browser refuses.

The rest has to be told:

| Situation | What to write |
| --- | --- |
| A button opens a panel | Add `aria-expanded`. Screen readers need it too, and the sound follows |
| A button whose effect cannot be read from its attributes, such as the close button of a dialog | `data-click-sounds="close"` on it |
| A dialog or menu that also closes with Escape or a click outside | `play(open ? "open" : "close")` in its state callback, for example `onOpenChange` |
| Validation done in JavaScript, or a request that fails | `play("error")` where the error is set, next to the visible message |

The eight names are `press`, `check`, `uncheck`, `select`, `open`, `close`, `slide` and `error`.

```tsx
<Dialog.Root open={open} onOpenChange={(next) => { play(next ? "open" : "close"); setOpen(next) }}>
```

`play()` respects the visitor's choice, so never wrap it in `if (isOn())`. Called directly in the handler of a click, it **replaces** the sound of that click, so there is nothing to silence on the button. After an `await`, it is a second moment and has its own sound, which is right for an error.

Never let a sound be the only sign of something. Many people will have it off.

## What goes wrong without an error

- **No toggle on the page.** Everything is wired and nothing will ever be heard.
- **`startOn: true` to make it "work".** It surprises visitors in an office or a train. Use it only if the person asks for it. Even then, browsers stay silent until the first click or key.
- **A `div` with `onClick`.** It is not a control, so it stays silent. Make it a `button`. Do not add a selector to catch it: `controls` narrows the list and cannot widen it.
- **A wrong sound on a control you built.** The state is read as the finger lands, so `aria-expanded` and `aria-checked` must describe the present, and React must own them. A switch that never updates `aria-checked` says "check" every time.
- **Menus opened from the keyboard.** Radix and shadcn/ui cancel the click when Enter opens a menu, and Escape is not a click at all. With the mouse all seems well. Wire `onOpenChange`, and test with the keyboard.
- **The callback of a component that also opens by itself.** `play()` in `onOpenChange` sounds even when the code opened the dialog, for example on a timer. Check who opened it.
- **`play()` in an effect.** `useEffect(() => play("open"), [open])` runs on mount and twice in development. Play from the handler.
- **`play()` late in a slow handler.** Beyond 40 ms after the click it no longer replaces the press, and both are heard. Call it first, then do the work.
- **A misspelled name.** TypeScript refuses it in `play()`, but not in `data-click-sounds="opne"`. The console says so once.
- **Settings that replace each other.** `start({ clicks: { from: "nuage", pitch: 0.9 } })` replaces the whole of `clicks`. Calling it later with only `length` loses the pitch: pass all the settings together.
- **Two copies of the package**, for example one from a CDN and one bundled. Each one listens, and every click is doubled.
- **An iPhone in silent mode** can mute the page. Say it before someone spends an hour on it.

## Privacy

Passwords, one-time codes and card fields use one identical sound for every key, so that a recording says nothing about what is typed. This relies on `type="password"` or on the `autocomplete` attribute: give secret fields the right one. Nothing typed is stored or sent.

## Check your work

You cannot hear the result, so check what can be checked:

1. Type check, then list the names written by hand:
   `grep -rnoE "data-click-sounds=\"[^\"]*\"|\bplay\([^)]*\)" src`
2. In a browser, turn sounds on, then go through each kind of control with the mouse and again with the keyboard. To see what plays, paste this in the console first. It prints one line for each sound:
   ```js
   const s = AudioBufferSourceNode.prototype.start
   AudioBufferSourceNode.prototype.start = function (...a) { console.log("sound", Math.round(this.buffer.duration * 1000) + " ms"); return s.apply(this, a) }
   ```
   A sound that `play()` replaces is printed too, although nobody hears it: two lines are normal there.
3. Reload with sounds on. The first click must be heard.
4. No `[click-sounds]` line in the console.

Then tell the person which material you chose, what you silenced and why, and that they are the one who has to listen.
