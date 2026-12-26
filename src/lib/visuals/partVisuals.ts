import type { FinishId } from './finishes'

/**
 * Look-only dimensions for the 3D preview, in approximate inches.
 *
 * These are stylised for appearance and are never used for compatibility: the FCU schemas are
 * the source of truth for that. Axes: +x toward the muzzle, +y up, +z the shooter's right.
 * x = 0 is the rear of the slide and y = 0 is the bore line.
 */

export type FamilyVisual = {
  /** Rear of the chamber; a barrel's muzzle sits at breechX + barrel length. */
  breechX: number
  slideWidth: number
  gripWidth: number
  /** Top of the front strap, just behind the trigger guard. */
  frontStrapX: number
  /** Front-to-back size of the grip. */
  gripDepth: number
  /** Backward lean of the grip, as rise over run. */
  rake: number
  /** The colour the family is usually sold in. */
  frameFinish: FinishId
  curvedTrigger: boolean
}

export type PartVisual =
  | { kind: 'fcu' }
  | { kind: 'slide'; length: number; compPorts: number }
  | { kind: 'barrel'; length: number; threaded: boolean; muzzleComp: boolean }
  | { kind: 'grip'; dustCoverX: number; bottomY: number; rail: 'picatinny' | 'notch' }
  | { kind: 'magazine'; bottomY: number }

export const familyVisuals: Record<string, FamilyVisual> = {
  'sig-p365': {
    breechX: 2.5,
    slideWidth: 0.92,
    gripWidth: 1.0,
    frontStrapX: 1.95,
    gripDepth: 1.72,
    rake: 0.3,
    frameFinish: 'black',
    curvedTrigger: false,
  },
  'sig-p385': {
    breechX: 3.0,
    slideWidth: 1.02,
    gripWidth: 1.16,
    frontStrapX: 2.3,
    gripDepth: 1.95,
    rake: 0.3,
    frameFinish: 'black',
    curvedTrigger: false,
  },
  'ruger-rxm': {
    breechX: 2.85,
    slideWidth: 1.0,
    gripWidth: 1.12,
    frontStrapX: 2.2,
    gripDepth: 1.98,
    rake: 0.38,
    frameFinish: 'grey',
    curvedTrigger: true,
  },
}

const barrel = (length: number, threaded = false, muzzleComp = false): PartVisual => ({
  kind: 'barrel',
  length,
  threaded,
  muzzleComp,
})
const slide = (length: number, compPorts = 0): PartVisual => ({ kind: 'slide', length, compPorts })
const grip = (dustCoverX: number, bottomY: number, rail: 'picatinny' | 'notch'): PartVisual => ({
  kind: 'grip',
  dustCoverX,
  bottomY,
  rail,
})
const magazine = (bottomY: number): PartVisual => ({ kind: 'magazine', bottomY })

export const partVisuals: Record<string, PartVisual> = {
  'fcu_sig-p365': { kind: 'fcu' },
  sl_365_std: slide(5.6),
  sl_365_xl: slide(6.2),
  sl_365_xl_comp: slide(6.2, 2),
  sl_365_fuse: slide(6.8),
  br_31: barrel(3.1),
  br_37: barrel(3.7),
  br_43: barrel(4.3),
  gr_x: grip(5.45, -3.65, 'notch'),
  gr_xl: grip(5.45, -4.1, 'notch'),
  gr_macro: grip(6.1, -4.6, 'picatinny'),
  gr_fuse: grip(6.1, -4.6, 'picatinny'),
  mg_10: magazine(-3.65),
  mg_12: magazine(-4.1),
  mg_15: magazine(-4.5),
  mg_17: magazine(-4.6),
  mg_21: magazine(-5.3),

  'fcu_sig-p385': { kind: 'fcu' },
  sl_385_std: slide(7.0),
  sl_385_full: slide(7.7),
  sl_385_comp: slide(7.7, 2),
  sl_385_mach3d: slide(6.9),
  br_385_40: barrel(4.0),
  br_385_40_comp: barrel(4.0),
  br_385_47: barrel(4.7),
  br_385_39_mach3d: barrel(3.9, true, true),
  gr_385_compact: grip(6.85, -4.35, 'picatinny'),
  gr_385_carry: grip(6.85, -4.9, 'picatinny'),
  gr_385_full: grip(7.55, -4.9, 'picatinny'),
  mg_385_15: magazine(-4.35),
  mg_385_17: magazine(-4.9),
  mg_385_21: magazine(-5.55),

  'fcu_ruger-rxm': { kind: 'fcu' },
  sl_rxm_std: slide(6.85),
  sl_rxm_full: slide(7.35),
  br_rxm_40_std: barrel(4.0),
  br_rxm_45_thr: barrel(4.5, true),
  br_rxm_45_std: barrel(4.5),
  gr_ehg_sc: grip(6.6, -3.6, 'picatinny'),
  gr_ehg_15: grip(6.6, -4.35, 'picatinny'),
  gr_ehg_17: grip(6.6, -4.85, 'picatinny'),
  mg_gl9_12: magazine(-3.6),
  mg_gl9_15: magazine(-4.35),
  mg_gl9_17: magazine(-4.85),
  mg_gl9_21: magazine(-5.45),
}
