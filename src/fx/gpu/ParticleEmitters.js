// src/fx/gpu/ParticleEmitters.js

import * as THREE from "three"
import { createTypedEffectPool } from "../effectPool.js"
import { getGraphics } from "../../ecs/systems/settings.js"

const TAU = Math.PI * 2

const colorValue = new THREE.Color()

const rand = (min, max) =>
    min + Math.random() * (max - min)

function smooth(a, b, x) {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
}

// ============================================================
// PARTICLE POOLS
// ============================================================

export const sparkPool = createTypedEffectPool(
    4096,
    ["size", "hot"]
)

export const smokePool = createTypedEffectPool(
    2048,
    ["size", "seed", "alpha", "age"],
    ["color"]
)

export const explosionPool = createTypedEffectPool(
    512,
    ["size", "seed", "age", "rotAngle"],
    ["axis"]
)

export const flashPool = createTypedEffectPool(
    64,
    ["angle", "size", "r", "g", "b", "seed"]
)

export const trailPool = createTypedEffectPool(
    400,
    ["size", "spin", "alpha"],
    ["color"]
)

// ============================================================
// SHARED HELPERS
// ============================================================

function updatePool(p, dt, step) {
    if (!Number.isFinite(dt) || dt <= 0 || !p.activeCount) return

    for (let n = p.activeCount - 1; n >= 0; n--) {
        const id = p.activeIds[n]

        p.life[id] -= dt

        if (p.life[id] <= 0) {
            p.kill(id)
        } else {
            step(p, id, p.life[id] / p.maxLife[id], dt)
        }
    }

    p.dirty = true
}

function setPosition(p, id, x, y, z = 0) {
    const j = id * 3

    p.x[id] = x
    p.y[id] = y

    p.instancePosition[j] = x
    p.instancePosition[j + 1] = y
    p.instancePosition[j + 2] = z
}

function setColor(p, id, r, g, b) {
    const j = id * 3

    p.instanceColor[j] = r
    p.instanceColor[j + 1] = g
    p.instanceColor[j + 2] = b
}

function setLife(p, id, life) {
    p.life[id] = p.maxLife[id] = Math.max(0.001, life)
}

function moveParticle(p, id, dt) {
    const j = id * 3

    p.instancePosition[j] = p.x[id] += p.vx[id] * dt
    p.instancePosition[j + 1] = p.y[id] += p.vy[id] * dt
}

// ============================================================
// SPARKS
// ============================================================

export function emitSparkBurst({
    x,
    y,
    count = 20,
    speed = 8,
    big = false,
    direction = null,
    spread = Math.PI * 0.75,
}) {
    const p = sparkPool

    const directional = Number.isFinite(direction)

    const safeCount = Math.max(
        0,
        Math.min(
            128,
            Math.floor(Number.isFinite(count) ? count : 0)
        )
    )

    const particleCount = Math.ceil(
        safeCount * getGraphics().particles
    )

    for (let n = 0; n < particleCount; n++) {
        const id = p.allocate()

        if (id < 0) break

        const angle = directional
            ? direction + rand(-0.5, 0.5) * spread
            : Math.random() * TAU

        const velocity = speed * rand(0.3, 1.4)

        setPosition(p, id, x, y, 0.5)
        setLife(p, id, rand(0.3, 0.75))
        setColor(p, id, 1, 0.95, 0.7)

        p.vx[id] = Math.cos(angle) * velocity
        p.vy[id] = Math.sin(angle) * velocity

        p.size[id] = rand(0.1, 0.32) * (big ? 2 : 1.3)
        p.hot[id] = 1

        p.instanceRotation[id] =
            velocity < 0 ? angle + Math.PI : angle

        p.instanceStretch[id] = Math.abs(velocity) * 0.04
        p.instanceScale[id] = p.size[id]
        p.instanceAlpha[id] = 1
    }
}

export function updateSparkEmitter(dt) {
    const drag = Math.pow(0.985, dt * 60)

    updatePool(sparkPool, dt, (p, id, t) => {
        moveParticle(p, id, dt)

        p.vx[id] *= drag
        p.vy[id] *= drag

        p.instanceStretch[id] *= drag
        p.instanceScale[id] = Math.max(0.001, p.size[id] * t)
        p.instanceAlpha[id] = t
    })
}

// ============================================================
// SMOKE
// ============================================================

