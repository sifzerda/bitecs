// src/ecs/systems/playerControlSystem.js

import { playerQuery } from "../constants/queries.js"
import { world } from "../constants/world.js"

import {
    Position,
    Velocity,
    Rotation,
    BULLET_OWNER,
} from "../constants/components.js"

import { spawnPlayerBullet } from "../spawn.js"
import { input, isMouseControlEnabled } from "./input.js"
import { startState } from "../../state/startState.js"
import { getPlayerWeapon } from "../weapons/config/weapons.js"
import { emitEffect } from "../../fx/effects.js"
import { EFFECT } from "../../fx/FXTypes.js"

export const PLAYER_CONTROL = Object.freeze({
    thrust: 25,
    strafeThrust: 16,
    maxSpeed: 18,

    linearDrag: 0.55,
    brakeDrag: 7.5,
    stopSpeed: 0.12,

    turnSpeed: 7,
    turnResponse: 16,
    turnAcceleration: 55,

    mouseTurnGain: 11,
    mouseDeadZone: 0.12,
    lateralGrip: 1.8,

    boostSpeed: 26,
    boostAcceleration: 35,
    boostDuration: 0.20,
    boostCooldown: 1.2,
    boostExitSpeed: 7,

    overspeedDrag: 4,
    actionBuffer: 0.12,

    deflectWindow: 0.18,
    deflectCooldown: 0.7,
})

const C = PLAYER_CONTROL

const INITIAL_MOTION = {
    angularVelocity: 0,
    boostRemaining: 0,
    boostCooldown: 0,
    boostX: 0,
    boostY: 1,
}

export const playerMotion = { ...INITIAL_MOTION }

let activePlayerId = null
let boostBuffer = 0
let deflectBuffer = 0

const clamp = (v, min, max) =>
    Math.max(min, Math.min(max, v))

const decay = (value, dt) =>
    Math.max(0, (value ?? 0) - dt)

const damp = (rate, dt) =>
    Math.exp(-rate * dt)

const wrapAngle = angle =>
    Math.atan2(Math.sin(angle), Math.cos(angle))

// Collision-system API

export function getAngularVelocity() {
    return playerMotion.angularVelocity
}

export function setAngularVelocity(value) {
    playerMotion.angularVelocity = Number.isFinite(value)
        ? clamp(value, -12, 12)
        : 0
}

export function applyPlayerAngularImpulse(value) {
    if (Number.isFinite(value)) {
        setAngularVelocity(playerMotion.angularVelocity + value)
    }
}

export function resetPlayerMotion(playerId = null) {
    activePlayerId = playerId

    Object.assign(playerMotion, INITIAL_MOTION)

    boostBuffer = 0
    deflectBuffer = 0
}

export function syncPlayerMotion(playerId) {
    if (activePlayerId !== playerId) {
        resetPlayerMotion(playerId)
    }
}

// Rotation

function updateRotation(id, dt, mouseMode) {
    const m = playerMotion

    let desired = 0

    if (mouseMode) {
        const dx = input.worldX - Position.x[id]
        const dy = input.worldY - Position.y[id]

        if (dx * dx + dy * dy > C.mouseDeadZone ** 2) {
            const target = -Math.atan2(dx, dy)
            const error = wrapAngle(target - Rotation[id])

            desired = clamp(
                error * C.mouseTurnGain,
                -C.turnSpeed,
                C.turnSpeed
            )
        }
    } else {
        desired = (Number(input.left) - Number(input.right)) *
            C.turnSpeed
    }

    const change =
        (desired - m.angularVelocity) *
        (1 - damp(C.turnResponse, dt))

    const limit = C.turnAcceleration * dt

    m.angularVelocity += clamp(change, -limit, limit)

    if (!desired && Math.abs(m.angularVelocity) < 0.005) {
        m.angularVelocity = 0
    }

    Rotation[id] = wrapAngle(
        Rotation[id] + m.angularVelocity * dt
    )
}

// Flight and boost

