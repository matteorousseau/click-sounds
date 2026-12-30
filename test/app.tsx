import * as React from "react"
import { createRoot } from "react-dom/client"
import { Dialog, DropdownMenu, Select, Switch, Checkbox, Tabs, RadioGroup, Accordion } from "radix-ui"
import * as cs from "click-sounds"
import { SoundToggle, useSoundOn } from "click-sounds/react"
;(window as any).cs = cs
class Shadow extends HTMLElement { connectedCallback() { this.attachShadow({ mode: "open" }).innerHTML = "<button id=in>in shadow</button>" } }
customElements.define("x-shadow", Shadow)
function App() {
    const { on } = useSoundOn()
    const [gone, setGone] = React.useState(false), [plain, setPlain] = React.useState(false), [dlg, setDlg] = React.useState(false)
    return <main>
        <SoundToggle options={{ keys: "thock" }} id="t1" /><SoundToggle id="t2" /><i id="state">{String(on)}</i>
        <button id="b">button</button><a id="a" href="#x">link</a><button id="dis" disabled>dis</button><button id="adis" aria-disabled="true">adis</button>
        <button id="stop" onClick={(e) => { e.stopPropagation(); e.nativeEvent.stopImmediatePropagation() }}>stop</button>
        {!gone && <button id="gone" onClick={() => setGone(true)}>gone</button>}
        <button id="copy" onClick={() => cs.play("check")}>copy</button>
        <button id="late" onClick={() => setTimeout(() => cs.play("error"), 300)}>late</button>
        <button id="plain" onClick={() => setPlain(!plain)}>plain</button>
        <button id="aria" aria-expanded={plain} onClick={() => setPlain(!plain)}>aria</button>
        <button id="marked" data-click-sounds="open">marked</button><button id="typo" data-click-sounds="opne">typo</button>
        <div data-click-sounds="off"><button id="quiet">quiet</button><input id="quietf" /></div>
        <div id="card" onClick={() => {}}>div with onClick</div>
        <x-shadow />
        <input type="checkbox" id="cb" /><label htmlFor="cb" id="cbl">label</label>
        <input id="f" /><input id="pw" type="password" />
        <form onSubmit={(e) => e.preventDefault()}><input id="req" required /><button id="send">send</button></form>
        <Dialog.Root open={dlg} onOpenChange={(o) => { cs.play(o ? "open" : "close"); setDlg(o) }}><Dialog.Trigger id="dt">dialog</Dialog.Trigger><Dialog.Portal><Dialog.Content aria-describedby={undefined} style={{ position: "fixed", bottom: 0 }}><Dialog.Title>T</Dialog.Title><Dialog.Close id="dc">x</Dialog.Close></Dialog.Content></Dialog.Portal></Dialog.Root>
        <Dialog.Root><Dialog.Trigger id="dt0">bare dialog</Dialog.Trigger><Dialog.Portal><Dialog.Content aria-describedby={undefined} style={{ position: "fixed", bottom: 0 }}><Dialog.Title>T</Dialog.Title><Dialog.Close id="dc0">x</Dialog.Close></Dialog.Content></Dialog.Portal></Dialog.Root>
        <DropdownMenu.Root><DropdownMenu.Trigger id="mt">menu</DropdownMenu.Trigger><DropdownMenu.Portal><DropdownMenu.Content><DropdownMenu.Item id="mi">item</DropdownMenu.Item></DropdownMenu.Content></DropdownMenu.Portal></DropdownMenu.Root>
        <DropdownMenu.Root onOpenChange={(o) => cs.play(o ? "open" : "close")}><DropdownMenu.Trigger id="mt2">menu2</DropdownMenu.Trigger><DropdownMenu.Portal><DropdownMenu.Content><DropdownMenu.Item id="mi2">item</DropdownMenu.Item></DropdownMenu.Content></DropdownMenu.Portal></DropdownMenu.Root>
        <Select.Root><Select.Trigger id="st"><Select.Value placeholder="pick" /></Select.Trigger><Select.Portal><Select.Content><Select.Viewport><Select.Item value="a" id="sa"><Select.ItemText>A</Select.ItemText></Select.Item><Select.Item value="b" id="sb"><Select.ItemText>B</Select.ItemText></Select.Item></Select.Viewport></Select.Content></Select.Portal></Select.Root>
        <Switch.Root id="sw">sw</Switch.Root><Checkbox.Root id="rcb">c</Checkbox.Root>
        <RadioGroup.Root><RadioGroup.Item value="1" id="r1">1</RadioGroup.Item></RadioGroup.Root>
        <Tabs.Root defaultValue="1"><Tabs.List><Tabs.Trigger value="1" id="tab1">1</Tabs.Trigger><Tabs.Trigger value="2" id="tab2">2</Tabs.Trigger></Tabs.List></Tabs.Root>
        <Accordion.Root type="single" collapsible><Accordion.Item value="1"><Accordion.Trigger id="acc">acc</Accordion.Trigger><Accordion.Content>hey</Accordion.Content></Accordion.Item></Accordion.Root>
        <details><summary id="sum">s</summary>x</details>
    </main>
}
createRoot(document.getElementById("app")!).render(<React.StrictMode><App /></React.StrictMode>)
