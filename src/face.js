import { BufferGeometry, Color, Float32BufferAttribute, MathUtils, Vector3 } from 'three'

// Schematic illustration based on the skin contour. Landmarks in mm relative
// to the palpebral fissure. Arrangement follows OpenStax A&P 2e, Fig. 11.7.
const profiles = {
  male: { eye: 1596, centre: 31, depth: 65.5, mouth: 59, scalp: 123, chin: 108, axis: -16 },
  female: { eye: 1514, centre: 29, depth: 73.5, mouth: 60, scalp: 106, chin: 102, axis: 0 },
}
const { smoothstep: step } = MathUtils
const fascia = new Color(0xe2c5a6)
const tendon = new Color(0xf1dfc4)
const muscle = new Color(0xb7443a)
const shadow = new Color(0x6f2726)
const lip = new Color(0x963634)
const dark = new Color(0x431c1e)
const { abs, sin, hypot, min, max } = Math

function surface(p, v, c) {
  const x = abs(v.x),
    y = v.y - p.eye,
    z = v.z - p.axis
  const h = y * (y > 0 ? 120 / p.scalp : 59 / p.mouth)
  const front = step(z, 21, 54)
  let relief = 0
  c.copy(fascia).lerp(tendon, step(h, 45, 100))

  // Each group has its own fibre field, dark perimeter and raised belly.
  function bundle(r, across, mask = 1, tint = muscle) {
    if (r >= 1.07 || mask <= 0) return
    const weight = mask * (1 - step(r, 0.89, 1.07))
    const light = 0.96 + 0.12 * sin(across * 1.12) + 0.05 * sin(across * 1.55 + 1)
    c.lerp(tint, weight).lerp(shadow, weight * step(r, 0.66, 1.02) * 0.72)
    c.multiplyScalar(1 + (light - 1) * weight)
    relief = max(relief, weight * (1 - r * r) * 1.25)
  }

  // Frontal and occipital bellies separated by the epicranial aponeurosis.
  const arch = h - 5 * sin(x / 15)
  const gap = step(h, 25, 85) * 10
  bundle(
    max((x - 28 + 0.003 * (h - 40) ** 2) / 27, (gap - x) / 10 + 0.65, (15 - h) / 14),
    x - 0.09 * h - 2 * sin(h / 25),
    front * step(h, 9, 24) * (1 - step(arch, 66, 91)),
  )
  bundle(hypot((x - 32) / 29, (h - 13) / 34), x + h * 0.2, 1 - step(z, -70, -34))
  // Fan of temporalis and near-vertical masseter at the angle of the jaw.
  bundle(
    hypot((z + 1) / 64, (h - 35) / 49),
    43 * Math.atan2(z - 20, h + 30),
    step(x, 52, 68) * (1 - step(x, 71, 77) * (1 - step(h, 5, 28))),
  )
  bundle(hypot((z - 40 - 0.26 * (h + 45)) / 28, (h + 46) / 37), z - h * 0.26, step(x, 42, 55))
  const mouth = y + p.mouth
  if (front > 0 && h < 32) {
    // Buccinator, risorius, zygomaticus major/minor and upper lip elevators.
    bundle(hypot((x - 41) / 22, (mouth - 8) / 23), mouth, front * 0.85)
    const band = (ax, ay, bx, by, width) => {
      const dx = bx - ax,
        dy = by - ay
      const d = hypot(dx, dy)
      const t = ((x - ax) * dx + (h - ay) * dy) / (d * d)
      const w = ((x - ax) * dy - (h - ay) * dx) / d
      bundle(hypot(w / width, (t - 0.5) * 1.8), w, front)
    }
    band(22, -58, 55, -53, 4)
    band(22, -58, 56, -19, 7.2)
    band(15, -54, 37, -20, 5.2)
    band(12, -51, 19, -14, 6.5)
    band(3, 2, 19, 16, 4.1)
    // Nasalis, depressors of the lip and mouth corners, and mentalis.
    bundle(hypot((x - 10) / 10, (h + 24 + x * 0.5) / 8), h + x * 0.5, front)
    bundle(hypot(x / 8, (h - 3) / 17), x, front)
    band(22, -58, 35, -88, 7)
    band(10, -65, 21, -91, 6)
    bundle(hypot((x - 8) / 10, (mouth + 29) / 15), x, front)
    // Concentric orbicularis fibres. Keep the lip margin and nostrils distinct.
    const ring = hypot((x - p.centre) / 25.5, (y - 0.06 * (x - p.centre)) / 19)
    bundle(ring, 21 * ring, front, lip)
    const seam = mouth + 0.75 * sin(x * 0.41) + 0.05 * x
    const oval = hypot(x / 26, seam / 13)
    bundle(oval, 14 * oval, front)
    c.lerp(lip, front * (1 - step(oval, 0.42, 0.71)))
    c.lerp(dark, front * (1 - step(abs(seam), 0.45, 1.95)) * (1 - step(x, 20, 25)))
    c.lerp(dark, (1 - step(hypot((x - 9) / 5, (h + 38) / 2.6), 0.5, 1.2)) * front)
  }
  // Inset relative to the outer skin, with shallow relief over the fascial bed.
  const inset = 2.7 - relief
  const r = hypot(v.x, z, max(0, y))
  v.x -= (inset * v.x) / r
  v.y -= (inset * max(0, y)) / r
  v.z -= (inset * z) / r
}

