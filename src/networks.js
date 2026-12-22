// Schematic paths in millimetres registered to the GLB landmarks.
// All output meshes use metres, identity transforms, +Y up and +X anatomical left.
// Branch counts and visual thicknesses are illustrative, including enlarged fine nerves.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Both source bladder geometries include an outlet tube. Remove that extension
// after baking the model transform so the outlet can be studied independently.
export function trimBladder(geometry) {
  return trimHeight(geometry, 0.87)
}

// Remove disconnected fragments from the source group before computing its bounds.
export function trimHeight(geometry, min, max = Infinity) {
  const pos = geometry.getAttribute('position')
  const index = geometry.getIndex()
  const indices = []
  const kept = new Map()
  const count = index?.count ?? pos.count
  for (let i = 0; i < count; i += 3) {
    const face = [0, 1, 2].map((j) => (index ? index.getX(i + j) : i + j))
    if (face.every((j) => pos.getY(j) < min) || face.every((j) => pos.getY(j) > max)) continue
    for (const j of face) {
      if (!kept.has(j)) kept.set(j, kept.size)
      indices.push(kept.get(j))
    }
  }
  if (!indices.length) return geometry
  for (const [name, source] of Object.entries(geometry.attributes)) {
    const out = new THREE.Float32BufferAttribute(
      new Float32Array(kept.size * source.itemSize),
      source.itemSize,
    )
    for (const [old, next] of kept) {
      for (let k = 0; k < source.itemSize; ++k) out.setComponent(next, k, source.getComponent(old, k))
    }
    geometry.setAttribute(name, out)
  }
  geometry.setIndex(indices)
  geometry.clearGroups()
  geometry.setDrawRange(0, indices.length)
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}

