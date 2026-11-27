// src/pages/Home.jsx

import {
    memo,
    useEffect,
    useState,
    useRef,
    useCallback,
} from "react"

import { useShallow } from "zustand/react/shallow"

import BG from "../components/BG"

import MenuScreen from "../screens/MenuScreen"
import HowToPlayScreen from "../screens/HowToPlayScreen"
import { PlayScreen } from "../screens/PlayScreen"
import LevelSelectScreen from "../screens/LevelSelectScreen.jsx"
import { LevelCompleteScreen } from "../screens/LevelCompleteScreen"
import SettingsScreen from "../screens/SettingsScreen"
import { GunsScreen } from "../screens/GunsScreen.jsx"
import { GameOverScreen } from "../screens/GameOverScreen"
import HighscoresScreen from "../screens/HighscoresScreen"
import PauseScreen from "../screens/PauseScreen.jsx"
import GameCompleteScreen from "../screens/GameCompleteScreen.jsx"

import {
    useGameStore,
    SCREEN,
    TOTAL_LEVELS,
    GAME_MODE,
} from "../../store/gameStore.js"

import { spawnPlayer } from "../ecs/spawn.js"
import { playerQuery } from "../ecs/constants/queries.js"
import { Health } from "../ecs/constants/components.js"

import { initializeInput } from "../ecs/systems/input.js"
import { initializeBulletPool } from "../ecs/pools/bulletPool.js"
import { initializeAsteroidPool } from "../ecs/pools/asteroidPool.js"
import { resetPlayerMotion } from "../ecs/systems/playerControlSystem.js"

import { startState } from "../state/startState.js"
import { recordHighscore } from "../state/highscores.js"

import "../fx/index.js"

const Background = memo(BG)

const store = useGameStore.getState

const go = screen => store().setScreen(screen)

const resume = () => store().setPaused(false)

function togglePause() {
    const state = store()

    if (state.screen === SCREEN.PLAY) {
        state.togglePause()
    }
}

const openLevelSelect = () => go(SCREEN.LEVEL_SELECT)
const openSettings = () => go(SCREEN.SETTINGS)
const openHowToPlay = () => go(SCREEN.HOW_TO_PLAY)
const openHighscores = () => go(SCREEN.HIGHSCORES)

function ScoreError() {
    return (
        <p
            role="alert"
            className="absolute bottom-5 inset-x-0 text-center text-xs text-red-300"
        >
            Score could not be saved in this browser.
        </p>
    )
}

export default function Home() {
    const {
        screen,
        paused,
        level,
        mode,
        survivalRound,
    } = useGameStore(useShallow(s => ({
        screen: s.screen,
        paused: s.paused,
        level: s.level,
        mode: s.mode,
        survivalRound: s.survivalRound,
    })))

    const [gunsReturn, setGunsReturn] = useState(SCREEN.MENU)
    const [scoreError, setScoreError] = useState(false)

    const runId = useRef(null)
    const previousScreen = useRef(null)

    // Initialize ECS and input.

    useEffect(() => {
        initializeAsteroidPool()
        initializeBulletPool()

        return initializeInput(togglePause)
    }, [])

    // Spawn player and record completed runs.

    useEffect(() => {
        if (screen === SCREEN.PLAY) {
            runId.current ??= crypto.randomUUID()

            if (!playerQuery().length) {
                const id = spawnPlayer(0, 0)

                resetPlayerMotion(id)

                if (mode === GAME_MODE.SURVIVAL) {
                    Health.current[id] = startState.health
                } else {
                    startState.health = Health.current[id]
                }
            }
        }

        if (
            screen === SCREEN.GAME_OVER &&
            previousScreen.current !== SCREEN.GAME_OVER
        ) {
            setScoreError(!recordHighscore({
                id: runId.current ?? crypto.randomUUID(),
                score: startState.score,
                level,
                mode,
                round: mode === GAME_MODE.SURVIVAL
                    ? survivalRound
                    : null,
            }))
        }

        previousScreen.current = screen

    }, [screen, level, mode, survivalRound])

    // Run management.

    const startRun = useCallback((level = 1, survival = false) => {
        runId.current = crypto.randomUUID()

        setScoreError(false)

        if (survival) {
            store().startSurvival()
        } else {
            store().startLevel(level)
        }
    }, [])

    const newRun = useCallback(() => startRun(1), [startRun])
    const newSurvivalRun = useCallback(() => startRun(1, true), [startRun])
    const restartRun = useCallback(() => { startRun(1, store().mode === GAME_MODE.SURVIVAL) }, [startRun])

    const menu = useCallback(() => {
        store().returnToMenu()

        runId.current = null
        setScoreError(false)
    }, [])

    const guns = useCallback(from => {
        setGunsReturn(from)
        go(SCREEN.GUNS)
    }, [])

    const continueLevel = useCallback(() => {
        const state = store()

        if (state.screen !== SCREEN.LEVEL_COMPLETE) return

        if (state.level === TOTAL_LEVELS) {
            const saved = recordHighscore({
                id: runId.current ?? crypto.randomUUID(),
                score: startState.score,
                level: state.level,
                outcome: "completed",
            })

            if (!saved) setScoreError(true)
        }

        state.continueLevel()
    }, [])

    // Screen selection.

    const screens = {
        [SCREEN.MENU]: () => (
            <MenuScreen
                onPlay={newRun}
                onSurvival={newSurvivalRun}
                onLevelSelect={openLevelSelect}
                onGuns={() => guns(SCREEN.MENU)}
                onSettings={openSettings}
                onHowToPlay={openHowToPlay}
                onHighscores={openHighscores}
            />
        ),

        [SCREEN.PLAY]: () => (
            <>
                <PlayScreen
                    paused={paused}
                    onPause={togglePause}
                />

                {paused && (
                    <PauseScreen
                        onResume={resume}
                        onMenu={menu}
                    />
                )}
            </>
        ),

        [SCREEN.LEVEL_SELECT]: () => (
            <LevelSelectScreen
                onPlay={startRun}
                onBack={menu}
            />
        ),

        [SCREEN.LEVEL_COMPLETE]: () => (
            <LevelCompleteScreen
                onContinue={continueLevel}
                onGuns={() => guns(SCREEN.LEVEL_COMPLETE)}
                onMenu={menu}
            />
        ),

        [SCREEN.GAME_OVER]: () => (
            <GameOverScreen
                onRestart={restartRun}
                onMenu={menu}
            />
        ),

        [SCREEN.GUNS]: () => (
            <GunsScreen onBack={() => go(gunsReturn)} />
        ),

        [SCREEN.SETTINGS]: () => (
            <SettingsScreen onBack={menu} />
        ),

        [SCREEN.HOW_TO_PLAY]: () => (
            <HowToPlayScreen onBack={menu} />
        ),

        [SCREEN.HIGHSCORES]: () => (
            <HighscoresScreen onBack={menu} />
        ),

        [SCREEN.GAME_COMPLETE]: () => (
            <GameCompleteScreen
                onRestart={newRun}
                onMenu={menu}
            />
        ),
    }

    return (
        <div className="relative h-screen w-screen overflow-hidden bg-black">
            <Background />

            {screens[screen]?.()}

            {scoreError && (
                screen === SCREEN.GAME_OVER ||
                screen === SCREEN.GAME_COMPLETE
            ) && <ScoreError />}
        </div>
    )
}