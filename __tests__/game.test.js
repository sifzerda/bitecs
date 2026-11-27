import { test } from "node:test"
import assert from "node:assert/strict"

import {
    ZONES,
    TOTAL_LEVELS,
    getProgression,
    getLevelFromZoneWave,
    isBossLevel,
} from "../src/ecs/constants/progression.js"

import {
    WEAPONS,
    getWeapon,
    getPlayerWeapon,
    applyWeaponUpgrades,
    resetWeaponUpgrades,
    getUpgradeCost,
} from "../src/ecs/weapons/config/weapons.js"

import {
    getDifficultyProfile,
    getSpawnPacing,
    DIFFICULTY_LIMITS,
} from "../src/ecs/difficulty/difficultyConfig.js"

import {
    createAdaptivePacingState,
    recordAdaptiveKill,
    updateAdaptivePacing,
    getAdaptivePacing,
} from "../src/ecs/difficulty/adaptivePacing.js"

import {
    createTypedEffectPool,
} from "../src/fx/effectPool.js"

function approximately(actual, expected, tolerance = 1e-6) {
    assert.ok(
        Math.abs(actual - expected) <= tolerance,
        `Expected ${actual} to approximately equal ${expected}`
    )
}

// ============================================================
// CAMPAIGN PROGRESSION
// ============================================================

test("campaign contains the correct number of encounters", () => {
    const total = ZONES.reduce(
        (sum, zone) => sum + zone.waves.length + 1,
        0
    )

    assert.equal(TOTAL_LEVELS, total)
    assert.equal(TOTAL_LEVELS, 44)
})

test("every level has valid progression", () => {
    for (let level = 1; level <= TOTAL_LEVELS; level++) {
        const p = getProgression(level)

        assert.equal(p.level, level)
        assert.ok(p.zone)
        assert.ok(p.zoneIndex >= 0)

        if (p.isBoss) {
            assert.equal(p.wave, null)
            assert.ok(p.boss)
        } else {
            assert.ok(p.wave >= 1)
            assert.ok(p.config.asteroidCount > 0)
        }
    }
})

test("boss encounters occur every fourth level", () => {
    for (let level = 1; level <= TOTAL_LEVELS; level++) {
        assert.equal(
            isBossLevel(level),
            level % 4 === 0
        )
    }
})

test("zone and wave conversions are reversible", () => {
    for (let level = 1; level <= TOTAL_LEVELS; level++) {
        const p = getProgression(level)

        const result = getLevelFromZoneWave(
            p.zone.id,
            p.isBoss ? "boss" : p.wave
        )

        assert.equal(result, level)
    }
})

test("invalid levels are safely clamped", () => {
    assert.equal(getProgression(-1).level, 1)
    assert.equal(getProgression(NaN).level, 1)
    assert.equal(getProgression(2.8).level, 2)

    assert.equal(
        getProgression(99999).level,
        TOTAL_LEVELS
    )
})

// ============================================================
// WEAPONS
// ============================================================

test("weapon IDs are unique and correctly indexed", () => {
    const names = new Set()

    for (let id = 0; id < WEAPONS.length; id++) {
        const weapon = getWeapon(id)

        assert.equal(weapon.id, id)
        assert.ok(!names.has(weapon.name))

        names.add(weapon.name)
    }
})

test("weapon damage and firing parameters are valid", () => {
    for (const weapon of WEAPONS) {
        assert.ok(Number.isFinite(weapon.directDamage))
        assert.ok(weapon.directDamage > 0)

        if (weapon.category === "bullet") {
            assert.ok(weapon.fireRate > 0)
            assert.ok(weapon.speed > 0)
            assert.ok(weapon.lifetime > 0)
        } else {
            assert.ok(weapon.range > 0)
        }
    }
})

test("power upgrades increase damage without affecting bosses", () => {
    resetWeaponUpgrades()

    try {
        const base = getWeapon(0)
        const damage = base.directDamage

        applyWeaponUpgrades(0, {
            power: 3,
            performance: 0,
            specialization: 0,
        })

        approximately(
            getPlayerWeapon(0).directDamage,
            damage * 1.45
        )

        assert.equal(
            getWeapon(0).directDamage,
            damage
        )
    } finally {
        resetWeaponUpgrades()
    }
})

test("performance upgrades improve projectile firing frequency", () => {
    resetWeaponUpgrades()

    try {
        const base = getWeapon(0)

        applyWeaponUpgrades(0, {
            power: 0,
            performance: 3,
            specialization: 0,
        })

        approximately(
            getPlayerWeapon(0).fireRate,
            base.fireRate / 1.36
        )
    } finally {
        resetWeaponUpgrades()
    }
})

test("weapon upgrade configurations are cached", () => {
    resetWeaponUpgrades()

    try {
        applyWeaponUpgrades(0, {
            power: 1,
            performance: 1,
            specialization: 1,
        })

        assert.strictEqual(
            getPlayerWeapon(0),
            getPlayerWeapon(0)
        )
    } finally {
        resetWeaponUpgrades()
    }
})

test("weapon upgrade costs increase correctly", () => {
    assert.equal(getUpgradeCost(0), 1)
    assert.equal(getUpgradeCost(1), 2)
    assert.equal(getUpgradeCost(2), 3)
})

