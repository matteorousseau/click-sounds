"use client"
import * as React from "react"
import { isOn, onChange, start, toggle, turn, type Options } from "./index.js"

/** Whether sounds are on, and how to change it. Safe with server rendering: always off until the page is live. */
export function useSoundOn(): { on: boolean; turn: (on: boolean) => void; toggle: () => void } {
    const on = React.useSyncExternalStore(onChange, isOn, () => false)
    return { on, turn, toggle }
}

export interface SoundToggleProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick" | "children"> {
    /** Options of start(). Leave out if start() is called elsewhere. */
    options?: Options
}

/**
 * The button that turns sounds on and off. It starts Click Sounds by itself and can be placed more
 * than once. It has no style beyond its icon, which takes the text color: size and color come from className.
 */
export function SoundToggle({ options, "aria-label": label = "Sounds", ...rest }: SoundToggleProps) {
    const { on } = useSoundOn()
    const { root: _root, ...plain } = options ?? {}
    const key = JSON.stringify(plain)
    React.useEffect(() => { start(options) }, [key, options?.root])
    return (
        <button type="button" {...rest} aria-label={label} aria-pressed={on} onClick={toggle}>
            <svg width="1.125em" height="1.125em" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: "block" }}>
                <path d="M3 7h2.5L9 4v10L5.5 11H3z" />
                {on ? <path d="M11.5 6.5a3.5 3.5 0 0 1 0 5M13.5 4.5a6.4 6.4 0 0 1 0 9" /> : <path d="M12 7l4 4M16 7l-4 4" />}
            </svg>
        </button>
    )
}
