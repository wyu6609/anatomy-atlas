import { MathUtils, Sphere } from 'three'

// Hinge and shoulder centres measured in the two baked, metre-scale models.
// The arm on the viewer's right in the anterior view is anatomical left.
const pivots = {
  male: { x: 0.211, y: 1.123, z: -0.031, shoulderX: 0.167, shoulderY: 1.396 },
  female: { x: 0.18, y: 1.065, z: -0.031, shoulderX: 0.156, shoulderY: 1.288 },
}

const rigid = new Set(['forearm_l', 'hand_l', 'hand_muscles_l'])
const soft = [
  'upper_arm_muscles_l',
  'forearm_muscles_l',
  'arteries_arm_l',
  'veins_arm_l',
  'radial_nerve_l',
  'ulnar_nerve_l',
  'median_nerve_l',
  'lymphatic_vessels_arms',
  'skin',
]

// The rest pose puts the fingertips alongside the thigh. Follow the gap
// between the arm and the torso so the sleeve of skin moves independently.
function onArm(x, y, female) {
  return female
    ? x > Math.max(0.138, 0.19 - Math.max(0, y - 0.85) * 0.245)
    : x > Math.max(0.157, 0.192 - Math.max(0, y - 0.93) * 0.195)
}

// Geometry is in shared model coordinates. Only local attributes are changed
// so selection, camera fitting and exploded transforms stay independent.
export function createElbow(sex, meshes) {
  const p = pivots[sex]
  const tilt = Math.atan2(p.x - p.shoulderX, p.shoulderY - p.y)
  const c = Math.cos(tilt),
    s = Math.sin(tilt)
  const moving = []

  for (const key of [...rigid, ...soft]) {
    const geometry = meshes.get(key)?.geometry
    if (!geometry) continue
    const { position, normal } = geometry.attributes
    const bone = rigid.has(key)
    const bends = key === 'skin' || key === 'upper_arm_muscles_l'
    const indices = [],
      weights = [],
      bulges = []
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        y = position.getY(i),
        z = position.getZ(i)
      if (key === 'skin' && !onArm(x, y, sex === 'female')) continue
      if (key === 'lymphatic_vessels_arms' && x < 0) continue
      const height = c * (y - p.y) - s * (x - p.x)
      // Spread strain across the elbow, with a wider blend inside the fold.
      const span = 0.072 + 0.008 * MathUtils.smoothstep(z - p.z, -0.015, 0.035)
      const weight = bone ? 1 : 1 - MathUtils.smoothstep(height, -span, span)
      // Illustrative shortening of the anterior upper arm muscle belly.
      let bulge = 0
      if (bends && height > 0.05 && height < 0.19) {
        const across = c * (x - p.x) + s * (y - p.y)
        const belly = Math.sin((Math.PI * (height - 0.05)) / 0.14)
        bulge =
          0.009 *
          belly ** 2 *
          MathUtils.smoothstep(z - p.z, 0, 0.03) *
          (1 - MathUtils.smoothstep(Math.abs(across), 0.008, 0.036))
      }
      if (weight === 0 && bulge === 0) continue
      indices.push(i)
      weights.push(weight)
      bulges.push(bulge)
    }
    moving.push({
      geometry,
      position,
      normal,
      rest: position.clone(),
      normals: normal?.clone(),
      restSphere: geometry.boundingSphere?.clone(),
      indices,
      weights,
      bulges,
    })
  }

  let last = 0
  // One four-second demonstration. Reset with strength=0 when leaving it.
  return function flex(seconds, strength = 1) {
    const t = ((1 - Math.cos((seconds * Math.PI) / 2)) / 2) * MathUtils.clamp(strength, 0, 1)
    if (t === last) return t * 100
    last = t
    const angle = MathUtils.degToRad(100) * t
    const sin = Math.sin(angle),
      cos = Math.cos(angle)
    for (const {
      geometry,
      position,
      normal,
      rest,
      normals,
      restSphere,
      indices,
      weights,
      bulges,
    } of moving) {
      for (let j = 0; j < indices.length; j++) {
        const i = indices[j],
          weight = weights[j]
        const x = rest.getX(i),
          y = rest.getY(i),
          z = rest.getZ(i)
        if (!t) {
          position.setXYZ(i, x, y, z)
          if (normal) normal.setXYZ(i, normals.getX(i), normals.getY(i), normals.getZ(i))
          continue
        }
        const a = weight === 1 ? sin : Math.sin(angle * weight)
        const b = weight === 1 ? cos : Math.cos(angle * weight)
        // Rotate in the plane perpendicular to the tilted elbow axis.
        const v = c * (y - p.y) - s * (x - p.x)
        const dv = (b - 1) * v + a * (z - p.z)
        position.setXYZ(i, x - s * dv, y + c * dv, p.z + b * (z - p.z) - a * v + t * bulges[j])
        if (normal) {
          const nx = normals.getX(i),
            ny = normals.getY(i),
            nz = normals.getZ(i)
          const nv = c * ny - s * nx
          const dn = (b - 1) * nv + a * nz
          normal.setXYZ(i, nx - s * dn, ny + c * dn, b * nz - a * nv)
        }
      }
      position.needsUpdate = true
      if (normal) normal.needsUpdate = true
      geometry.computeBoundingBox()
      if (!t && restSphere) geometry.boundingSphere.copy(restSphere)
      else geometry.boundingBox.getBoundingSphere((geometry.boundingSphere ??= new Sphere()))
    }
    return t * 100
  }
}
