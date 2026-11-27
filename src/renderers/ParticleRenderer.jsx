// src/renderers/ParticleRenderer.jsx

import { useCallback, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import { PoolParticles } from "./PoolParticles.jsx"

import {
    sparkPool,
    flashPool,
    smokePool,
    trailPool,
    explosionPool,
} from "../fx/gpu/ParticleEmitters.js"

import {
    debrisPool,
    kind,
} from "../fx/gpu/DebrisEmitter.js"

const clamp01 = value =>
    Math.max(0, Math.min(1, value))

const safe = value =>
    Number.isFinite(value) ? value : 0

const safeScale = value =>
    Math.max(0, Math.min(0.55, safe(value)))

const METAL = new THREE.Color("#8993a0")
const ROCK = new THREE.Color("#8a6e58")

// ============================================================
// SHARED PARTICLE SAMPLING
// ============================================================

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

// ============================================================
// SPARKS
// ============================================================

function sampleSpark(p, id, out) {
    sampleParticle(p, id, out)

    out.width = Math.max(0.05, p.instanceStretch[id]) * 1.8
    out.height = p.instanceScale[id] * 1.8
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

// ============================================================
// FLASHES
// ============================================================

function sampleFlash(p, id, out) {
    sampleParticle(p, id, out)

    const size = p.instanceScale[id]

    out.width = size * 1.6
    out.height = size * 0.9
}

export function FlashRenderer() {
    return (
        <PoolParticles
            pool={flashPool}
            sample={sampleFlash}
        />
    )
}

// ============================================================
// SMOKE
// ============================================================

export function SmokeRenderer({
    hotCore = "#ff2614",
    fireColor = "#8a1f52",
    smokeColor = "#0a1a4a",
    baseOpacity = 0.6,
    sizeMultiplier = 4,
}) {
    const colors = useMemo(() => ({
        hot: new THREE.Color(hotCore),
        fire: new THREE.Color(fireColor),
        smoke: new THREE.Color(smokeColor),
        temp: new THREE.Color(),
    }), [hotCore, fireColor, smokeColor])

    const sample = useCallback((p, id, out) => {
        sampleParticle(p, id, out)

        const age = clamp01(p.age[id])

        const size =
            p.instanceScale[id] *
            sizeMultiplier *
            (1 + age * 0.6)

        out.width = size
        out.height = size

        if (age < 0.15) {
            colors.temp.copy(colors.hot).lerp(
                colors.fire,
                age / 0.15
            )
        } else {
            colors.temp.copy(colors.fire).lerp(
                colors.smoke,
                (age - 0.15) / 0.85
            )
        }

        out.r = colors.temp.r
        out.g = colors.temp.g
        out.b = colors.temp.b

        out.alpha = p.instanceAlpha[id] * baseOpacity

    }, [colors, baseOpacity, sizeMultiplier])

    return (
        <PoolParticles
            pool={smokePool}
            sample={sample}
            additive={false}
        />
    )
}

// ============================================================
// TRAILS
// ============================================================

function sampleTrail(p, id, out) {
    const j = id * 3

    const remaining = clamp01(
        p.life[id] / Math.max(p.maxLife[id], 1e-6)
    )

    const age = 1 - remaining

    out.x = p.x[id]
    out.y = p.y[id]
    out.z = -0.01
    out.rotation = p.spin[id]

    const size = p.size[id] * (1 + age * 1.4) * 1.6

    out.width = size
    out.height = size

    out.r = p.color[j]
    out.g = p.color[j + 1]
    out.b = p.color[j + 2]

    out.alpha = p.alpha[id] * (0.85 + remaining * 0.4)
}

export function TrailRenderer() {
    return (
        <PoolParticles
            pool={trailPool}
            sample={sampleTrail}
        />
    )
}

// ============================================================
// SHARED 3D MESH PARTICLES
// ============================================================

function upload(attribute, count, stride) {
    if (!attribute || !count) return

    attribute.clearUpdateRanges()
    attribute.addUpdateRange(0, count * stride)
    attribute.needsUpdate = true
}

function MeshParticles({ pool, sample, children }) {
    const ref = useRef(null)
    const last = useRef(null)

    const scratch = useMemo(() => ({
        object: new THREE.Object3D(),
        axis: new THREE.Vector3(),
        color: new THREE.Color(),
    }), [])

    useFrame(() => {
        const mesh = ref.current

        if (!mesh) return

        const count = Math.min(
            pool.activeCount,
            pool.capacity
        )

        const changed = last.current !== mesh

        mesh.count = count
        mesh.visible = count > 0

        if (!pool.dirty && !changed) return

        if (!count) {
            pool.dirty = false
            return
        }

        for (let n = 0; n < count; n++) {
            const id = pool.activeIds[n]

            sample(pool, id, scratch)

            scratch.object.updateMatrix()

            mesh.setMatrixAt(n, scratch.object.matrix)
            mesh.setColorAt(n, scratch.color)
        }

        if (changed) {
            mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
            mesh.instanceColor.setUsage(THREE.DynamicDrawUsage)
        }

        upload(mesh.instanceMatrix, count, 16)
        upload(mesh.instanceColor, count, 3)

        last.current = mesh
        pool.dirty = false
    })

    return (
        <instancedMesh
            ref={ref}
            args={[null, null, pool.capacity]}
            count={0}
            frustumCulled={false}
        >
            {children}
        </instancedMesh>
    )
}

// ============================================================
// EXPLOSIONS
// ============================================================

function sampleExplosion(p, id, { object, color }) {
    const t = p.age[id]
    const rotation = p.rotAngle[id]

    object.position.fromArray(
        p.instancePosition,
        id * 3
    )

    object.scale.setScalar(
        p.instanceScale[id] * Math.max(0, 1 - t)
    )

    object.rotation.set(
        rotation,
        rotation * 0.7,
        0
    )

    color.setRGB(
        1,
        Math.max(0.04, 0.9 - t),
        Math.max(0.01, 0.45 - t)
    )
}

export function ExplosionRenderer() {
    return (
        <MeshParticles
            pool={explosionPool}
            sample={sampleExplosion}
        >
            <icosahedronGeometry args={[1, 1]} />

            <meshBasicMaterial
                transparent
                opacity={0.75}
                depthWrite={false}
                toneMapped={false}
                blending={THREE.AdditiveBlending}
            />
        </MeshParticles>
    )
}

// ============================================================
// DEBRIS
// ============================================================

function sampleDebris(p, id, { object, axis, color }) {
    const j = id * 3

    object.position.set(
        safe(p.instancePosition[j]),
        safe(p.instancePosition[j + 1]),
        safe(p.instancePosition[j + 2])
    )

    object.scale.set(
        safeScale(p.scale[j]),
        safeScale(p.scale[j + 1]),
        safeScale(p.scale[j + 2])
    )

    axis.fromArray(p.axis, j)

    const lengthSq = axis.lengthSq()

    if (Number.isFinite(lengthSq) && lengthSq > 1e-10) {
        axis.multiplyScalar(1 / Math.sqrt(lengthSq))

        object.quaternion.setFromAxisAngle(
            axis,
            safe(p.instanceRotation[id])
        )
    } else {
        object.quaternion.identity()
    }

    color.copy(kind[id] ? METAL : ROCK)

    color.multiplyScalar(
        1 + Math.max(0, safe(p.glint[id])) * 1.5
    )
}

export function DebrisRenderer() {
    return (
        <MeshParticles
            pool={debrisPool}
            sample={sampleDebris}
        >
            <icosahedronGeometry args={[1, 0]} />

            <meshStandardMaterial
                roughness={0.65}
                metalness={0.35}
                flatShading
            />
        </MeshParticles>
    )
}

// ============================================================
// COMBINED PARTICLE RENDERER
// ============================================================

export function ParticleRenderer() {
    return (
        <>
            <TrailRenderer />
            <SparkRenderer />
            <SmokeRenderer />
            <DebrisRenderer />
            <ExplosionRenderer />
            <FlashRenderer />
        </>
    )
}