function updateFlight(id, dt, mouseMode) {
    const m = playerMotion
    const angle = Rotation[id]

    const sin = Math.sin(angle)
    const cos = Math.cos(angle)

    const strafe = mouseMode
        ? Number(input.right) - Number(input.left)
        : 0

    let vx = Velocity.x[id]
    let vy = Velocity.y[id]

    m.boostCooldown = decay(m.boostCooldown, dt)
    boostBuffer = decay(boostBuffer, dt)

    if (input.boost) {
        boostBuffer = C.actionBuffer
        input.boost = false
    }

    if (input.brake) {
        m.boostRemaining = 0
        boostBuffer = 0
    }

    if (
        boostBuffer > 0 &&
        !m.boostCooldown &&
        !m.boostRemaining &&
        !input.brake
    ) {
        boostBuffer = 0

        m.boostX = strafe ? cos * strafe : -sin
        m.boostY = strafe ? sin * strafe : cos

        m.boostRemaining = C.boostDuration
        m.boostCooldown = C.boostCooldown

        const along = vx * m.boostX + vy * m.boostY
        const kick = Math.max(0, C.boostSpeed - along)

        vx += m.boostX * kick
        vy += m.boostY * kick
    }

    const boosting = m.boostRemaining > 0

    if (boosting) {
        const boostDt = Math.min(dt, m.boostRemaining)

        vx += m.boostX * C.boostAcceleration * boostDt
        vy += m.boostY * C.boostAcceleration * boostDt

        m.boostRemaining = decay(m.boostRemaining, dt)

        if (!m.boostRemaining) {
            const speed = Math.hypot(vx, vy)

            if (speed > C.boostExitSpeed) {
                const scale = C.boostExitSpeed / speed

                vx *= scale
                vy *= scale
            }
        }
    } else if (!input.brake) {
        const forward = input.thrust ? C.thrust : 0
        const lateral = strafe * C.strafeThrust

        // Forward and lateral axes are perpendicular.
        const acceleration = Math.hypot(forward, lateral)

        const scale = acceleration > C.thrust
            ? C.thrust / acceleration
            : 1

        vx += (-sin * forward + cos * lateral) * scale * dt
        vy += (cos * forward + sin * lateral) * scale * dt

        if (input.thrust && !strafe) {
            const sideways = vx * cos + vy * sin
            const grip = 1 - damp(C.lateralGrip, dt)

            vx -= cos * sideways * grip
            vy -= sin * sideways * grip
        }
    }

    const drag = damp(
        input.brake ? C.brakeDrag : C.linearDrag,
        dt
    )

    vx *= drag
    vy *= drag

    const speedSq = vx * vx + vy * vy

    if (input.brake && speedSq < C.stopSpeed ** 2) {
        vx = 0
        vy = 0
    } else {
        const limit = boosting ? C.boostSpeed : C.maxSpeed

        if (speedSq > limit * limit) {
            const speed = Math.sqrt(speedSq)

            const nextSpeed = boosting
                ? limit
                : limit + (speed - limit) * damp(C.overspeedDrag, dt)

            const scale = nextSpeed / speed

            vx *= scale
            vy *= scale
        }
    }

    Velocity.x[id] = vx
    Velocity.y[id] = vy
}

// Deflect

const DEFLECT_TIMERS = [
    "deflectBufferTime",
    "deflectCooldownTime",
    "deflectFlashTimer",
]

function updateDeflect(id, dt) {
    for (const key of DEFLECT_TIMERS) {
        startState[key] = decay(startState[key], dt)
    }

    deflectBuffer = decay(deflectBuffer, dt)

    if (input.deflect) {
        deflectBuffer = C.actionBuffer
        input.deflect = false
    }

    if (deflectBuffer > 0 && !startState.deflectCooldownTime) {
        deflectBuffer = 0

        startState.deflectBufferTime = C.deflectWindow
        startState.deflectCooldownTime = C.deflectCooldown

        startState.deflectFlashTimer = 0.15
        startState.deflectFlashX = Position.x[id]
        startState.deflectFlashY = Position.y[id]
    }
}

// Projectile firing

function updateShooting(id, state, dt) {
    const weapon = getPlayerWeapon(startState.currentWeapon)

    if (!weapon) return

    if (state.playerId !== id || state.weaponId !== weapon.id) {
        state.playerId = id
        state.weaponId = weapon.id
        state.timer = 0
    }

    if (weapon.category !== "bullet") {
        state.timer = 0
        return
    }

    state.timer = Math.max(-dt, (state.timer ?? 0) - dt)

    if (!input.fire) {
        state.timer = Math.max(0, state.timer)
        return
    }

    if (state.timer > 0) return

    const rotation = Rotation[id]

    const result = spawnPlayerBullet(
        Position.x[id],
        Position.y[id],
        rotation,
        weapon.id,
        BULLET_OWNER.PLAYER,
        id
    )

    if (result.ids.length > 0) {
        const angle = rotation + Math.PI / 2
        const size = 0.8 + (weapon.hitRadius ?? 0.5) * 0.6

        for (const { x, y } of result.origins) {
            emitEffect(EFFECT.FLASH, {
                x,
                y,
                angle,
                size,
                color: weapon.glowColor,
            })
        }
    }

    state.timer += Math.max(dt, weapon.fireRate ?? 0.15)
}

// Main system

export default function playerControlSystem(shootState) {
    const dt = clamp(world.time.delta, 0, 0.05)

    if (!Number.isFinite(dt) || dt <= 0) return

    const id = playerQuery()[0]

    if (id === undefined) {
        resetPlayerMotion()
        return
    }

    syncPlayerMotion(id)

    const mouseMode = isMouseControlEnabled()

    updateRotation(id, dt, mouseMode)
    updateFlight(id, dt, mouseMode)
    updateDeflect(id, dt)
    updateShooting(id, shootState, dt)
}