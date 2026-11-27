// src/ecs/systems/settings.js

import { useSyncExternalStore } from "react"

const KEY = "asteroids.settings.v1"

export const GRAPHICS_PRESETS = {
    low: {
        dpr: 1,
        particles: 0.25,
        stars: 0.4,
        meteors: 0,
        nebulaFPS: 4,
        nebulaScale: 0.25,
        bloom: false,
        vignette: false,
        noise: false,
        smaa: false,
        environment: false,
        pointLight: false,
    },

    medium: {
        dpr: 1.25,
        particles: 0.5,
        stars: 0.7,
        meteors: 8,
        nebulaFPS: 8,
        nebulaScale: 0.4,
        bloom: true,
        vignette: true,
        noise: false,
        smaa: false,
        environment: true,
        pointLight: false,
    },

    high: {
        dpr: 1.5,
        particles: 0.75,
        stars: 0.85,
        meteors: 16,
        nebulaFPS: 10,
        nebulaScale: 0.5,
        bloom: true,
        vignette: true,
        noise: true,
        smaa: true,
        environment: true,
        pointLight: true,
    },

    ultra: {
        dpr: 2,
        particles: 1,
        stars: 1,
        meteors: 24,
        nebulaFPS: 15,
        nebulaScale: 0.65,
        bloom: true,
        vignette: true,
        noise: true,
        smaa: true,
        environment: true,
        pointLight: true,
    },
}

export const QUALITY_DPR = Object.fromEntries(
    Object.entries(GRAPHICS_PRESETS).map(
        ([key, preset]) => [key, preset.dpr]
    )
)

export const DEFAULT_SETTINGS = Object.freeze({
    controlScheme: "keyboardMouse",
    bloom: true,
    quality: "medium",
    fps: false,
})

function sanitize(value = {}) {
    return {
        controlScheme:
            value.controlScheme === "keyboard"
                ? "keyboard"
                : "keyboardMouse",

        quality:
            Object.hasOwn(GRAPHICS_PRESETS, value.quality)
                ? value.quality
                : DEFAULT_SETTINGS.quality,

        bloom:
            typeof value.bloom === "boolean"
                ? value.bloom
                : DEFAULT_SETTINGS.bloom,

        fps:
            typeof value.fps === "boolean"
                ? value.fps
                : DEFAULT_SETTINGS.fps,
    }
}

function load() {
    try {
        return sanitize(
            JSON.parse(localStorage.getItem(KEY)) ?? {}
        )
    } catch {
        return { ...DEFAULT_SETTINGS }
    }
}

let snapshot = Object.freeze(load())

export const settings = { ...snapshot }

const listeners = new Set()

export function subscribeSettings(listener) {
    listeners.add(listener)

    return () => listeners.delete(listener)
}

export function getSettings() {
    return snapshot
}

export function getGraphics() {
    return GRAPHICS_PRESETS[settings.quality]
}

export function useSettings() {
    return useSyncExternalStore(
        subscribeSettings,
        getSettings,
        () => DEFAULT_SETTINGS
    )
}

export function useGraphics() {
    const { quality } = useSettings()

    return GRAPHICS_PRESETS[quality]
}

export function saveSettings(patch) {
    const next = sanitize({
        ...snapshot,
        ...patch,
    })

    try {
        localStorage.setItem(
            KEY,
            JSON.stringify(next)
        )
    } catch {
        return false
    }

    Object.assign(settings, next)
    snapshot = Object.freeze(next)

    for (const listener of listeners) {
        listener()
    }

    return true
}

export function setControlScheme(controlScheme) {
    return saveSettings({ controlScheme })
}