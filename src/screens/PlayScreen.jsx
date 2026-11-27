// src/screens/PlayScreen.jsx

import { Suspense, useRef } from "react"
import { Canvas, useFrame } from "@react-three/fiber"
import { Environment, Stats } from "@react-three/drei"

import {
    EffectComposer,
    Bloom,
    Vignette,
    Noise,
    SMAA,
} from "@react-three/postprocessing"

import { HUD } from "../components/HUD.jsx"

import { world } from "../ecs/constants/world.js"
import { gameLoop } from "../state/gameLoop.js"

import {
    useGameStore,
    SCREEN,
} from "../../store/gameStore.js"

import {
    useSettings,
    GRAPHICS_PRESETS,
} from "../ecs/systems/settings.js"

import MouseWorldTracker from "../ecs/systems/MouseWorldTracker.jsx"
import ArenaBoundsTracker from "../ecs/systems/ArenaBoundsTracker.jsx"

import {
    PlayerRenderer,
    BossRenderer,
} from "../renderers/ShipRenderer.jsx"

import {
    SparkRenderer,
    FlashRenderer,
} from "../renderers/BurstRenderer.jsx"

import { AsteroidRenderer } from "../renderers/AsteroidRenderer.jsx"
import { BulletRenderer } from "../renderers/BulletRenderer.jsx"
import { MissileRenderer } from "../renderers/MissileRenderer.jsx"
import { GrenadeRenderer } from "../renderers/GrenadeRenderer.jsx"
import { LaserRenderer } from "../renderers/LaserRenderer.jsx"
import { ThrowerRenderer } from "../renderers/ThrowerRenderer.jsx"
import { DeflectRenderer } from "../renderers/DeflectRenderer.jsx"
import { StarfieldRenderer } from "../renderers/StarfieldRenderer.jsx"
import { ExplosionRenderer } from "../renderers/ExplosionRenderer.jsx"
import { GunMount } from "../renderers/GunMount.jsx"
import { DebrisRenderer } from "../renderers/DebrisRenderer.jsx"
import { SmokeRenderer } from "../renderers/SmokeRenderer.jsx"
import { TrailRenderer } from "../renderers/TrailRenderer.jsx"
import { BossTelegraphRenderer } from "../renderers/BossTelegraphRenderer.jsx"
import { TentacleBossRenderer } from "../renderers/TentacleBossRenderer.jsx"
import { SpawnWarningRenderer } from "../renderers/SpawnWarningRenderer.jsx"
import { HazardRenderer } from "../renderers/HazardRenderer.jsx"

import ExhaustRenderer from "../renderers/ExhaustRenderer.jsx"
import CameraShake from "../renderers/CameraShake.jsx"

const STEP = 1 / 60
const MAX_STEPS = 6
const MAX_DELTA = STEP * MAX_STEPS

const CAMERA = {
    zoom: 60,
    position: [0, 0, 10],
    near: 0.1,
    far: 100,
}

const GL_CONFIG = {
    antialias: false,
    powerPreference: "high-performance",
}

function isPlaying(state) {
    return (
        state.screen === SCREEN.PLAY &&
        !state.paused
    )
}

function encounterChanged(before, after) {
    return (
        before.level !== after.level ||
        before.survivalRound !== after.survivalRound ||
        before.mode !== after.mode
    )
}

export function GameLoop({ paused }) {
    const simulation = useRef({
        accumulator: 0,
        shoot: { timer: 0 },
    })

    useFrame((_, delta) => {
        const sim = simulation.current
        const state = useGameStore.getState()

        if (paused || !isPlaying(state)) {
            sim.accumulator = 0
            return
        }

        if (!Number.isFinite(delta) || delta <= 0) {
            return
        }

        sim.accumulator += Math.min(
            delta,
            MAX_DELTA
        )

        const time = world.time

        let steps = 0

        while (
            sim.accumulator >= STEP &&
            steps < MAX_STEPS
        ) {
            const before = useGameStore.getState()

            if (!isPlaying(before)) {
                sim.accumulator = 0
                return
            }

            sim.accumulator -= STEP

            time.delta = STEP
            time.elapsed += STEP

            steps++

            gameLoop(sim.shoot, STEP)

            const after = useGameStore.getState()

            if (
                !isPlaying(after) ||
                encounterChanged(before, after)
            ) {
                sim.accumulator = 0
                sim.shoot.timer = 0
                return
            }
        }

        if (sim.accumulator >= STEP) {
            sim.accumulator %= STEP
        }

    }, -1)

    return null
}

