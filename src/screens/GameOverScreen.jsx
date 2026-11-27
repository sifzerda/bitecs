// src/screens/GameOverScreen.jsx

import { startState } from "../state/startState.js"
import FlightLayout2 from "../components/FlightLayout2.jsx"
import { ScreenActions, useScreenKeys } from "../components/ScreenActions.jsx"
import { GAME_MODE, useGameStore } from "../../store/gameStore.js"

export function GameOverScreen({
    onRestart,
    onMenu,
}) {
    const mode = useGameStore(s => s.mode)
    const round = useGameStore(s => s.survivalRound)
    const survival = mode === GAME_MODE.SURVIVAL

    useScreenKeys({
        enter: onRestart,
        escape: onMenu,
        backspace: onMenu,
    })

    return (
        <FlightLayout2
            title="GAME OVER"
            footer="SHIP DESTROYED"
        >
            <div className="mt-10 text-center font-mono">

                {survival && (
                    <div className="mb-6">
                        <p className="text-xs text-cyan-300">
                            SURVIVAL MODE
                        </p>

                        <p className="mt-2 text-4xl text-white">
                            ROUND {round}
                        </p>

                        <p className="mt-2 text-xs text-white/50">
                            {round - 1} rounds completed
                        </p>
                    </div>
                )}

                <p className="text-red-300">
                    FINAL SCORE
                </p>

                <p className="mt-4 text-3xl text-yellow-300">
                    {startState.score.toLocaleString()}
                </p>

                <ScreenActions items={[
                    { label: "Restart [Enter]", action: onRestart },
                    { label: "Main menu [Esc]", action: onMenu },
                ]} />

            </div>
        </FlightLayout2>
    )
}