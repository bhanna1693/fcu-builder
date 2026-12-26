import {
  BoxGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  Path,
  Shape,
  type BufferGeometry,
  type Material,
} from 'three'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import type { FamilyVisual, PartVisual } from './partVisuals'

// Exterior appearance only: every part is a simplified solid shape.

export type ModelMaterials = Record<
  'slide' | 'steel' | 'dark' | 'frame' | 'texture' | 'polymer' | 'sight',
  Material
>

type Vec3 = [number, number, number]

const SLIDE_TOP = 0.5
const FRAME_TOP = -0.5
const BORE_RADIUS = 0.27
const CREASE = 0.7

/** Grips are drawn between the flush magazine base plate and the frame. */
const BASE_PLATE = 0.2

function add(group: Group, geometry: BufferGeometry, material: Material, at: Vec3 = [0, 0, 0]): Mesh {
  const mesh = new Mesh(geometry, material)
  mesh.position.set(...at)
  mesh.castShadow = true
  mesh.receiveShadow = true
  group.add(mesh)
  return mesh
}

const box = (g: Group, m: Material, size: Vec3, at: Vec3) => add(g, new BoxGeometry(...size), m, at)

/** Cylinder lying along the bore (x) axis. */
function rod(g: Group, m: Material, radius: number, x0: number, x1: number, y = 0, z = 0): Mesh {
  const mesh = add(g, new CylinderGeometry(radius, radius, x1 - x0, 40), m, [(x0 + x1) / 2, y, z])
  mesh.rotation.z = Math.PI / 2
  return mesh
}

/** Extrude a side profile (x, y) across the gun's width, centred on z = 0. */
function plate(shape: Shape, width: number, bevel: number, segments = 4): BufferGeometry {
  const geometry = new ExtrudeGeometry(shape, {
    depth: width - bevel * 2,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: segments,
    curveSegments: 16,
  })
  geometry.translate(0, 0, -(width / 2 - bevel))
  return toCreasedNormals(geometry, CREASE)
}

/** Extrude a cross-section, drawn as (-z, y), along the bore from x0 to x1. */
function along(shape: Shape, x0: number, x1: number): BufferGeometry {
  const geometry = new ExtrudeGeometry(shape, { depth: x1 - x0, bevelEnabled: false, curveSegments: 14 })
  geometry.rotateY(Math.PI / 2)
  geometry.translate(x0, 0, 0)
  return toCreasedNormals(geometry, CREASE)
}

function slideSection(width: number, options: { bore?: boolean; channel?: boolean } = {}): Shape {
  const h = width / 2
  const r = 0.17
  const s = new Shape()
  s.moveTo(-h, FRAME_TOP)
  s.lineTo(-h, SLIDE_TOP - r)
  s.quadraticCurveTo(-h, SLIDE_TOP - r * 0.35, -h + r, SLIDE_TOP)
  if (options.channel) {
    s.lineTo(-0.27, SLIDE_TOP)
    s.lineTo(-0.27, 0.02)
    s.lineTo(0.27, 0.02)
    s.lineTo(0.27, SLIDE_TOP)
  }
  s.lineTo(h - r, SLIDE_TOP)
  s.quadraticCurveTo(h, SLIDE_TOP - r * 0.35, h, SLIDE_TOP - r)
  s.lineTo(h, FRAME_TOP)
  s.closePath()
  if (options.bore) s.holes.push(new Path().absarc(0, 0, BORE_RADIUS + 0.015, 0, Math.PI * 2, true))
  return s
}

/** The slide around the ejection port: open on the right side and across most of the top. */
function portSection(width: number): Shape {
  const h = width / 2
  const r = 0.17
  const s = new Shape()
  s.moveTo(-h, FRAME_TOP)
  s.lineTo(-h, -0.04)
  s.lineTo(-h + 0.09, -0.04)
  s.lineTo(-h + 0.09, -0.34)
  s.lineTo(h - 0.2, -0.34)
  s.lineTo(h - 0.2, SLIDE_TOP)
  s.lineTo(h - r, SLIDE_TOP)
  s.quadraticCurveTo(h, SLIDE_TOP - r * 0.35, h, SLIDE_TOP - r)
  s.lineTo(h, FRAME_TOP)
  s.closePath()
  return s
}

