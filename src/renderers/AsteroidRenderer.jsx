// src/renderers/AsteroidRenderer.jsx

import { useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import {
    activeAsteroids,
    ASTEROID_POOL_SIZE,
} from "../ecs/pools/asteroidPool.js"

import {
    Position,
    Health,
    Asteroid,
} from "../ecs/constants/components.js"

import {
    ASTEROID_TYPES,
} from "../ecs/asteroids/asteroidTypes.js"

const MAX = ASTEROID_POOL_SIZE
const TAU = Math.PI * 2

const BAR_WIDTH = 1.2
const BAR_HEIGHT = 0.12

const COLORS = Object.values(ASTEROID_TYPES).map(type => new THREE.Color(type.color))

const SPIN = [1, 0.35, 2.5, 1.8, 0.8, 1.4]
const SHAPE = [1, 0.75, 1.15, 1.3, 1.2, 1.1]

const HIT_COLOR = new THREE.Color("#ffffff")
const DAMAGE_COLOR = new THREE.Color("#ff4015")

const clamp01 = value => Math.max(0, Math.min(1, value))

function hash(id, seed) {
    let n = Math.imul(id + 1, 374761393) ^ Math.imul(seed + 1, 668265263)
    n = Math.imul(n ^ (n >>> 13), 1274126177)
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

function createGeometry() {
    const geometry = new THREE.IcosahedronGeometry(0.55, 1)
    const positions = geometry.attributes.position

    for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i)
        const y = positions.getY(i)
        const z = positions.getZ(i)

        const noise = 1 + Math.sin(x * 13 + y * 7) * 0.16 + Math.cos(y * 11 + z * 9) * 0.12
        positions.setXYZ(i, x * noise, y * noise, z * noise)
    }

    positions.needsUpdate = true

    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()

    return geometry
}

function upload(attribute, count, stride) {
    if (!attribute || count === 0) return

    attribute.clearUpdateRanges()
    attribute.addUpdateRange(0, count * stride)
    attribute.needsUpdate = true
}

export function AsteroidRenderer() {
    const rocks = useRef(null)
    const backgrounds = useRef(null)
    const fills = useRef(null)

    const geometry = useMemo(createGeometry, [])

    const { transform, color } = useMemo(() => ({
        transform: new THREE.Object3D(),
        color: new THREE.Color(),
    }), [])

    useFrame(() => {
        const mesh = rocks.current
        const bg = backgrounds.current
        const fg = fills.current

        if (!mesh || !bg || !fg) return

        const count = Math.min(activeAsteroids.length, MAX)

        let barCount = 0

        for (let i = 0; i < count; i++) {
            const id = activeAsteroids[i]

            const x = Position.x[id]
            const y = Position.y[id]
            const type = Asteroid.type[id]
            const size = Asteroid.scale[id]
            const version = Asteroid.spawnVersion[id]

            const spin = Asteroid.visualRotation[id] * (SPIN[type] ?? 1)
            const shape = SHAPE[type] ?? 1

            // Asteroid transform
            transform.position.set(x, y, 0)
            transform.rotation.set(hash(id, version + 1) * TAU + spin * 0.35, hash(id, version + 2) * TAU + spin * 0.55, spin)
            transform.scale.set(size * shape, size * shape, size)

            transform.updateMatrix()

            mesh.setMatrixAt(i, transform.matrix)

            // Health and hit feedback
            const maxHealth = Health.max[id]
            const health = maxHealth > 0 ? clamp01(Health.current[id] / maxHealth) : 0
            const flash = clamp01(Asteroid.hitFlash[id] / 0.14 * Asteroid.hitIntensity[id])

            color.copy(COLORS[type] ?? COLORS[0])

            color.multiplyScalar(0.85 + hash(id, version + 3) * 0.3)
           
            color.lerp(DAMAGE_COLOR, (1 - health) * 0.35)
            color.lerp(HIT_COLOR, flash)

            mesh.setColorAt(i, color)

            // Only damaged, living asteroids need health bars.
            if (health >= 1 || health <= 0) continue

            const barY = y + 0.9 * Math.max(1, size)

            transform.rotation.set(0, 0, 0)

            // Health bar background
            transform.position.set(x, barY, 0.1)
            transform.scale.set(BAR_WIDTH, BAR_HEIGHT, 1)
            transform.updateMatrix()

            bg.setMatrixAt(barCount, transform.matrix)

            // Health bar fill
            const width = BAR_WIDTH * health

            transform.position.set(x - (BAR_WIDTH - width) * 0.5, barY, 0.11)
            transform.scale.set(width, BAR_HEIGHT, 1)
            transform.updateMatrix()

            fg.setMatrixAt(barCount, transform.matrix)

            barCount++
        }

        mesh.count = count
        bg.count = barCount
        fg.count = barCount

        mesh.visible = count > 0
        bg.visible = fg.visible = barCount > 0

        upload(mesh.instanceMatrix, count, 16)
        upload(mesh.instanceColor, count, 3)
        upload(bg.instanceMatrix, barCount, 16)
        upload(fg.instanceMatrix, barCount, 16)
    })

    return (
        <>
            <instancedMesh
                ref={rocks}
                args={[undefined, undefined, MAX]}
                geometry={geometry}
                count={0}
                frustumCulled={false}
            >
                <meshStandardMaterial
                    color="#ffffff"
                    flatShading
                    roughness={0.9}
                    metalness={0.05}
                />
            </instancedMesh>

            <instancedMesh
                ref={backgrounds}
                args={[undefined, undefined, MAX]}
                count={0}
                frustumCulled={false}
                renderOrder={10}
            >
                <planeGeometry />

                <meshBasicMaterial
                    color="#a52232"
                    depthTest={false}
                    depthWrite={false}
                    toneMapped={false}
                />
            </instancedMesh>

            <instancedMesh
                ref={fills}
                args={[undefined, undefined, MAX]}
                count={0}
                frustumCulled={false}
                renderOrder={11}
            >
                <planeGeometry />

                <meshBasicMaterial
                    color="#44ff88"
                    depthTest={false}
                    depthWrite={false}
                    toneMapped={false}
                />
            </instancedMesh>
        </>
    )
}