import type { Vector3 } from 'three'

/** Live input shared between the DOM controls and the 3D scene (no three.js at runtime here). */
export interface DriveInput {
  keys: { up: boolean; down: boolean; left: boolean; right: boolean; boost: boolean }
  joy: { x: number; y: number; active: boolean }
  /** A point on the planet (unit vector) to auto-drive to. */
  target: Vector3 | null
  targetLandmark: number
  /** Set by the DOM to request auto-driving to a landmark's pad; the scene consumes it. */
  goto: number
  enabled: boolean
}

export const createInput = (): DriveInput => ({
  keys: { up: false, down: false, left: false, right: false, boost: false },
  joy: { x: 0, y: 0, active: false },
  target: null,
  targetLandmark: -1,
  goto: -1,
  enabled: false,
})