function buildSlide(g: Group, v: Extract<PartVisual, { kind: 'slide' }>, f: FamilyVisual, m: ModelMaterials) {
  const w = f.slideWidth
  const portEnd = f.breechX + 1.05
  const cut = (x0: number, x1: number, section: Shape) => add(g, along(section, x0, x1), m.slide)

  // Alternating narrower slices read as serrations.
  const serrated = (x0: number, count: number, bore: boolean) => {
    const pitch = 0.15
    for (let i = 0; i < count; i++) {
      const x = x0 + i * pitch
      cut(x, x + 0.08, slideSection(w - 0.07, { bore }))
      cut(x + 0.08, x + pitch, slideSection(w, { bore }))
    }
    return x0 + count * pitch
  }

  cut(0, 0.22, slideSection(w))
  cut(serrated(0.22, 7, false), f.breechX, slideSection(w))
  cut(f.breechX, portEnd, portSection(w))

  const compLength = v.compPorts * 0.3
  const solidEnd = v.length - compLength
  cut(portEnd, portEnd + 0.18, slideSection(w, { bore: true }))
  const serrationCount = Math.min(6, Math.floor((solidEnd - portEnd - 0.4) / 0.15))
  cut(serrated(portEnd + 0.18, serrationCount, true), solidEnd, slideSection(w, { bore: true }))
  for (let i = 0; i < v.compPorts; i++) {
    const x = solidEnd + i * 0.3
    cut(x, x + 0.18, slideSection(w, { channel: true }))
    cut(x + 0.18, x + 0.3, slideSection(w, { bore: true }))
  }

  rod(g, m.dark, 0.075, v.length - 0.1, v.length + 0.012, -0.4)

  // Optic cover plate and sights.
  box(g, m.dark, [1.05, 0.035, w - 0.3], [1.12, SLIDE_TOP + 0.012, 0])
  for (const x of [0.78, 1.46]) {
    const screw = add(g, new CylinderGeometry(0.05, 0.05, 0.02, 20), m.steel, [x, SLIDE_TOP + 0.036, 0])
    screw.castShadow = false
  }
  const sightX = v.length - compLength - 0.28
  box(g, m.dark, [0.24, 0.16, 0.14], [sightX, SLIDE_TOP + 0.07, 0])
  rod(g, m.sight, 0.035, sightX - 0.13, sightX - 0.115, SLIDE_TOP + 0.09)
  for (const side of [-1, 1]) {
    box(g, m.dark, [0.28, 0.17, 0.22], [0.36, SLIDE_TOP + 0.075, side * 0.19])
    rod(g, m.sight, 0.032, 0.212, 0.222, SLIDE_TOP + 0.09, side * 0.17)
  }
}

function buildBarrel(g: Group, v: Extract<PartVisual, { kind: 'barrel' }>, f: FamilyVisual, m: ModelMaterials) {
  const muzzle = f.breechX + v.length
  const hoodWidth = f.slideWidth - 0.32
  box(g, m.steel, [1.0, 0.74, hoodWidth], [f.breechX + 0.52, 0.1, 0.055])
  rod(g, m.steel, BORE_RADIUS, f.breechX + 0.9, v.threaded ? muzzle - 0.48 : muzzle + 0.02)
  if (v.threaded) {
    rod(g, m.steel, 0.2, muzzle - 0.5, muzzle)
    if (!v.muzzleComp) {
      for (let x = muzzle - 0.42; x < muzzle - 0.03; x += 0.055) rod(g, m.steel, 0.225, x, x + 0.026)
    }
  }

  let end = v.threaded ? muzzle : muzzle + 0.02
  if (v.muzzleComp) {
    // Barrel-mounted compensator, shaped to continue the slide's outline.
    const w = f.slideWidth
    end = muzzle + 0.7
    const comp = (x0: number, x1: number, channel: boolean) =>
      add(g, along(slideSection(w - 0.02, { channel }), x0, x1), m.dark)
    comp(muzzle + 0.02, muzzle + 0.12, false)
    comp(muzzle + 0.12, muzzle + 0.3, true)
    comp(muzzle + 0.3, muzzle + 0.4, false)
    comp(muzzle + 0.4, muzzle + 0.58, true)
    comp(muzzle + 0.58, end, false)
  }
  rod(g, m.dark, 0.165, end - 0.05, end + 0.006)
}

/** Front strap x at height y; the back strap runs parallel to it. */
const strapX = (f: FamilyVisual, y: number) => f.frontStrapX + f.rake * (y + 1.2)

