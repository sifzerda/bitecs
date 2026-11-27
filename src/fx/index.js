// src/fx/index.js

import { EFFECT } from "./FXTypes.js"

import {
    registerParticleEffect,
} from "./managers/registerParticleEffect.js"

import {
    sparkPool,
    emitSparkBurst,
    updateSparkEmitter,

    explosionPool,
    emitExplosion,
    updateExplosionEmitter,

    smokePool,
    emitSmoke,
    updateSmokeEmitter,

    flashPool,
    emitFlash,
    updateFlashEmitter,

    trailPool,
    spawnTrailPuff,
    updateTrailEmitter,
} from "./gpu/ParticleEmitters.js"

import {
    debrisPool,
    emitDebrisBurst,
    updateDebrisEmitter,
} from "./gpu/DebrisEmitter.js"

import "./managers/ExhaustManager.js"

const effects = [
    [
        EFFECT.SPARK_BURST,
        emitSparkBurst,
        updateSparkEmitter,
        sparkPool,
    ],
    [
        EFFECT.EXPLOSION,
        emitExplosion,
        updateExplosionEmitter,
        explosionPool,
    ],
    [
        EFFECT.SMOKE,
        emitSmoke,
        updateSmokeEmitter,
        smokePool,
    ],
    [
        EFFECT.DEBRIS,
        emitDebrisBurst,
        updateDebrisEmitter,
        debrisPool,
    ],
    [
        EFFECT.FLASH,
        emitFlash,
        updateFlashEmitter,
        flashPool,
    ],
    [
        EFFECT.TRAIL,
        spawnTrailPuff,
        updateTrailEmitter,
        trailPool,
    ],
]

for (const args of effects) {
    registerParticleEffect(...args)
}

export * from "./effects.js"
export * from "./FXTypes.js"