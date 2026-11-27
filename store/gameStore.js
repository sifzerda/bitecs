// store/gameStore.js

import { create } from "zustand"
import { startState, resetstartState, resetstartStateForLevel } from "../src/state/startState.js"
import {
    TOTAL_LEVELS,
    getProgression,
    isBossLevel,
    getZone,
    getWave,
    getBossKey,
    formatLevelLabel,
    SURVIVAL_CONFIG,
    getSurvivalLevel,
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
    clearEncounter()
    resetCompositionAdaptation()
    resetstartState()
}

function prepareLevel() {
    clearEncounter()
    resetstartStateForLevel()
}

function createRunState(screen, level = 1, mode = GAME_MODE.CAMPAIGN) {
    return {
        screen,
        level,
        mode,
        survivalRound: mode === GAME_MODE.SURVIVAL ? 1 : 0,
        paused: false,
        pendingUnlockWeapon: null,
    }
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
        resetRunWorld()
        set(createRunState(SCREEN.PLAY, clampLevel(level)))
    },

    resetRun: () => {
        resetRunWorld()
        set(createRunState(SCREEN.MENU))
    },

    playAgain: () => {
        get().startLevel(1)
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

        if (
            state.screen !== SCREEN.PLAY ||
            state.paused ||
            startState.encounterPhase !== "completed"
        ) {
            return false
        }

        // Survival progression
        if (state.mode === GAME_MODE.SURVIVAL) {
            const round = state.survivalRound + 1

            const health = Math.min(
                100,
                Math.max(0, startState.health) +
                SURVIVAL_CONFIG.healBetweenRounds
            )

            prepareLevel()

            startState.health = health

            set({
                level: getSurvivalLevel(round),
                survivalRound: round,
                pendingUnlockWeapon: null,
                paused: false,
            })

            return true
        }

        // Campaign progression
        const level = state.level

        const nextLevel = Math.min(
            TOTAL_LEVELS,
            level + 1
        )

        const firstClear =
            !state.rewardedLevels.includes(level)

        const reward = firstClear
            ? (isBossLevel(level) ? 3 : 1)
            : 0

        clearEncounter()

        set({
            highestLevelReached: Math.max(
                state.highestLevelReached,
                nextLevel
            ),

            upgradePoints: state.upgradePoints + reward,

            rewardedLevels: firstClear
                ? [...state.rewardedLevels, level]
                : state.rewardedLevels,

            paused: true,
            screen: SCREEN.LEVEL_COMPLETE,
        })

        return true
    },

    continueLevel: () => {
        const state = get()

        if (
            state.screen !== SCREEN.LEVEL_COMPLETE ||
            state.mode !== GAME_MODE.CAMPAIGN
        ) {
            return false
        }

        const nextLevel = state.level + 1

        if (nextLevel > TOTAL_LEVELS) {
            set({
                screen: SCREEN.GAME_COMPLETE,
                paused: true,
                pendingUnlockWeapon: null,
            })

            return true
        }

        // The world was already cleared by completeLevel().
        resetstartStateForLevel()

        set(
            createRunState(
                SCREEN.PLAY,
                nextLevel,
                GAME_MODE.CAMPAIGN
            )
        )

        return true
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

    unlockWeapon: weaponId => {
        const { mode, unlockedWeapons } = get()

        if (
            mode === GAME_MODE.SURVIVAL ||
            !validWeapon(weaponId) ||
            unlockedWeapons.includes(weaponId)
        ) {
            return false
        }

        set({
            unlockedWeapons: [...unlockedWeapons, weaponId],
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