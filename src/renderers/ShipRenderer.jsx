import { useRef, useState, useEffect } from "react"
import { useTexture } from "@react-three/drei"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import {
    playerQuery,
    bossQuery,
} from "../ecs/constants/queries.js"

import {
    Position,
    Rotation,
    BossType,
    Invulnerability,
} from "../ecs/constants/components.js"

import { BOSSES } from "../ecs/constants/bosses.js"
import { RENDER_ORDER } from "./WeaponMount.jsx"

// ============================================================
// SHIP SIZES
// ============================================================

const GLOBAL_SCALE = 1.0
const SHIP_SCALE = GLOBAL_SCALE / 280

export const SHIP_SIZES = {
    player: 1.0,
    shotgun: 1.1,
    machinegun: 1.15,
    cryogun: 1.0,
    grenadegun: 1.0,
    acidthrowergun: 1.05,
    missilegun: 1.1,
    flamethrowergun: 1.1,
    lasergun: 1.3,
    plasmagun: 1.3,
}

// ============================================================
// SHIP MODELS
// ============================================================

function createShipModel(key, name, width, height) {
    const size = SHIP_SCALE * (SHIP_SIZES[key] ?? 1)

    return {
        src: `/ships_webP/${name}.webp`,
        width: width * size,
        height: height * size,
    }
}

const SHIP_MODELS = {
    player: createShipModel(
        "player", "00_player", 638, 640
    ),

    shotgun: createShipModel(
        "shotgun", "01_shotgunboss", 732, 672
    ),

    machinegun: createShipModel(
        "machinegun", "02_machinegunboss", 1106, 832
    ),

    cryogun: createShipModel(
        "cryogun", "03_cryogunboss", 742, 723
    ),

    grenadegun: createShipModel(
        "grenadegun", "04_grenadelauncherboss", 740, 832
    ),

    acidthrowergun: createShipModel(
        "acidthrowergun", "05_acidthrowerboss", 1260, 775
    ),

    missilegun: createShipModel(
        "missilegun", "06_missilelauncherboss", 663, 928
    ),

    flamethrowergun: createShipModel(
        "flamethrowergun", "07_flamethrowerboss", 705, 736
    ),

    lasergun: createShipModel(
        "lasergun", "08_lasergunboss", 631, 896
    ),

    plasmagun: createShipModel(
        "plasmagun", "09_plasmagunboss", 664, 832
    ),
}

function getBossModel(typeIndex) {
    const config = BOSSES[typeIndex]

    if (
        !config ||
        config.isShip === false ||
        config.key === "player"
    ) {
        return null
    }

    return SHIP_MODELS[config.key] ?? null
}

// ============================================================
// SHARED SHIP MESH
// ============================================================

function ShipImage({ model }) {
    const texture = useTexture(model.src)

    useEffect(() => {
        if (texture.__configured) return

        texture.colorSpace = THREE.SRGBColorSpace
        texture.anisotropy = 4
        texture.needsUpdate = true
        texture.__configured = true
    }, [texture])

    return (
        <mesh
            renderOrder={RENDER_ORDER.ship}
            scale={[model.width, model.height, 1]}
        >
            <planeGeometry args={[1, 1]} />

            <meshBasicMaterial
                map={texture}
                transparent
                alphaTest={0.05}
                side={THREE.DoubleSide}
                toneMapped={false}
            />
        </mesh>
    )
}

// ============================================================
// SHARED TRANSFORM
// ============================================================

function updateTransform(group, id, z) {
    const x = Position.x[id]
    const y = Position.y[id]
    const rotation = Rotation[id]

    if (
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        !Number.isFinite(rotation)
    ) {
        group.visible = false
        return false
    }

    group.position.set(x, y, z)
    group.rotation.z = rotation

    return true
}

// ============================================================
// PLAYER
// ============================================================

export function PlayerRenderer() {
    const ref = useRef(null)

    useFrame(({ clock }) => {
        const group = ref.current

        if (!group) return

        const id = playerQuery()[0]

        if (id === undefined) {
            group.visible = false
            return
        }

        if (!updateTransform(group, id, 0)) return

        group.visible =
            Invulnerability.remaining[id] <= 0 ||
            Math.floor(clock.elapsedTime * 10) % 2 === 0
    })

    return (
        <group ref={ref} visible={false}>
            <ShipImage model={SHIP_MODELS.player} />
        </group>
    )
}

// ============================================================
// BOSS
// ============================================================

export function BossRenderer() {
    const ref = useRef(null)
    const [model, setModel] = useState(null)

    useFrame(() => {
        const group = ref.current

        if (!group) return

        const id = bossQuery()[0]

        if (id === undefined) {
            group.visible = false
            return
        }

        const nextModel = getBossModel(
            BossType.typeIndex[id]
        )

        if (model !== nextModel) {
            group.visible = false
            setModel(nextModel)
            return
        }

        if (!nextModel) {
            group.visible = false
            return
        }

        group.visible = updateTransform(group, id, 0.15)
    })

    return (
        <group ref={ref} visible={false}>
            {model && (
                <ShipImage
                    key={model.src}
                    model={model}
                />
            )}
        </group>
    )
}