function gripShape(f: FamilyVisual, top: number, bottom: number, inset = 0): Shape {
  const front = (y: number) => strapX(f, y) - inset
  const back = (y: number) => strapX(f, y) - f.gripDepth + inset
  const span = top - bottom
  const s = new Shape()
  s.moveTo(back(top), top)
  s.lineTo(front(top), top)
  s.bezierCurveTo(
    front(top - span * 0.3) - 0.07, top - span * 0.3,
    front(top - span * 0.7) - 0.02, top - span * 0.7,
    front(bottom), bottom,
  )
  s.lineTo(back(bottom), bottom)
  s.bezierCurveTo(
    back(top - span * 0.65) - 0.16, top - span * 0.65,
    back(top - span * 0.35) - 0.04, top - span * 0.35,
    back(top), top,
  )
  return s
}

function buildGrip(g: Group, v: Extract<PartVisual, { kind: 'grip' }>, f: FamilyVisual, m: ModelMaterials) {
  const w = f.slideWidth
  const bottom = v.bottomY + BASE_PLATE
  const railTop = -0.92

  // Frame: top edge, dust cover and beavertail.
  const frame = new Shape()
  frame.moveTo(-0.3, FRAME_TOP)
  frame.lineTo(v.dustCoverX, FRAME_TOP)
  frame.lineTo(v.dustCoverX, railTop + 0.08)
  frame.lineTo(v.dustCoverX - 0.1, railTop)
  frame.lineTo(f.frontStrapX + 1.5, railTop)
  frame.lineTo(f.frontStrapX + 1.3, railTop - 0.1)
  frame.lineTo(f.frontStrapX, railTop - 0.1)
  frame.lineTo(f.frontStrapX, -1.45)
  frame.lineTo(f.frontStrapX - f.gripDepth + 0.35, -1.45)
  frame.quadraticCurveTo(f.frontStrapX - f.gripDepth - 0.02, -0.95, -0.42, -0.8)
  frame.quadraticCurveTo(-0.52, -0.62, -0.3, FRAME_TOP)
  add(g, plate(frame, w, 0.05), m.frame)

  add(g, plate(gripShape(f, -0.85, bottom), f.gripWidth, 0.3, 8), m.frame)
  const panel = gripShape(f, -1.4, bottom + 0.22, 0.27)
  add(g, plate(panel, f.gripWidth + 0.03, 0.012, 1), m.texture)

  // Trigger guard.
  const x0 = f.frontStrapX - 0.25
  const x1 = f.frontStrapX + 1.5
  const guard = new Shape()
  guard.moveTo(x0, railTop + 0.05)
  guard.lineTo(x1, railTop + 0.05)
  guard.lineTo(x1 - 0.08, -1.55)
  guard.quadraticCurveTo(x1 - 0.12, -1.86, x1 - 0.42, -1.86)
  guard.lineTo(x0 + 0.35, -1.8)
  guard.quadraticCurveTo(x0, -1.78, x0, -1.95)
  guard.closePath()
  const opening = new Path()
  opening.moveTo(f.frontStrapX + 0.02, -1.0)
  opening.lineTo(f.frontStrapX + 0.02, -1.5)
  opening.quadraticCurveTo(f.frontStrapX + 0.06, -1.66, f.frontStrapX + 0.24, -1.67)
  opening.lineTo(x1 - 0.42, -1.71)
  opening.quadraticCurveTo(x1 - 0.25, -1.71, x1 - 0.22, -1.52)
  opening.lineTo(x1 - 0.17, -1.0)
  opening.closePath()
  guard.holes.push(opening)
  add(g, plate(guard, 0.5, 0.04, 3), m.frame)

  // Accessory rail.
  const railStart = f.frontStrapX + 1.72
  const railEnd = v.dustCoverX - 0.12
  if (v.rail === 'picatinny') {
    box(g, m.frame, [railEnd - railStart, 0.09, w - 0.3], [(railStart + railEnd) / 2, railTop - 0.02, 0])
    for (let x = railStart; x + 0.2 <= railEnd + 0.01; x += 0.39) {
      box(g, m.frame, [0.2, 0.12, w - 0.14], [x + 0.1, railTop - 0.1, 0])
    }
  } else {
    for (const side of [-1, 1]) {
      box(g, m.dark, [0.95, 0.06, 0.02], [railEnd - 0.55, railTop + 0.12, side * (w / 2)])
      box(g, m.dark, [0.1, 0.2, 0.02], [railEnd - 0.7, railTop + 0.12, side * (w / 2)])
    }
  }

  // Controls: slide catch and takedown lever on the left, magazine release on both sides.
  const left = -w / 2 - 0.025
  box(g, m.dark, [0.72, 0.11, 0.06], [f.frontStrapX - 0.15, -0.64, left])
  const lever = add(g, new CylinderGeometry(0.12, 0.12, 0.07, 28), m.dark, [f.frontStrapX + 0.95, -0.68, left])
  lever.rotation.x = Math.PI / 2
  box(g, m.dark, [0.4, 0.11, 0.06], [f.frontStrapX + 1.12, -0.68, left])
  for (const side of [-1, 1]) {
    const release = add(g, new CylinderGeometry(0.11, 0.11, 0.06, 28), m.dark, [
      strapX(f, -1.62) - 0.24, -1.62, side * (f.gripWidth / 2 + 0.01),
    ])
    release.rotation.x = Math.PI / 2
  }
}

