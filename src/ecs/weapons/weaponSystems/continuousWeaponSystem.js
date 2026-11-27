// src/ecs/weapons/weaponSystems/continuousWeaponSystem.js

import { world } from "../../constants/world.js"
import { BOSSES } from "../../constants/bosses.js"

import {
    Position,
    Rotation,
    Health,
    Asteroid,
    BossType,
} from "../../constants/components.js"

import {
    playerQuery,
    bossQuery,
} from "../../constants/queries.js"

import {
    getEmissionPoint,
    PLAYER_CONFIG,
} from "../../constants/emission.js"

import {
    raycastAsteroids,
    forEachAsteroidInCone,
} from "../../constants/spatialGrid.js"

import { input } from "../../systems/input.js"
import { startState } from "../../../state/startState.js"
import { getPlayerWeapon } from "../config/weapons.js"

import {
    laserState,
    throwerState,
} from "../weaponState.js"

import {
    killAsteroid,
    killBoss,
} from "../../systems/entityDeath.js"

import {
    applyStatusEffects,
} from "../../systems/statusEffectSystem.js"

import {
    registerAsteroidImpact,
} from "../../combat/impactFeedback.js"

import { emitEffect } from "../../../fx/effects.js"
import { EFFECT } from "../../../fx/FXTypes.js"

const targetIds = []
const targetVersions = []

const beamHit = {
    id: -1,
    boss: false,
    distance: 0,
}

const activeEncounter = () =>
    startState.encounterPhase === "active"

const bossRadius = id =>
    BOSSES[BossType.typeIndex[id]]?.hitRadius ?? 2

function deactivateLaser() {
    laserState.active = false
    laserState.beamCount = 0
    laserState.hitLegacy = false
    laserState.lockTargetId = -1
    laserState.lockTime = 0
}

function deactivateThrower() {
    throwerState.active = false
    throwerState.sparkTimer = 0
    throwerState.hitIds.length = 0
}

function emitSparks(x, y, direction, beam = false) {
    emitEffect(EFFECT.SPARK_BURST, {
        x,
        y,
        direction,
        count: beam ? 6 : 4,
        speed: beam ? 4 : 3,
        spread: Math.PI * (beam ? 0.5 : 0.7),
    })
}

function damageTarget(id, damage, x, y, boss) {
    if (Health.current[id] <= 0) return false

    Health.current[id] -= Math.max(0, damage)

    if (Health.current[id] > 0) return true

    if (boss) {
        killBoss(id, x, y)
    } else {
        killAsteroid(id, x, y)
    }

    return false
}

// ============================================================
// BEAM COLLISION
// ============================================================

function findBeamTarget(x, y, dx, dy, range) {
    const asteroid = raycastAsteroids(
        x, y, dx, dy, range
    )

    beamHit.id = asteroid?.id ?? -1
    beamHit.distance = asteroid?.t ?? range
    beamHit.boss = false

    for (const id of bossQuery()) {
        if (Health.current[id] <= 0) continue

        const ox = Position.x[id] - x
        const oy = Position.y[id] - y

        const radius = bossRadius(id)
        const radiusSq = radius * radius

        const centerSq = ox * ox + oy * oy
        const projection = ox * dx + oy * dy

        const perpendicularSq = Math.max(
            0,
            centerSq - projection * projection
        )

        if (perpendicularSq > radiusSq) continue

        const distance = centerSq <= radiusSq
            ? 0
            : projection -
                Math.sqrt(radiusSq - perpendicularSq)

        if (
            distance < 0 ||
            distance > beamHit.distance
        ) {
            continue
        }

        beamHit.id = id
        beamHit.distance = distance
        beamHit.boss = true
    }

    return beamHit
}

// ============================================================
// LASER / PLASMA
// ============================================================

function updateBeam(weapon, x, y, dx, dy, gap, dt) {
    const s = laserState

    s.active = true
    s.sparkTimer -= dt

    const sparks = s.sparkTimer <= 0

    const streams = gap ? 2 : 1

    const count = Math.min(
        Math.max(1, Math.floor(weapon.beamCount ?? 1)),
        Math.floor(s.originX.length / streams)
    )

    const spread = weapon.beamSpread ?? 0
    const angle = Math.atan2(dy, dx)

    const damage = (weapon.directDamage ?? 0) * dt

    let index = 0

    for (let i = 0; i < count; i++) {
        if (!activeEncounter()) break

        const offset = count > 1
            ? spread * (i / (count - 1) - 0.5)
            : 0

        const a = angle + offset

        const bx = Math.cos(a)
        const by = Math.sin(a)

        const hit = findBeamTarget(
            x, y, bx, by, weapon.range
        )

        const { id, distance, boss } = hit

        const hx = x + bx * distance
        const hy = y + by * distance

        if (id !== -1) {
            if (!boss) {
                registerAsteroidImpact({
                    id,
                    damage,
                    directionX: bx,
                    directionY: by,
                    x: hx,
                    y: hy,
                    continuous: true,
                    sparks: false,
                })
            }

            damageTarget(
                id, damage, hx, hy, boss
            )
        }

        if (i === 0) {
            s.hitLegacy = id !== -1
            s.hitXLegacy = hx
            s.hitYLegacy = hy
            s.length = distance
        }

        // Twin muzzles are visual streams.
        // Damage is applied once per beam.
        for (let j = 0; j < streams; j++) {
            const side = j === 0 ? gap : -gap

            const ox = x + dy * side
            const oy = y - dx * side

            s.originX[index] = ox
            s.originY[index] = oy

            s.dirX[index] = bx
            s.dirY[index] = by

            s.hitT[index] = distance
            s.hitX[index] = ox + bx * distance
            s.hitY[index] = oy + by * distance
            s.hitActive[index] = id !== -1 ? 1 : 0

            if (sparks && id !== -1) {
                emitSparks(
                    s.hitX[index],
                    s.hitY[index],
                    a,
                    true
                )
            }

            index++
        }
    }

    s.beamCount = index

    if (sparks) {
        s.sparkTimer =
            weapon.tickSparkInterval ?? 0.1
    }
}

