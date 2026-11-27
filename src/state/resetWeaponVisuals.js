// src/state/resetWeaponVisuals.js

import {
    laserState,
    bossLaserState,
    throwerState,
    bossThrowerState,
} from "../ecs/weapons/weaponState.js"

function resetLaser(state) {
    state.active = false
    state.beamCount = 0
    state.hitLegacy = false
    state.hitXLegacy = 0
    state.hitYLegacy = 0
    state.length = 0
}

function resetThrower(state) {
    state.active = false
    state.length = 0
    state.range = 0
}

export function resetWeaponVisuals() {
    resetLaser(laserState)
    resetLaser(bossLaserState)

    laserState.hit = false
    laserState.hitActive.fill(0)
    laserState.hitXCount = 0
    laserState.lockTargetId = -1
    laserState.lockTime = 0
    laserState.sparkTimer = 0

    bossLaserState.hit.fill(0)

    resetThrower(throwerState)
    resetThrower(bossThrowerState)

    throwerState.sparkTimer = 0
    throwerState.hitIds.length = 0
}