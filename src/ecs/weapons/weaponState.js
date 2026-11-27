// src/ecs/weapons/weaponState.js

const MAX_BEAMS = 16

const beamArray = () => new Float32Array(MAX_BEAMS)

function createLaserState(isBoss = false) {
    return {
        active: false,
        beamCount: 0,

        originX: beamArray(),
        originY: beamArray(),

        dirX: beamArray(),
        dirY: beamArray(),

        hitT: beamArray(),
        hitX: beamArray(),
        hitY: beamArray(),

        hitLegacy: false,
        hitXLegacy: 0,
        hitYLegacy: 0,
        length: 0,

        ...(isBoss
            ? {
                hit: new Uint8Array(MAX_BEAMS),
            }
            : {
                hit: false,
                hitActive: new Uint8Array(MAX_BEAMS),
                hitXCount: 0,
                lockTargetId: -1,
                lockTime: 0,
                sparkTimer: 0,
            }),
    }
}

function createThrowerState(isBoss = false) {
    return {
        active: false,

        originX: 0,
        originY: 0,

        originAX: 0,
        originAY: 0,
        originBX: 0,
        originBY: 0,

        dirX: 0,
        dirY: 0,

        length: 0,
        range: 0,
        coneAngle: 0,

        ...(!isBoss && {
            sparkTimer: 0,
            hitIds: [],
        }),
    }
}

export const laserState = createLaserState()
export const bossLaserState = createLaserState(true)

export const throwerState = createThrowerState()
export const bossThrowerState = createThrowerState(true)