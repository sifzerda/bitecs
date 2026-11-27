// src/screens/PlayScreen.jsx

import { Suspense, useRef } from "react"
import { Canvas, useFrame } from "@react-three/fiber"
import { Environment, Stats } from "@react-three/drei"
import { EffectComposer, Bloom, Vignette, Noise, SMAA } from "@react-three/postprocessing"
import { HUD } from "../components/HUD.jsx"
import { world } from "../ecs/constants/world.js"
import { gameLoop } from "../state/gameLoop.js"
import { useGameStore, SCREEN } from "../../store/gameStore.js"
import { useSettings, GRAPHICS_PRESETS } from "../ecs/systems/settings.js"
import MouseWorldTracker from "../ecs/systems/MouseWorldTracker.jsx"
import { PlayerRenderer, BossRenderer } from "../renderers/ShipRenderer.jsx"
import { AsteroidRenderer } from "../renderers/AsteroidRenderer.jsx"
import { BulletRenderer } from "../renderers/BulletRenderer.jsx"
import { MissileRenderer } from "../renderers/MissileRenderer.jsx"
import { GrenadeRenderer } from "../renderers/GrenadeRenderer.jsx"
import { LaserRenderer } from "../renderers/LaserRenderer.jsx"
import { ThrowerRenderer } from "../renderers/ThrowerRenderer.jsx"
import { DeflectRenderer } from "../renderers/DeflectRenderer.jsx"
import { StarfieldRenderer } from "../renderers/StarfieldRenderer.jsx"
import { SparkRenderer, FlashRenderer } from "../renderers/BurstRenderer.jsx"
import { ExplosionRenderer } from "../renderers/ExplosionRenderer.jsx"
import { GunMount } from "../renderers/GunMount.jsx"
import { DebrisRenderer } from "../renderers/DebrisRenderer.jsx"
import ExhaustRenderer from "../renderers/ExhaustRenderer.jsx"
import { SmokeRenderer } from "../renderers/SmokeRenderer.jsx"
import { TrailRenderer } from "../renderers/TrailRenderer.jsx"
import CameraShake from "../renderers/CameraShake.jsx"

import { BossTelegraphRenderer } from "../renderers/BossTelegraphRenderer.jsx"
import { TentacleBossRenderer } from "../renderers/TentacleBossRenderer.jsx"

import { SpawnWarningRenderer } from "../renderers/SpawnWarningRenderer.jsx"
import ArenaBoundsTracker from "../ecs/systems/ArenaBoundsTracker.jsx"
import { HazardRenderer } from "../renderers/HazardRenderer.jsx"

const STEP = 1 / 60
const MAX_STEPS = 6
const MAX_DELTA = STEP * MAX_STEPS

export function GameLoop({ paused }) {
    const simulation = useRef({
        accumulator: 0,
        shoot: { timer: 0 },
    })

    useFrame((_, delta) => {
        const sim = simulation.current
        const state = useGameStore.getState()

        if (paused || state.paused || state.screen !== SCREEN.PLAY) {
            sim.accumulator = 0
            return
        }

        sim.accumulator += Math.min(delta, MAX_DELTA)

        const time = world.time
        time.delta = STEP

        let steps = 0

        while (sim.accumulator >= STEP && steps < MAX_STEPS) {
            const latest = useGameStore.getState()

            if (latest.paused || latest.screen !== SCREEN.PLAY) {
                sim.accumulator = 0
                return
            }

            sim.accumulator -= STEP
            time.elapsed += STEP
            steps++

            gameLoop(sim.shoot, STEP)
            const after = useGameStore.getState()
            if (
                after.survivalRound !== latest.survivalRound ||
                after.level !== latest.level ||
                after.screen !== SCREEN.PLAY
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
export function PlayScreen({ paused, onPause }) {
    const settings = useSettings()
    const graphics = GRAPHICS_PRESETS[settings.quality]
    const bloom = settings.bloom && graphics.bloom
    const postprocessing = bloom || graphics.vignette || graphics.noise || graphics.smaa
    const survivalRound = useGameStore(s => s.survivalRound)

    return (
        <div className="flex h-[calc(100vh-120px)] flex-col border-2 border-green-400">

            <HUD paused={paused} onPause={onPause} />

            <div className="relative min-h-0 flex-1">
                <Canvas
                    orthographic
                    camera={{
                        zoom: 60,
                        position: [0, 0, 10],
                        near: 0.1,
                        far: 100,
                    }}
                    gl={{ antialias: false, powerPreference: "high-performance" }}
                    dpr={[1, graphics.dpr]}>

                    <Suspense fallback={null}>
                        <ArenaBoundsTracker />
                        <MouseWorldTracker />

                        <GameLoop
                            key={survivalRound}
                            paused={paused}
                        />
                        <ambientLight intensity={1.1} />

                        <directionalLight position={[5, 8, 6]} intensity={2} />

                        {graphics.pointLight && (<pointLight position={[0, 0, 6]} intensity={4} />)}

                        <StarfieldRenderer key={settings.quality} graphics={graphics} />
                        <HazardRenderer />

                        {graphics.environment && (<Environment preset="sunset" />)}
                        <Environment preset="sunset" />

                        <CameraShake />

                        <PlayerRenderer />
                        <BossRenderer />

                        <BossTelegraphRenderer />

                        <TentacleBossRenderer />

                        <GunMount />

                        <DeflectRenderer />

                        <ExhaustRenderer slot={0} />
                        <ExhaustRenderer slot={1} size={5} nozzleOffset={-0.8} engineGap={0.35} hotCore="#ff8a1a" fireColor="#ff5a12" />
                        <SpawnWarningRenderer />
                        <AsteroidRenderer />

                        <BulletRenderer />

                        <MissileRenderer />
                        <GrenadeRenderer />

                        <LaserRenderer source="player" />
                        <LaserRenderer source="boss" />
                        <ThrowerRenderer source="player" />
                        <ThrowerRenderer source="boss" />

                        <TrailRenderer />
                        <SparkRenderer />
                        <SmokeRenderer />
                        <DebrisRenderer />
                        <ExplosionRenderer />
                        <FlashRenderer />

                        {postprocessing && (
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

                                {graphics.vignette && (<Vignette eskil={false} offset={0.25} darkness={0.45} />)}
                                {graphics.noise && (<Noise opacity={0.018} />)}
                                {graphics.smaa && <SMAA />}
                            </EffectComposer>
                        )}

                        {settings.fps && <Stats />}

                    </Suspense>

                </Canvas>
            </div>
        </div>
    )
}
