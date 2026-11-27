// src/renderers/ShipRenderer.jsx

import { useRef, useState, useEffect } from "react"
import { useTexture } from "@react-three/drei"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"
import { world } from "../ecs/constants/world.js"
import { playerQuery, bossQuery } from "../ecs/constants/queries.js"
import { Position, Rotation, BossType, Invulnerability } from "../ecs/constants/components.js"
import { BOSSES } from "../ecs/constants/bosses.js"
import { RENDER_ORDER } from "./WeaponMount.jsx"

const SHIP_SCALE = 1 / (35 * 8)
const PLAYER_TEXTURE = "/ships_webP/00_player.webp"

const BOSS_TEXTURES = {
    shotgun: "01_shotgunboss",
    machinegun: "02_machinegunboss",
    cryogun: "03_cryogunboss",
    grenadegun: "04_grenadelauncherboss",
    acidthrowergun: "05_acidthrowerboss",
    missilegun: "06_missilelauncherboss",
    flamethrowergun: "07_flamethrowerboss",
    lasergun: "08_lasergunboss",
    plasmagun: "09_plasmagunboss",
}

function getBossTexture(type) {
    const config = BOSSES[type]

    if (config?.isShip === false) return null

    const name = BOSS_TEXTURES[config?.key] ?? BOSS_TEXTURES.shotgun

    return `/ships_webP/${name}.webp`
}

function ShipImage({ src }) {
    const texture = useTexture(src)

    useEffect(() => {
        if (texture.__configured) return

        texture.colorSpace = THREE.SRGBColorSpace
        texture.anisotropy = 4
        texture.needsUpdate = true
        texture.__configured = true
    }, [texture])

    const image = texture.image
    const width = (image.naturalWidth || image.width || 640) * SHIP_SCALE
    const height = (image.naturalHeight || image.height || 640) * SHIP_SCALE

    return (
        <mesh renderOrder={RENDER_ORDER.ship}>
            <planeGeometry args={[width, height]} />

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

function updateTransform(group, id, z) {
    if (
        Position.x[id] === undefined ||
        Position.y[id] === undefined
    ) {
        group.visible = false
        return false
    }

    group.position.set(Position.x[id], Position.y[id], z)
    group.rotation.z = Rotation.angle[id] ?? 0

    return true
}

export function PlayerRenderer() {
    const ref = useRef(null)

    useFrame(({ clock }) => {
        const group = ref.current
        if (!group) return

        const id = playerQuery(world)[0]

        if (id === undefined) {
            group.visible = false
            return
        }

        if (!updateTransform(group, id, 0)) return

        group.visible = Invulnerability.remaining[id] <= 0 || Math.floor(clock.elapsedTime * 10) % 2 === 0
    })

    return (
        <group ref={ref} visible={false}>
            <ShipImage src={PLAYER_TEXTURE} />
        </group>
    )
}

export function BossRenderer() {
    const ref = useRef(null)
    const currentTexture = useRef(null)

    const [texture, setTexture] = useState(null)

    useFrame(() => {
        const group = ref.current
        if (!group) return

        const id = bossQuery(world)[0]

        if (id === undefined) {
            group.visible = false
            return
        }

        if (!updateTransform(group, id, 0.15)) return

        const nextTexture = getBossTexture(
            BossType.typeIndex[id]
        )

        if (currentTexture.current !== nextTexture) {
            currentTexture.current = nextTexture
            setTexture(nextTexture)
        }

        group.visible = nextTexture !== null
    })

    return (
        <group ref={ref} visible={false}>
            {texture && <ShipImage src={texture} />}
        </group>
    )
}