// src/ecs/difficulty/difficultyConfig.js

import { ASTEROID_TYPE as T } from "../asteroids/asteroidTypes.js"

export const ZONE_DIFFICULTY = Object.freeze(
    Array.from({ length: 11 }, (_, zone) => ({
        unlocks: zone < 6
            ? [[
                T.NORMAL,
                T.HEAVY,
                T.FAST,
                T.ERRATIC,
                T.SPLITTER,
                T.HUNTER,
            ][zone]]
            : [],

        density: 1 + zone * 0.03,
        speed: 1 + zone * 0.03,

        aggression:
            1 + zone * 0.05 +
            Math.max(0, zone - 5) * 0.02,
    }))
)

export const WAVE_DIFFICULTY = Object.freeze([
    { density: 1, speed: 1, aggression: 1 },
    { density: 1.05, speed: 1.02, aggression: 1.05 },
    { density: 1.10, speed: 1.04, aggression: 1.10 },
])

export const DIFFICULTY_LIMITS = Object.freeze({
    maxInitialAsteroids: 52,
    maxSpeedMultiplier: 1.5,
    maxAggressionMultiplier: 2,
    maxHealthMultiplier: 1.15,
})

const clamp = (value, min, max) =>
    Math.max(min, Math.min(max, value))

function normalizeIndex(value, length) {
    return clamp(
        Math.floor(Number.isFinite(value) ? value : 0),
        0,
        length - 1
    )
}

export function getDifficultyProfile({
    zoneIndex = 0,
    waveIndex = 0,
    baseCount = 6,
} = {}) {
    const zone = normalizeIndex(
        zoneIndex,
        ZONE_DIFFICULTY.length
    )

    const wave = normalizeIndex(
        waveIndex,
        WAVE_DIFFICULTY.length
    )

    const z = ZONE_DIFFICULTY[zone]
    const w = WAVE_DIFFICULTY[wave]
    const limits = DIFFICULTY_LIMITS

    const count = Number.isFinite(baseCount)
        ? baseCount
        : 6

    return {
        zoneIndex: zone,
        waveIndex: wave,

        count: clamp(
            Math.round(count * z.density * w.density),
            1,
            limits.maxInitialAsteroids
        ),

        speedMultiplier: Math.min(
            limits.maxSpeedMultiplier,
            z.speed * w.speed
        ),

        aggressionMultiplier: Math.min(
            limits.maxAggressionMultiplier,
            z.aggression * w.aggression
        ),

        healthMultiplier: Math.min(
            limits.maxHealthMultiplier,
            1 + zone * 0.01
        ),
    }
}

export function getSpawnPacing({
    zoneIndex: zone,
    waveIndex: wave,
}) {
    return {
        groupSize: Math.min(
            7,
            3 + Math.floor(zone / 3) + wave
        ),

        groupInterval: Math.max(
            0.85,
            2.4 - zone * 0.1 - wave * 0.15
        ),

        spawnInterval: Math.max(
            0.1,
            0.28 - zone * 0.012
        ),

        maxActive: Math.min(
            36,
            12 + zone * 2 + wave * 2
        ),

        maxSplitters: Math.min(
            5,
            1 + Math.floor(zone / 2)
        ),

        poolReserve: 16,
    }
}