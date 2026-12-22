// The source lung meshes show branching structures. These schematic surfaces
// follow the chest contours in each model. Dimensions in this table are mm.
// Each row gives elevation, medial edge, lateral edge, back and front.
import { BufferGeometry, Float32BufferAttribute, CatmullRomCurve3, Vector3 } from 'three'

const right = [
  [1428, 40, 40, -19, -19],
  [1422, 26, 62, -41, 9],
  [1390, 12, 84, -61, 37],
  [1350, 7, 105, -75, 59],
  [1290, 13, 122, -81, 77],
  [1250, 23, 126, -79, 77],
  [1223, 34, 123, -76, 59],
  [1214, 59, 114, -67, 36],
  [1218, 78, 78, -14, -14],
]
const left = [
  [1434, 44, 44, -19, -19],
  [1427, 27, 62, -40, 8],
  [1390, 18, 86, -61, 39],
  [1350, 21, 102, -75, 62],
  [1290, 39, 122, -82, 72],
  [1250, 46, 127, -80, 79],
  [1223, 46, 127, -79, 59],
  [1213, 57, 121, -70, 37],
  [1219, 83, 83, -15, -15],
]

export function lungSurface(sex, key) {
  const isLeft = key === 'lung_l',
    female = sex === 'female'
  const sign = isLeft ? 1 : -1
  const levels = isLeft ? left : right
  const profile = (a, b) =>
    new CatmullRomCurve3(
      levels.map((row) => new Vector3(row[0], row[a], row[b])),
      false,
      'catmullrom',
      0.44,
    )
  const horizontal = profile(1, 2),
    depth = profile(3, 4)
  const positions = [],
    faces = []
  const rows = 72,
    sectors = 80
  for (let i = 0; i <= rows; i++) {
    const u = i / rows
    const { x: y, y: inner, z: outer } = horizontal.getPoint(u)
    const { y: back, z: front } = depth.getPoint(u)
    for (let j = 0; j < sectors; j++) {
      const a = (j * 2 * Math.PI) / sectors
      const across = (Math.cos(a) + 1) / 2
      const anterior = (Math.sin(a) + 1) / 2
      let x = inner + (outer - inner) * across
      let z = back + (front - back) * anterior
      const dome = Math.max(0, (u - 0.62) / 0.38)
      const base = y + dome * (34 - 48 * across * (1 - u) * 3.5 - 33 * (1 - anterior) * (1 - u) * 4)
      // Leave an anterior recess for the heart, deepest on the left.
      const recess =
        Math.exp(-(((y - 1291) / 50) ** 2)) * Math.max(0, Math.sin(a)) * Math.pow(1 - across, 0.64)
      x += recess * (isLeft ? 38 : 24)
      z -= recess * (isLeft ? 53 : 30)
      const oblique = Math.exp(-(((y - 1295 + z * 0.85) / 3.6) ** 2))
      const mid = isLeft ? 0 : Math.exp(-(((y - 1322) / 3.5) ** 2)) * anterior
      const groove = Math.max(oblique, mid)
      x -= Math.cos(a) * 1.9 * groove
      z -= Math.sin(a) * 1.8 * groove
      positions.push(
        sign * x * 0.001,
        (female ? 1162 + (base - 1250) * 0.88 : base) * 0.001,
        (female ? z * 0.74 - 4 : z) * 0.001,
      )
      if (i === rows) continue
      const p = i * sectors + j,
        q = i * sectors + ((j + 1) % sectors)
      if (isLeft) faces.push(p, q, p + sectors, q, q + sectors, p + sectors)
      else faces.push(p, p + sectors, q, q, p + sectors, q + sectors)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  return geo
}

// Register the illustrated lung bases to the superior surface of the actual
// diaphragm. A broad, smooth envelope bridges the spaces between source
// vertices. Lift a whole vertical column together to preserve the basal bowl.
export function fitLungs(all) {
  const diaphragm = all.get('diaphragm')
  const surface = diaphragm.mesh.geometry.attributes.position
  const crest = diaphragm.box.max.y
  const samples = []
  for (let i = 0; i < surface.count; i++) {
    if (surface.getY(i) > crest - 0.082) {
      samples.push(surface.getX(i), surface.getY(i), surface.getZ(i))
    }
  }
  for (const key of ['lung_r', 'lung_l']) {
    const lung = all.get(key)
    const geo = lung.mesh.geometry
    const base = lung.box.min.y
    const span = lung.box.max.y - base
    const lift = (attribute) => {
      for (let i = 0; i < attribute.count; i++) {
        const x = attribute.getX(i),
          y = attribute.getY(i),
          z = attribute.getZ(i)
        const u = Math.min(1, Math.max(0, (y - base) / (span * 0.85)))
        if (u >= 1) continue
        let dome = base
        for (let j = 0; j < samples.length; j += 3) {
          const dx = x - samples[j],
            dz = z - samples[j + 2]
          dome = Math.max(dome, samples[j + 1] - 22 * (dx * dx + dz * dz))
        }
        const gap = dome - base - 0.01
        const amount = 0.5 * (gap + Math.hypot(gap, 0.006)) * (1 - u * u * (3 - 2 * u))
        attribute.setY(i, y + amount)
      }
      attribute.needsUpdate = true
    }
    for (const g of [geo, lung.airways.geometry]) {
      lift(g.attributes.position)
      g.computeVertexNormals()
      g.computeBoundingBox()
      g.computeBoundingSphere()
    }
    lung.box = geo.boundingBox
    lung.box.getCenter(lung.center)
    lung.box.getSize(lung.size)
  }
}
