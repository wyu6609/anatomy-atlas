import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, test } from 'node:test'
import { Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createServer } from 'vite'
import { createBreath } from '../src/breath.js'

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' })
after(() => vite.close())
const { loadBody } = await vite.ssrLoadModule('/src/geometry.js')

// Sample the interpolated vertices used by Three for picking, in body coordinates.
function motion(mesh) {
  const rest = mesh.geometry.attributes.position
  const point = new Vector3(),
    delta = new Vector3()
  let top = -Infinity,
    apex,
    drop = 0,
    width = 0,
    lift = 0,
    forward = 0
  for (let i = 0; i < rest.count; i++) {
    point.fromBufferAttribute(rest, i)
    mesh.getVertexPosition(i, delta).sub(point)
    if (point.y > top) {
      top = point.y
      apex = delta.length()
    }
    drop = Math.max(drop, -delta.y)
    width = Math.max(width, Math.sign(point.x) * delta.x)
    lift = Math.max(lift, delta.y)
    forward = Math.max(forward, delta.z)
  }
  return { apex, drop, width, lift, forward }
}

for (const sex of ['male', 'female']) {
  test(`${sex} breathing couples the lungs, airway tree, diaphragm and chest`, async (t) => {
    t.mock.method(GLTFLoader.prototype, 'loadAsync', async function (url) {
      const model = new URL(import.meta.resolve('open-anatomy-3d/models/' + url.split('/').at(-1)))
      const data = await readFile(model)
      return this.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '')
    })
    const body = await loadBody(sex)
    const { all } = body
    const breathe = body.breathe ?? createBreath(sex, all)
    const dome = all.get('diaphragm').mesh
    const rest = dome.geometry.attributes.position.array.slice()
    assert.deepEqual(breathe(0), { phase: 'Inhale', expansion: 0 })
    assert.ok(breathe(0.5).expansion < breathe(1.5).expansion)
    assert.equal(breathe(1.9).expansion, 1)
    assert.ok(Math.abs(motion(dome).drop - (sex === 'male' ? 0.018 : 0.016)) < 0.001)
    for (const side of ['l', 'r']) {
      const lung = all.get('lung_' + side)
      for (const mesh of [lung.mesh, lung.airways]) {
        const { apex, drop, width } = motion(mesh)
        assert.ok(apex < 0.001 && drop > 0.01 && width > 0.002)
      }
      for (const key of ['ribs_', 'intercostals_']) {
        const { width, lift } = motion(all.get(key + side).mesh)
        assert.ok(width > 0.003 && lift > 0.002)
      }
    }
    assert.ok(motion(all.get('sternum').mesh).forward > 0.003)
    const bronchi = motion(all.get('bronchi').mesh)
    assert.ok(bronchi.apex < 0.001 && bronchi.drop > 0.005)
    assert.equal(breathe(2.5).phase, 'Exhale')
    assert.ok(breathe(2.5).expansion > breathe(4.5).expansion)
    assert.equal(breathe(4.8).expansion, 0)
    breathe(1.9)
    assert.equal(breathe(1.9, false).expansion, 0)
    assert.deepEqual(dome.geometry.attributes.position.array, rest)
    for (const { mesh } of all.values()) {
      mesh.traverse((part) => {
        const index = part.morphTargetDictionary?.inhale
        if (index !== undefined) assert.equal(part.morphTargetInfluences[index], 0)
      })
    }
  })
}
