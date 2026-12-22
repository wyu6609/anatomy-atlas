import { BufferGeometry, MathUtils } from 'three'

const { smoothstep, clamp } = MathUtils
const cycle = 4.8
const inspiration = 1.9

// Reference points on the fitted GLBs in metres. Anatomical right is -X.
// Quiet-breath excursion is illustrative, based on the values summarized in
// https://pmc.ncbi.nlm.nih.gov/articles/PMC4928647/ (diaphragm ultrasound).
const landmarks = {
  male: {
    top: 1.428,
    domeR: 1.271,
    domeL: 1.251,
    lower: 1.086,
    depth: 0.1,
    halfWidth: 0.126,
    descent: 0.018,
    carina: 1.363,
  },
  female: {
    top: 1.319,
    domeR: 1.181,
    domeL: 1.168,
    lower: 1.047,
    depth: 0.076,
    halfWidth: 0.11,
    descent: 0.016,
    carina: 1.26,
  },
}

function displacement(p, kind, pos) {
  const isRib = kind === 'rib'
  const isLung = kind === 'lung'
  const width = p.halfWidth
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const lateral = clamp(x / width, -1, 1)
    const front = smoothstep(z / p.depth, -0.68, 0.95)
    const awayFromSpine = smoothstep(Math.abs(lateral), 0.13, 0.74)
    const rim = smoothstep(y, p.lower - 0.005, p.lower + 0.063)

    if (kind === 'surface') {
      // The chest rises while the upper abdomen moves forward. Avoid pulling the arms.
      const shell = 1 - smoothstep(Math.abs(x), p.halfWidth, p.halfWidth + 0.037)
      const extent =
        smoothstep(y, p.lower - 0.13, p.lower + 0.06) *
        (1 - smoothstep(y, p.top - 0.04, p.top + 0.02)) *
        shell
      const thorax = smoothstep(y, p.domeL - 0.09, p.domeL + 0.01)
      pos.setXYZ(
        i,
        x + 0.0038 * lateral * extent,
        y + 0.004 * thorax * extent,
        z + (0.007 - 0.002 * thorax) * front * extent,
      )
      continue
    }
    if (isRib) {
      // Ribs pivot near the vertebrae. The anterior ends lift the sternum,
      // while the lateral arches widen the lower rib cage.
      const arch = rim * (1 - 0.7 * smoothstep(y, p.domeL, p.top))
      const lift = arch * (front + (1 - front) * awayFromSpine)
      pos.setXYZ(i, x + 0.005 * lateral * lift, y + 0.004 * lift, z + 0.006 * front * arch)
      continue
    }

    // The two domes flatten more centrally than at the costal margins.
    const crest = MathUtils.lerp(p.domeR, p.domeL, smoothstep(x, -0.044, 0.044))
    const radial = ((Math.abs(lateral) - 0.42) / 0.66) ** 2 + (z / p.depth) ** 2
    const dome = 1 - 0.64 * smoothstep(radial, 0.03, 1.2)
    const height = smoothstep(y, crest - 0.097, crest - 0.012)
    const descent = p.descent * dome
    if (!isLung) {
      // The crura stay rooted. The upper liver follows the right dome.
      const margin = kind === 'diaphragm' ? rim * (1 - height) : 0
      pos.setXYZ(i, x + 0.004 * lateral * margin, y - descent * height, z + 0.004 * front * margin)
      continue
    }

    // One continuous field for the lungs, the branching airways inside
    // them and the bronchi. Pin the apex and the tracheal bifurcation.
    const apex = 1 - smoothstep(y, crest + 0.035, p.top - 0.01)
    const root = smoothstep(y, p.carina - 0.064, p.carina) * (1 - awayFromSpine)
    const distal = apex * (1 - root)
    const base = 1 - smoothstep(y, crest, p.top - 0.01)
    pos.setXYZ(
      i,
      x + 0.0046 * lateral * distal,
      y - descent * base * (1 - root),
      z + (front * 0.005 - 0.001) * distal,
    )
  }
}

// Build one absolute shape key before the first render. The GPU blends
// positions and normals, so playback writes no vertex buffers per frame.
function inhaleShape(mesh, p, kind) {
  const g = mesh.geometry
  const pose = new BufferGeometry()
  pose.setAttribute('position', g.attributes.position.clone())
  pose.setIndex(g.index)
  displacement(p, kind, pose.attributes.position)
  pose.computeVertexNormals()
  pose.attributes.position.name = 'inhale'
  g.morphAttributes.position = [pose.attributes.position]
  g.morphAttributes.normal = [pose.attributes.normal]
  g.morphTargetsRelative = false
  mesh.updateMorphTargets()
  // Keep loadBody's rest bounds for layout, but include both poses for
  // frustum culling and raycasting near the moving edges.
  g.boundingBox = null
  g.computeBoundingBox()
  g.computeBoundingSphere()
  return mesh.morphTargetInfluences
}

export function createBreath(sex, all) {
  const p = landmarks[sex]
  const shapes = []
  const register = (key, kind) => {
    const entry = all.get(key)
    entry?.mesh.traverse((mesh) => {
      if (mesh.isMesh) shapes.push(inhaleShape(mesh, p, kind))
    })
  }
  for (const key of ['lung_l', 'lung_r', 'bronchi']) register(key, 'lung')
  for (const key of ['ribs_l', 'ribs_r', 'intercostals_l', 'intercostals_r', 'sternum']) {
    register(key, 'rib')
  }
  register('diaphragm', 'diaphragm')
  register('liver', 'liver')
  for (const key of ['skin', 'chest_muscles_l', 'chest_muscles_r', 'abdominal_muscles'])
    register(key, 'surface')

  return function breathe(seconds, enabled = true) {
    const time = enabled ? seconds % cycle : 0
    const inhaling = time < inspiration
    const u = inhaling ? time / inspiration : (time - inspiration) / (cycle - inspiration)
    // Smooth onset, then passive recoil that slows near the resting volume.
    const eased = (1 - Math.cos(Math.PI * u)) / 2
    const expansion = inhaling ? eased : (1 - eased) ** 1.5
    for (const weights of shapes) weights[0] = expansion
    return { phase: inhaling ? 'Inhale' : 'Exhale', expansion }
  }
}
