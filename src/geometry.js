import { facialMuscles } from './face.js'
import { maleAnatomy } from './male.js'
import { createCardiac } from './cardiac.js'
import { createBreath } from './breath.js'
import { finishSurfaces } from './tissue.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import male from 'open-anatomy-3d/models/anatomy-male.glb?url'
import female from 'open-anatomy-3d/models/anatomy-female.glb?url'
import { index, memberships, sidedName } from './data.js'
import { lungSurface, fitLungs } from './lungs.js'
import { networks, trimBladder, trimHeight } from './networks.js'
import { createElbow } from './elbow.js'

export const v = (x, y, z) => new T.Vector3(x, y, z)
const palette = {
  heart: 0xb33837,
  lung_l: 0xdb807c,
  lung_r: 0xdf8c82,
  brain: 0xe8aaa3,
  cerebellum: 0xd58c7c,
  liver: 0x934039,
  skin: 0xd7a784,
  uterus: 0xd47677,
  fallopian_tubes: 0xc85e68,
  vagina: 0xc37372,
  ovary_l: 0xe5ac73,
  ovary_r: 0xe5ac73,
  prostate: 0xb96754,
  stomach: 0xea9682,
  colon: 0xbd655e,
  small_intestine: 0xe19d7b,
  pelvis: 0xe4cfb0,
  coronary_arteries: 0x992324,
  bronchi: 0xe7ccad,
  diaphragm: 0xb64441,
  thyroid: 0xaa629a,
}
const muscleTint = {
  deltoid: 0xb54940,
  upper_arm_muscles: 0xbe5043,
  trapezius: 0x983d35,
  chest_muscles: 0xbd4e45,
  abdominal_muscles: 0xbb5147,
  calf: 0xae493c,
  quadriceps: 0xc25343,
  shin_muscles: 0xb24b43,
  forearm_muscles: 0xbd5649,
  adductors: 0x963731,
  hamstrings: 0xa43f3a,
}
const override = { skeleton: 0xf2e2c7, muscles: 0xac423b, nerves: 0xec9f19 }
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
export async function loadBody(sex, progress) {
  const { scene } = await loader.loadAsync(sex === 'female' ? female : male, (e) =>
    progress(e.total ? e.loaded / e.total : 0),
  )
  scene.updateMatrixWorld(true)
  const all = new Map()
  function register(key, label, system, geo, color, schematic = false, description = '') {
    geo.computeBoundingBox()
    geo.computeBoundingSphere()
    const box = geo.boundingBox
    const mat = new T.MeshStandardMaterial({ color, roughness: 0.69, side: T.DoubleSide })
    const mesh = new T.Mesh(geo, mat)
    mesh.name = key
    const entry = {
      key,
      label: sidedName(label),
      systems: memberships(key, system),
      category: system,
      mesh,
      box,
      center: box.getCenter(v()),
      size: box.getSize(v()),
      color: mat.color.clone(),
      schematic,
      description,
    }
    all.set(key, entry)
  }
  scene.traverse((node) => {
    if (!node.isMesh) return
    const key = node.name === 'skin_1' ? 'skin' : node.name
    const info = index[key]
    if (!info || key === 'spinal_cord' || key === 'breast_l') return
    // Bake the original quantized geometry into metre coordinates before any poses.
    const geo = node.geometry,
      attr = geo.getAttribute('position')
    const points = new T.BufferAttribute(new Float32Array(attr.count * 3), 3)
    const p = v()
    for (let i = 0; i < attr.count; i++) {
      p.fromBufferAttribute(attr, i).applyMatrix4(node.matrixWorld)
      points.setXYZ(i, p.x, p.y, p.z)
    }
    geo.setAttribute('position', points)
    // Recompute into float buffers. The packed source normals round away small face vectors.
    geo.deleteAttribute('normal')
    if (key === 'reproductive' && sex === 'male') {
      const colors = {
        reproductive: 0xc68074,
        testis: 0xf3c68c,
        epididymis: 0xad5943,
        vas_deferens: 0xb55548,
        seminal_vesicle: 0xdf9f56,
      }
      for (const part of maleAnatomy(geo)) {
        register(
          part.key,
          part.label,
          'reproductive',
          part.geometry,
          colors[part.key.replace(/_[lr]$/, '')],
          part.schematic,
        )
      }
      node.material.dispose()
      return
    }
    if (key === 'bladder') trimBladder(geo)
    const female = sex === 'female'
    if (key === 'larynx') trimHeight(geo, female ? 1.335 : 1.43)
    if (key === 'pulmonary_vessels') trimHeight(geo, female ? 1.115 : 1.175, female ? 1.345 : 1.456)
    const lung = key === 'lung_l' || key === 'lung_r'
    if (lung) trimHeight(geo, female ? 1.1 : 1.17)
    geo.computeVertexNormals()
    if (key === 'skin') softenSurfaceNormals(geo)
    const color =
      palette[key] ?? muscleTint[key.replace(/_[lr]$/, '')] ?? override[info.system] ?? info.color
    register(key, info.label, info.system, lung ? lungSurface(sex, key) : geo, color, lung)
    if (lung) {
      const entry = all.get(key)
      const tree = new T.Mesh(geo, new T.MeshStandardMaterial({ color: 0x91483d, roughness: 0.7 }))
      entry.mesh.add(tree)
      entry.airways = tree
    }
    if (key === 'breast_r') {
      // The source has both tissues on one side. Mirror the right mesh for the left.
      const mirror = geo.clone().scale(-1, 1, 1)
      const idx = mirror.index.array
      for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]
      mirror.computeVertexNormals()
      register('breast_l', index.breast_l.label, info.system, mirror, color)
    }
    node.material.dispose()
  })
  for (const { key, label, system, object, description } of networks(sex)) {
    register(key, label, system, object.geometry, object.material.color, true, description)
    object.material.dispose()
  }
  register('facial_muscles', 'Facial muscles', 'muscles', facialMuscles(sex, all), 0xffffff, true)
  all.get('facial_muscles').mesh.material.vertexColors = true
  fitLungs(all)
  const tall = all.get('skin').box.max.y
  return {
    sex,
    all,
    tall,
    cardiac: createCardiac(sex, all),
    breathe: createBreath(sex, all),
    flow: finishSurfaces(sex, all),
    flex: createElbow(sex, new Map([...all].map(([k, e]) => [k, e.mesh]))),
  }
}

