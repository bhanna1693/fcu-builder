import { describe, it, expect } from 'vitest'
import { Box3, Mesh, MeshBasicMaterial } from 'three'
import { partsCatalog } from '../../data/parts/partsCatalog'
import { evaluateCompatibility } from '../compatibility/evaluateCompatibility'
import { buildPartModel, type ModelMaterials } from './buildPartModel'
import { familyVisuals, partVisuals } from './partVisuals'

const material = new MeshBasicMaterial()
const materials: ModelMaterials = {
  slide: material,
  steel: material,
  dark: material,
  frame: material,
  texture: material,
  polymer: material,
  sight: material,
}

describe('3D part visuals', () => {
  it('has no entries for parts that do not exist', () => {
    const ids = new Set(partsCatalog.map((p) => p.id))
    expect(Object.keys(partVisuals).filter((id) => !ids.has(id))).toEqual([])
  })

  for (const part of partsCatalog) {
    it(`${part.id} builds a valid model`, () => {
      const family = familyVisuals[part.fitment_class]
      const visual = partVisuals[part.id]
      expect(family).toBeDefined()
      expect(visual?.kind).toBe(part.type)
      if (visual.kind === 'barrel') expect(visual.length).toBe(part.length_inches)

      const model = buildPartModel(visual, family, materials)
      model.traverse((child) => {
        if (!(child instanceof Mesh)) return
        const positions = Array.from(child.geometry.getAttribute('position').array as Float32Array)
        expect(positions.length).toBeGreaterThan(0)
        expect(positions.every(Number.isFinite)).toBe(true)
      })
      const box = new Box3().setFromObject(model)
      expect(box.min.x).toBeGreaterThan(-2)
      expect(box.max.x).toBeLessThan(8.5)
      expect(box.min.y).toBeGreaterThan(-6)
      expect(box.max.y).toBeLessThan(1)
    })
  }

  it('lines up every compatible barrel with its slide', () => {
    let checked = 0
    for (const fcu of partsCatalog.filter((p) => p.type === 'fcu')) {
      const family = familyVisuals[fcu.fitment_class]
      for (const slide of partsCatalog.filter((p) => p.type === 'slide')) {
        for (const barrel of partsCatalog.filter((p) => p.type === 'barrel')) {
          const { issues } = evaluateCompatibility({ fcuId: fcu.id, slideId: slide.id, barrelId: barrel.id }, partsCatalog)
          if (issues.some((i) => i.severity === 'error')) continue
          const s = partVisuals[slide.id]
          const b = partVisuals[barrel.id]
          if (s.kind !== 'slide' || b.kind !== 'barrel') throw new Error('wrong visual kind')
          const pastSlide = family.breechX + b.length - s.length
          if (s.compPorts > 0) expect(pastSlide).toBeCloseTo(-0.3 * s.compPorts, 0)
          else if (b.threaded && !b.muzzleComp) expect(pastSlide).toBeGreaterThan(0.4)
          else expect(Math.abs(pastSlide)).toBeLessThan(0.05)
          checked++
        }
      }
    }
    expect(checked).toBe(11)
  })
})
