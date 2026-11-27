// store/gameStore.js

import { create } from "zustand"
import {
    startState,
    resetstartState,
    resetstartStateForLevel,
} from "../src/state/startState.js"

import {
    ZONES,
    TOTAL_LEVELS,
    getProgression,
    isBossLevel,
    getZone,
    getWave,
    getBossKey,
    formatLevelLabel,
    getLevelFromZoneWave,
} from "../src/ecs/constants/progression.js"

import { resetLevelWorld } from "../src/state/resetLevel.js"
import { resetWaveSystem } from "../src/ecs/waves/waveSystem.js"
import { resetCompositionAdaptation } from "../src/ecs/difficulty/compositionAdaptation.js"

import {
    WEAPONS,
    MAX_UPGRADE_LEVEL,
    UPGRADE_TYPES,
    EMPTY_UPGRADES,
    getUpgradeCost,
    applyWeaponUpgrades,
    resetWeaponUpgrades,
} from "../src/ecs/weapons/config/weapons.js"

export const SCREEN = Object.freeze({
    MENU: "menu",
    PLAY: "play",
    LEVEL_SELECT: "levelselect",
    GAME_OVER: "gameover",
    SETTINGS: "settings",
    HIGHSCORES: "highscores",
    HOW_TO_PLAY: "howtoplay",
    GUNS: "guns",
    LEVEL_COMPLETE: "levelcomplete",
    GAME_COMPLETE: "gamecomplete",
})

export const GAME_MODE = Object.freeze({
    CAMPAIGN: "campaign",
    SURVIVAL: "survival",
})

const SURVIVAL_CONFIG = Object.freeze({
    bossInterval: 4,
    roundsPerTier: 4,
    maxZones: 11,
    healBetweenRounds: 20,
})

export {
    TOTAL_LEVELS,
    getProgression,
    isBossLevel,
    getZone,
    getWave,
    getBossKey,
    formatLevelLabel,
}

// ============================================================
// HELPERS
// ============================================================

function clampLevel(level) {
    const value = Number(level)

    return Number.isFinite(value)
        ? Math.max(1, Math.min(Math.trunc(value), TOTAL_LEVELS))
        : 1
}

function validWeapon(weaponId) {
    return (
        Number.isInteger(weaponId) && weaponId >= 0 && !!WEAPONS[weaponId]
    )
}

function createCampaignState() {
    return {
        highestLevelReached: 1,
        unlockedWeapons: [0],
        pendingUnlockWeapon: null,
        upgradePoints: 0,
        weaponUpgrades: {},
        rewardedLevels: [],
    }
}

function clearEncounter() {
    resetWaveSystem()
    resetLevelWorld()
}

function resetRunWorld() {
    resetCompositionAdaptation()
    resetstartState()
    clearEncounter()
}

function prepareLevel(resetAdaptation = false) {
    if (resetAdaptation) {
        resetCompositionAdaptation()
    }

    clearEncounter()
    resetstartStateForLevel()
}

function createRunState(
    screen,
    level = 1,
    mode = GAME_MODE.CAMPAIGN
) {
    return {
        screen,
        level,
        mode,
        survivalRound: mode === GAME_MODE.SURVIVAL ? 1 : 0,
        paused: false,
        pendingUnlockWeapon: null,
    }
}

function getSurvivalLevel(round) {
    const config = SURVIVAL_CONFIG

    const tier = Math.floor(
        (round - 1) / config.roundsPerTier
    )

    const availableZones = Math.min(
        tier + 1,
        config.maxZones,
        ZONES.length
    )

    const minZone = Math.max(1, availableZones - 2)

    const zone =
        minZone +
        Math.floor(
            Math.random() *
            (availableZones - minZone + 1)
        )

    const isBoss =
        round % config.bossInterval === 0

    const wave = isBoss
        ? "boss"
        : 1 + Math.floor(
            Math.random() * ZONES[zone - 1].waves.length
        )

    return getLevelFromZoneWave(zone, wave)
}

// ============================================================
// GAME STORE
// ============================================================

