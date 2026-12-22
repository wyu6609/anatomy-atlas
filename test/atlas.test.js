import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, test } from 'node:test'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createServer } from 'vite'

// Load the same asset imports as the browser, without a listening port or a GPU.
const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' })
after(() => vite.close())
const { loadBody, spread, overviewPart } = await vite.ssrLoadModule('/src/geometry.js')
const { systems, landmarks, motionNames, phaseOrder } = await vite.ssrLoadModule('/src/data.js')
const { lessons, references, describePart, partByKey } = await vite.ssrLoadModule('/src/lessons.js')

test('all eleven systems and the overview have teaching material and controls', () => {
  assert.equal(Object.keys(systems).length, 12)
  for (const [id, [title]] of Object.entries(systems)) {
    const lesson = lessons[id]
    assert.equal(lesson.name, title)
    assert.ok(lesson.summary && lesson.how && lesson.parts.length, id)
    assert.match(references[lesson.source].url, /^https:\/\//)
    assert.ok(motionNames[id], id)
    assert.ok(landmarks[id].length, id)
  }
})

for (const [sex, height] of [
  ['female', 1.62],
  ['male', 1.719],
]) {
  test(`${sex} model`, async (t) => {
    // Only replace the transport. Decode the actual package GLB and run the app's geometry pipeline.
    t.mock.method(GLTFLoader.prototype, 'loadAsync', async function (url) {
      const name = url.split('/').at(-1)
      assert.equal(name, `anatomy-${sex}.glb`)
      const data = await readFile(new URL(import.meta.resolve('open-anatomy-3d/models/' + name)))
      return this.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '')
    })
    const { all, tall, flex } = await loadBody(sex)
    const entries = [...all.values()]

    await t.test('metre scale, mesh bounds and explodable parts', () => {
      assert.ok(Math.abs(tall - height) < 0.002)
      const bounds = all.get('skin').box.clone().expandByScalar(0.03)
      for (const part of entries) {
        const { key, box, mesh, systems: groups } = part
        assert.ok(!box.isEmpty() && mesh.geometry.attributes.position.count >= 3, key)
        if (part.schematic) assert.ok(bounds.containsBox(box), key)
        assert.ok(describePart(key), key)
        assert.ok(groups.length, key)
        for (const id of ['overview', ...groups]) {
          assert.ok(Object.hasOwn(systems, id), id)
          assert.ok(spread(part, id).toArray().every(Number.isFinite), key)
        }
      }
    })

    await t.test('sex-specific anatomy and paired tissue placement', () => {
      for (const [key, part] of Object.entries(partByKey)) {
        if (part.sex) assert.equal(all.has(key), part.sex === sex, key)
      }
      if (sex === 'female') {
        assert.ok(all.get('breast_l').center.x > 0 && all.get('breast_r').center.x < 0)
      }
    })

    await t.test('each lesson, label and pathway resolves to visible structures', () => {
      for (const [id, lesson] of Object.entries(lessons)) {
        const visible = entries.filter((p) =>
          id === 'overview' ? overviewPart(p) : p.systems.includes(id),
        )
        const keys = new Set(visible.map((p) => p.key))
        assert.ok(keys.size, id)
        for (const part of lesson.parts) {
          if (!part.sex || part.sex === sex) {
            for (const key of part.keys) assert.ok(keys.has(key), id + ' / ' + key)
          }
        }
        for (const label of landmarks[id]) {
          const key = Array.isArray(label) ? label[0] : label
          const targetSex = partByKey[key]?.sex
          if (!targetSex || targetSex === sex) assert.ok(keys.has(key), id + ' / ' + key)
        }
        if (phaseOrder[id]) {
          const phases = phaseOrder[id].filter((phase) => visible.some((p) => p.key.includes(phase)))
          assert.ok(phases.length >= 2, id)
        }
      }
    })

    await t.test('elbow motion moves the left hand forward and restores its resting pose', () => {
      const { geometry } = all.get('hand_l').mesh
      const rest = geometry.attributes.position.array.slice()
      const start = geometry.boundingBox.max.z
      assert.equal(flex(2), 100)
      assert.ok(geometry.boundingBox.max.z > start + 0.2)
      assert.equal(flex(4), 0)
      assert.deepEqual(geometry.attributes.position.array, rest)
    })
  })
}
