// src/ecs/weapons/weaponSystems/missileSystem.js

import { world } from "../../constants/world.js"
import { playerQuery, bossQuery } from "../../constants/queries.js"

import {
    Position,
    Velocity,
    Bullet,
    BULLET_OWNER,
    Health,
    Asteroid,
    BossType,
} from "../../constants/components.js"

import {
    getWeapon,
    getPlayerWeapon,
} from "../config/weapons.js"
import { activeBullets } from "../../pools/bulletPool.js"
import { activeAsteroids } from "../../pools/asteroidPool.js"

const RETARGET_INTERVAL = 0.25
const RETARGET_STAGGER = 0.1

const PI = Math.PI
const TWO_PI = PI * 2
const MIN_SPEED_SQ = 1e-16

function getTargetVersion(id) {
    return Asteroid.active[id]
        ? Asteroid.spawnVersion[id]
        : BossType.spawnVersion[id]
}

function isValidTarget(id, version, bosses) {
    if (id < 0 || Health.current[id] <= 0) {
        return false
    }

    if (Asteroid.active[id]) {
        return Asteroid.spawnVersion[id] === version
    }

    return (
        bosses.includes(id) && BossType.spawnVersion[id] === version
    )
}

function nearestTarget(x, y, asteroids, bosses) {
    let target = -1
    let bestDistSq = Infinity

    for (let group = 0; group < 2; group++) {
        const entities = group === 0 ? asteroids : bosses

        for (let i = 0; i < entities.length; i++) {
            const id = entities[i]

            if (Health.current[id] <= 0) continue

            const dx = Position.x[id] - x
            const dy = Position.y[id] - y
            const distSq = dx * dx + dy * dy

            if (distSq < bestDistSq) {
                bestDistSq = distSq
                target = id
            }
        }
    }

    return target
}

function acquireTarget(id, bosses) {
    const target = nearestTarget(Position.x[id], Position.y[id], activeAsteroids, bosses)

    Bullet.targetId[id] = target
    Bullet.targetVersion[id] = target < 0 ? 0 : getTargetVersion(target)
    // Spread target searches across simulation steps.
    Bullet.targetTimer[id] = RETARGET_INTERVAL + (id % 10) * (RETARGET_STAGGER / 10)

    return target
}

function getPlayerMissileTarget(id, bosses, dt) {
    const target = Bullet.targetId[id]
    Bullet.targetTimer[id] -= dt

    if (
        target >= 0 && !isValidTarget(target, Bullet.targetVersion[id], bosses)
    ) {
        return acquireTarget(id, bosses)
    }

    if (Bullet.targetTimer[id] <= 0) {
        return acquireTarget(id, bosses)
    }

    return target
}

function steerMissile(id, target, turnRate, dt) {
    const vx = Velocity.x[id]
    const vy = Velocity.y[id]
    const speedSq = vx * vx + vy * vy

    if (speedSq <= MIN_SPEED_SQ) return

    const dx = Position.x[target] - Position.x[id]
    const dy = Position.y[target] - Position.y[id]

    if (dx === 0 && dy === 0) return

    const currentAngle = Math.atan2(vy, vx)
    const targetAngle = Math.atan2(dy, dx)

    let difference = targetAngle - currentAngle

    if (difference > PI) {
        difference -= TWO_PI
    } else if (difference < -PI) {
        difference += TWO_PI
    }

    const maxTurn = Math.max(0, turnRate) * dt
    const turn = Math.max(-maxTurn, Math.min(maxTurn, difference))

    if (turn === 0) return

    // Rotate the existing velocity vector.
    const cos = Math.cos(turn)
    const sin = Math.sin(turn)

    Velocity.x[id] = vx * cos - vy * sin
    Velocity.y[id] = vx * sin + vy * cos
}

export function missileSystem() {
    if (activeBullets.length === 0) return

    const dt = world.time.delta

    let players
    let bosses

    for (let i = 0; i < activeBullets.length; i++) {
        const id = activeBullets[i]
        const weapon =
            Bullet.owner[id] === BULLET_OWNER.PLAYER &&
                !Bullet.deflected[id]
                ? getPlayerWeapon(Bullet.type[id])
                : getWeapon(Bullet.type[id])

        if (!weapon?.homing) continue

        let target

        if (Bullet.owner[id] === BULLET_OWNER.PLAYER) {
            bosses ??= bossQuery()
            target = getPlayerMissileTarget(id, bosses, dt)
        } else {
            players ??= playerQuery()
            target = players[0] ?? -1

            // Clear the lock if ownership changes.
            Bullet.targetId[id] = -1
            Bullet.targetVersion[id] = 0
            Bullet.targetTimer[id] = 0
        }

        if (target < 0) continue

        steerMissile(id, target, weapon.turnRate ?? 3, dt)
    }
}