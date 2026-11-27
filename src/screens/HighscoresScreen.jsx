// src/screens/HighscoresScreen.jsx

import { useState, useMemo } from "react"

import FlightLayout2 from "../components/FlightLayout2.jsx"

import {
    ScreenActions,
    useScreenKeys,
} from "../components/ScreenActions.jsx"

import {
    getHighscores,
} from "../state/highscores.js"

import {
    formatLevelLabel,
    GAME_MODE,
} from "../../store/gameStore.js"

const MODES = [
    [GAME_MODE.CAMPAIGN, "CAMPAIGN"],
    [GAME_MODE.SURVIVAL, "SURVIVAL"],
]

export default function HighscoresScreen({ onBack }) {
    const [mode, setMode] = useState(
        GAME_MODE.CAMPAIGN
    )

    const rows = useMemo(
        () => getHighscores(mode),
        [mode]
    )

    const survival =
        mode === GAME_MODE.SURVIVAL

    useScreenKeys({
        enter: onBack,
        escape: onBack,
        backspace: onBack,
    })

    return (
        <FlightLayout2
            title="HIGHSCORES"
            footer="LOCAL RECORDS"
            scrollable
        >
            <div className="mx-auto mt-8 max-w-2xl font-mono text-white/80">

                <div className="mb-6 flex gap-2">
                    {MODES.map(([value, label]) => (
                        <button
                            key={value}
                            type="button"
                            onClick={() => setMode(value)}
                            aria-pressed={mode === value}
                            className={`flex-1 border p-3 text-xs ${
                                mode === value
                                    ? "border-cyan-300 bg-cyan-400/10 text-cyan-200"
                                    : "border-white/10 text-white/50"
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                {rows.length > 0 ? (
                    <table className="w-full text-left text-sm">

                        <thead className="text-cyan-300">
                            <tr>
                                <th className="p-3">Rank</th>
                                <th>Score</th>

                                <th>
                                    {survival
                                        ? "Round"
                                        : "Encounter"}
                                </th>
                            </tr>
                        </thead>

                        <tbody>
                            {rows.map((row, index) => (
                                <tr
                                    key={row.id}
                                    className="border-t border-white/10"
                                >
                                    <td className="p-3">
                                        {index + 1}
                                    </td>

                                    <td>
                                        {row.score.toLocaleString()}
                                    </td>

                                    <td>
                                        {survival
                                            ? `ROUND ${row.round}`
                                            : formatLevelLabel(row.level)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>

                    </table>
                ) : (
                    <p className="py-10 text-center text-sm text-white/50">
                        Complete a run to set your first record.
                    </p>
                )}

                <ScreenActions items={[
                    {
                        label: "Back",
                        action: onBack,
                    },
                ]} />

            </div>
        </FlightLayout2>
    )
}