// src/renderers/StarfieldRenderer.jsx

import * as THREE from "three"
import { useMemo, useRef } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import { useGameStore, SCREEN } from "../../store/gameStore.js"

const Z = -5
const PADDING = 1.4
const TAU = Math.PI * 2

const COLORS = [
    "#eef4ff",
    "#80caff",
    "#9c7aff",
    "#ff80b5",
    "#ffc190",
].map(color => new THREE.Color(color))

function createRandom(seed = 12345) {
    return () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        return seed / 4294967296
    }
}

function createStars(density) {
    const random = createRandom()
    const count = Math.round(5400 * density) + 55

    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const phases = new Float32Array(count)

    for (let i = 0; i < count; i++) {
        const j = i * 3
        const band = random() < 0.45
        const bright = i < 55

        const x = random() - 0.5
        const y = band ? -x * 0.6 + (random() + random() - 1) * 0.18 : random() - 0.5

        positions[j] = x
        positions[j + 1] = y
        positions[j + 2] = random() * 0.1

        const color = random() < 0.65 ? COLORS[0] : COLORS[Math.floor(random() * COLORS.length)]
        color.toArray(colors, j)

        sizes[i] = bright
            ? 3 + random() * 3
            : 0.8 + random() * 2

        phases[i] = random() * TAU
    }

    return { positions, colors, sizes, phases }
}

const STAR_VERTEX = `
    uniform float uTime;
    uniform float uDpr;

    attribute float aSize;
    attribute float aPhase;
    attribute vec3 aColor;

    varying vec3 vColor;
    varying float vAlpha;

    void main() {
        vColor = aColor;
        vAlpha = 0.7 + 0.3 * sin(uTime * 1.5 + aPhase);

        gl_Position =
            projectionMatrix *
            modelViewMatrix *
            vec4(position, 1.0);

        gl_PointSize = aSize * uDpr;
    }
`

const STAR_FRAGMENT = `
    varying vec3 vColor;
    varying float vAlpha;

    void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float glow = pow(max(0.0, 1.0 - d), 1.5);

        gl_FragColor = vec4(vColor, glow * vAlpha);
    }
`

const NEBULA_VERTEX = `
    varying vec2 vUv;

    void main() {
        vUv = uv;

        gl_Position =
            projectionMatrix *
            modelViewMatrix *
            vec4(position, 1.0);
    }
`

const NEBULA_FRAGMENT = `
    uniform float uTime;
    varying vec2 vUv;

    void main() {
        vec2 p = vUv * 2.0 - 1.0;
        p.y += p.x * 0.6;

        float band = exp(-p.y * p.y * 12.0);

        float clouds =
            sin(p.x * 8.0 + p.y * 4.0 + uTime * 0.08) *
            cos(p.y * 12.0 - p.x * 3.0);

        float detail =
            sin(p.x * 19.0 + p.y * 15.0) *
            cos(p.y * 22.0);

        float density =
            band * (0.35 + clouds * 0.2 + detail * 0.08);

        vec3 color = mix(
            vec3(0.08, 0.015, 0.18),
            vec3(0.01, 0.12, 0.22),
            clouds * 0.5 + 0.5
        );

        gl_FragColor = vec4(
            vec3(0.002, 0.003, 0.009) + color * density,
            1.0
        );
    }
`

function createMeteors(count) {
    const random = createRandom(98765)

    return {
        random,
        timer: 2,
        positions: new Float32Array(count * 6),
        colors: new Float32Array(count * 6),

        items: Array.from({ length: count }, () => ({
            x: 0,
            y: 0,
            life: 0,
            speed: 0,
            length: 0,
        })),
    }
}

