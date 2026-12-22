import { BufferGeometry, Float32BufferAttribute, MathUtils, Vector3 } from 'three'

// Approximate apex and atrioventricular plane landmarks (metres) in each GLB.
// The long axis points toward the apex. Positive twist is counterclockwise
// as viewed from there. The three shape fields are illustrative.
// https://pmc.ncbi.nlm.nih.gov/articles/PMC3079077/
// https://pmc.ncbi.nlm.nih.gov/articles/PMC1767551/
const landmarks = {
  male: { apex: [0.069, 1.264, 0.058], base: [0.016, 1.313, 0.01] },
  female: { apex: [0.074, 1.168, 0.03], base: [0.013, 1.213, 0.003] },
}
const smooth = MathUtils.smoothstep
const attached = [
  'heart',
  'coronary_arteries',
  'aorta',
  'pulmonary_vessels',
  'vena_cava_superior',
  'vena_cava_inferior',
]

function prepare(mesh, apex, axis, length, center) {
  const geometry = mesh.geometry
  const { position, normal } = geometry.attributes
  const targets = ['Squeeze', 'Twist', 'Reservoir'].map((name) => {
    const attr = new Float32BufferAttribute(position.count * 3, 3)
    attr.name = name
    return attr
  })
  const [squeeze, twist, reservoir] = targets
  const point = new Vector3(),
    radial = new Vector3(),
    offset = new Vector3()
  for (let i = 0; i < position.count; ++i) {
    point.fromBufferAttribute(position, i)
    // Evaluate one continuous field at each position so the coronary branches
    // travel with the heart. Blend gently to rest on the great vessels.
    const reach = 1 - smooth(point.distanceTo(center), 0.056, 0.092)
    radial.subVectors(point, apex)
    const u = -radial.dot(axis) / length
    radial.addScaledVector(axis, u * length)
    const ventricle = 1 - smooth(u, 0.7, 1.16)
    const apexWeight = smooth(u, -0.04, 0.27)
    const annulus = smooth(u, 0, 0.95) * (1 - smooth(u, 0.94, 1.57))
    // The base descends towards the relatively stationary apex. Inner
    // ventricular surfaces move in more than outer ones as the wall thickens.
    const inward = 0.09 + 0.2 * (1 - smooth(radial.length(), 0.015, 0.05))
    offset
      .copy(axis)
      .multiplyScalar(annulus * length * 0.14)
      .addScaledVector(radial, -inward * ventricle * apexWeight)
      .multiplyScalar(reach)
    squeeze.setXYZ(i, offset.x, offset.y, offset.z)

    const rotation =
      MathUtils.lerp(0.16, -0.075, smooth(u, 0.1, 0.94)) *
      (1 - smooth(u, 0.93, 1.37)) *
      reach *
      smooth(u, -0.06, 0.13)
    offset.copy(radial).applyAxisAngle(axis, rotation).sub(radial)
    twist.setXYZ(i, offset.x, offset.y, offset.z)

    offset.copy(radial).multiplyScalar(0.075 * (1 - ventricle) * reach)
    reservoir.setXYZ(i, offset.x, offset.y, offset.z)
  }

  // Bake normal deltas once. Each frame updates only three shader weights.
  const temp = new BufferGeometry().setIndex(geometry.index)
  const normals = targets.map((target) => {
    for (let i = 0; i < target.array.length; i++) target.array[i] += position.array[i]
    temp.setAttribute('position', target)
    temp.computeVertexNormals()
    const delta = temp.getAttribute('normal').clone()
    for (let i = 0; i < target.array.length; i++) {
      target.array[i] -= position.array[i]
      delta.array[i] -= normal.array[i]
    }
    return delta
  })
  temp.dispose()
  geometry.morphTargetsRelative = true
  geometry.morphAttributes.position = targets
  geometry.morphAttributes.normal = normals
  // Keep the original rest bounds for labels. Give raycasting and frustum
  // tests a little extra space at peak contraction.
  geometry.boundingSphere.radius += 0.02
  mesh.updateMorphTargets()
  return mesh.morphTargetInfluences
}

export function createCardiac(sex, all) {
  const points = landmarks[sex]
  const apex = new Vector3(...points.apex)
  const axis = apex.clone().sub(new Vector3(...points.base))
  const length = axis.length()
  axis.normalize()
  const center = all.get('heart').center
  const weights = attached
    .filter((key) => all.has(key))
    .map((key) => prepare(all.get(key).mesh, apex, axis, length, center))
  let running = false
  return function cardiac(seconds, enabled = true) {
    if (!enabled && !running) return 0
    running = enabled
    // One 72 bpm cycle. Early untwisting precedes rapid ventricular filling.
    // Late atrial contraction supplies the last part of that filling.
    const p = enabled ? (seconds * 1.2) % 1 : 0
    const pump =
      smooth(p, 0.035, 0.35) -
      0.81 * smooth(p, 0.42, 0.66) -
      0.05 * smooth(p, 0.66, 0.87) -
      0.14 * smooth(p, 0.87, 1)
    const twist = smooth(p, 0.05, 0.33) - smooth(p, 0.34, 0.53)
    const reservoir = smooth(p, 0.03, 0.41) - 0.64 * smooth(p, 0.43, 0.66) - 0.36 * smooth(p, 0.86, 1)
    for (const w of weights) {
      w[0] = pump
      w[1] = twist
      w[2] = reservoir
    }
    return pump
  }
}
