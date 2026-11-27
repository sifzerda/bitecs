// src/ecs/systems/input.js

import { startState } from "../../state/startState.js"
import { WEAPONS } from "../weapons/config/weapons.js"
import { settings } from "./settings.js"
import { useGameStore, SCREEN } from "../../../store/gameStore.js"

const DEBUG = import.meta.env.DEV

export const input = {
    left: false,
    right: false,
    thrust: false,
    brake: false,
    fire: false,
    boost: false,
    deflect: false,

    mouseX: 0,
    mouseY: 0,
    worldX: 0,
    worldY: 0,
}

export const mouse = input

const ACTIONS = {
    ArrowLeft: "left",
    KeyA: "left",
    ArrowRight: "right",
    KeyD: "right",
    ArrowUp: "thrust",
    KeyW: "thrust",
    ArrowDown: "brake",
    KeyS: "brake",
    Space: "fire",
    ShiftLeft: "boost",
    ShiftRight: "boost",
    KeyX: "deflect",
}

const HELD_ACTIONS = [
    "left", "right", "thrust", "brake", "fire",
]

const heldKeys = new Set()

let mouseFire = false
let cleanup = null

function isPlaying() {
    const { screen, paused } = useGameStore.getState()

    return screen === SCREEN.PLAY && !paused
}

const matches = (target, selector) =>
    target instanceof Element &&
    target.closest(selector) !== null

const isEditable = target =>
    matches(target, "input, textarea, select, [contenteditable]")

const isInterfaceControl = target =>
    matches(target, "button, a") || isEditable(target)

const isCanvas = target =>
    target instanceof Element &&
    target.tagName === "CANVAS"

export const isMouseControlEnabled = () =>
    settings.controlScheme === "keyboardMouse"

function syncActions() {
    for (const action of HELD_ACTIONS) {
        input[action] = false
    }

    for (const code of heldKeys) {
        const action = ACTIONS[code]

        if (action !== "boost" && action !== "deflect") {
            input[action] = true
        }
    }

    input.fire ||= mouseFire
}

export function clearInput() {
    heldKeys.clear()

    mouseFire = false
    input.boost = false
    input.deflect = false

    syncActions()
}

function cycleWeapon(direction) {
    const count = WEAPONS.length

    if (!count) return

    startState.currentWeapon =
        (startState.currentWeapon + direction + count) % count
}

function debugWeaponSwitch(code) {
    if (code === "KeyQ") {
        cycleWeapon(-1)
    } else if (code === "KeyE") {
        cycleWeapon(1)
    } else if (/^Digit[0-9]$/.test(code)) {
        const index = (Number(code.at(-1)) + 9) % 10

        if (index < WEAPONS.length) {
            startState.currentWeapon = index
        }
    }
}

export function initializeInput(onPause) {
    disposeInput()

    const controller = new AbortController()
    const { signal } = controller

    function keydown(event) {
        if (isEditable(event.target)) return

        const code = event.code || event.key

        if (
            (code === "KeyP" || code === "Escape") &&
            useGameStore.getState().screen === SCREEN.PLAY
        ) {
            event.preventDefault()

            if (!event.repeat) {
                clearInput()
                onPause?.()
            }

            return
        }

        if (!isPlaying() || isInterfaceControl(event.target)) return

        const action = ACTIONS[code]

        if (!action) {
            if (DEBUG && !event.repeat) {
                debugWeaponSwitch(code)
            }

            return
        }

        event.preventDefault()

        if (action === "boost") {
            if (
                !event.repeat &&
                !heldKeys.has("ShiftLeft") &&
                !heldKeys.has("ShiftRight")
            ) {
                input.boost = true
            }
        } else if (action === "deflect" && !event.repeat) {
            input.deflect = true
        }

        heldKeys.add(code)
        syncActions()
    }

    function keyup(event) {
        heldKeys.delete(event.code || event.key)
        syncActions()
    }

    function mousemove(event) {
        input.mouseX = event.clientX
        input.mouseY = event.clientY
    }

    function mousedown(event) {
        if (
            !isPlaying() ||
            !isMouseControlEnabled() ||
            !isCanvas(event.target)
        ) return

        if (event.button === 0) {
            event.preventDefault()
            event.target.focus?.({ preventScroll: true })

            mouseFire = true
            syncActions()
        } else if (event.button === 2) {
            event.preventDefault()
            input.deflect = true
        }
    }

    function mouseup(event) {
        if (event.button !== 0) return

        mouseFire = false
        syncActions()
    }

    function contextmenu(event) {
        if (
            isPlaying() &&
            isMouseControlEnabled() &&
            isCanvas(event.target)
        ) {
            event.preventDefault()
        }
    }

    function wheel(event) {
        if (
            !DEBUG ||
            !isPlaying() ||
            !event.deltaY ||
            !isCanvas(event.target)
        ) return

        event.preventDefault()
        cycleWeapon(Math.sign(event.deltaY))
    }

    function blur() {
        clearInput()

        if (isPlaying()) {
            useGameStore.getState().setPaused(true)
        }
    }

    const handlers = {
        keydown,
        keyup,
        mousemove,
        mousedown,
        mouseup,
        contextmenu,
        wheel,
        blur,
    }

    for (const [event, handler] of Object.entries(handlers)) {
        window.addEventListener(event, handler, {
            signal,
            passive: false,
        })
    }

    document.addEventListener("visibilitychange", () => {
        if (document.hidden) blur()
    }, { signal })

    const unsubscribe = useGameStore.subscribe((state, previous) => {
        if (
            state.screen !== previous.screen ||
            state.paused !== previous.paused
        ) {
            clearInput()
        }
    })

    cleanup = () => {
        controller.abort()
        unsubscribe()
        clearInput()
    }

    return disposeInput
}

export function disposeInput() {
    const dispose = cleanup
    cleanup = null
    dispose?.()
}

if (import.meta.hot) {
    import.meta.hot.dispose(disposeInput)
}