// src/components/ScreenActions.jsx

import { useEffect, useEffectEvent } from "react"

const EDITABLE = "input,select,textarea,[contenteditable]"
const INTERACTIVE = `button,a,${EDITABLE}`

function matches(target, selector) {
    return target instanceof Element &&
        Boolean(target.closest(selector))
}

export function isInteractive(target) {
    return matches(target, INTERACTIVE)
}

export function useScreenKeys(actions) {
    const handleKey = useEffectEvent(event => {
        if (
            event.defaultPrevented ||
            event.repeat ||
            event.ctrlKey ||
            event.metaKey ||
            event.altKey ||
            matches(event.target, EDITABLE)
        ) {
            return
        }

        const action = actions[event.key.toLowerCase()]

        if (typeof action !== "function") return

        const navigationKey =
            event.key === "Escape" ||
            event.key === "Backspace"

        if (isInteractive(event.target) && !navigationKey) {
            return
        }

        event.preventDefault()
        action()
    })

    useEffect(() => {
        const listener = event => handleKey(event)

        window.addEventListener("keydown", listener)

        return () =>
            window.removeEventListener("keydown", listener)
    }, [])
}

export const actionClass =
    "cursor-pointer border border-green-400/40 bg-black/60 px-5 py-3 text-xs uppercase tracking-[0.2em] text-gray-300 transition hover:bg-cyan-400/10 hover:text-green-400 focus-visible:outline-2 focus-visible:outline-cyan-200 disabled:cursor-not-allowed disabled:opacity-30"

export function ScreenActions({ items }) {
    return (
        <div className="mt-2 flex flex-wrap justify-center gap-3">
            {items.map(item => item && (
                <button
                    key={item.label}
                    type="button"
                    className={actionClass}
                    disabled={item.disabled}
                    onClick={item.action}
                >
                    {item.label}
                </button>
            ))}
        </div>
    )
}