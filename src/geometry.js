import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import male from 'open-anatomy-3d/models/anatomy-male.glb?url'
import female from 'open-anatomy-3d/models/anatomy-female.glb?url'
import { index, memberships, sidedName } from './data.js'
import { lungSurface } from './lungs.js'
import { networks, trimBladder, trimHeight } from './networks.js'
import { createElbow } from './elbow.js'

export const v = (x, y, z) => new T.Vector3(x, y, z)
const palette = {
  heart: 0xb52a30,
  lung_l: 0xdb807c,
  lung_r: 0xdf8c82,
  brain: 0xe8aaa3,
  cerebellum: 0xd58c7c,
  liver: 0x934039,
  skin: 0x7caebc,
  stomach: 0xea9682,
  colon: 0xbd655e,
  small_intestine: 0xe19d7b,
  pelvis: 0xe4cfb0,
  coronary_arteries: 0x922431,
  bronchi: 0xe7ccad,
  diaphragm: 0xb64441,
  thyroid: 0xaa629a,
}
const override = { skeleton: 0xecd8b5, muscles: 0xb7433d, nerves: 0xec9f19 }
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
    if (key === 'bladder') trimBladder(geo)
    const female = sex === 'female'
    if (key === 'larynx') trimHeight(geo, female ? 1.335 : 1.43)
    if (key === 'pulmonary_vessels') trimHeight(geo, female ? 1.115 : 1.175, female ? 1.345 : 1.456)
    const lung = key === 'lung_l' || key === 'lung_r'
    if (lung) trimHeight(geo, female ? 1.1 : 1.17)
    geo.computeVertexNormals()
    const color = palette[key] ?? override[info.system] ?? info.color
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
  const tall = all.get('skin').box.max.y
  return { sex, all, tall, flex: createElbow(sex, new Map([...all].map(([k, e]) => [k, e.mesh]))) }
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
    if (cat === 'muscles') o.x -= 0.26
    if (pair === 'lung') o.x = sign * 0.536
    if (k === 'heart' || k === 'coronary_arteries') o.set(0.37, 0.34, 0.36)
    if (pair === 'arteries_arm' || pair === 'veins_arm') o.x = 0.65
    if (pair === 'arteries_leg' || pair === 'veins_leg') o.x = 0.79
    if (k === 'liver') o.x = -0.56
    if (k === 'colon') o.x = -0.52
    if (k === 'small_intestine') o.x = 0.54
    if (k === 'stomach') o.x = 0.52
    return o
  }
  // Separate local systems at their own scale. Divide adjacent muscles and trunk branches in depth.
  if (system === 'skeletal') return o.multiplyScalar(0.72)
  if (system === 'muscular')
    return v(c.x * 1.1 + (c.x > 0 ? 0.07 : -0.07), y * 1.6, c.z * 3).addScaledVector(o, 0.22)
  if (system === 'circulatory' || system === 'nervous' || system === 'lymphatic') {
    const vein = k.startsWith('ve')
    return v(c.x * 0.95 + (vein ? -0.15 : 0.1), y * 0.85, vein ? -0.25 : 0.12).addScaledVector(o, 0.32)
  }
  return o.multiplyScalar(system === 'reproductive' ? 0.3 : system === 'urinary' ? 0.42 : 0.56)
}

// A cutaway shows one muscular side and one skeletal side without moving internal organs.
export function overviewPart(e) {
  const { key: k, category: c } = e
  if (
    c === 'skin' ||
    [
      'eye_l',
      'eye_r',
      'breast_l',
      'breast_r',
      'reproductive',
      'abdominal_muscles',
      'sternum',
      'diaphragm',
      'ribs_r',
      'ribs_l',
      'spinal_cord',
    ].includes(k)
  )
    return false
  if (c === 'muscles') return !k.endsWith('_l') && !/chest|intercostals|pelvic|iliopsoas/.test(k)
  if (c === 'vessels') return !/(arm_r|leg_r|arteries_head|abdomen|pelvis|thorax)/.test(k)
  if (c === 'lymphatic' || c === 'nervous') return false
  return true
}
