import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { Float32BufferAttribute, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { maleAnatomy } from '../src/male.js'

test('male structures retain both source glands and paired duct landmarks', async () => {
  const data = await readFile(new URL(import.meta.resolve('open-anatomy-3d/models/anatomy-male.glb')))
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene } = await loader.parseAsync(
    data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
    '',
  )
  scene.updateMatrixWorld(true)
  const mesh = scene.getObjectByName('reproductive')
  const positions = mesh.geometry.attributes.position
  const point = new Vector3()
  const baked = []
  for (let i = 0; i < positions.count; i++) {
    baked.push(...point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld).toArray())
  }
  mesh.geometry.setAttribute('position', new Float32BufferAttribute(baked, 3))

  const entries = new Map(maleAnatomy(mesh.geometry).map((part) => [part.key, part]))
  assert.equal(entries.size, 9)
  for (const { key, geometry } of entries.values()) {
    geometry.computeBoundingBox()
    assert.ok(geometry.attributes.position.array.every(Number.isFinite), key)
    assert.ok(geometry.attributes.normal.array.every(Number.isFinite), key)
    assert.ok(geometry.boundingBox.min.y > 0.75 && geometry.boundingBox.max.y < 0.95, key)
  }
  for (const side of ['l', 'r']) {
    const gland = entries.get('seminal_vesicle_' + side)
    assert.equal(gland.schematic, false)
    const testis = entries.get('testis_' + side).geometry.boundingBox
    const epididymis = entries.get('epididymis_' + side).geometry.boundingBox
    const duct = entries.get('vas_deferens_' + side).geometry.boundingBox
    assert.ok(side === 'l' ? testis.min.x > 0 : testis.max.x < 0)
    assert.ok(testis.intersectsBox(epididymis))
    assert.ok(duct.intersectsBox(epididymis))
    assert.ok(duct.intersectsBox(gland.geometry.boundingBox))
    assert.ok(duct.max.y > gland.geometry.boundingBox.max.y)
  }
})