export function StarfieldRenderer({ graphics }) {
    const width = useThree(s => s.viewport.width) * PADDING
    const height = useThree(s => s.viewport.height) * PADDING

    const clock = useRef(0)
    const lines = useRef(null)

    const stars = useMemo(() => createStars(graphics.stars), [graphics.stars])
    const meteors = useMemo(() => createMeteors(graphics.meteors), [graphics.meteors])

    const starUniforms = useMemo(() => ({
        uTime: { value: 0 },
        uDpr: { value: 1 },
    }), [])

    const nebulaUniforms = useMemo(() => ({
        uTime: { value: 0 },
    }), [])

    useFrame(({ gl }, delta) => {
        const game = useGameStore.getState()

        if (game.screen === SCREEN.PLAY && game.paused) return

        const dt = Math.min(Math.max(delta, 0), 0.05)

        clock.current += dt

        starUniforms.uTime.value = clock.current
        starUniforms.uDpr.value = gl.getPixelRatio()
        nebulaUniforms.uTime.value = clock.current

        if (!lines.current) return

        const { items, positions, colors, random } = meteors

        meteors.timer -= dt

        if (meteors.timer <= 0) {
            const m = items.find(m => m.life <= 0)

            if (m) {
                m.x = -0.65
                m.y = random() * 0.7
                m.speed = 0.15 + random() * 0.15
                m.length = 0.08 + random() * 0.12
                m.life = 6
            }

            meteors.timer = 2 + random() * 5
        }

        let visible = false

        for (let i = 0; i < items.length; i++) {
            const m = items[i]
            const j = i * 6

            m.life = Math.max(0, m.life - dt)

            if (m.life <= 0 || m.x > 0.8) {
                m.life = 0
                colors.fill(0, j, j + 6)
                continue
            }

            visible = true

            m.x += m.speed * dt
            m.y -= m.speed * dt * 0.45

            positions[j] = m.x - m.length
            positions[j + 1] = m.y + m.length * 0.45
            positions[j + 2] = 0

            positions[j + 3] = m.x
            positions[j + 4] = m.y
            positions[j + 5] = 0

            const fade = Math.min(m.life, 1)

            colors[j] = 0
            colors[j + 1] = 0
            colors[j + 2] = 0

            colors[j + 3] = fade * 0.4
            colors[j + 4] = fade * 0.7
            colors[j + 5] = fade
        }

        lines.current.visible = visible

        const { attributes } = lines.current.geometry

        attributes.position.needsUpdate = true
        attributes.color.needsUpdate = true
    })

    return (
        <>
            <mesh
                position={[0, 0, Z - 3]}
                scale={[width * 1.7, height * 1.7, 1]}
            >
                <planeGeometry />

                <shaderMaterial
                    vertexShader={NEBULA_VERTEX}
                    fragmentShader={NEBULA_FRAGMENT}
                    uniforms={nebulaUniforms}
                    depthWrite={false}
                    toneMapped={false}
                />
            </mesh>

            <points
                position={[0, 0, Z]}
                scale={[width, height, 1]}
                frustumCulled={false}
            >
                <bufferGeometry>
                    <bufferAttribute
                        attach="attributes-position"
                        args={[stars.positions, 3]}
                    />
                    <bufferAttribute
                        attach="attributes-aColor"
                        args={[stars.colors, 3]}
                    />
                    <bufferAttribute
                        attach="attributes-aSize"
                        args={[stars.sizes, 1]}
                    />
                    <bufferAttribute
                        attach="attributes-aPhase"
                        args={[stars.phases, 1]}
                    />
                </bufferGeometry>

                <shaderMaterial
                    vertexShader={STAR_VERTEX}
                    fragmentShader={STAR_FRAGMENT}
                    uniforms={starUniforms}
                    transparent
                    depthWrite={false}
                    toneMapped={false}
                    blending={THREE.AdditiveBlending}
                />
            </points>

            {graphics.meteors > 0 && (
                <lineSegments
                    ref={lines}
                    position={[0, 0, Z + 1]}
                    scale={[width, height, 1]}
                    frustumCulled={false}
                >
                    <bufferGeometry>
                        <bufferAttribute
                            attach="attributes-position"
                            args={[meteors.positions, 3]}
                            usage={THREE.DynamicDrawUsage}
                        />
                        <bufferAttribute
                            attach="attributes-color"
                            args={[meteors.colors, 3]}
                            usage={THREE.DynamicDrawUsage}
                        />
                    </bufferGeometry>

                    <lineBasicMaterial
                        vertexColors
                        transparent
                        depthWrite={false}
                        toneMapped={false}
                        blending={THREE.AdditiveBlending}
                    />
                </lineSegments>
            )}
        </>
    )
}