const special = {
  brain: [0, 0.22, 0.07],
  skull: [-0.27, 0.17, -0.08],
  mandible: [-0.24, 0.11, 0.08],
  teeth: [-0.13, 0.055, 0.18],
  heart: [0.34, 0.04, 0.35],
  brainstem: [0.1, 0.14, 0],
  cerebellum: [0.19, 0.16, -0.12],
  trachea: [-0.07, 0.09, 0.18],
  liver: [-0.45, 0.015, 0.34],
  stomach: [0.48, -0.005, 0.27],
  small_intestine: [0.49, -0.105, 0.27],
  colon: [-0.49, -0.1, 0.29],
  spleen: [0.54, 0.08, -0.12],
  diaphragm: [0, -0.09, 0.51],
  pancreas: [0.29, -0.08, 0.45],
  gallbladder: [-0.32, -0.07, 0.44],
  pelvis: [0, -0.06, -0.12],
  sternum: [0, 0.04, 0.39],
  bladder: [-0.28, -0.12, 0.35],
  uterus: [0.21, 0, 0.18],
  thyroid: [0.15, 0.08, 0.31],
  skin: [-0.55, 0, 0],
  reproductive: [-0.11, -0.11, 0.14],
}
export function spread(part, system) {
  const { center: c, key: k, category: cat } = part
  const sign = k.endsWith('_l') ? 1 : k.endsWith('_r') ? -1 : Math.sign(c.x) || 1
  const y = (c.y - 0.92) * 0.23
  const pair = k.replace(/_[lr]$/, '')
  let o = v(sign * 0.25, y, 0.12)
  if (special[k]) o = v(...special[k])
  else if (pair === 'lung') o = v(sign * 0.52, 0.1, 0.21)
  else if (pair === 'kidney') o = v(sign * 0.3, 0, -0.22)
  else if (pair === 'ribs') o = v(sign * 0.22, 0.1, -0.14)
  else if (cat === 'skeleton') {
    o.set(c.x * 0.78, y, -0.18)
    if (k.includes('spine')) o.x = 0
    if (pair === 'hand') o.x = sign * 0.38
    if (pair === 'patella') o.z = 0.13
  } else if (cat === 'muscles')
    o.set(sign * (0.45 + Math.abs(c.x) * 0.65), y * 1.4, c.z > 0 ? 0.16 : -0.24)
  else if (cat === 'vessels' || cat === 'nervous' || cat === 'lymphatic')
    o.set(sign * (0.11 + Math.abs(c.x) * 0.5), y * 0.5, cat === 'vessels' ? 0.24 : -0.3)
  else o.set(sign * (0.25 + Math.abs(c.x)), y * 0.92, c.z > 0.01 ? 0.28 : -0.09)
  if (system === 'overview') {
    // Leave a clear channel on both sides of the skeleton for the organs.
    if (cat === 'muscles' && k !== 'diaphragm')
      o.set(-0.985 + c.x * 0.07, (c.y - 0.86) * 0.06, c.z * 0.12)
    if (cat === 'vessels' && /_(arm|leg)_[lr]$/.test(k)) o.set(1.0, 0, 0.07)
    if (cat === 'skeleton') o.set(c.x * 0.45, y, -0.13)
    if (k === 'skull') o.set(-0.15, 0.2, -0.08)
    if (k === 'mandible') o.set(-0.15, 0.15, -0.08)
    if (k === 'teeth') o.set(-0.15, 0.12, 0.12)
    if (pair === 'ribs') o.set(sign * 0.068, 0.075, -0.16)
    if (k === 'sternum') o.set(-0.24, 0.28, 0.13)
    if (k === 'diaphragm') o.set(0.44, -0.48, 0.32)
    if (pair === 'lung') o.x = sign * 0.536
    if (k === 'heart' || k === 'coronary_arteries') o.set(0.37, 0.34, 0.36)
    if (k === 'liver') o.x = -0.56
    if (k === 'colon') o.x = -0.52
    if (k === 'small_intestine') o.x = 0.54
    if (k === 'stomach') o.x = 0.52
    return o
  }
  // Separate local systems at their own scale. Divide adjacent muscles and trunk branches in depth.
  if (system === 'reproductive') {
    const offsets = {
      testis: [sign * 0.044, -0.024, 0.031],
      epididymis: [sign * 0.074, 0.001, -0.02],
      vas_deferens: [sign * 0.047, 0.059, -0.011],
      seminal_vesicle: [sign * 0.022, 0.031, -0.045],
      prostate: [0, 0.002, 0.025],
      reproductive: [0, -0.04, 0.07],
      uterus: [0, 0.014, 0.06],
      fallopian_tubes: [0, 0.052, -0.04],
      ovary: [sign * 0.039, 0.001, 0.023],
      vagina: [0, -0.036, -0.016],
    }
    if (offsets[pair]) return v(...offsets[pair])
  }
  if (k === 'facial_muscles') return v(0, 0.27, 0.04)
  if (system === 'skeletal') return o.multiplyScalar(0.72)
  if (system === 'muscular')
    return v(c.x * 1.1 + (c.x > 0 ? 0.07 : -0.07), y * 1.6, c.z * 3).addScaledVector(o, 0.22)
  if (system === 'circulatory' || system === 'nervous' || system === 'lymphatic') {
    const vein = k.startsWith('ve')
    return v(c.x * 0.95 + (vein ? -0.15 : 0.1), y * 0.85, vein ? -0.25 : 0.12).addScaledVector(o, 0.32)
  }
  return o.multiplyScalar(system === 'reproductive' ? 0.3 : system === 'urinary' ? 0.42 : 0.56)
}