test("resetting upgrades restores base configurations", () => {
    applyWeaponUpgrades(0, {
        power: 3,
        performance: 3,
        specialization: 3,
    })

    resetWeaponUpgrades()

    assert.strictEqual(
        getPlayerWeapon(0),
        getWeapon(0)
    )
})

// ============================================================
// DIFFICULTY
// ============================================================

test("difficulty remains within configured limits", () => {
    for (let zoneIndex = 0; zoneIndex < ZONES.length; zoneIndex++) {
        for (let waveIndex = 0; waveIndex < 3; waveIndex++) {
            const profile = getDifficultyProfile({
                zoneIndex,
                waveIndex,
                baseCount: 100,
            })

            assert.ok(profile.count >= 1)

            assert.ok(
                profile.count <=
                DIFFICULTY_LIMITS.maxInitialAsteroids
            )

            assert.ok(
                profile.speedMultiplier <=
                DIFFICULTY_LIMITS.maxSpeedMultiplier
            )

            assert.ok(
                profile.aggressionMultiplier <=
                DIFFICULTY_LIMITS.maxAggressionMultiplier
            )
        }
    }
})

test("spawn pacing remains positive and bounded", () => {
    for (let zoneIndex = 0; zoneIndex < ZONES.length; zoneIndex++) {
        for (let waveIndex = 0; waveIndex < 3; waveIndex++) {
            const pacing = getSpawnPacing({
                zoneIndex,
                waveIndex,
            })

            assert.ok(pacing.spawnInterval > 0)
            assert.ok(pacing.groupInterval > 0)
            assert.ok(pacing.groupSize > 0)
            assert.ok(pacing.maxActive <= 36)
        }
    }
})

test("adaptive pacing records asteroid kills", () => {
    const state = createAdaptivePacingState()

    recordAdaptiveKill(state)
    recordAdaptiveKill(state, 3)

    assert.equal(state.totalKills, 4)
})

test("high combat pressure slows reinforcement pacing", () => {
    const base = getSpawnPacing({
        zoneIndex: 0,
        waveIndex: 0,
    })

    const state = createAdaptivePacingState()

    state.active = 5
    state.pressure = 0.1

    const easy = getAdaptivePacing(state, base)

    state.pressure = 0.9

    const hard = getAdaptivePacing(state, base)

    assert.ok(hard.groupInterval > easy.groupInterval)
    assert.ok(hard.spawnInterval > easy.spawnInterval)
})

test("adaptive pacing reuses the supplied output object", () => {
    const state = createAdaptivePacingState()

    const base = getSpawnPacing({
        zoneIndex: 0,
        waveIndex: 0,
    })

    const out = { ...base }

    assert.strictEqual(
        getAdaptivePacing(state, base, out),
        out
    )
})

test("adaptive pressure remains finite during long encounters", () => {
    const state = createAdaptivePacingState()

    for (let i = 0; i < 6000; i++) {
        if (i % 30 === 0) {
            recordAdaptiveKill(state)
        }

        updateAdaptivePacing(state, {
            dt: 1 / 60,
            activeCount: i % 36,
            maxActive: 36,
        })

        assert.ok(Number.isFinite(state.pressure))
        assert.ok(state.pressure >= 0)
        assert.ok(state.pressure <= 1)
    }
})

// ============================================================
// PARTICLE POOL
// ============================================================

test("particle pool respects maximum capacity", () => {
    const pool = createTypedEffectPool(4)

    for (let i = 0; i < 4; i++) {
        assert.ok(pool.allocate() >= 0)
    }

    assert.equal(pool.activeCount, 4)
    assert.equal(pool.freeCount, 0)
    assert.equal(pool.allocate(), -1)
})

test("particle IDs are recycled without retaining old data", () => {
    const pool = createTypedEffectPool(4)

    const id = pool.allocate()

    pool.x[id] = 50
    pool.vx[id] = 10

    pool.kill(id)

    const reused = pool.allocate()

    assert.equal(reused, id)
    assert.equal(pool.x[reused], 0)
    assert.equal(pool.vx[reused], 0)
})

test("killing the same particle twice is safe", () => {
    const pool = createTypedEffectPool(4)
    const id = pool.allocate()

    pool.kill(id)
    pool.kill(id)

    assert.equal(pool.activeCount, 0)
    assert.equal(pool.freeCount, 4)
})

test("particle pool clear resets all active particles", () => {
    const pool = createTypedEffectPool(16)

    for (let i = 0; i < 10; i++) {
        pool.allocate()
    }

    pool.clear()

    assert.equal(pool.activeCount, 0)
    assert.equal(pool.freeCount, 16)
})

test("particle pool maintains valid indices during repeated reuse", () => {
    const pool = createTypedEffectPool(128)

    for (let cycle = 0; cycle < 100; cycle++) {
        while (pool.freeCount > 0) {
            pool.allocate()
        }

        while (pool.activeCount > 0) {
            const id = pool.activeIds[
                Math.floor(pool.activeCount / 2)
            ]

            pool.kill(id)

            for (let i = 0; i < pool.activeCount; i++) {
                const activeId = pool.activeIds[i]

                assert.equal(pool.activeIndex[activeId], i)
                assert.equal(pool.alive[activeId], 1)
            }
        }

        assert.equal(pool.freeCount, 128)
    }
})