// src/components/HUD.jsx

import { memo, useEffect, useState } from "react"
import { useShallow } from "zustand/react/shallow"

import { startState } from "../state/startState.js"
import { skipWave } from "../ecs/waves/waveSystem.js"

import {
    useGameStore,
    formatLevelLabel,
    isBossLevel,
    GAME_MODE,
} from "../../store/gameStore.js"

const HUD_INTERVAL = 50
const BUTTON_CLASS = "bg-transparent border-2 font-mono text-xs px-2 py-1 hover:text-black transition-colors"

function readHUD() {
    return {
        score: startState.score,
        health: Math.max(0, Math.round(startState.health)),
        lives: startState.lives,
        asteroidsRemaining: startState.asteroidsRemaining,
    }
}

function useHUD(paused, level, round) {
    const [hud, setHUD] = useState(readHUD)

    useEffect(() => {
        let previous = readHUD()

        setHUD(previous)

        if (paused) return

        const timer = setInterval(() => {
            const health = Math.max(0, Math.round(startState.health))

            if (
                previous.score === startState.score &&
                previous.health === health &&
                previous.lives === startState.lives &&
                previous.asteroidsRemaining === startState.asteroidsRemaining
            ) {
                return
            }

            previous = readHUD()
            setHUD(previous)
        }, HUD_INTERVAL)

        return () => clearInterval(timer)

    }, [paused, level, round])

    return hud
}

function HUDButton({ children, onClick, debug = false }) {
    const color = debug
        ? "border-cyan-400 text-cyan-400 hover:bg-cyan-400"
        : "border-green-400 text-green-400 hover:bg-green-400"

    return (
        <button
            type="button"
            tabIndex={-1}
            className={`${BUTTON_CLASS} ${color}`}
            onClick={event => {
                event.currentTarget.blur()
                onClick()
            }}
        >
            {children}
        </button>
    )
}

function HealthBar({ health }) {
    const ratio = Math.max(0, Math.min(1, health / 100))

    const color = ratio > 0.5
        ? "#44ff88"
        : ratio > 0.25
            ? "#ffdd44"
            : "#ff4466"

    return (
        <div className="flex items-center gap-2 text-xs">
            <span>HP</span>

            <div
                role="progressbar"
                aria-label="Ship health"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.min(100, health)}
                className="w-20 h-2 bg-gray-700 rounded-full overflow-hidden"
            >
                <div
                    className="h-full transition-[width] duration-150"
                    style={{
                        width: `${ratio * 100}%`,
                        background: color,
                    }}
                />
            </div>

            <span>{health}</span>
        </div>
    )
}

export const HUD = memo(function HUD({ onPause, paused }) {
    const { level, mode, survivalRound } = useGameStore(
        useShallow(s => ({
            level: s.level,
            mode: s.mode,
            survivalRound: s.survivalRound,
        }))
    )

    const hud = useHUD(paused, level, survivalRound)

    const survival = mode === GAME_MODE.SURVIVAL
    const boss = isBossLevel(level)

    return (
        <div className="w-full h-12 flex items-center justify-between px-4 gap-3 bg-[#0a0a14] border-b border-green-400/30 font-mono text-green-400">

            <span className="text-sm uppercase tracking-widest">
                {survival ? "Survival" : "Asteroids"}
            </span>

            <span
                aria-label={`${hud.lives} lives remaining`}
                className="text-[#ff4466] text-sm whitespace-nowrap"
            >
                {"❤︎ ".repeat(Math.max(0, hud.lives)).trim()}
            </span>

            <HealthBar health={hud.health} />

            <span className="text-xs text-yellow-300 whitespace-nowrap">
                SCORE {hud.score}
            </span>

            <div className="flex flex-col text-right leading-none">
                <span className={
                    boss ? "text-yellow-300" : "text-cyan-300"
                }>
                    {survival
                        ? `ROUND ${survivalRound}`
                        : formatLevelLabel(level)}
                </span>

                <span className="text-[10px]">
                    {boss
                        ? "BOSS ENCOUNTER"
                        : `ASTEROIDS ${hud.asteroidsRemaining}`}
                </span>
            </div>

            {import.meta.env.DEV && !paused && !boss && (
                <HUDButton debug onClick={skipWave}>
                    ⏭ SKIP WAVE
                </HUDButton>
            )}

            {import.meta.env.DEV && (
                <HUDButton
                    debug
                    onClick={() => useGameStore.getState().startLevel(44)}
                >
                    TEST FINAL BOSS
                </HUDButton>
            )}

            <HUDButton onClick={onPause}>
                {paused ? "▶ RESUME (P)" : "⏸ PAUSE (P)"}
            </HUDButton>

        </div>
    )
})