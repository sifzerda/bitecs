// src/ecs/systems/hazardSystem.js

import { Position, Velocity, Health, StatusEffect } from "../constants/components.js"
import { playerQuery } from "../constants/queries.js"
import { activeAsteroids } from "../pools/asteroidPool.js"
import { getProgression } from "../constants/progression.js"

const TAU = Math.PI * 2
const EMPTY = Object.freeze([])

export const HAZARD = Object.freeze({
    GRAVITY: "gravity",
    DRAG: "drag",
    PULSE: "pulse",
    MAGNETIC: "magnetic",
    MINE: "mine",
})

function createHazard(type, x, y, radius, strength, color, period = 0, duration = 0) {
    return {
        type,
        x,
        y,
        radius,
        radiusSq: radius * radius,
        strength,
        color,
        period,
        duration,
    }
}

const gravity = (x, y, radius, strength) => createHazard(HAZARD.GRAVITY, x, y, radius, strength, "#9674ef")
const ice = (x, y, radius, strength) => createHazard(HAZARD.DRAG, x, y, radius, strength, "#74d5f5")
const toxic = (x, y, radius, strength) => createHazard(HAZARD.DRAG, x, y, radius, strength, "#8ecb4b")
const pulse = (x, y, radius, strength, color = "#ff783b") => createHazard(HAZARD.PULSE, x, y, radius, strength, color, 4, 0.8)
const magnetic = (x, y, radius, strength, color = "#dc9367") => createHazard(HAZARD.MAGNETIC, x, y, radius, strength, color)
const mine = (x, y) => createHazard(HAZARD.MINE, x, y, 1.6, 16, "#efb548", 5, 0.35)

// Indexed by zero-based campaign zone.

const ZONE_HAZARDS = [
    // Asteroid Belt
    EMPTY,

    // Deep Space
    [
        gravity(-6, 2, 3.8, 5),
        gravity(6, -2, 3.8, 5),
    ],

    // Frozen Sector
    [
        ice(-6, -2, 3.5, 1.6),
        ice(6, 2, 3.5, 1.6),
    ],

    // Volcanic Sector
    [
        pulse(-6, 2, 3.6, 13),
        pulse(6, -2, 3.6, 13),
    ],

    // Minefield
    [
        mine(-9, 2),
        mine(-4, -3),
        mine(0, 4),
        mine(4, -3),
        mine(9, 2),
    ],

    // Toxic Expanse
    [
        toxic(-7, 1, 4, 2.5),
        toxic(7, -1, 4, 2.5),
    ],

    // Mars Blockade
    [
        magnetic(-6, 0, 4, 1.6),
        magnetic(6, 0, 4, -1.6),
    ],

    // Alien Nebula
    [
        magnetic(-7, 0, 4, 2, "#c783ef"),
        magnetic(7, 0, 4, -2, "#c783ef"),
    ],

    // Plasma Rift
    [
        pulse(-7, -2, 3.5, 17, "#ed5ba9"),
        pulse(7, 2, 3.5, 17, "#ed5ba9"),
    ],

    // The Abyss
    [
        gravity(-5, 0, 4.5, 10),
        gravity(5, 0, 4.5, 10),
    ],

    // Eldritch Expanse
    [
        gravity(-8, 1, 3.5, 8),
        pulse(0, 3, 2.7, 16, "#64c9a9"),
        magnetic(8, -1, 3.5, 2.4, "#64c9a9"),
    ],
]

let cachedLevel = -1
let hazards = EMPTY

export const hazardState = {
    active: false,
    elapsed: 0,
    hazards: EMPTY,
    intensity: new Float32Array(8),
    phase: new Float32Array(8),
    cooldown: new Float32Array(8),
}

export function getLevelHazards(level) {
    const progression = getProgression(level)

    return progression.isBoss
        ? EMPTY
        : ZONE_HAZARDS[progression.zoneIndex] ?? EMPTY
}

export function resetHazards() {
    cachedLevel = -1
    hazards = EMPTY

    hazardState.active = false
    hazardState.elapsed = 0
    hazardState.hazards = EMPTY

    hazardState.intensity.fill(0)
    hazardState.phase.fill(0)
    hazardState.cooldown.fill(0)
}

