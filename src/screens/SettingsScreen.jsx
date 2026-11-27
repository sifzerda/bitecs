// src/screens/SettingsScreen.jsx

import { useState } from "react"
import { ScreenActions, useScreenKeys } from "../components/ScreenActions.jsx"
import { getSettings, saveSettings, DEFAULT_SETTINGS, GRAPHICS_PRESETS } from "../ecs/systems/settings.js"
import FlightLayout2 from "../components/FlightLayout2.jsx"

const QUALITY_OPTIONS = Object.entries(GRAPHICS_PRESETS)

const CONTROL_OPTIONS = [
    ["keyboard", "Keyboard only"],
    ["keyboardMouse", "Mouse + keyboard"],
]

function Toggle({ label, checked, onChange, disabled }) {
    return (
        <label className="flex justify-between gap-4">
            <span className={disabled ? "opacity-40" : ""}>
                {label}
            </span>

            <input
                type="checkbox"
                checked={checked}
                disabled={disabled}
                onChange={e => onChange(e.target.checked)}
                className="accent-cyan-400"
            />
        </label>
    )
}

export default function SettingsScreen({ onBack }) {
    const [draft, setDraft] = useState(getSettings)
    const [error, setError] = useState("")

    const graphics = GRAPHICS_PRESETS[draft.quality]

    function change(key, value) {
        setDraft(previous => ({
            ...previous,
            [key]: value,
        }))
    }

    function save() {
        if (saveSettings(draft)) {
            onBack?.()
        } else {
            setError("Could not save settings.")
        }
    }

    useScreenKeys({
        escape: () => onBack?.(),
        backspace: () => onBack?.(),
    })

    return (
        <FlightLayout2
            title="SETTINGS"
            footer="FLIGHT CONFIGURATION"
            size="xl"
            centered
            scrollable
        >
            <form
                className="mx-auto w-full max-w-lg space-y-6 font-mono text-sm text-white/80"
                onSubmit={e => {
                    e.preventDefault()
                    save()
                }}
            >
                <fieldset className="space-y-3">
                    <legend className="mb-3 text-cyan-300">
                        CONTROLS
                    </legend>

                    {CONTROL_OPTIONS.map(([value, label]) => (
                        <label
                            key={value}
                            className="flex justify-between gap-4"
                        >
                            {label}

                            <input
                                type="radio"
                                name="controls"
                                checked={draft.controlScheme === value}
                                onChange={() =>
                                    change("controlScheme", value)
                                }
                                className="accent-cyan-400"
                            />
                        </label>
                    ))}
                </fieldset>

                <fieldset className="space-y-4">
                    <legend className="mb-3 text-cyan-300">
                        GRAPHICS
                    </legend>

                    <label className="flex items-center justify-between gap-4">
                        Quality

                        <select
                            className="rounded border border-white/15 bg-slate-950 p-2 capitalize"
                            value={draft.quality}
                            onChange={e =>
                                change("quality", e.target.value)
                            }
                        >
                            {QUALITY_OPTIONS.map(([name, config]) => (
                                <option key={name} value={name}>
                                    {name} · DPR {config.dpr}
                                </option>
                            ))}
                        </select>
                    </label>

                    <div className="space-y-2 rounded border border-cyan-400/20 bg-black/30 p-4 text-xs">
                        {[
                            ["Pixel ratio", graphics.dpr],
                            ["Particles", `${graphics.particles * 100}%`],
                            ["Stars", `${graphics.stars * 100}%`],
                            ["Nebula", `${graphics.nebulaFPS} Hz`],
                            ["Meteors", graphics.meteors],
                            ["Environment", graphics.environment ? "On" : "Off"],
                            ["Antialiasing", graphics.smaa ? "SMAA" : "Off"],
                        ].map(([label, value]) => (
                            <div
                                key={label}
                                className="flex justify-between"
                            >
                                <span className="text-white/50">
                                    {label}
                                </span>

                                <span>{value}</span>
                            </div>
                        ))}
                    </div>

                    <Toggle
                        label="Bloom"
                        checked={draft.bloom && graphics.bloom}
                        disabled={!graphics.bloom}
                        onChange={value => change("bloom", value)}
                    />

                    <Toggle
                        label="Show FPS"
                        checked={draft.fps}
                        onChange={value => change("fps", value)}
                    />
                </fieldset>

                <p className="text-xs text-white/50">
                    Graphics quality affects visual detail and
                    rendering performance, not gameplay simulation.
                    Back discards changes. Save remembers them.
                </p>

                {error && (
                    <p role="alert" className="text-red-300">
                        {error}
                    </p>
                )}

                <ScreenActions items={[
                    {
                        label: "Back",
                        action: onBack,
                    },
                    {
                        label: "Defaults",
                        action: () =>
                            setDraft({ ...DEFAULT_SETTINGS }),
                    },
                    {
                        label: "Save",
                        action: save,
                    },
                ]} />
            </form>
        </FlightLayout2>
    )
}