function buildMagazine(
  g: Group,
  v: Extract<PartVisual, { kind: 'magazine' }>,
  f: FamilyVisual,
  m: ModelMaterials,
) {
  const plateTop = v.bottomY + BASE_PLATE
  add(g, plate(gripShape(f, -0.72, plateTop - 0.05, 0.24), f.gripWidth - 0.34, 0.1, 4), m.steel)

  const front = strapX(f, plateTop) + 0.02
  const back = strapX(f, plateTop) - f.gripDepth + 0.02
  const base = new Shape()
  base.moveTo(back, plateTop)
  base.lineTo(front, plateTop)
  base.lineTo(front, v.bottomY + 0.05)
  base.quadraticCurveTo(front - 0.02, v.bottomY, front - 0.1, v.bottomY)
  base.lineTo(back + 0.03, v.bottomY)
  base.closePath()
  add(g, plate(base, f.gripWidth - 0.04, 0.06, 4), m.polymer)
}

/** A plain chassis block with the trigger, just enough to recognise the FCU. */
function buildFcu(g: Group, f: FamilyVisual, m: ModelMaterials) {
  const x0 = 0.35
  const x1 = f.frontStrapX + 1.1
  const chassis = new Shape()
  chassis.moveTo(x0, -0.56)
  chassis.lineTo(x1, -0.56)
  chassis.lineTo(x1, -0.86)
  chassis.lineTo(x0 + 0.75, -0.86)
  chassis.lineTo(x0 + 0.55, -1.12)
  chassis.lineTo(x0, -1.12)
  chassis.closePath()
  add(g, plate(chassis, f.slideWidth - 0.34, 0.03, 2), m.steel)
  for (const side of [-1, 1]) {
    const z = side * (f.slideWidth / 2 - 0.2)
    box(g, m.steel, [0.5, 0.14, 0.1], [x0 + 0.3, -0.5, z])
    box(g, m.steel, [0.5, 0.14, 0.1], [x1 - 0.3, -0.5, z])
  }

  const t = f.frontStrapX + 0.62
  const curve = f.curvedTrigger ? 0.16 : 0.03
  const trigger = new Shape()
  trigger.moveTo(t - 0.06, -0.82)
  trigger.lineTo(t + 0.16, -0.82)
  trigger.quadraticCurveTo(t + 0.1 - curve, -1.2, t + 0.12, -1.55)
  trigger.lineTo(t + 0.02, -1.58)
  trigger.quadraticCurveTo(t - 0.06 - curve, -1.2, t - 0.06, -0.82)
  add(g, plate(trigger, 0.28, 0.03, 3), m.dark)
}

export function buildPartModel(visual: PartVisual, family: FamilyVisual, materials: ModelMaterials): Group {
  const group = new Group()
  switch (visual.kind) {
    case 'fcu':
      buildFcu(group, family, materials)
      break
    case 'slide':
      buildSlide(group, visual, family, materials)
      break
    case 'barrel':
      buildBarrel(group, visual, family, materials)
      break
    case 'grip':
      buildGrip(group, visual, family, materials)
      break
    case 'magazine':
      buildMagazine(group, visual, family, materials)
      break
  }
  return group
}
