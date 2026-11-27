// src/renderers/HazardRenderer.jsx

import { useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"
import { HAZARD, hazardState, getLevelHazards } from "../ecs/systems/hazardSystem.js"
import { useGameStore } from "../../store/gameStore.js"

const TYPE_INDEX = {
    [HAZARD.GRAVITY]: 0,
    [HAZARD.DRAG]: 1,
    [HAZARD.PULSE]: 2,
    [HAZARD.MAGNETIC]: 3,
    [HAZARD.MINE]: 4,
}

const VERTEX = `
    varying vec2 vUv;

    void main() {
        vUv = uv;

        gl_Position =
            projectionMatrix *
            modelViewMatrix *
            vec4(position, 1.0);
    }
`

const FRAGMENT = `
    uniform float uTime;
    uniform float uType;
    uniform float uActive;
    uniform float uPhase;
    uniform vec3 uColor;

    varying vec2 vUv;

    void main() {
        vec2 p = vUv * 2.0 - 1.0;

        float r = length(p);

        if (r > 1.0) discard;

        float a = atan(p.y, p.x);

        float edge =
            1.0 - smoothstep(0.95, 1.0, r);

        float boundary =
            exp(-abs(r - 0.96) * 100.0);

        float alpha = 0.0;

        // Gravity
        if (uType < 0.5) {
            float spiral =
                sin(r * 34.0 + a * 3.0 + uTime * 2.0);

            float rings =
                pow(0.5 + spiral * 0.5, 5.0);

            alpha =
                (rings * 0.23 + 0.05) *
                (1.0 - r);

            alpha += boundary * 0.3;
        }

        // Ice / toxic clouds
        else if (uType < 1.5) {
            float cloud =
                sin(p.x * 12.0 + uTime * 0.5) *
                cos(p.y * 10.0 - uTime * 0.3);

            alpha =
                (0.06 + cloud * 0.025) *
                (1.0 - r);

            alpha += boundary * 0.28;
        }

        // Thermal / plasma pulses
        else if (uType < 2.5) {
            float wave =
                fract(uTime * 2.0);

            float ring =
                exp(-abs(r - wave) * 28.0);

            float warning =
                smoothstep(0.5, 0.8, uPhase);

            alpha =
                0.025 +
                warning * 0.08 +
                ring * uActive * 0.5;

            alpha += boundary *
                (0.2 + warning * 0.5);
        }

        // Magnetic fields
        else if (uType < 3.5) {
            float lines =
                sin(
                    p.x * 18.0 +
                    sin(p.y * 6.0 + uTime) * 2.0
                );

            alpha =
                pow(0.5 + lines * 0.5, 6.0) *
                (1.0 - r) * 0.25;

            alpha += boundary * 0.3;
        }

        // Mines
        else {
            float core =
                1.0 - smoothstep(0.08, 0.14, r);

            float cross =
                exp(-abs(p.x) * 45.0) +
                exp(-abs(p.y) * 45.0);

            float armed =
                step(uPhase, 0.001);

            float pulseRadius =
                1.0 - uPhase;

            float ring =
                exp(-abs(r - pulseRadius) * 35.0);

            alpha =
                core * (0.2 + armed * 0.45) +
                cross * core * 0.1 +
                boundary * (0.1 + armed * 0.3) +
                ring * uActive * 0.55;
        }

        gl_FragColor = vec4(
            uColor,
            clamp(alpha * edge, 0.0, 1.0)
        );
    }
`

function HazardField({ hazard, index }) {
    const material = useRef(null)

    const uniforms = useMemo(() => ({
        uTime: { value: 0 },

        uType: {
            value: TYPE_INDEX[hazard.type] ?? 0,
        },

        uColor: {
            value: new THREE.Color(hazard.color),
        },

        uActive: { value: 0 },
        uPhase: { value: 0 },
    }), [hazard])

    useFrame(() => {
        if (!material.current) return

        const u = material.current.uniforms

        u.uTime.value = hazardState.elapsed
        u.uActive.value = hazardState.intensity[index]
        u.uPhase.value = hazardState.phase[index]
    })

    return (
        <mesh
            position={[hazard.x, hazard.y, -0.25]}
            scale={[
                hazard.radius * 2,
                hazard.radius * 2,
                1,
            ]}
            frustumCulled={false}
            renderOrder={-1}
        >
            <planeGeometry args={[1, 1]} />

            <shaderMaterial
                ref={material}
                uniforms={uniforms}
                vertexShader={VERTEX}
                fragmentShader={FRAGMENT}
                transparent
                depthWrite={false}
                toneMapped={false}
                blending={THREE.AdditiveBlending}
            />
        </mesh>
    )
}

export function HazardRenderer() {
    const level = useGameStore(s => s.level)

    const hazards = getLevelHazards(level)

    return (
        <>
            {hazards.map((hazard, index) => (
                <HazardField
                    key={`${level}-${index}`}
                    hazard={hazard}
                    index={index}
                />
            ))}
        </>
    )
}