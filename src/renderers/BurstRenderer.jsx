// src/renderers/BurstRenderer.jsx
// combines sparks and flashes fx

import { PoolParticles } from "./PoolParticles.jsx"
import { sparkPool } from "../fx/gpu/SparkEmitter.js"
import { flashPool } from "../fx/gpu/FlashEmitter.js"

function sampleParticle(p, id, out) {
    const j = id * 3

    out.x = p.instancePosition[j]
    out.y = p.instancePosition[j + 1]
    out.z = p.instancePosition[j + 2]

    out.rotation = p.instanceRotation[id]

    out.r = p.instanceColor[j]
    out.g = p.instanceColor[j + 1]
    out.b = p.instanceColor[j + 2]

    out.alpha = p.instanceAlpha[id]
}

function sampleSpark(p, id, out) {
    sampleParticle(p, id, out)

    out.width = Math.max(0.05, p.instanceStretch[id]) * 1.8
    out.height = p.instanceScale[id] * 1.8
}

function sampleFlash(p, id, out) {
    sampleParticle(p, id, out)

    const size = p.instanceScale[id]

    out.width = size * 1.6
    out.height = size * 0.9
}

export function SparkRenderer() {
    return (
        <PoolParticles
            pool={sparkPool}
            sample={sampleSpark}
            kind={0}
        />
    )
}

export function FlashRenderer() {
    return (
        <PoolParticles
            pool={flashPool}
            sample={sampleFlash}
        />
    )
}