export function facialMuscles(sex, all) {
  const p = profiles[sex]
  const skin = all.get('skin').mesh.geometry
  const source = skin.getAttribute('position')
  const vertices = [],
    positions = [],
    colors = [],
    indices = []
  const cache = new Map(),
    output = new Map()
  const color = new Color(),
    point = new Vector3()
  const jawline = (z) => p.eye - p.chin + 62 * (1 - step(z - p.axis, -63, 68))
  const vertex = (id) =>
    (vertices[id] ??= new Vector3().fromBufferAttribute(source, id).multiplyScalar(1000))
  vertices.length = source.count

  function write(x, y, z, c) {
    colors.push(c.r, c.g, c.b)
    return positions.push(x / 1000, y / 1000, z / 1000) / 3 - 1
  }
  function index(id) {
    if (!output.has(id)) {
      point.copy(vertex(id))
      point.y = max(point.y, jawline(point.z))
      surface(p, point, color)
      output.set(id, write(point.x, point.y, point.z, color))
    }
    return output.get(id)
  }

  // Split long edges only, sharing midpoints to keep a continuous contour.
  function triangle(a, b, c) {
    const u = vertex(a),
      v = vertex(b),
      w = vertex(c)
    const ab = edge(u, v),
      bc = edge(v, w),
      ca = edge(w, u)
    if (max(ab, bc, ca) <= 1) {
      const jaw = jawline((u.z + v.z + w.z) / 3)
      if ((u.y + v.y + w.y) / 3 < jaw) return
      indices.push(index(a), index(b), index(c))
      return
    }
    if (bc >= ab && bc >= ca) [a, b, c] = [b, c, a]
    else if (ca >= ab) [a, b, c] = [c, a, b]
    const key = min(a, b) * 1000000 + max(a, b)
    if (!cache.has(key)) cache.set(key, vertices.push(vertex(a).clone().lerp(vertex(b), 0.5)) - 1)
    const mid = cache.get(key)
    triangle(a, mid, c)
    triangle(mid, b, c)
  }
  function edge(u, v) {
    const z = (u.z + v.z) / 2
    const limit = z > 45 ? 10 : z > 16 ? 19 : 42
    return u.distanceToSquared(v) / limit
  }
  const ids = skin.index.array
  for (let i = 0; i < ids.length; i += 3) {
    const a = ids[i],
      b = ids[i + 1],
      c = ids[i + 2]
    if (source.getY(a) * 1000 < p.eye - p.chin - 15) continue
    const centre = point
      .copy(vertex(a))
      .add(vertex(b))
      .add(vertex(c))
      .multiplyScalar(1 / 3)
    if (centre.y > jawline(centre.z) - 26) triangle(a, b, c)
  }

  // Recessed oral fissure closes the gap between the lips in the source.
  for (let i = -21; i <= 21; i++) {
    const y = p.eye - p.mouth - 0.05 * abs(i)
    const z = 79 - 0.029 * i ** 2
    const n = write(i, y - 3, z, dark)
    write(i, y + 3, z, dark)
    if (i > -21) indices.push(n - 2, n, n + 1, n - 2, n + 1, n - 1)
  }

  // Small curved scleral inserts bridge the source eyelid openings.
  for (const side of [-1, 1]) {
    const cols = 54,
      rows = 24
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const x = ((i / cols) * 2 - 1) * 15
        const y = ((j / rows) * 2 - 1) * 5.8 * (1 - (x / 15) ** 2) ** 0.72
        const iris = hypot(x, y - 0.5)
        const z = p.depth - 0.018 * x * x - 0.045 * y * y - x * 0.24
        color.setHex(iris < 2.45 ? 0x1c1c21 : iris < 5.5 ? 0x45575b : 0xe2dacd)
        color.lerp(dark, step(abs(j / rows - 0.5), 0.29, 0.48))
        const n = write(side * (p.centre + x), p.eye + 0.4 + y + x * 0.05, z, color)
        if (i && j) {
          const k = n - cols - 1
          if (side > 0) indices.push(k - 1, k, n, k - 1, n, n - 1)
          else indices.push(k, k - 1, n, n, k - 1, n - 1)
        }
      }
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}