const palette = { nervous: 0xffbb38, lymphatic: 0x18a978, endocrine: 0xc26354, urinary: 0xe1b368 }
export function networks(sex) {
  const female = sex === 'female'
  const entries = []
  const pick = (m, f) => (female ? f : m)
  const coord = (x, y, z, fx = x, fy = y, fz = z) => (female ? [fx, fy, fz] : [x, y, z])
  const vec = (a) => new THREE.Vector3(...a).multiplyScalar(0.001)
  const group = (key, label, system, info, draw, color = palette[system]) => {
    const pieces = []
    const line = (r, points, end = 0.81) => {
      const path = new THREE.CatmullRomCurve3(points.map(vec))
      const length = path.getLength()
      const n = Math.max(6, points.length * 3, Math.ceil(length * 100))
      const edges = r > 3 ? 12 : 8
      const radius = r * 0.001
      const g = new THREE.TubeGeometry(path, n, radius, edges, false)
      const pos = g.getAttribute('position')
      const normal = g.getAttribute('normal')
      for (let k = 0; k <= n; ++k) {
        const change = (radius * (end - 1) * k) / n
        for (let j = 0; j <= edges; ++j) {
          const i = k * (edges + 1) + j
          pos.setXYZ(
            i,
            pos.getX(i) + change * normal.getX(i),
            pos.getY(i) + change * normal.getY(i),
            pos.getZ(i) + change * normal.getZ(i),
          )
        }
      }
      pieces.push(g)
    }
    const oval = (p, sx, sy, sz, angle = 0) => {
      const g = new THREE.SphereGeometry(1, sx > 7 ? 20 : 10, sx > 7 ? 14 : 7)
      g.scale(sx * 0.001, sy * 0.001, sz * 0.001).rotateZ(angle)
      g.translate(p[0] * 0.001, p[1] * 0.001, p[2] * 0.001)
      pieces.push(g)
    }
    draw(line, oval)
    const geometry = mergeGeometries(pieces, false)
    for (const piece of pieces) piece.dispose()
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    const object = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({
        color,
        side: THREE.DoubleSide,
        roughness: 0.56,
        metalness: 0.02,
      }),
    )
    object.name = key
    object.userData.schematic = true
    entries.push({ key, label, system, object, description: 'Schematic model. ' + info })
  }

  // C1 through the upper lumbar region. Landmarks follow the canal between
  // the vertebral bodies and laminae of each model.
  const spinalAxis = [
    coord(0, 1555, -43, 0, 1475, -24),
    coord(0, 1520, -37, 0, 1440, -23),
    coord(0, 1470, -32, 0, 1395, -25),
    coord(0, 1435, -46, 0, 1352, -38),
    coord(0, 1390, -60, 1, 1310, -43),
    coord(0, 1340, -70, 3, 1265, -56),
    coord(0, 1300, -73, 5, 1230, -58),
    coord(0, 1250, -68, 5, 1190, -49),
    coord(0, 1200, -57, 3, 1152, -40),
    coord(0, 1150, -41, 0, 1103, -28),
    coord(0, 1110, -32, -2, 1073, -19),
    coord(0, 1085, -29, -2, 1053, -17),
  ]
  const spineAt = (y) => {
    const j = spinalAxis.findIndex((p) => p[1] <= y)
    if (j === -1) return spinalAxis.at(-1)
    if (!j) return spinalAxis[0]
    const a = spinalAxis[j - 1],
      b = spinalAxis[j]
    return a.map((v, i) => v + ((b[i] - v) * (a[1] - y)) / (a[1] - b[1]))
  }
  const sides = [1, -1]
  const mirror =
    (s) =>
    (...args) => {
      const [x, y, z] = coord(...args)
      return [s * x, y, z]
    }
  const withSide = (k, l, s, info, draw) =>
    group(k + (s === 1 ? '_l' : '_r'), l + (s === 1 ? ' (L)' : ' (R)'), 'nervous', info, draw)

  group(
    'spinal_cord',
    'Spinal cord',
    'nervous',
    'Signals pass between the brain and spinal nerves. Local circuits also coordinate reflexes.',
    (line) => {
      line(5.8, spinalAxis.slice(0, -1), 0.82)
      line(4.8, spinalAxis.slice(-2), 0.26)
      for (const s of sides) {
        for (let i = 0; i < 4; ++i) {
          const [x, y, z] = spineAt(pick(1541, 1460) - i * 14)
          line(
            1.7,
            [
              [x, y, z],
              [s * 18, y - 4, z + 2],
              [s * pick(30 + i * 5, 26 + i * 2), y + 4 - i * 6, z + 4],
              [s * pick(41 + i * 7, 33 + i * 2), y + 12 - i * 10, z + 12],
            ],
            0.48,
          )
        }
      }
    },
    0xffcf63,
  )

  group(
    'cauda_equina',
    'Cauda equina',
    'nervous',
    'These lower spinal nerve roots descend past the end of the cord toward the legs and pelvis.',
    (line) => {
      for (const s of sides) {
        const p = mirror(s)
        const exits = [
          p(27, 1080, -16, 25, 1041, -10),
          p(30, 1046, -17, 25, 1018, -20),
          p(31, 1012, -29, 28, 996, -28),
          p(34, 982, -45, 31, 966, -39),
          p(30, 953, -69, 27, 946, -60),
          p(27, 926, -79, 25, 923, -74),
          p(23, 899, -81, 21, 905, -79),
          p(15, 881, -80, 16, 886, -81),
        ]
        const canal = [
          p(3, 1087, -28, 3, 1054, -17),
          p(5, 1050, -25, 4, 1028, -20),
          p(6, 1012, -46, 6, 996, -31),
          p(6, 973, -69, 6, 963, -51),
          p(5, 935, -88, 5, 933, -76),
          p(5, 901, -89, 5, 906, -83),
        ]
        exits.forEach((q, i) => {
          const core = canal
            .filter((t) => t[1] > q[1] + 10)
            .map(([x, y, z]) => [x + s * (3 - i) * 0.86, y, z + (i % 3) * 1.45])
          line(1.23, [spinalAxis[10], ...core, [q[0] * 0.63, q[1] + 7, q[2] - 3], q], 0.79)
        })
      }
    },
  )

  group(
    'intercostal_nerves',
    'Intercostal nerves',
    'nervous',
    'These nerves run between the ribs and supply the chest wall and parts of the abdomen.',
    (line) => {
      for (const s of sides) {
        const p = mirror(s)
        for (let i = 0; i < 11; ++i) {
          const root = spineAt(pick(1421, 1337) - i * pick(24.5, 20.8))
          const [, y, z] = root,
            w = pick(
              [74, 92, 110, 121, 130, 135, 136, 133, 130, 122, 111],
              [67, 86, 103, 111, 117, 121, 116, 107, 101, 96, 89],
            )[i]
          const arc = pick(1, 0.79)
          const outer = [s * w, y - arc * (21 + 4 * i), z + arc * (27 + i * 4)]
          const course = [
            root,
            [s * 23, y - 4, z + 8],
            [s * 0.53 * w, y - 9, z - 10],
            [s * w * 0.85, y - arc * (19 + i), z + arc * 1],
            outer,
            [s * w * 0.86, y - arc * (37 + 4 * i), pick(47 + i * 2.9, 28 + i * 1.6)],
            [s * w * 0.55, y - arc * (47 + 5 * i), pick(61, 42) + Math.min(i, 5) * pick(6.6, 4.8)],
          ]
          if (i < 7) course.push([s * 20, y - arc * (40 + 4 * i), pick(61, 39) + i * 7])
          line(1.8, course, 0.53)
          line(
            1.1,
            [
              outer,
              [s * (w + 5), outer[1] - 7, outer[2] + 14],
              [s * (w + 5), outer[1] - 15, outer[2] + 25],
            ],
            0.36,
          )
        }
      }
    },
  )

  for (const s of sides) {
    const p = mirror(s)
    withSide(
      'vagus_nerve',
      'Vagus nerve',
      s,
      'Connects the brainstem with organs in the chest and abdomen, helping regulate heart rate and digestion.',
      (line) => {
        const fork = p(26, 1371, 0, 24, 1264, -4)
        line(
          2.05,
          [
            p(8, 1558, -35, 8, 1477, -17),
            p(31, 1535, -18, 30, 1454, -10),
            p(27, 1458, -3, 25, 1370, -6),
            fork,
            p(24, 1310, -26, 22, 1210, -25),
            p(15, 1260, -18, 12, 1172, -15),
            p(9, 1201, 1, 8, 1127, 0),
            [pick(32, 24), pick(1177, 1107), pick(42, 33)],
          ],
          0.68,
        )
        line(1.4, [fork, p(24, 1355, 6, 22, 1251, 3), [13, pick(1332, 1230), pick(25, 14)]], 0.42)
        line(1.4, [fork, p(36, 1338, -21, 32, 1248, -17), p(56, 1327, -14, 49, 1238, -14)], 0.42)
      },
    )

    const axilla = p(147, 1357, -17, 141, 1255, -23)
    withSide(
      'brachial_plexus',
      'Brachial plexus',
      s,
      'Nerve fibers from the lower neck and upper chest form a network that supplies the shoulder and arm.',
      (line) => {
        for (let i = 0; i < 5; ++i) {
          const root = spineAt(pick(1487, 1394) - i * pick(16, 14))
          line(
            2.08,
            [
              root,
              [s * 28, root[1] - 4, root[2] + 9],
              p(57, 1439 - i * 6, -17 + i, 54, 1342 - i * 6, -18 + i),
              p(92, 1415 - i * 5, -12, 88, 1311 - i * 5, -16),
              p(125, 1384 - i * 3, -11 + i * 2, 121, 1284 - i * 3, -17 + i * 2),
              axilla,
            ],
            0.95,
          )
        }
        line(
          2.5,
          [
            axilla,
            p(168, 1352, -53, 160, 1243, -49),
            p(195, 1341, -60, 178, 1231, -51),
            p(204, 1318, -42, 185, 1205, -42),
          ],
          0.58,
        )
        line(
          2.1,
          [
            axilla,
            p(159, 1303, -7, 150, 1212, -14),
            p(181, 1234, -4, 166, 1153, -15),
            p(198, 1174, -13, 170, 1119, -22),
          ],
          0.61,
        )
      },
    )

    const thumb = p(320, 804, 67, 203, 742, 37),
      index = p(308, 745, 84, 219, 680, 21)
    const middle = p(275, 739, 83, 219, 675, -9),
      ring = p(249, 743, 87, 217, 684, -30)
    const pinky = p(224, 757, 80, 218, 722, -48)
    const palm = p(267, 827, 48, 211, 782, -11)
    const digital = (line, start, end, offset = 0) => {
      const mid = start.map((v, i) => 0.4 * v + 0.6 * end[i])
      mid[0] += s * offset
      mid[2] += pick(-8, 2)
      line(1.5, [start, mid, end], 0.47)
    }
    withSide(
      'median_nerve',
      'Median nerve',
      s,
      'Runs across the elbow and through the carpal tunnel to control thumb movements and carry sensation from part of the hand.',
      (line) => {
        const elbow = p(204, 1125, -3, 177, 1058, -15)
        line(2.7, [
          axilla,
          p(170, 1280, -7, 154, 1190, -18),
          p(186, 1190, -15, 162, 1130, -22),
          elbow,
          p(229, 1028, 5, 185, 978, -14),
          p(250, 895, 29, 210, 844, -11),
          palm,
        ])
        line(1.4, [elbow, p(225, 1072, -13, 182, 1017, -22), p(237, 989, -7, 197, 949, -17)], 0.5)
        digital(line, palm, thumb, 7)
        digital(line, palm, index, 4)
        digital(line, palm, middle)
      },
    )
    withSide(
      'radial_nerve',
      'Radial nerve',
      s,
      'Winds behind the humerus. Its branches help straighten the elbow, wrist and fingers and convey sensation from the back of the hand.',
      (line) => {
        const elbow = p(239, 1120, -26, 197, 1066, -28)
        const wrist = p(283, 877, 26, 219, 829, 5)
        line(
          2.9,
          [
            axilla,
            p(166, 1314, -53, 156, 1226, -53),
            p(191, 1266, -58, 176, 1187, -54),
            p(221, 1208, -37, 190, 1118, -33),
            elbow,
            p(262, 1020, 0, 213, 962, -12),
            wrist,
          ],
          0.64,
        )
        line(1.8, [elbow, p(248, 1083, -45, 203, 1010, -39), p(249, 996, -21, 213, 941, -35)], 0.5)
        digital(line, wrist, p(315, 818, 52, 212, 756, 35), 5)
        digital(line, wrist, p(293, 797, 38, 224, 742, 16), 7)
        digital(line, wrist, p(271, 794, 35, 229, 741, -5), 1)
      },
    )
    withSide(
      'ulnar_nerve',
      'Ulnar nerve',
      s,
      'Passes behind the inner elbow and supplies many small hand muscles and sensation in the little finger and part of the ring finger.',
      (line) => {
        const hand = p(244, 835, 37, 213, 786, -29)
        line(
          2.5,
          [
            axilla,
            p(165, 1307, -35, 150, 1210, -40),
            p(175, 1215, -42, 151, 1150, -41),
            p(181, 1121, -47, 163, 1067, -46),
            p(205, 1071, -14, 170, 1012, -28),
            p(221, 1000, 2, 183, 951, -18),
            p(232, 895, 23, 212, 844, -26),
            hand,
          ],
          0.72,
        )
        digital(line, hand, pinky, -4)
        digital(line, hand, ring, -3)
        line(1.3, [hand, p(261, 822, 40, 217, 779, -10), p(286, 825, 47, 220, 775, 14)], 0.45)
      },
    )

    const bifurcation = p(82, 525, -48, 113, 525, -30)
    withSide(
      'sciatic_nerve',
      'Sciatic nerve',
      s,
      'Leaves the pelvis and descends behind the thigh. Its two main branches supply much of the lower leg and foot.',
      (line) => {
        const origin = p(59, 901, -65, 51, 887, -74)
        for (const start of [
          p(34, 982, -45, 31, 966, -39),
          p(30, 953, -69, 27, 946, -60),
          p(27, 926, -79, 25, 923, -74),
          p(23, 899, -81, 21, 905, -79),
        ])
          line(2.05, [start, [(start[0] + origin[0]) * 0.5, start[1] - 8, start[2] + 7], origin])
        const mid = p(102, 705, -65, 106, 701, -60)
        line(
          4.95,
          [
            origin,
            p(79, 871, -72, 66, 849, -88),
            p(95, 814, -72, 92, 791, -86),
            mid,
            p(91, 590, -55, 108, 594, -35),
            bifurcation,
          ],
          0.86,
        )
        line(2.0, [mid, p(82, 680, -68, 88, 675, -68), p(63, 628, -61, 83, 637, -61)], 0.49)
        line(1.6, [mid, p(107, 664, -51, 118, 665, -44), p(110, 628, -50, 125, 627, -39)], 0.51)
      },
    )
    withSide(
      'femoral_nerve',
      'Femoral nerve',
      s,
      'Branches from the lumbar plexus supply the front of the thigh. Its saphenous branch carries sensation from the inner leg.',
      (line) => {
        const exit = p(65, 904, 20, 66, 888, 16)
        for (const start of [
          p(27, 1080, -16, 25, 1041, -10),
          p(30, 1046, -17, 25, 1018, -20),
          p(31, 1012, -29, 28, 996, -28),
        ])
          line(1.88, [
            start,
            [(start[0] + exit[0]) * 0.45, start[1] - 37, start[2] + 4],
            p(56, 945, 3, 52, 935, 4),
            exit,
          ])
        const split = p(74, 836, 22, 78, 812, 21)
        line(3.25, [exit, p(65, 874, 22, 69, 866, 16), split])
        for (let i = 0; i < 4; i++) {
          line(
            2.14,
            [
              split,
              p(66 + 21 * i, 767, 35 - i * 4, 69 + 22 * i, 755, 32 - i * 3),
              p(47 + 24 * i, 670, 25, 65 + 24 * i, 667, 42),
              p(58 + 15 * i, 559 + 29 * i, 21, 77 + 19 * i, 563 + 25 * i, 41),
            ],
            0.55,
          )
        }
        line(
          1.78,
          [
            split,
            p(57, 703, 18, 64, 715, 11),
            p(44, 523, 1, 78, 542, 8),
            p(38, 450, -13, 77, 471, 3),
            p(45, 331, -15, 103, 311, -9),
            p(55, 202, -12, 115, 204, -15),
            p(58, 135, -17, 118, 125, -13),
            p(57, 77, -18, 115, 75, -5),
            p(61, 36, 48, 111, 37, 60),
          ],
          0.49,
        )
      },
    )
    withSide(
      'tibial_nerve',
      'Tibial nerve',
      s,
      'Descends through the back of the leg and passes behind the inner ankle to supply the sole of the foot.',
      (line) => {
        const calf = p(80, 377, -58, 121, 391, -42)
        const heel = p(67, 34, -29, 114, 33, -10)
        line(
          3.74,
          [
            bifurcation,
            p(76, 458, -59, 116, 457, -38),
            calf,
            p(82, 250, -63, 122, 251, -50),
            p(78, 128, -58, 120, 138, -41),
            p(61, 62, -48, 115, 66, -21),
            heel,
          ],
          0.69,
        )
        line(1.8, [calf, p(57, 350, -67, 101, 362, -50), p(59, 297, -58, 115, 294, -55)], 0.42)
        line(1.8, [calf, p(105, 342, -63, 148, 348, -45), p(102, 294, -62, 143, 282, -54)], 0.52)
        const plantar = p(100, 16, 65, 126, 15, 63)
        line(2.23, [heel, p(77, 27, 6, 115, 26, 19), plantar])
        for (let i = 0; i < 5; ++i)
          line(
            1.36,
            [
              plantar,
              p(86 + 15 * i, 14, 92 - i * 6, 111 + 12 * i, 16, 94 - i * 7),
              p(94 + 16 * i, 14, 126 - i * 8, 113 + 13 * i, 16, 126 - i * 8),
            ],
            0.38,
          )
      },
    )
    withSide(
      'fibular_nerve',
      'Common fibular nerve',
      s,
      'Curves around the fibula below the outer knee. Its branches help lift the foot and supply sensation across much of its top.',
      (line) => {
        const split = p(112, 397, -18, 153, 418, -2)
        line(
          3.08,
          [bifurcation, p(103, 476, -61, 140, 480, -44), p(117, 432, -45, 157, 444, -31), split],
          0.77,
        )
        const arch = p(104, 41, 44, 135, 51, 47)
        line(
          2.21,
          [
            split,
            p(114, 325, -6, 161, 342, 0),
            p(100, 182, -15, 151, 190, -9),
            p(100, 74, -9, 145, 83, 0),
            arch,
          ],
          0.58,
        )
        line(
          1.84,
          [
            split,
            p(101, 338, 6, 144, 340, 7),
            p(86, 198, -4, 132, 195, -5),
            p(84, 133, -3, 132, 133, -4),
            p(86, 73, 0, 123, 81, 19),
            p(93, 29, 96, 123, 28, 98),
          ],
          0.55,
        )
        for (let i = 0; i < 4; ++i)
          line(
            1.36,
            [
              arch,
              p(96 + 13 * i, 35, 75 - i * 2, 127 + 10 * i, 38, 78 - i * 3),
              p(96 + 18 * i, 23, 113 - i * 7, 120 + 15 * i, 23, 113 - i * 8),
            ],
            0.37,
          )
      },
    )
  }

  // Lymphatic drainage. These schematic channels represent collections of fine vessels.
  const cisterna = coord(-9, 1091, -9, -9, 1043, -8)
  const venousAngle = (s) => mirror(s)(37, 1416, 9, 32, 1307, 3)
  const underarm = (s) => mirror(s)(133, 1333, -5, 128, 1234, -6)
  const groin = (s) => mirror(s)(66, 881, 37, 63, 869, 24)
  const popliteal = (s) => mirror(s)(81, 455, -66, 113, 469, -47)
  const cluster = (oval, center, n, scale = 1) => {
    for (let i = 0; i < n; ++i) {
      const a = 2.4 * i
      const d = Math.sqrt(i) * 5.2 * scale
      const location = [
        center[0] + d * Math.sin(a),
        center[1] + d * Math.cos(a),
        center[2] + 3.3 * Math.sin(i * 1.7),
      ]
      oval(location, 4.1 * scale, (6.5 + 0.7 * Math.cos(i)) * scale, 3.6 * scale, 0.57 * Math.sin(a))
    }
  }
  group(
    'thoracic_duct',
    'Thoracic duct',
    'lymphatic',
    'Collects lymph from the lower body and upper left side and returns it near the junction of the left jugular and subclavian veins.',
    (line, oval) => {
      oval(cisterna, 5.9, 14, 5.6, -0.05)
      line(
        2.9,
        [
          cisterna,
          coord(-8, 1159, -16, -8, 1118, -16),
          coord(-8, 1259, -29, -8, 1192, -27),
          coord(-3, 1327, -34, -3, 1254, -28),
          coord(13, 1375, -24, 11, 1279, -26),
          coord(19, 1422, -13, 17, 1315, -19),
          coord(29, 1434, 1, 24, 1323, -4),
          venousAngle(1),
        ],
        0.89,
      )
    },
    0x088869,
  )
  group(
    'right_lymphatic_duct',
    'Right lymphatic duct',
    'lymphatic',
    'A short final channel for lymph from the right arm, right chest and right side of the head and neck.',
    (line) => {
      line(2.9, [
        coord(-52, 1428, -7, -46, 1316, -9),
        coord(-44, 1422, 2, -40, 1313, 1),
        venousAngle(-1),
      ])
    },
  )

  group(
    'lymph_nodes_cervical',
    'Cervical lymph nodes',
    'lymphatic',
    'Groups of nodes in the neck filter lymph arriving from the head and neck.',
    (line, oval) => {
      for (const s of sides) {
        const p = mirror(s),
          start = p(40, 1512, 5, 32, 1428, 4)
        const end = s > 0 ? venousAngle(1) : p(52, 1428, -7, 46, 1316, -9)
        const mid = p(39, 1468, 3, 31, 1370, -10)
        line(1.85, [start, mid, p(41, 1442, 0, 34, 1341, -7), end])
        for (const t of [start, mid, p(42, 1446, 0, 34, 1343, -7)]) cluster(oval, t, 5, 0.89)
        for (let i = 0; i < 4; ++i) {
          const z = 45 - i * 29
          line(
            1.4,
            [
              p(30, 1681, z - 36, 30, 1597, z - 24),
              p(62, 1634, z - 23, 61, 1543, z - 18),
              p(59, 1565, z - 8, 54, 1463, z),
              p(46, 1532, z * 0.56, 40, 1446, z * 0.65),
              start,
            ],
            1,
          )
        }
        line(1.35, [p(3, 1502, 55, 3, 1424, 34), p(24, 1497, 38, 24, 1424, 26), start])
        line(1.45, [p(42, 1556, 55, 42, 1472, 53), p(47, 1538, 44, 43, 1452, 41), start])
      }
    },
  )
  group(
    'lymph_nodes_axillary',
    'Axillary lymph nodes',
    'lymphatic',
    'Nodes in the armpits receive lymph from the arms, breast tissue and chest wall.',
    (line, oval) => {
      for (const s of sides) {
        const p = mirror(s),
          center = underarm(s)
        cluster(oval, center, 11, 1.15)
        const end = s > 0 ? venousAngle(1) : p(52, 1428, -7, 46, 1316, -9)
        for (let i = 0; i < 3; ++i) {
          const apical = p(104 + i * 7, 1387 - i * 3, 8 - i * 6, 95 + i * 6, 1283 - i * 4, 1 - i * 5)
          line(
            1.85,
            [center, apical, p(71, 1404 + i * 2, 4 - i * 3, 66, 1298 + i * 2, -2 - i * 3), end],
            1,
          )
          cluster(oval, apical, 2, 0.84)
        }
        for (let i = 0; i < 6; ++i) {
          line(
            1.23,
            [
              p(18 + 9 * i, 1304 - i * 31, 103 - i, 17 + 10 * i, 1210 - i * 24, 67 + i),
              p(92 + i * 6, 1314 - i * 19, 73 - i * 8, 88 + i * 7, 1219 - i * 15, 66 - i * 8),
              p(123 + i * 3, 1318 - i * 7, 33 - i * 5, 114 + i * 3, 1222 - i * 6, 31 - i * 5),
              center,
            ],
            1.15,
          )
        }
        line(1.6, [p(63, 1192, -80, 60, 1117, -74), p(119, 1262, -56, 115, 1180, -39), center])
      }
    },
  )
  group(
    'lymph_nodes_abdominal',
    'Abdominal lymph nodes',
    'lymphatic',
    'Abdominal nodes filter lymph from digestive organs and receive flow from the pelvis. Intestinal lymph carries absorbed fats.',
    (line, oval) => {
      for (const s of sides) {
        const p = mirror(s)
        const lumbar = p(22, 1033, 10, 22, 1021, 2)
        const iliac = p(38, 948, 6, 36, 935, -3)
        line(
          2.05,
          [groin(s), p(48, 916, 23, 43, 902, 21), iliac, p(25, 989, 7, 24, 976, 3), lumbar, cisterna],
          1.15,
        )
        cluster(oval, iliac, 6, 0.92)
        cluster(oval, lumbar, 7, 1.16)
        for (let i = 0; i < 5; ++i) {
          const a = p(31 + 13 * i, 1123 - i * 26, 38, 29 + 11 * i, 1075 - i * 21, 28)
          const b = p(24 + 6 * i, 1101 - i * 13, 26, 21 + 5 * i, 1064 - i * 13, 18)
          line(1.44, [a, b, cisterna], 1.15)
          cluster(oval, b, 2, 0.78)
        }
        line(1.78, [p(82, 1150, -3, 66, 1090, -6), p(42, 1120, 5, 29, 1075, 3), cisterna])
      }
    },
  )
  group(
    'lymph_nodes_inguinal',
    'Inguinal lymph nodes',
    'lymphatic',
    'These nodes in the groin filter much of the lymph from the legs and lower abdominal wall.',
    (line, oval) => {
      for (const s of sides) {
        const p = mirror(s),
          center = groin(s)
        cluster(oval, center, 9, 1.14)
        const lateral = p(97, 905, 31, 90, 886, 25)
        cluster(oval, lateral, 5, 0.93)
        line(1.83, [lateral, center, p(55, 855, 36, 53, 843, 26)])
        cluster(oval, p(55, 855, 36, 53, 843, 26), 5, 0.91)
        for (let i = 0; i < 3; ++i)
          line(
            1.35,
            [
              p(36 + i * 32, 1016, 80 - i * 14, 31 + i * 30, 1002, 70 - i * 16),
              p(57 + i * 15, 944, 67 - i * 12, 45 + i * 14, 935, 58 - i * 12),
              center,
            ],
            1.15,
          )
      }
    },
  )
  group(
    'lymphatic_vessels_arms',
    'Arm lymphatic vessels',
    'lymphatic',
    'Valved vessels return excess fluid from the hand and arm toward nodes in the armpit.',
    (line, oval) => {
      for (const s of sides) {
        const p = mirror(s)
        const hand = p(264, 845, 37, 217, 806, -15)
        const fingers = [
          p(315, 805, 63, 204, 749, 35),
          p(307, 752, 73, 219, 692, 19),
          p(274, 746, 77, 219, 689, -10),
          p(249, 758, 71, 218, 695, -31),
          p(224, 766, 71, 221, 725, -48),
        ]
        fingers.forEach((q, i) =>
          line(1.12, [q, p(301 - i * 17, 806, 46, 222, 769, 18 - i * 14), hand], 1.3),
        )
        const elbow = p(181, 1135, -22, 164, 1076, -21)
        cluster(oval, elbow, 3, 0.82)
        line(
          1.88,
          [
            hand,
            p(232, 921, 15, 205, 873, -14),
            p(200, 1052, -6, 178, 1004, -15),
            elbow,
            p(164, 1237, -18, 150, 1152, -22),
            underarm(s),
          ],
          1.14,
        )
        line(
          1.61,
          [
            hand,
            p(282, 892, 16, 227, 840, -8),
            p(264, 1042, -7, 217, 993, -13),
            p(232, 1151, -13, 193, 1099, -17),
            p(213, 1257, -14, 189, 1206, -20),
            underarm(s),
          ],
          1.03,
        )
        line(1.28, [
          hand,
          p(250, 939, 24, 214, 905, -8),
          p(227, 1055, 4, 194, 989, -12),
          p(206, 1119, -8, 184, 1079, -12),
          elbow,
        ])
        line(1.29, [p(222, 1173, -48, 189, 1136, -39), p(191, 1277, -46, 171, 1216, -48), underarm(s)])
      }
    },
  )
  group(
    'lymphatic_vessels_legs',
    'Leg lymphatic vessels',
    'lymphatic',
    'Superficial and deep channels collect fluid from the legs and return it toward the groin. Some pass through nodes behind the knee.',
    (line, oval) => {
      for (const s of sides) {
        const p = mirror(s)
        const foot = p(100, 46, 39, 131, 50, 46),
          knee = popliteal(s)
        for (let i = 0; i < 5; ++i)
          line(
            1.08,
            [
              p(92 + i * 16, 19, 120 - i * 8, 114 + i * 13, 20, 123 - i * 7),
              p(87 + i * 12, 30, 86 - i * 6, 112 + i * 11, 32, 83 - i * 5),
              foot,
            ],
            1.25,
          )
        cluster(oval, knee, 4, 0.9)
        line(
          1.98,
          [
            foot,
            p(58, 78, 4, 119, 88, 5),
            p(59, 137, -15, 119, 136, -7),
            p(56, 219, -15, 111, 231, -13),
            p(53, 319, -11, 98, 323, -9),
            p(42, 402, -6, 98, 388, 7),
            p(40, 466, 2, 76, 465, 21),
            p(45, 636, 25, 65, 642, 28),
            p(48, 767, 29, 63, 766, 26),
            groin(s),
          ],
          1.12,
        )
        line(1.77, [
          foot,
          p(102, 72, -25, 147, 70, -14),
          p(101, 155, -46, 151, 198, -37),
          p(105, 331, -59, 149, 329, -45),
          knee,
          p(97, 627, -50, 121, 608, -36),
          p(88, 769, -33, 100, 753, -30),
          groin(s),
        ])
        line(1.46, [
          foot,
          p(86, 83, 1, 126, 81, 12),
          p(85, 157, -4, 135, 160, -4),
          p(87, 303, 5, 133, 291, 9),
          p(99, 408, 4, 136, 418, 23),
          knee,
        ])
        for (let i = 0; i < 3; ++i)
          line(1.48, [
            p(61 + 24 * i, 513, 12, 91 + 21 * i, 524, 26),
            p(58 + 34 * i, 627, 27, 81 + 31 * i, 654, 32),
            p(59 + 36 * i, 762, 33, 72 + 36 * i, 755, 28),
            groin(s),
          ])
      }
    },
  )

  group(
    'thyroid',
    'Thyroid',
    'endocrine',
    'The two lobes straddle the windpipe. Thyroid hormones help regulate how cells use energy.',
    (line, oval) => {
      for (const s of sides) {
        const p = mirror(s)
        oval(p(16, 1450, 2, 14, 1358, -10), 9.3, 22.2, 9.8, s * 0.07)
      }
      line(
        4.1,
        [
          coord(-15, 1445, 7, -14, 1353, -5),
          coord(0, 1446, 10, 0, 1353, -2),
          coord(15, 1445, 7, 14, 1353, -5),
        ],
        1,
      )
    },
  )
  group(
    'urethra',
    'Urethra',
    'urinary',
    'Channels urine from the bladder to the outside. The path is shorter in the female model.',
    (line) => {
      const path = female
        ? [
            [-3, 879, -21],
            [-3, 865, -21],
            [-4, 853, -19],
            [-4, 842, -15],
            [-4, 832, -10],
          ]
        : [
            [0, 879, -20],
            [0, 869, -20],
            [0, 859, -17],
            [0, 849, -10],
            [0, 843, 2],
            [0, 851, 25],
            [0, 851, 44],
            [0, 844, 65],
            [0, 824, 76],
            [0, 806, 80],
            [0, 787, 83],
          ]
      line(2.65, path, 0.89)
    },
  )
  return entries
}
