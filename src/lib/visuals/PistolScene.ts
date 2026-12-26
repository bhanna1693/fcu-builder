import {
  ACESFilmicToneMapping,
  CanvasTexture,
  DirectionalLight,
  Group,
  Mesh,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  ShadowMaterial,
  Vector3,
  WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { buildPartModel, type ModelMaterials } from './buildPartModel'
import { DEFAULT_SLIDE_FINISH, finishes, type FinishChoice } from './finishes'
import { familyVisuals, partVisuals, type PartVisual } from './partVisuals'

type Slot = { id: string; group: Group; kind: PartVisual['kind'] }

// Where each part drifts to in the exploded view. Parts also fly in from this direction.
const explodedOffset: Record<PartVisual['kind'], Vector3> = {
  slide: new Vector3(0, 1.75, 0),
  barrel: new Vector3(0, 0.75, 0),
  fcu: new Vector3(0, 0.1, 0),
  grip: new Vector3(0, -0.75, 0),
  magazine: new Vector3(-0.75, -3.2, 0),
}

const HOME_DIRECTION = new Vector3(0.5, 0.34, 1).normalize()
const FOV = 28

function createStippleTexture(): CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, size, size)
    ctx.fillStyle = '#fff'
    const cells = 8
    const step = size / cells
    for (let row = 0; row < cells; row++) {
      for (let col = 0; col < cells; col++) {
        ctx.beginPath()
        ctx.arc((col + (row % 2 ? 0.75 : 0.25)) * step, (row + 0.5) * step, step * 0.3, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  const texture = new CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.anisotropy = 8
  return texture
}

/** Owns the WebGL view. It draws only while something is moving, so an idle page costs nothing. */
export class PistolScene {
  private readonly renderer: WebGLRenderer
  private readonly scene = new Scene()
  private readonly camera = new PerspectiveCamera(FOV, 1, 0.1, 100)
  private readonly controls: OrbitControls
  private readonly pistol = new Group()
  private readonly floor: Mesh
  private readonly stipple = createStippleTexture()
  private readonly materials: Record<keyof ModelMaterials, MeshStandardMaterial>
  private readonly resizeObserver: ResizeObserver
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  private readonly container: HTMLElement

  private slots: Slot[] = []
  private explode = 0
  private explodeTarget = 0
  private zoom = 1
  private frame = 0
  private lastTime = 0
  private readonly center = new Vector3(3, -2.3, 0)
  private readonly centerTarget = new Vector3(3, -2.3, 0)
  private distance = 0
  private returningHome = false

  /** Throws when WebGL is unavailable. */
  constructor(container: HTMLElement) {
    this.container = container
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.toneMapping = ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFShadowMap
    container.appendChild(this.renderer.domElement)

    const pmrem = new PMREMGenerator(this.renderer)
    const room = new RoomEnvironment()
    this.scene.environment = pmrem.fromScene(room, 0.03).texture
    this.scene.environmentIntensity = 0.7
    room.dispose()
    pmrem.dispose()

    const key = new DirectionalLight(0xffffff, 2.1)
    key.position.set(6, 9, 8)
    key.target.position.set(3, -2, 0)
    key.castShadow = true
    key.shadow.mapSize.set(2048, 2048)
    key.shadow.radius = 5
    key.shadow.normalBias = 0.03
    Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 })
    const rim = new DirectionalLight(0xdfe8ff, 1.8)
    rim.position.set(-4, 5, -8)
    this.scene.add(key, key.target, rim)

    this.stipple.repeat.set(1.6, 1.6)
    const steel = (color: number, roughness: number, metalness = 0.85) =>
      new MeshStandardMaterial({ color, roughness, metalness })
    this.materials = {
      slide: steel(0x34363a, 0.42),
      steel: steel(0x85898f, 0.42, 1),
      dark: steel(0x17181a, 0.5, 0.6),
      frame: new MeshStandardMaterial({ color: 0x2b2d31, roughness: 0.72 }),
      texture: new MeshStandardMaterial({
        color: 0x2b2d31,
        roughness: 0.95,
        bumpMap: this.stipple,
        bumpScale: 5,
      }),
      polymer: new MeshStandardMaterial({ color: 0x1d1e21, roughness: 0.7 }),
      sight: new MeshStandardMaterial({ color: 0xd8ffe0, emissive: 0x59ff8a, emissiveIntensity: 0.7 }),
    }

    this.floor = new Mesh(new PlaneGeometry(60, 60), new ShadowMaterial({ opacity: 0.22 }))
    this.floor.rotation.x = -Math.PI / 2
    this.floor.position.y = -6.2
    this.floor.receiveShadow = true
    this.scene.add(this.floor, this.pistol)

    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.enablePan = false
    // The wheel and vertical swipes stay with the page; zoom has its own buttons.
    this.controls.enableZoom = false
    this.renderer.domElement.style.touchAction = 'pan-y'
    this.controls.minPolarAngle = Math.PI * 0.24
    this.controls.maxPolarAngle = Math.PI * 0.72
    this.controls.autoRotateSpeed = 2.4
    this.controls.addEventListener('start', this.cancelReturn)
    this.controls.addEventListener('change', this.invalidate)

    this.distance = this.fitDistance()
    this.camera.position.copy(this.center).addScaledVector(HOME_DIRECTION, this.distance)
    this.controls.target.copy(this.center)

    this.resizeObserver = new ResizeObserver(this.resize)
    this.resizeObserver.observe(container)
    this.resize()
  }

  /** Show exactly these parts. Parts already on screen stay put; new ones fly in. */
  setParts(family: string | undefined, ids: string[]) {
    const familyVisual = family ? familyVisuals[family] : undefined
    const wanted = familyVisual ? ids.filter((id) => partVisuals[id]) : []

    this.slots = this.slots.filter((slot) => {
      if (wanted.includes(slot.id)) return true
      this.disposeSlot(slot)
      return false
    })

    if (familyVisual) {
      for (const id of wanted) {
        if (this.slots.some((slot) => slot.id === id)) continue
        const visual = partVisuals[id]
        const group = buildPartModel(visual, familyVisual, this.materials)
        const offset = explodedOffset[visual.kind]
        group.position.copy(offset).multiplyScalar(this.reducedMotion.matches ? this.explodeTarget : 1.3)
        this.pistol.add(group)
        this.slots.push({ id, group, kind: visual.kind })
      }
      this.centerTarget.x = familyVisual.breechX + 0.75
    }
    this.invalidate()
  }

  setFinish(family: string | undefined, finish: FinishChoice) {
    const frame = finishes[finish.frame ?? (family ? familyVisuals[family]?.frameFinish : undefined) ?? 'black']
    this.materials.frame.color.setHex(frame.polymer)
    this.materials.texture.color.setHex(frame.polymer)
    this.materials.slide.color.setHex(finishes[finish.slide ?? DEFAULT_SLIDE_FINISH].metal)
    this.invalidate()
  }

  setExploded(exploded: boolean) {
    this.explodeTarget = exploded ? 1 : 0
    this.invalidate()
  }

  setSpinning(spinning: boolean) {
    this.returningHome = false
    this.controls.autoRotate = spinning
    this.invalidate()
  }

  zoomBy(factor: number) {
    this.zoom = Math.min(1.6, Math.max(0.5, this.zoom * factor))
    this.invalidate()
  }

  rotateBy(horizontal: number, vertical: number) {
    this.returningHome = false
    const offset = this.camera.position.clone().sub(this.controls.target)
    const polar = Math.acos(offset.y / offset.length()) + vertical
    const azimuth = Math.atan2(offset.x, offset.z) + horizontal
    const clamped = Math.min(this.controls.maxPolarAngle, Math.max(this.controls.minPolarAngle, polar))
    offset.setFromSphericalCoords(offset.length(), clamped, azimuth)
    this.camera.position.copy(this.controls.target).add(offset)
    this.invalidate()
  }

  resetView() {
    this.zoom = 1
    this.returningHome = true
    this.invalidate()
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    this.resizeObserver.disconnect()
    this.controls.dispose()
    for (const slot of this.slots) this.disposeSlot(slot)
    this.floor.geometry.dispose()
    ;(this.floor.material as ShadowMaterial).dispose()
    for (const material of Object.values(this.materials)) material.dispose()
    this.stipple.dispose()
    this.scene.environment?.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }

  private disposeSlot(slot: Slot) {
    this.pistol.remove(slot.group)
    slot.group.traverse((child) => {
      if (child instanceof Mesh) child.geometry.dispose()
    })
  }

  private readonly cancelReturn = () => {
    this.returningHome = false
  }

  private readonly invalidate = () => {
    if (this.frame === 0) this.frame = requestAnimationFrame(this.tick)
  }

  private readonly resize = () => {
    const { clientWidth: width, clientHeight: height } = this.container
    if (width === 0 || height === 0) return
    this.renderer.setSize(width, height)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.invalidate()
  }

  /** Distance at which the whole pistol fits, whatever the panel's shape. */
  private fitDistance(): number {
    const height = 7.3 + this.explodeTarget * 5
    const width = 8.8
    const tan = Math.tan((FOV * Math.PI) / 360)
    return Math.max(height / (2 * tan), width / (2 * tan * this.camera.aspect)) / this.zoom
  }

  private readonly tick = (time: number) => {
    this.frame = 0
    const delta = this.lastTime ? Math.min(0.05, (time - this.lastTime) / 1000) : 1 / 60
    const ease = this.reducedMotion.matches ? 1 : 1 - Math.exp(-delta * 7)
    let moving = this.controls.autoRotate

    this.explode += (this.explodeTarget - this.explode) * ease
    if (Math.abs(this.explodeTarget - this.explode) < 0.001) this.explode = this.explodeTarget
    else moving = true

    const goal = new Vector3()
    for (const slot of this.slots) {
      goal.copy(explodedOffset[slot.kind]).multiplyScalar(this.explode)
      slot.group.position.lerp(goal, ease)
      if (slot.group.position.distanceTo(goal) < 0.002) slot.group.position.copy(goal)
      else moving = true
    }

    this.centerTarget.y = -2.3 - this.explodeTarget * 1.1
    this.center.lerp(this.centerTarget, ease)
    if (this.center.distanceTo(this.centerTarget) > 0.002) moving = true
    const wantedDistance = this.fitDistance()
    this.distance += (wantedDistance - this.distance) * ease
    if (Math.abs(wantedDistance - this.distance) > 0.005) moving = true

    const direction = this.camera.position.clone().sub(this.controls.target).normalize()
    if (this.returningHome) {
      direction.lerp(HOME_DIRECTION, ease)
      // Looking from exactly behind, a straight blend passes through zero.
      if (direction.lengthSq() < 0.01) direction.set(1, 0.2, 0)
      direction.normalize()
      if (direction.distanceTo(HOME_DIRECTION) < 0.003) this.returningHome = false
      else moving = true
    }
    this.controls.target.copy(this.center)
    this.camera.position.copy(this.center).addScaledVector(direction, this.distance)
    this.controls.update(delta)

    this.floor.position.y = -5.9 - this.explode * 3
    this.renderer.render(this.scene, this.camera)

    this.lastTime = moving || this.frame !== 0 ? time : 0
    if (moving) this.invalidate()
  }
}
