// src/ecs/difficulty/adaptivePacing.js

const clamp = (value, min, max) =>
    Math.max(min, Math.min(max, value))

const lerp = (a, b, t) =>
    a + (b - a) * t

export const ADAPTIVE_PACING = Object.freeze({
    smoothingTime: 5,

    minGroupMultiplier: 0.55,
    maxGroupMultiplier: 1.8,

    minSpawnMultiplier: 0.75,
    maxSpawnMultiplier: 1.5,

    lowDensity: 0.2,
    highDensity: 0.7,

    fastKillRate: 1.5,
    emptyFieldMultiplier: 0.35,
    responseSpeed: 2.5,
})

const CONFIG = ADAPTIVE_PACING

export function createAdaptivePacingState() {
    return {
        kills: 0,
        totalKills: 0,
        elapsed: 0,
        killRate: 0,
        pressure: 0.5,
        active: 0,
    }
}

export function recordAdaptiveKill(state, count = 1) {
    if (!state) return

    const kills = Number.isFinite(count)
        ? Math.max(0, count)
        : 0

    state.kills += kills
    state.totalKills += kills
}

export function updateAdaptivePacing(
    state,
    { dt, activeCount, maxActive }
) {
    if (!state || !Number.isFinite(dt) || dt <= 0) {
        return
    }

    state.elapsed += dt
    state.active = Math.max(0, activeCount)

    if (state.elapsed >= 1) {
        const observedRate =
            state.kills / state.elapsed

        const blend =
            1 - Math.exp(
                -state.elapsed / CONFIG.smoothingTime
            )

        state.killRate = lerp(
            state.killRate,
            observedRate,
            blend
        )

        state.kills = 0
        state.elapsed = 0
    }

    const density = clamp(
        state.active / Math.max(1, maxActive),
        0,
        1
    )

    const densityPressure = clamp(
        (density - CONFIG.lowDensity) /
        (CONFIG.highDensity - CONFIG.lowDensity),
        0,
        1
    )

    const killRelief = clamp(
        state.killRate / CONFIG.fastKillRate,
        0,
        1
    )

    const targetPressure = clamp(
        densityPressure * 0.8 +
        (1 - killRelief) * 0.2,
        0,
        1
    )

    // Linear approximation of the exponential response.
    const response = Math.min(
        1,
        dt * CONFIG.responseSpeed
    )

    state.pressure = lerp(
        state.pressure,
        targetPressure,
        response
    )
}

export function getAdaptivePacing(
    state,
    basePacing,
    out = { ...basePacing }
) {
    const pressure = clamp(
        state?.pressure ?? 0.5,
        0,
        1
    )

    const groupMultiplier = lerp(
        CONFIG.minGroupMultiplier,
        CONFIG.maxGroupMultiplier,
        pressure
    )

    const spawnMultiplier = lerp(
        CONFIG.minSpawnMultiplier,
        CONFIG.maxSpawnMultiplier,
        pressure
    )

    out.groupInterval =
        basePacing.groupInterval *
        (
            state?.active === 0
                ? CONFIG.emptyFieldMultiplier
                : groupMultiplier
        )

    out.spawnInterval =
        basePacing.spawnInterval * spawnMultiplier

    out.pressure = pressure
    out.killRate = state?.killRate ?? 0

    return out
}