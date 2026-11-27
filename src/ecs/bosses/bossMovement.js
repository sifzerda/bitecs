// src/ecs/bosses/bossMovement.js

import {
    Position,
    Velocity,
} from "../constants/components.js"

export const BOSS_MOVEMENT = Object.freeze({
    ORBIT: "orbit",
    CHASE: "chase",
    RETREAT: "retreat",
    STRAFE: "strafe",
    KITE: "kite",
    HOLD: "hold",
})

export const BOSS_MOVEMENT_BY_TYPE = Object.freeze({
    shotgun: BOSS_MOVEMENT.CHASE,
    machinegun: BOSS_MOVEMENT.STRAFE,
    cryogun: BOSS_MOVEMENT.KITE,
    grenadegun: BOSS_MOVEMENT.KITE,
    acidthrowergun: BOSS_MOVEMENT.ORBIT,
    missilegun: BOSS_MOVEMENT.RETREAT,
    flamethrowergun: BOSS_MOVEMENT.CHASE,
    lasergun: BOSS_MOVEMENT.STRAFE,
    plasmagun: BOSS_MOVEMENT.STRAFE,
})

const STRATEGIES = {
    orbit: {
        range: 1,
        radial: 1.4,
        tangent: 1,
        recovery: 0.25,
    },

    chase: {
        range: 0.75,
        radial: 1.8,
        tangent: 0.4,
        recovery: 0.8,
    },

    retreat: {
        range: 1.15,
        radial: 1.8,
        tangent: 0.5,
        recovery: 0.5,
    },

    strafe: {
        range: 1,
        radial: 0.7,
        tangent: 1.6,
        recovery: 0.15,
    },

    kite: {
        range: 1,
        radial: 2,
        tangent: 1,
        recovery: 1,
    },

    hold: {
        range: 1,
        radial: 0,
        tangent: 0,
        recovery: 0,
    },
}

const PHASE_MOVEMENT = {
    entrance: {
        radial: 0,
        tangent: 0,
        response: 8,
    },

    approach: {
        radial: 1,
        tangent: 1,
        response: 3,
    },

    warning: {
        radial: 0.55,
        tangent: 0.7,
        response: 4.5,
    },

    attack: {
        radial: 0.35,
        tangent: 0.55,
        response: 4,
    },

    recover: {
        radial: 0,
        tangent: 0.65,
        response: 6,
    },
}

const clamp = (value, min, max) =>
    Math.max(min, Math.min(max, value))

export function getBossMovementStrategy(bossKey) {
    return BOSS_MOVEMENT_BY_TYPE[bossKey] ??
        BOSS_MOVEMENT.ORBIT
}

export function steerBoss({
    id,
    playerId,
    pattern,
    state,
    dt,
    strategy = BOSS_MOVEMENT.ORBIT,
}) {
    const x = Position.x[id]
    const y = Position.y[id]

    const dx = x - Position.x[playerId]
    const dy = y - Position.y[playerId]

    const distance = Math.hypot(dx, dy)
    const inverse = distance > 0.001 ? 1 / distance : 0

    const ax = inverse ? dx * inverse : 1
    const ay = inverse ? dy * inverse : 0

    const movement =
        STRATEGIES[strategy] ?? STRATEGIES.orbit

    const phase =
        PHASE_MOVEMENT[state.phase] ??
        PHASE_MOVEMENT.approach

    const speed = pattern.speed
    const direction = state.orbitDirection

    const desiredRange =
        pattern.range * movement.range

    let radial = clamp(
        (desiredRange - distance) * movement.radial,
        -speed,
        speed
    ) * phase.radial

    const tangent =
        pattern.orbit *
        movement.tangent *
        phase.tangent *
        direction

    if (state.phase === "recover") {
        radial = speed * movement.recovery
    }

    let vx = ax * radial - ay * tangent
    let vy = ay * radial + ax * tangent

    // Soft arena containment.
    const mx = Math.max(1, state.width / 2 - 2.1)
    const my = Math.max(1, state.height / 2 - 2.1)

    vx +=
        clamp((-mx - x) * 3, 0, speed) -
        clamp((x - mx) * 3, 0, speed)

    vy +=
        clamp((-my - y) * 3, 0, speed) -
        clamp((y - my) * 3, 0, speed)

    const speedSq = vx * vx + vy * vy

    if (speedSq > speed * speed) {
        const factor = speed / Math.sqrt(speedSq)

        vx *= factor
        vy *= factor
    }

    let fx = (vx - Velocity.x[id]) * phase.response
    let fy = (vy - Velocity.y[id]) * phase.response

    const maxForce = 12
    const forceSq = fx * fx + fy * fy

    if (forceSq > maxForce * maxForce) {
        const factor = maxForce / Math.sqrt(forceSq)

        fx *= factor
        fy *= factor
    }

    Velocity.x[id] += fx * dt
    Velocity.y[id] += fy * dt

    return distance
}