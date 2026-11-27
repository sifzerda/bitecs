// src/ecs/asteroids/asteroidBehaviourSystem.js

import { world } from "../constants/world.js"
import { Position, Velocity, Asteroid, Health, StatusEffect } from "../constants/components.js"
import { playerQuery } from "../constants/queries.js"
import { activeAsteroids } from "../pools/asteroidPool.js"
import { ASTEROID_TYPE } from "./asteroidTypes.js"

const PI = Math.PI
const TAU = PI * 2
const EPSILON = 1e-6

const RANDOM = Math.random

const CONFIG = {
    fast: {
        burstDuration: [0.5, 1.0],
        recoveryDuration: [1.2, 2.4],
        burstMultiplier: 1.35,
        recoveryMultiplier: 0.8,
    },

    erratic: {
        interval: [0.45, 1.3],
        spread: 2.6,
        speedVariation: 0.12,
    },

    hunter: {
        pursuitDuration: [1.8, 3.2],
        recoveryDuration: [0.7, 1.4],
        pursuitMultiplier: 1.25,
        recoveryMultiplier: 0.65,
        leadTime: 0.65,
        maxLeadDistance: 2.5,
    },
}

function randomRange([min, max]) {
    return min + RANDOM() * (max - min)
}

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value))
}

function angleDifference(target, current) {
    let difference = (target - current) % TAU

    if (difference > PI) difference -= TAU
    else if (difference < -PI) difference += TAU

    return difference
}

function velocityAngle(id) {
    return Math.atan2(Velocity.y[id], Velocity.x[id])
}

function steerToward(id, targetAngle, dt) {
    const vx = Velocity.x[id]
    const vy = Velocity.y[id]

    if (vx * vx + vy * vy <= EPSILON * EPSILON) {
        return
    }

    const difference = angleDifference(targetAngle, Math.atan2(vy, vx))
    const maxTurn = Asteroid.turnRate[id] * dt
    const turn = clamp(difference, -maxTurn, maxTurn)

    if (Math.abs(turn) <= EPSILON) return

    const cos = Math.cos(turn)
    const sin = Math.sin(turn)

    Velocity.x[id] = vx * cos - vy * sin
    Velocity.y[id] = vx * sin + vy * cos
}

function approachSpeed(id, targetSpeed, dt) {
    const vx = Velocity.x[id]
    const vy = Velocity.y[id]

    const speedSq = vx * vx + vy * vy

    if (speedSq <= EPSILON * EPSILON) {
        const speed = Math.min(targetSpeed, Asteroid.acceleration[id] * dt)

        Velocity.x[id] = Math.cos(Asteroid.targetAngle[id]) * speed
        Velocity.y[id] = Math.sin(Asteroid.targetAngle[id]) * speed

        return
    }

    const speed = Math.sqrt(speedSq)
    const maxChange = Asteroid.acceleration[id] * dt
    const change = clamp(targetSpeed - speed, -maxChange, maxChange)
    const multiplier = (speed + change) / speed

    Velocity.x[id] *= multiplier
    Velocity.y[id] *= multiplier
}

// ============================================================
// BEHAVIOUR PHASES
// ============================================================

function updatePhase(id, dt, activeTime, recoveryTime) {
    Asteroid.behaviourTimer[id] -= dt

    if (Asteroid.behaviourTimer[id] <= 0) {
        const next = Asteroid.behaviourPhase[id] ^ 1

        Asteroid.behaviourPhase[id] = next
        Asteroid.behaviourTimer[id] = randomRange(next ? activeTime : recoveryTime)
    }

    return Asteroid.behaviourPhase[id] === 1
}

// ============================================================
// FAST ASTEROIDS
// ============================================================

function updateFast(id, dt) {
    const config = CONFIG.fast
    const bursting = updatePhase(id, dt, config.burstDuration, config.recoveryDuration)
    const multiplier = bursting ? config.burstMultiplier : config.recoveryMultiplier

    approachSpeed(id, Asteroid.maxSpeed[id] * multiplier, dt)
}

// ============================================================
// ERRATIC ASTEROIDS
// ============================================================

function updateErratic(id, dt) {
    const config = CONFIG.erratic

    Asteroid.behaviourTimer[id] -= dt

    if (Asteroid.behaviourTimer[id] <= 0) {
        Asteroid.targetAngle[id] = velocityAngle(id) + (RANDOM() - 0.5) * config.spread
        Asteroid.behaviourTimer[id] = randomRange(config.interval)
        Asteroid.behaviourPhase[id] ^= 1
    }

    steerToward(id, Asteroid.targetAngle[id], dt)

    const multiplier = Asteroid.behaviourPhase[id] ? 1 : 1 - config.speedVariation

    approachSpeed(id, Asteroid.maxSpeed[id] * multiplier, dt)
}

// ============================================================
// HUNTER ASTEROIDS
// ============================================================

function updateHunter(id, dt, playerId) {
    if (playerId < 0) return

    const config = CONFIG.hunter
    const pursuing = updatePhase(id, dt, config.pursuitDuration, config.recoveryDuration)

    if (pursuing) {
        const dx = Position.x[playerId] - Position.x[id]
        const dy = Position.y[playerId] - Position.y[id]
        const distanceSq = dx * dx + dy * dy

        if (distanceSq > 0.25) {
            let leadX = Velocity.x[playerId] * config.leadTime
            let leadY = Velocity.y[playerId] * config.leadTime

            const leadSq = leadX * leadX + leadY * leadY
            const maxLead = config.maxLeadDistance

            if (leadSq > maxLead * maxLead) {
                const factor = maxLead / Math.sqrt(leadSq)

                leadX *= factor
                leadY *= factor
            }

            Asteroid.targetAngle[id] = Math.atan2(dy + leadY, dx + leadX)

            steerToward(id, Asteroid.targetAngle[id], dt)
        }
    }

    const multiplier = pursuing ? config.pursuitMultiplier : config.recoveryMultiplier
    approachSpeed(id, Asteroid.maxSpeed[id] * multiplier, dt)
}

// ============================================================
// BEHAVIOUR REGISTRY
// ============================================================

const BEHAVIOURS = []

BEHAVIOURS[ASTEROID_TYPE.FAST] = updateFast
BEHAVIOURS[ASTEROID_TYPE.ERRATIC] = updateErratic
BEHAVIOURS[ASTEROID_TYPE.HUNTER] = updateHunter

// ============================================================
// MAIN SYSTEM
// ============================================================

export function asteroidBehaviourSystem() {
    const dt = world.time.delta

    if (
        activeAsteroids.length === 0 || !Number.isFinite(dt) || dt <= 0
    ) {
        return
    }

    let playerId

    for (let i = 0; i < activeAsteroids.length; i++) {
        const id = activeAsteroids[i]

        if (
            !Asteroid.active[id] || StatusEffect.frozen[id] > 0
        ) {
            continue
        }

        const type = Asteroid.type[id]

        if (
            type === ASTEROID_TYPE.HUNTER && playerId === undefined
        ) {
            const player = playerQuery()[0]

            playerId = player !== undefined && Health.current[player] > 0 ? player : -1
        }

        BEHAVIOURS[type]?.(id, dt, playerId)

        let rotation = Asteroid.visualRotation[id] + Asteroid.spinSpeed[id] * dt

        if (rotation < 0 || rotation >= TAU) {
            rotation %= TAU
            if (rotation < 0) rotation += TAU
        }

        Asteroid.visualRotation[id] = rotation
    }
}