function SceneLighting({ graphics }) {
    return (
        <>
            <ambientLight intensity={1.1} />

            <directionalLight
                position={[5, 8, 6]}
                intensity={2}
            />

            {graphics.pointLight && (
                <pointLight
                    position={[0, 0, 6]}
                    intensity={4}
                />
            )}

            {graphics.environment && (
                <Environment preset="sunset" />
            )}
        </>
    )
}

function SceneEffects({ graphics, bloomEnabled }) {
    const bloom =
        bloomEnabled && graphics.bloom

    if (
        !bloom &&
        !graphics.vignette &&
        !graphics.noise &&
        !graphics.smaa
    ) {
        return null
    }

    return (
        <EffectComposer multisampling={0}>

            {bloom && (
                <Bloom
                    intensity={1.65}
                    luminanceThreshold={0.35}
                    luminanceSmoothing={0.6}
                    radius={0.9}
                    mipmapBlur
                />
            )}

            {graphics.vignette && (
                <Vignette
                    eskil={false}
                    offset={0.25}
                    darkness={0.45}
                />
            )}

            {graphics.noise && (
                <Noise opacity={0.018} />
            )}

            {graphics.smaa && <SMAA />}

        </EffectComposer>
    )
}

function ParticleRenderers() {
    return (
        <>
            <ExhaustRenderer slot={0} />

            <ExhaustRenderer
                slot={1}
                size={5}
                nozzleOffset={-0.8}
                engineGap={0.35}
                hotCore="#ff8a1a"
                fireColor="#ff5a12"
            />

            <TrailRenderer />
            <SparkRenderer />
            <SmokeRenderer />
            <DebrisRenderer />
            <ExplosionRenderer />
            <FlashRenderer />
        </>
    )
}

function CombatRenderers() {
    return (
        <>
            <PlayerRenderer />
            <BossRenderer />
            <TentacleBossRenderer />

            <BossTelegraphRenderer />
            <SpawnWarningRenderer />

            <GunMount />
            <DeflectRenderer />

            <AsteroidRenderer />
            <BulletRenderer />
            <MissileRenderer />
            <GrenadeRenderer />

            <LaserRenderer source="player" />
            <LaserRenderer source="boss" />

            <ThrowerRenderer source="player" />
            <ThrowerRenderer source="boss" />
        </>
    )
}

export function PlayScreen({ paused, onPause }) {
    const settings = useSettings()

    const graphics =
        GRAPHICS_PRESETS[settings.quality]

    const survivalRound = useGameStore(
        s => s.survivalRound
    )

    return (
        <div className="flex h-[calc(100vh-120px)] flex-col border-2 border-green-400">

            <HUD
                paused={paused}
                onPause={onPause}
            />

            <div className="relative min-h-0 flex-1">

                <Canvas
                    orthographic
                    camera={CAMERA}
                    gl={GL_CONFIG}
                    dpr={[1, graphics.dpr]}
                >

                    <Suspense fallback={null}>

                        <ArenaBoundsTracker />
                        <MouseWorldTracker />

                        <GameLoop
                            key={survivalRound}
                            paused={paused}
                        />

                        <SceneLighting
                            graphics={graphics}
                        />

                        <StarfieldRenderer
                            key={settings.quality}
                            graphics={graphics}
                        />

                        <HazardRenderer />
                        <CameraShake />

                        <CombatRenderers />
                        <ParticleRenderers />

                        <SceneEffects
                            graphics={graphics}
                            bloomEnabled={settings.bloom}
                        />

                        {settings.fps && <Stats />}

                    </Suspense>

                </Canvas>

            </div>

        </div>
    )
}