// The whole-body view includes both sides. The viewer opens a symmetric
// anterior window through the torso to expose the organs.
export function overviewPart(e) {
  const { key: k, category: c } = e
  if (
    c === 'skin' ||
    c === 'reproductive' ||
    ['eye_l', 'eye_r', 'breast_l', 'breast_r', 'spinal_cord'].includes(k)
  )
    return false
  if (c === 'muscles') return !/intercostals|pelvic|iliopsoas/.test(k)
  if (c === 'vessels') return !/(arteries_head|abdomen|pelvis|thorax)/.test(k)
  return c !== 'lymphatic' && c !== 'nervous'
}

// Soften the broad facets from decimation while retaining the original vertices and scale.
function softenSurfaceNormals(geometry) {
  const { normal } = geometry.attributes,
    idx = geometry.index.array
  const accum = new Float32Array(normal.array.length)
  const a = v(),
    b = v()
  for (let i = 0; i < idx.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const p = idx[i + j],
        q = idx[i + ((j + 1) % 3)]
      a.fromBufferAttribute(normal, p)
      b.fromBufferAttribute(normal, q)
      if (a.dot(b) < 0.6) continue
      for (let c = 0; c < 3; c++) {
        accum[3 * p + c] += normal.array[3 * q + c]
        accum[3 * q + c] += normal.array[3 * p + c]
      }
    }
  }
  for (let i = 0; i < normal.count; i++) {
    a.fromBufferAttribute(normal, i)
    b.fromArray(accum, i * 3)
    if (b.lengthSq() > 0) a.lerp(b.normalize(), 0.55).normalize()
    normal.setXYZ(i, a.x, a.y, a.z)
  }
}