export const useGameStore = create((set, get) => ({

    ...createRunState(SCREEN.MENU),
    ...createCampaignState(),

    // ========================================================
    // GAME FLOW
    // ========================================================

    startLevel: (level = 1) => {
        prepareLevel(true)
        set(createRunState(SCREEN.PLAY, clampLevel(level)))
    },

    resetRun: () => {
        resetRunWorld()
        set(createRunState(SCREEN.MENU))
    },

    playAgain: () => {
        resetRunWorld()
        set(createRunState(SCREEN.PLAY))
    },

    startSurvival: () => {
        resetRunWorld()
        set(createRunState(SCREEN.PLAY, getSurvivalLevel(1), GAME_MODE.SURVIVAL))
    },

    resetProgress: () => {
        resetRunWorld()
        resetWeaponUpgrades()

        set({
            ...createRunState(SCREEN.MENU),
            ...createCampaignState(),
        })
    },

    completeLevel: () => {
        const state = get()

        if (state.screen !== SCREEN.PLAY) return

        // Survival: advance automatically.
        if (state.mode === GAME_MODE.SURVIVAL) {
            const nextRound = state.survivalRound + 1

            const nextLevel =
                getSurvivalLevel(nextRound)

            prepareLevel()

            startState.health = Math.min(
                100,
                startState.health +
                SURVIVAL_CONFIG.healBetweenRounds
            )

            set({
                level: nextLevel,
                survivalRound: nextRound,
                paused: false,
                pendingUnlockWeapon: null,
            })

            return
        }

        // Campaign: retain normal progression.
        resetLevelWorld()

        const level = state.level

        const nextLevel = Math.min(
            level + 1,
            TOTAL_LEVELS
        )

        const firstClear =
            !state.rewardedLevels.includes(level)

        const reward = !firstClear
            ? 0
            : isBossLevel(level)
                ? 3
                : 1

        set({
            highestLevelReached: Math.max(
                state.highestLevelReached,
                nextLevel
            ),

            upgradePoints:
                state.upgradePoints + reward,

            rewardedLevels: firstClear
                ? [...state.rewardedLevels, level]
                : state.rewardedLevels,

            paused: true,
            screen: SCREEN.LEVEL_COMPLETE,
        })
    },

    continueLevel: () => {
        const state = get()

        if (state.screen !== SCREEN.LEVEL_COMPLETE) {
            return
        }

        const nextLevel = state.level + 1

        if (nextLevel > TOTAL_LEVELS) {
            set({
                screen: SCREEN.GAME_COMPLETE,
                paused: true,
                pendingUnlockWeapon: null,
            })

            return
        }

        prepareLevel()

        set({
            ...createRunState(SCREEN.PLAY, nextLevel),

            highestLevelReached: Math.max(state.highestLevelReached, nextLevel),
        })
    },

    gameOver: () => {
        set({
            screen: SCREEN.GAME_OVER,
            paused: true,
        })
    },

    returnToMenu: () => {
        clearEncounter()

        set({
            screen: SCREEN.MENU,
            paused: false,
            pendingUnlockWeapon: null,
        })
    },

    // ========================================================
    // WEAPON PROGRESSION
    // ========================================================

    unlockWeapon: (weaponId) => {
        if (!validWeapon(weaponId)) {
            return false
        }

        const { unlockedWeapons, mode } = get()

        if (mode === GAME_MODE.SURVIVAL) {
            return false
        }

        if (unlockedWeapons.includes(weaponId)) {
            return false
        }

        set({
            unlockedWeapons: [
                ...unlockedWeapons,
                weaponId,
            ],

            pendingUnlockWeapon: weaponId,
        })

        return true
    },

    upgradeWeapon: (weaponId, type) => {
        const state = get()

        if (
            state.screen === SCREEN.PLAY ||
            !validWeapon(weaponId) ||
            !state.unlockedWeapons.includes(weaponId) ||
            !UPGRADE_TYPES.includes(type)
        ) {
            return false
        }

        const current = state.weaponUpgrades[weaponId] ?? EMPTY_UPGRADES
        const level = current[type] ?? 0

        if (level >= MAX_UPGRADE_LEVEL) {
            return false
        }

        const cost = getUpgradeCost(level)

        if (state.upgradePoints < cost) {
            return false
        }

        const upgrades = {
            ...current,
            [type]: level + 1,
        }

        if (!applyWeaponUpgrades(weaponId, upgrades)) {
            return false
        }

        set({
            upgradePoints: state.upgradePoints - cost,

            weaponUpgrades: {
                ...state.weaponUpgrades,
                [weaponId]: upgrades,
            },
        })

        return true
    },

    clearPendingUnlockWeapon: () =>
        set({ pendingUnlockWeapon: null }),

    // ========================================================
    // UI
    // ========================================================

    setScreen: screen => set({ screen }),
    setPaused: paused => set({ paused }),

    togglePause: () =>
        set(state => ({
            paused: !state.paused,
        })),

    isLevelUnlocked: (level) => {
        const value = Number(level)

        return (
            Number.isInteger(value) &&
            value >= 1 &&
            value <= TOTAL_LEVELS &&
            value <= get().highestLevelReached
        )
    },

}))