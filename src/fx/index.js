// src/fx/index.js

import { EFFECT } from "./FXTypes.js"
import { registerParticleEffect } from "./managers/registerParticleEffect.js"
import { emitSparkBurst, updateSparkEmitter, sparkPool } from "./gpu/SparkEmitter.js"
import { emitExplosion, updateExplosionEmitter, explosionPool } from "./gpu/ExplosionEmitter.js"
import { emitSmoke, updateSmokeEmitter, smokePool } from "./gpu/SmokeEmitter.js"
import { emitDebrisBurst, updateDebrisEmitter, debrisPool } from "./gpu/DebrisEmitter.js"
import { emitFlash, updateFlashEmitter, flashPool } from "./gpu/FlashEmitter.js"
import { spawnTrailPuff, updateTrailEmitter, trailPool } from "./gpu/TrailEmitter.js"
import "./managers/ExhaustManager.js"

const particleEffects = [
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

for (const args of particleEffects) {
    registerParticleEffect(...args)
}

export * from "./effects.js"
export * from "./FXTypes.js"