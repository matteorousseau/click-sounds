# Click Sounds

Small mechanical sounds for the buttons, the links and the typing of a web page. They are made live in the browser, with no audio file and no dependency, and stay off until the visitor turns them on.

Also available as a [Framer component](https://www.framer.com/marketplace/components/click-sounds/). The `nuage` material and custom sounds are only in this version for now.

```sh
npm install github:matteorousseau/click-sounds
```

```ts
import { start, bindToggle } from "click-sounds"

start({ clicks: "wood" })
bindToggle(document.querySelector("#sounds"))
```

```tsx
import { SoundToggle } from "click-sounds/react"

<SoundToggle options={{ clicks: "wood" }} />
```

That is the whole setup. Buttons, links, checkboxes, switches, menus, sliders and form errors each get the right sound, without any markup.

## For coding agents

```sh
npx skills add matteorousseau/click-sounds --skill click-sounds
```

The skill explains which actions deserve a sound, which should stay silent, and the mistakes that show no error.

## Options

| Option | Values | Default |
| --- | --- | --- |
| `clicks` | `switch`, `wood`, `soft`, `glass`, `nuage`, or your own | `switch` |
| `keys` | `off`, `thock`, `clack`, `rain`, or your own | `off` |
| `keysIn` | `fields`, `page` | `fields` |
| `volume` | 0 to 100 | 60 |
| `keysVolume` | percent of the clicks | 80 |
| `controls` | `all`, `buttons`, or a CSS selector that narrows the list | `all` |
| `root` | the element to listen in | the page |
| `startOn` | on for someone who has not chosen yet | `false` |
| `storageKey` | where the choice is saved, `false` to forget it | `click-sounds` |

Call `start()` again to change any of them.

## Your own sounds

```ts
start({
  clicks: { from: "nuage", pitch: 0.9, length: 1.2, softness: 0.3, body: 2 },
  keys: { from: "rain", softness: 0.4 },
})
```

| Setting | |
| --- | --- |
| `pitch` | 0.5 is an octave lower, 2 an octave higher |
| `length` | 0.5 is drier, 3 rings longer |
| `softness` | from 0 to 1, takes the edge off |
| `body` | 0 keeps only the tick, 3 is a fuller knock |
| `cues` | clicks only: `{ slide: false }` silences an action, a list of contacts rewrites it |

The loudness is evened out after each change. The page in `demo/` has a panel to find a sound by ear and copy its code.

## Functions

| Function | |
| --- | --- |
| `play(cue)` | plays `press`, `check`, `uncheck`, `select`, `open`, `close`, `slide` or `error`. In the handler of a click, it replaces the sound of that click |
| `preview(sound, cue)` | lets someone hear a material, a keyboard or your own settings, even with sounds off |
| `turn(on)`, `toggle()`, `isOn()`, `onChange(fn)` | the visitor's choice |
| `bindToggle(button)` | makes a button turn sounds on and off |
| `stop()` | stops listening |
| `useSoundOn()` | React: `{ on, turn, toggle }` |

In the markup, `data-click-sounds="off"` silences an element and everything inside it, and `data-click-sounds="close"` (or any other cue) chooses the sound of a control.

## Good to know

- Works with server rendering: nothing runs on the server.
- Password, one-time code and card fields use one identical sound for every key. Nothing typed is stored or sent.
- Shortcuts and repeated keys are silent.

Made by Mattéo, [Nuage Design](https://nuage-design.com). MIT license.
