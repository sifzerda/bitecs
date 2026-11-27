// __tests__/progression.test.js

import { test } from "node:test"
import assert from "node:assert/strict"
import { getSurvivalLevel, getProgression, TOTAL_LEVELS } from "../src/ecs/constants/progression.js"
import { startState, resetstartState, resetstartStateForLevel } from "../src/state/startState.js"

test("survival encounters remain valid and bosses occur every fourth round", () => {
    for (let round = 1; round <= 10000; round++) {
        for (const value of [0, 0.5, 0.999999]) {
            const level = getSurvivalLevel(round, () => value)

            assert.ok(level >= 1 && level <= TOTAL_LEVELS)
            assert.equal(getProgression(level).isBoss, round % 4 === 0)
        }
    }
})

test("survival zone selection stays within the current tier", () => {
    for (let round = 1; round <= 100; round++) {
        const max = Math.min(11, Math.floor((round - 1) / 4) + 1)
        const min = Math.max(1, max - 2)

        assert.equal(getProgression(getSurvivalLevel(round, () => 0)).zone.id, min)
        assert.equal(getProgression(getSurvivalLevel(round, () => 0.999999)).zone.id, max)
    }
})

test("invalid survival rounds start in zone one", () => {
    for (const round of [NaN, Infinity, -1, 0]) {
        assert.equal(getSurvivalLevel(round, () => 0), 1)
    }
})

test("encounter reset preserves run state", () => {
    resetstartState()

    try {
        Object.assign(startState, {
            score: 3500,
            lives: 2,
            health: 42,
            currentWeapon: 3,
            encounterPhase: "completed",
            clearTimer: 1,
            asteroidsRemaining: 7,
        })

        resetstartStateForLevel()

        assert.deepEqual([
            startState.score,
            startState.lives,
            startState.health,
            startState.currentWeapon,
        ], [3500, 2, 42, 3])

        assert.deepEqual([
            startState.encounterPhase,
            startState.clearTimer,
            startState.asteroidsRemaining,
        ], ["idle", 0, 0])

    } finally {
        resetstartState()
    }
})

test("new run restores initial run state", () => {
    Object.assign(startState, {
        score: 999,
        lives: 1,
        health: 12,
        currentWeapon: 4,
    })

    resetstartState()

    assert.deepEqual([
        startState.score,
        startState.lives,
        startState.health,
        startState.currentWeapon,
    ], [0, 3, 100, 0])
})