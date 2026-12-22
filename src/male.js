import {
  BufferGeometry,
  CatmullRomCurve3,
  Float32BufferAttribute,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Landmarks are in millimetres in the male atlas. +X is anatomical left.
// Duct placement follows https://training.seer.cancer.gov/anatomy/reproductive/male/duct.html
// and https://my.clevelandclinic.org/health/body/22763-vas-deferens.
const mm = (x, y, z) => new Vector3(x, y, z).multiplyScalar(0.001)

// Preserve the two distinct seminal vesicles in the original, merged source mesh.
// Identify them by connected components and location behind the bladder. Avoid
// selecting pieces of the much longer ducts that share some of those coordinates.
function sourceGlands(geometry) {
  const pos = geometry.getAttribute('position')
  const index = geometry.getIndex().array
  const roots = Array.from({ length: pos.count }, (_, i) => i)
  function root(i) {
    if (roots[i] !== i) roots[i] = root(roots[i])
    return roots[i]
  }
  for (let i = 0; i < index.length; i += 3) {
    const a = root(index[i])
    roots[root(index[i + 1])] = a
    roots[root(index[i + 2])] = a
  }
  const groups = new Map()
  for (const i of index) {
    const id = root(i)
    if (!groups.has(id)) groups.set(id, [])
    groups.get(id).push(i)
  }
  const glands = new Map()
  for (const indices of groups.values()) {
    const unique = [...new Set(indices)]
    if (unique.length < 30) continue
    const remap = new Map(unique.map((k, i) => [k, i]))
    const geo = new BufferGeometry()
    geo.setIndex(indices.map((k) => remap.get(k)))
    geo.setAttribute(
      'position',
      new Float32BufferAttribute(
        unique.flatMap((i) => [pos.getX(i), pos.getY(i), pos.getZ(i)]),
        3,
      ),
    )
    geo.computeBoundingBox()
    const { min, max } = geo.boundingBox
    if (min.y < 0.865 || max.y > 0.9 || max.z > -0.024 || max.y - min.y < 0.02) continue
    geo.computeVertexNormals()
    glands.set(min.x > 0 ? 1 : -1, geo)
  }
  return glands
}

// A continuous surface around a landmark curve. The fourth and fifth columns
// are the two section radii. Each end tapers to a point.
function surface(rows) {
  const path = new CatmullRomCurve3(rows.map(([x, y, z]) => mm(x, y, z)))
  const profile = new CatmullRomCurve3(
    rows.map(([, , , a, b]) => mm(a, b, 0)),
    false,
    'catmullrom',
    0.35,
  )
  const points = [],
    indices = []
  const rings = rows.length * 5,
    sides = 24
  for (let i = 0; i <= rings; i++) {
    const u = i / rings,
      c = path.getPoint(u),
      t = path.getTangent(u),
      radii = profile.getPoint(u)
    const right = new Vector3(1, 0, 0).addScaledVector(t, -t.x).normalize()
    const normal = new Vector3().crossVectors(t, right)
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2
      const p = c
        .clone()
        .addScaledVector(right, Math.cos(a) * radii.x)
        .addScaledVector(normal, Math.sin(a) * radii.y)
      points.push(p.x, p.y, p.z)
      if (i === rings) continue
      const k = i * sides + j,
        l = i * sides + ((j + 1) % sides)
      if (i) indices.push(k, l, k + sides)
      if (i < rings - 1) indices.push(l, l + sides, k + sides)
    }
  }
  const geo = new BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position', new Float32BufferAttribute(points, 3))
  geo.computeVertexNormals()
  return geo
}

function penis() {
  // Sections follow the male skin cross-sections, paired roots and urethral
  // centreline. The original internal mesh alone has large missing faces.
  const shaft = surface([
    [0, 843, -14, 0, 0],
    [0, 843, -6, 7, 6],
    [0, 845, 5, 10, 8],
    [0, 852, 23, 11, 8],
    [0, 853, 43, 12, 9],
    [0, 850, 61, 13, 10],
    [0, 842, 74, 14, 11],
    [0, 828, 83, 14, 12],
    [0, 816, 88, 14, 13],
    [0, 811, 89, 16, 14],
    [0, 805, 88, 16, 14],
    [0, 795, 87, 13, 12],
    [0, 789, 86, 9, 8],
    [0, 785, 84, 0, 0],
  ])
  const roots = [-1, 1].map((s) =>
    surface([
      [31 * s, 844, -35, 0, 0],
      [29 * s, 846, -28, 4, 5],
      [21 * s, 847, -10, 5, 6],
      [12 * s, 848, 4, 6, 6],
      [7 * s, 851, 15, 5, 5],
      [4 * s, 852, 24, 0, 0],
    ]),
  )
  return mergeGeometries([shaft, ...roots])
}

export function maleAnatomy(geometry) {
  const glands = sourceGlands(geometry)
  const entries = [{ key: 'reproductive', label: 'Penis', geometry: penis(), schematic: true }]
  for (const s of [1, -1]) {
    const suffix = s === 1 ? '_l' : '_r'
    const side = s === 1 ? ' (L)' : ' (R)'
    const add = (name, label, geo, schematic = true) =>
      entries.push({
        key: name + suffix,
        label: label + side,
        geometry: geo,
        schematic,
      })
    const y = s === 1 ? 784 : 787
    const testis = new SphereGeometry(1, 32, 24)
    testis
      .scale(0.0115, 0.0185, 0.012)
      .rotateX(0.17)
      .rotateZ(0.06 * s)
      .translate(0.0165 * s, y / 1000, 0.049)
    add('testis', 'Testis', testis)

    // Show the gross comma-shaped epididymis rather than its microscopic coils.
    const tail = [15 * s, y - 12, 38]
    add(
      'epididymis',
      'Epididymis',
      surface([
        [15 * s, y + 15, 57, 0, 0],
        [16 * s, y + 18, 51, 6, 4],
        [18 * s, y + 16, 44, 5, 4],
        [21 * s, y + 9, 40, 3, 3],
        [21 * s, y + 1, 38, 2.6, 2.6],
        [21 * s, y - 8, 37, 2.4, 2.4],
        [19 * s, y - 13, 38, 3, 3],
        [...tail, 2.8, 2.5],
        [13 * s, y - 11, 38, 0, 0],
      ]),
    )
    const path = new CatmullRomCurve3([
      mm(...tail),
      mm(14 * s, y - 5, 36),
      mm(16 * s, 802, 35),
      mm(19 * s, 833, 43),
      mm(21 * s, 851, 45),
      mm(27 * s, 873, 51),
      mm(44 * s, 893, 51),
      mm(69 * s, 914, 45),
      mm(78 * s, 926, 34),
      mm(74 * s, 930, 18),
      mm(54 * s, 925, -6),
      mm(36 * s, 914, -33),
      mm(19 * s, 902, -45),
      mm(8 * s, 891, -43),
      mm(6 * s, 879, -35),
      mm(5 * s, 869, -27),
    ])
    add('vas_deferens', 'Vas deferens', new TubeGeometry(path, 128, 0.0017, 12, false))
    const original = glands.get(s)
    const gland =
      original ||
      surface([
        [5 * s, 868, -27, 0, 0],
        [9 * s, 875, -33, 4, 4],
        [17 * s, 883, -38, 6, 5],
        [27 * s, 891, -39, 5, 5],
        [34 * s, 896, -37, 0, 0],
      ])
    add('seminal_vesicle', 'Seminal vesicle', gland, !original)
  }
  return entries
}