export function emitSmoke({
    x,
    y,
    vx = 0,
    vy = 0,
    direction = 0,
    spread = 0.5,
    count = 10,
    speedMin = 2,
    speedMax = 7,
    sizeMin = 0.15,
    sizeMax = 0.45,
    lifeMin = 1.5,
    lifeMax = 3.5,
}) {
    const p = smokePool

    const particleCount = Math.ceil(
        count * getGraphics().particles
    )

    for (let n = 0; n < particleCount; n++) {
        const id = p.allocate()

        if (id < 0) break

        const angle = direction + rand(-0.5, 0.5) * spread
        const velocity = rand(speedMin, speedMax)

        setPosition(p, id, x, y)
        setLife(p, id, rand(lifeMin, lifeMax))

        p.vx[id] = vx + Math.cos(angle) * velocity
        p.vy[id] = vy + Math.sin(angle) * velocity

        p.size[id] = rand(sizeMin, sizeMax)
        p.seed[id] = Math.random()
        p.age[id] = 0

        p.alpha[id] = 0
        p.instanceAlpha[id] = 0
        p.instanceScale[id] = p.size[id]
    }
}

export function updateSmokeEmitter(dt) {
    const drag = Math.pow(0.985, dt * 60)

    updatePool(smokePool, dt, (p, id, remaining) => {
        const t = 1 - remaining

        moveParticle(p, id, dt)

        p.vx[id] *= drag
        p.vy[id] = p.vy[id] * drag + 0.4 * dt

        p.age[id] = t
        p.instanceScale[id] = p.size[id]

        p.alpha[id] = p.instanceAlpha[id] =
            smooth(0, 0.1, t) *
            (1 - smooth(0.6, 1, t))
    })
}

export function clearSmoke() {
    smokePool.clear()
}

// ============================================================
// EXPLOSIONS
// ============================================================

export function emitExplosion({
    x,
    y,
    size = 1,
    maxLife = 1.2,
}) {
    const p = explosionPool
    const id = p.allocate()

    if (id < 0) return

    setPosition(p, id, x, y, 0.2)
    setLife(p, id, maxLife)

    p.size[id] = size
    p.seed[id] = Math.random()
    p.age[id] = 0

    const angle = p.seed[id] * TAU
    const k = 1 / Math.sqrt(1.16)
    const j = id * 3

    p.axis[j] = Math.sin(angle) * k
    p.axis[j + 1] = Math.cos(angle) * k
    p.axis[j + 2] = 0.4 * k

    p.rotAngle[id] = angle
    p.instanceScale[id] = size * 0.25
}

export function updateExplosionEmitter(dt) {
    updatePool(explosionPool, dt, (p, id, remaining) => {
        const t = 1 - remaining
        const b = Math.min(t / 0.25, 1)

        p.instanceScale[id] =
            p.size[id] *
            (0.25 + (1 - Math.pow(1 - b, 3)) * 1.05) *
            (1 + t * 0.45)

        p.rotAngle[id] = t * 1.5 + p.seed[id] * TAU
        p.age[id] = t
    })
}

// ============================================================
// FLASHES
// ============================================================

export function emitFlash({
    x,
    y,
    angle = 0,
    size = 1,
    maxLife = 0.08,
    color = "#fff2b0",
}) {
    const p = flashPool
    const id = p.allocate()

    if (id < 0) return

    colorValue.set(color)

    setPosition(p, id, x, y, 0.3)
    setLife(p, id, maxLife)

    setColor(
        p,
        id,
        colorValue.r,
        colorValue.g,
        colorValue.b
    )

    p.angle[id] = angle
    p.size[id] = size
    p.seed[id] = Math.random()

    p.r[id] = colorValue.r
    p.g[id] = colorValue.g
    p.b[id] = colorValue.b

    p.instanceScale[id] = size
    p.instanceRotation[id] = angle
    p.instanceAlpha[id] = 1
}

export function updateFlashEmitter(dt) {
    updatePool(flashPool, dt, (p, id, t) => {
        p.instanceScale[id] = p.size[id] * (0.5 + t * 0.5)
        p.instanceAlpha[id] = t
    })
}

// ============================================================
// TRAILS
// ============================================================

export function spawnTrailPuff({
    x,
    y,
    vx = 0,
    vy = 0,
    size = 0.2,
    maxLife = 0.4,
    r = 0.5,
    g = 0.5,
    b = 0.5,
}) {
    const p = trailPool
    const id = p.allocate()

    if (id < 0) return

    setPosition(p, id, x, y, -0.01)
    setLife(p, id, maxLife)

    p.vx[id] = vx
    p.vy[id] = vy
    p.size[id] = size
    p.alpha[id] = 1
    p.spin[id] = Math.random() * TAU

    const j = id * 3

    p.color[j] = r
    p.color[j + 1] = g
    p.color[j + 2] = b
}

export function updateTrailEmitter(dt) {
    updatePool(trailPool, dt, (p, id, t) => {
        const drag = Math.pow(0.91 + t * 0.05, dt * 60)

        moveParticle(p, id, dt)

        p.vx[id] *= drag
        p.vy[id] *= drag
        p.alpha[id] = t * 0.5
    })
}