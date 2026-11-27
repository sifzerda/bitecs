// src/fx/gpu/SparkEmitter.js

import { createTypedEffectPool } from "../effectPool.js"
import { getGraphics } from "../../ecs/systems/settings.js"

const TWO_PI = Math.PI * 2

export const sparkPool = createTypedEffectPool(4096, ["size", "hot"])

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

    const safeCount = Math.max(0, Math.min(128, Math.floor(Number.isFinite(count) ? count : 0)))
    const particleCount = Math.ceil(safeCount * getGraphics().particles)

    for (let n = 0; n < particleCount; n++) {
        const id = p.allocate()

        if (id < 0) break

        const angle = directional
            ? direction + (Math.random() - 0.5) * spread
            : Math.random() * TWO_PI

        const velocity =
            speed * (0.3 + Math.random() * 1.1)

        const j = id * 3

        p.x[id] = x
        p.y[id] = y

        p.vx[id] = Math.cos(angle) * velocity
        p.vy[id] = Math.sin(angle) * velocity

        p.life[id] = p.maxLife[id] =
            0.3 + Math.random() * 0.45

        p.size[id] =
            (0.1 + Math.random() * 0.22) *
            (big ? 2 : 1.3)

        p.hot[id] = 1

        p.instanceRotation[id] =
            velocity < 0 ? angle + Math.PI : angle

        p.instanceStretch[id] =
            Math.abs(velocity) * 0.04

        p.instanceScale[id] = p.size[id]

        p.instancePosition[j] = x
        p.instancePosition[j + 1] = y
        p.instancePosition[j + 2] = 0.5

        p.instanceColor[j] = 1
        p.instanceColor[j + 1] = 0.95
        p.instanceColor[j + 2] = 0.7
    }
}

export function updateSparkEmitter(dt) {
    const p = sparkPool

    if (!p.activeCount) return

    const drag = Math.pow(0.985, dt * 60)

    for (let n = p.activeCount - 1; n >= 0; n--) {
        const id = p.activeIds[n]

        p.life[id] -= dt

        if (p.life[id] <= 0) {
            p.kill(id)
            continue
        }

        p.x[id] += p.vx[id] * dt
        p.y[id] += p.vy[id] * dt

        p.vx[id] *= drag
        p.vy[id] *= drag

        const t = p.life[id] / p.maxLife[id]
        const j = id * 3

        p.instancePosition[j] = p.x[id]
        p.instancePosition[j + 1] = p.y[id]

        p.instanceStretch[id] *= drag

        p.instanceScale[id] = Math.max(
            0.001,
            p.size[id] * t
        )

        p.instanceAlpha[id] = t
    }

    p.dirty = true
}