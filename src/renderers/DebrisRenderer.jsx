// src/renderers/DebrisRenderer.jsx

import { useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import {
    debrisPool as p,
    kind,
} from "../fx/gpu/DebrisEmitter.js"

const MAX_RENDER_SCALE = 0.55

const METAL_COLOR = new THREE.Color("#8993a0")
const ROCK_COLOR = new THREE.Color("#8a6e58")

function safeScale(value) {
    return Number.isFinite(value)
        ? Math.max(0, Math.min(MAX_RENDER_SCALE, value))
        : 0
}

function safeNumber(value) {
    return Number.isFinite(value) ? value : 0
}

export function DebrisRenderer() {
    const ref = useRef()
    const lastMesh = useRef(null)

    const data = useMemo(() => ({
        object: new THREE.Object3D(),
        axis: new THREE.Vector3(),
        color: new THREE.Color(),
    }), [])

    useFrame(() => {
        const mesh = ref.current

        if (!mesh) return

        const count = Math.min(
            p.activeCount,
            p.capacity
        )

        const newMesh = lastMesh.current !== mesh

        mesh.count = count

        if (!p.dirty && !newMesh) return

        lastMesh.current = mesh
        p.dirty = false

        if (!count) return

        const { object, axis, color } = data

        for (let n = 0; n < count; n++) {
            const id = p.activeIds[n]
            const j = id * 3

            object.position.set(
                safeNumber(p.instancePosition[j]),
                safeNumber(p.instancePosition[j + 1]),
                safeNumber(p.instancePosition[j + 2])
            )

            object.scale.set(
                safeScale(p.scale[j]),
                safeScale(p.scale[j + 1]),
                safeScale(p.scale[j + 2])
            )

            axis.fromArray(p.axis, j)

            const axisLengthSq = axis.lengthSq()

            if (
                Number.isFinite(axisLengthSq) &&
                axisLengthSq > 1e-10
            ) {
                axis.multiplyScalar(
                    1 / Math.sqrt(axisLengthSq)
                )

                object.quaternion.setFromAxisAngle(
                    axis,
                    safeNumber(p.instanceRotation[id])
                )
            } else {
                object.quaternion.identity()
            }

            object.updateMatrix()
            mesh.setMatrixAt(n, object.matrix)

            const glint = Math.max(
                0,
                safeNumber(p.glint[id])
            )

            color
                .copy(kind[id] ? METAL_COLOR : ROCK_COLOR)
                .multiplyScalar(1 + glint * 1.5)

            mesh.setColorAt(n, color)
        }

        const matrix = mesh.instanceMatrix
        const colors = mesh.instanceColor

        if (newMesh) {
            matrix.setUsage(THREE.DynamicDrawUsage)
            colors.setUsage(THREE.DynamicDrawUsage)
        }

        matrix.clearUpdateRanges()
        matrix.addUpdateRange(0, count * 16)
        matrix.needsUpdate = true

        colors.clearUpdateRanges()
        colors.addUpdateRange(0, count * 3)
        colors.needsUpdate = true
    })

    return (
        <instancedMesh
            ref={ref}
            args={[null, null, p.capacity]}
            count={0}
            frustumCulled={false}
        >
            <icosahedronGeometry args={[1, 0]} />

            <meshStandardMaterial
                roughness={0.65}
                metalness={0.35}
                flatShading
            />
        </instancedMesh>
    )
}