// ============================================================
// CONE COLLISION
// ============================================================

function bossInCone(id, x, y, dx, dy, angle, range) {
    const tx = Position.x[id] - x
    const ty = Position.y[id] - y

    const radius = bossRadius(id)
    const distanceSq = tx * tx + ty * ty

    if (distanceSq > (range + radius) ** 2) {
        return false
    }

    if (distanceSq <= radius * radius) {
        return true
    }

    const distance = Math.sqrt(distanceSq)

    const limit = Math.cos(
        Math.min(
            Math.PI,
            angle * 0.5 + Math.asin(radius / distance)
        )
    )

    return (tx * dx + ty * dy) / distance >= limit
}

function collectTarget(id) {
    targetIds.push(id)
    targetVersions.push(Asteroid.spawnVersion[id])
}

// ============================================================
// CRYO / ACID / FLAME
// ============================================================

function updateThrower(weapon, x, y, dx, dy, gap, dt) {
    const s = throwerState

    s.active = true

    s.originX = x
    s.originY = y

    s.dirX = dx
    s.dirY = dy

    s.originAX = x + dy * gap
    s.originAY = y - dx * gap

    s.originBX = x - dy * gap
    s.originBY = y + dx * gap

    s.coneAngle = weapon.coneAngle ?? 0.5
    s.range = s.length = weapon.range

    s.hitIds.length = 0
    s.sparkTimer -= dt

    const sparks = s.sparkTimer <= 0
    const direction = Math.atan2(dy, dx)

    const damage = (weapon.directDamage ?? 0) * dt

    function hit(id, boss = false) {
        if (Health.current[id] <= 0) return

        const hx = Position.x[id]
        const hy = Position.y[id]

        if (sparks) {
            emitSparks(hx, hy, direction)
        }

        if (damageTarget(id, damage, hx, hy, boss)) {
            applyStatusEffects(id, weapon)
            s.hitIds.push(id)
        }
    }

    targetIds.length = 0
    targetVersions.length = 0

    forEachAsteroidInCone(
        x,
        y,
        dx,
        dy,
        s.coneAngle,
        s.range,
        collectTarget
    )

    // Damage is applied after completing the spatial query.
    // Versions protect against recycled asteroid IDs.
    for (let i = 0; i < targetIds.length; i++) {
        if (!activeEncounter()) break

        const id = targetIds[i]

        if (
            Asteroid.active[id] !== 1 ||
            Asteroid.spawnVersion[id] !== targetVersions[i]
        ) {
            continue
        }

        hit(id)
    }

    if (activeEncounter()) {
        for (const id of [...bossQuery()]) {
            if (!activeEncounter()) break

            if (
                bossInCone(
                    id, x, y, dx, dy,
                    s.coneAngle,
                    s.range
                )
            ) {
                hit(id, true)
            }
        }
    }

    if (sparks) {
        s.sparkTimer =
            weapon.tickSparkInterval ?? 0.1
    }
}

// ============================================================
// CONTINUOUS WEAPON SYSTEM
// ============================================================

const HANDLERS = {
    beam: updateBeam,
    thrower: updateThrower,
}

export function continuousWeaponSystem() {
    const weapon = getPlayerWeapon(
        startState.currentWeapon
    )

    const handler = HANDLERS[weapon?.category]

    if (
        !handler ||
        !input.fire ||
        !activeEncounter()
    ) {
        deactivateLaser()
        deactivateThrower()
        return
    }

    const pid = playerQuery()[0]

    if (
        pid === undefined ||
        Health.current[pid] <= 0
    ) {
        deactivateLaser()
        deactivateThrower()
        return
    }

    if (weapon.category === "beam") {
        deactivateThrower()
    } else {
        deactivateLaser()
    }

    const rotation = Rotation[pid]

    const config =
        PLAYER_CONFIG.emission[weapon.category]

    const point = getEmissionPoint(
        Position.x[pid],
        Position.y[pid],
        rotation,
        config
    )

    handler(
        weapon,
        point.x,
        point.y,
        Math.sin(-rotation),
        Math.cos(-rotation),
        config.gunGap ?? 0,
        world.time.delta
    )
}