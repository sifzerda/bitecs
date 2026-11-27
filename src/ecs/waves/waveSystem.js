// src/ecs/waves/waveSystem.js

import { removeEntity } from "bitecs"

import { world } from "../constants/world.js"

import {
    Position,
    BossAI,
} from "../constants/components.js"

import {
    bossQuery,
    playerQuery,
} from "../constants/queries.js"

import {
    useGameStore,
    SCREEN,
    GAME_MODE,
} from "../../../store/gameStore.js"

import { getProgression } from "../constants/progression.js"
import { startState } from "../../state/startState.js"
import { spawnBoss } from "../bosses/BossManager.js"

import {
    activeAsteroids,
    despawnAsteroid,
} from "../asteroids/AsteroidManager.js"

import {
    getDifficultyProfile,
} from "../difficulty/difficultyConfig.js"

import {
    createWaveComposition,
} from "./waveComposition.js"

import {
    startScheduledWave,
    updateWaveScheduler,
    resetWaveScheduler,
} from "./waveScheduler.js"

import {
    getRemainingAsteroidCount,
} from "./waveState.js"

import {
    beginEncounterClear,
} from "../systems/encounterSystem.js"

import {
    getCompositionAdaptation,
} from "../difficulty/compositionAdaptation.js"

const BOSS_SPAWN_DISTANCE = 10
const BOSS_ENTRANCE_DELAY = 1.5

let encounterSpawned = false

function spawnBossEncounter(key) {
    const id = spawnBoss(key)

    if (id == null || id === -1) {
        console.error(
            "[waveSystem] Failed to spawn boss:",
            key
        )

        beginEncounterClear()
        return
    }

    const player = playerQuery()[0]

    const x = player === undefined
        ? 0
        : Position.x[player]

    const y = player === undefined
        ? 0
        : Position.y[player]

    Position.x[id] = x >= 0
        ? -BOSS_SPAWN_DISTANCE
        : BOSS_SPAWN_DISTANCE

    Position.y[id] = y >= 0 ? -3 : 3

    BossAI.shootTimer[id] = BOSS_ENTRANCE_DELAY
    BossAI.decisionCooldown[id] = BOSS_ENTRANCE_DELAY
}

function getEncounterDifficulty(state, progression) {
    const survival =
        state.mode === GAME_MODE.SURVIVAL

    const round = survival
        ? Math.max(0, state.survivalRound - 1)
        : 0

    const bonus = Math.min(
        12,
        Math.floor(round / 8)
    )

    const baseCount =
        progression.config?.asteroidCount + bonus

    if (
        !Number.isInteger(baseCount) ||
        baseCount <= 0
    ) {
        console.error(
            "[waveSystem] Invalid asteroid count:",
            baseCount
        )

        return null
    }

    const difficulty = getDifficultyProfile({
        zoneIndex: progression.zoneIndex,
        waveIndex: progression.encounterIndex,
        baseCount,
    })

    if (survival) {
        difficulty.speedMultiplier = Math.min(
            1.65,
            difficulty.speedMultiplier +
            round * 0.003
        )

        difficulty.aggressionMultiplier = Math.min(
            2.2,
            difficulty.aggressionMultiplier +
            round * 0.008
        )

        difficulty.healthMultiplier = Math.min(
            1.3,
            difficulty.healthMultiplier +
            round * 0.002
        )
    }

    return difficulty
}

function spawnAsteroidEncounter(state, progression) {
    const difficulty =
        getEncounterDifficulty(state, progression)

    if (!difficulty) {
        startState.encounterPhase = "idle"
        encounterSpawned = false
        return
    }

    const composition = createWaveComposition(
        difficulty.count,
        difficulty.zoneIndex,
        difficulty.waveIndex,
        Math.random,
        {
            adaptation: getCompositionAdaptation(),
        }
    )

    startScheduledWave(
        difficulty,
        composition
    )

    startState.asteroidsRemaining =
        getRemainingAsteroidCount()
}

export function waveSystem() {
    const state = useGameStore.getState()

    if (
        state.screen !== SCREEN.PLAY ||
        state.paused
    ) {
        return
    }

    const phase = startState.encounterPhase

    if (phase === "active") {
        updateWaveScheduler(world.time.delta)
        return
    }

    if (
        encounterSpawned ||
        phase !== "idle" ||
        activeAsteroids.length > 0 ||
        playerQuery().length === 0 ||
        bossQuery().length > 0
    ) {
        return
    }

    const progression = getProgression(state.level)

    if (!progression) return

    encounterSpawned = true
    startState.encounterPhase = "active"

    if (progression.isBoss) {
        startState.asteroidsRemaining = 0
        spawnBossEncounter(progression.boss)
    } else {
        spawnAsteroidEncounter(
            state,
            progression
        )
    }
}

export function skipWave() {
    if (!import.meta.env.DEV) return

    resetWaveScheduler()

    for (const id of [...activeAsteroids]) {
        despawnAsteroid(id)
    }

    for (const id of [...bossQuery()]) {
        removeEntity(world, id)
    }

    startState.asteroidsRemaining = 0
    startState.encounterPhase = "completed"

    useGameStore.getState().completeLevel()
}

export function resetWaveSystem() {
    resetWaveScheduler()
    encounterSpawned = false
}