function prepareHazards(level) {
    resetHazards()

    cachedLevel = level
    hazards = getLevelHazards(level)

    hazardState.hazards = hazards
    hazardState.active = hazards.length > 0
}

function updateHazards(dt, playerId) {
    hazardState.elapsed += dt

    const time = hazardState.elapsed

    for (let i = 0; i < hazards.length; i++) {
        const h = hazards[i]

        hazardState.intensity[i] = 1
        hazardState.phase[i] = 0

        if (h.type === HAZARD.PULSE) {
            const elapsed =
                (time + i * 1.7) % h.period

            hazardState.phase[i] = elapsed / h.period
            hazardState.intensity[i] = elapsed >= h.period - h.duration ? 1 : 0

            continue
        }

        if (h.type === HAZARD.MINE) {
            const previous = hazardState.cooldown[i]

            if (previous > 0) {
                const remaining = Math.max(0, previous - dt)

                hazardState.cooldown[i] = remaining
                hazardState.intensity[i] = remaining > h.period - h.duration ? 1 : 0
                hazardState.phase[i] = remaining / h.period

                continue
            }

            hazardState.intensity[i] = 0

            if (playerId < 0) continue

            const dx = Position.x[playerId] - h.x
            const dy = Position.y[playerId] - h.y

            if (dx * dx + dy * dy < h.radiusSq) {
                hazardState.cooldown[i] = h.period
                hazardState.intensity[i] = 1
                hazardState.phase[i] = 1
            }
        }
    }
}

function applyGravity(id, h, dx, dy, distance, falloff, dt) {
    const force = h.strength * falloff * dt / distance

    Velocity.x[id] -= dx * force
    Velocity.y[id] -= dy * force
}

function applyDrag(id, h, dx, dy, distance, falloff, dt) {
    const drag = Math.max(0, 1 - h.strength * falloff * dt)

    Velocity.x[id] *= drag
    Velocity.y[id] *= drag
}

function applyPulse(id, h, dx, dy, distance, falloff, dt) {
    const force = h.strength * falloff * dt / distance

    Velocity.x[id] += dx * force
    Velocity.y[id] += dy * force
}

function applyMagnetic(id, h, dx, dy, distance, falloff, dt) {
    const angle = h.strength * falloff * Math.sin(hazardState.elapsed * 0.8 + h.x) * dt

    const vx = Velocity.x[id]
    const vy = Velocity.y[id]

    const cos = Math.cos(angle)
    const sin = Math.sin(angle)

    Velocity.x[id] = vx * cos - vy * sin
    Velocity.y[id] = vx * sin + vy * cos
}

const HANDLERS = {
    [HAZARD.GRAVITY]: applyGravity,
    [HAZARD.DRAG]: applyDrag,
    [HAZARD.PULSE]: applyPulse,
    [HAZARD.MAGNETIC]: applyMagnetic,
    [HAZARD.MINE]: applyPulse,
}

function applyHazards(id, dt) {
    if (StatusEffect.frozen[id] > 0) return

    const x = Position.x[id]
    const y = Position.y[id]

    for (let i = 0; i < hazards.length; i++) {
        if (hazardState.intensity[i] <= 0) continue

        const h = hazards[i]

        const dx = x - h.x
        const dy = y - h.y

        const distanceSq = dx * dx + dy * dy

        if (distanceSq >= h.radiusSq) continue

        const distance = Math.sqrt(distanceSq)
        const falloff = 1 - distance / h.radius

        HANDLERS[h.type](id, h, dx, dy, Math.max(distance, 0.1), falloff, dt)
    }
}

export function hazardSystem(level, dt) {
    if (!Number.isFinite(dt) || dt <= 0) return

    if (level !== cachedLevel) {
        prepareHazards(level)
    }

    if (!hazardState.active) return

    const player = playerQuery()[0]
    const playerId = player !== undefined && Health.current[player] > 0 ? player : -1

    updateHazards(dt, playerId)

    if (playerId >= 0) {
        applyHazards(playerId, dt)
    }

    for (let i = 0; i < activeAsteroids.length; i++) {
        applyHazards(activeAsteroids[i], dt)
    }
}